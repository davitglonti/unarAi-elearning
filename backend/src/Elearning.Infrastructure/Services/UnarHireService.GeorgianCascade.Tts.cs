using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

public partial class UnarHireService
{
    private async Task<string> EnsureGeorgianVoiceIdAsync(string apiKey, CancellationToken ct)
    {
        if (_cache.TryGetValue(GeorgianVoiceCacheKey, out string? cachedVoice) && !string.IsNullOrWhiteSpace(cachedVoice))
            return cachedVoice;

        var configuredOverride = _configuration["UnarHire:GeorgianVoiceId"];
        if (!string.IsNullOrWhiteSpace(configuredOverride))
        {
            _cache.Set(GeorgianVoiceCacheKey, configuredOverride.Trim(), TimeSpan.FromHours(12));
            return configuredOverride.Trim();
        }

        var stored = await _context.SiteSettings.AsNoTracking()
            .FirstOrDefaultAsync(s => s.Key == GeorgianVoiceSettingKey, CancellationToken.None);
        if (stored != null && !string.IsNullOrWhiteSpace(stored.Value))
        {
            _cache.Set(GeorgianVoiceCacheKey, stored.Value.Trim(), TimeSpan.FromHours(12));
            return stored.Value.Trim();
        }

        // Create a dedicated Georgian young female voice persona using Google Voice Design API
        var designedVoice = await CreateGeorgianFemaleVoiceAsync(apiKey, ct);
        if (!string.IsNullOrWhiteSpace(designedVoice))
        {
            await SaveGeorgianVoiceSettingAsync(designedVoice);
            _cache.Set(GeorgianVoiceCacheKey, designedVoice, TimeSpan.FromHours(12));
            return designedVoice;
        }

        return GeorgianPrebuiltFallbackVoices[0];
    }

    private async Task<string?> CreateGeorgianFemaleVoiceAsync(string apiKey, CancellationToken ct)
    {
        try
        {
            var payload = new
            {
                store = true,
                voice = new
                {
                    model = "gemini-3.8-flash-tts",
                    type = "prompted",
                    display_name = "UnarHire Georgian Young Female",
                    gender = "female",
                    language_code = "ka-GE",
                    prompted = new
                    {
                        input = "A young, warm, articulate Georgian woman in her mid-20s, speaking clear, natural, modern Georgian with native Georgian intonation and a calm, friendly technical interviewer tone."
                    }
                }
            };

            using var req = new HttpRequestMessage(HttpMethod.Post, "https://generativelanguage.googleapis.com/v1beta/voices");
            req.Headers.Add("x-goog-api-key", apiKey);
            req.Content = JsonContent.Create(payload);

            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(18));

            using var resp = await _httpClient.SendAsync(req, timeoutCts.Token);
            if (!resp.IsSuccessStatusCode)
            {
                var err = await resp.Content.ReadAsStringAsync(timeoutCts.Token);
                _logger.LogWarning("Gemini Voice Design failed ({Status}): {Body}", (int)resp.StatusCode, err);
                return null;
            }

            var json = await resp.Content.ReadAsStringAsync(timeoutCts.Token);
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.TryGetProperty("voice", out var vEl) &&
                vEl.TryGetProperty("id", out var idEl))
            {
                return idEl.GetString();
            }
            if (doc.RootElement.TryGetProperty("id", out var directIdEl))
            {
                return directIdEl.GetString();
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not create Georgian designed voice; using prebuilt fallback");
        }
        return null;
    }

    private async Task SaveGeorgianVoiceSettingAsync(string voiceId)
    {
        try
        {
            var existing = await _context.SiteSettings.FirstOrDefaultAsync(s => s.Key == GeorgianVoiceSettingKey);
            if (existing == null)
            {
                _context.SiteSettings.Add(new SiteSetting
                {
                    Key = GeorgianVoiceSettingKey,
                    Value = voiceId
                });
            }
            else
            {
                existing.Value = voiceId;
            }
            await _context.SaveChangesAsync();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed persisting UnarHireGeorgianVoiceId");
        }
    }

    private async Task<(int PcmBytesSent, string ActiveVoiceId)> StreamGeorgianTtsAudioAsync(
        string apiKey,
        string preferredVoiceId,
        string text,
        string speechStyle,
        Func<string, Task> onAudioChunkBase64,
        CancellationToken ct)
    {
        var voiceCandidates = new List<string>();
        if (!string.IsNullOrWhiteSpace(preferredVoiceId))
            voiceCandidates.Add(preferredVoiceId);
        foreach (var fb in GeorgianPrebuiltFallbackVoices)
        {
            if (!voiceCandidates.Contains(fb, StringComparer.OrdinalIgnoreCase))
                voiceCandidates.Add(fb);
        }

        foreach (var ttsModel in CascadeTtsModels)
        {
            foreach (var voiceId in voiceCandidates)
            {
                if (ct.IsCancellationRequested) return (0, preferredVoiceId);

                try
                {
                    var payload = new
                    {
                        model = ttsModel,
                        input = new[]
                        {
                            new
                            {
                                type = "user_input",
                                content = new[]
                                {
                                    new
                                    {
                                        type = "text",
                                        text,
                                        annotations = new[]
                                        {
                                            new
                                            {
                                                type = "speech_metadata",
                                                style = speechStyle
                                            }
                                        }
                                    }
                                }
                            }
                        },
                        response_format = new { type = "audio" },
                        generation_config = new
                        {
                            speech_config = new[] { new { voice = voiceId } }
                        },
                        stream = true
                    };

                    using var req = new HttpRequestMessage(
                        HttpMethod.Post,
                        "https://generativelanguage.googleapis.com/v1beta/interactions?alt=sse");
                    req.Headers.Add("x-goog-api-key", apiKey);
                    req.Content = JsonContent.Create(payload);

                    using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
                    timeoutCts.CancelAfter(TimeSpan.FromSeconds(24));

                    using var resp = await _httpClient.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, timeoutCts.Token);
                    if (!resp.IsSuccessStatusCode)
                    {
                        var err = await resp.Content.ReadAsStringAsync(timeoutCts.Token);
                        _logger.LogWarning("Georgian TTS {Model}/{Voice} HTTP {Status}: {Body}", ttsModel, voiceId, (int)resp.StatusCode, err);
                        if ((int)resp.StatusCode is 400 or 404 && voiceId.StartsWith("voice_", StringComparison.Ordinal))
                        {
                            _cache.Remove(GeorgianVoiceCacheKey);
                        }
                        continue;
                    }

                    await using var stream = await resp.Content.ReadAsStreamAsync(timeoutCts.Token);
                    using var reader = new StreamReader(stream, Encoding.UTF8);

                    var totalPcmBytes = 0;
                    while (!timeoutCts.IsCancellationRequested)
                    {
                        var line = await reader.ReadLineAsync(timeoutCts.Token);
                        if (line == null) break;
                        if (!line.StartsWith("data:", StringComparison.Ordinal)) continue;

                        var dataJson = line[5..].Trim();
                        if (string.IsNullOrEmpty(dataJson) || dataJson == "[DONE]") continue;

                        using var evDoc = JsonDocument.Parse(dataJson);
                        if (evDoc.RootElement.TryGetProperty("event_type", out var evTypeEl) &&
                            evTypeEl.GetString() == "step.delta" &&
                            evDoc.RootElement.TryGetProperty("delta", out var deltaEl) &&
                            deltaEl.TryGetProperty("type", out var dTypeEl) &&
                            dTypeEl.GetString() == "audio" &&
                            deltaEl.TryGetProperty("data", out var b64El))
                        {
                            var b64 = b64El.GetString();
                            if (!string.IsNullOrEmpty(b64))
                            {
                                totalPcmBytes += (b64.Length * 3) / 4;
                                await onAudioChunkBase64(b64);
                            }
                        }
                    }

                    if (totalPcmBytes > 0)
                    {
                        return (totalPcmBytes, voiceId);
                    }
                }
                catch (OperationCanceledException) when (ct.IsCancellationRequested)
                {
                    return (0, preferredVoiceId);
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Georgian TTS stream failed on {Model}/{Voice}", ttsModel, voiceId);
                }
            }
        }

        return (0, preferredVoiceId);
    }

    public static string ResolveTtsStyleForStage(string? stage) => (stage ?? string.Empty).Trim().ToLowerInvariant() switch
    {
        "intro" => "Warm, welcoming, relaxed conversational Georgian with a gentle friendly tone at an everyday speaking pace",
        "debugging" => "Engaged, calm, collaborative colleague discussing a real problem in natural everyday Georgian",
        "closing" => "Warm, encouraging, genuine friendly farewell in natural conversational Georgian",
        _ => "Attentive, natural conversational Georgian at a comfortable everyday pace"
    };
}
