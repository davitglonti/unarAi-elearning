using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

public partial class UnarHireService
{
    public static string ResolveGeorgianStageDirective(int candidateTurnCount, int elapsedSec)
    {
        if (candidateTurnCount >= 8 || elapsedSec >= 460)
        {
            return $"[სისტემა: გასული დრო {elapsedSec}წმ, პასუხი #{candidateTurnCount}. ეტაპი 4 (საბოლოო დახურვა): უპასუხე მოკლედ, გადაუხადე მადლობა, უთხარი რომ შეფასება ახლავე გამოჩნდება ეკრანზე, თბილად დაემშვიდობე და დააბრუნე shouldComplete=true.]";
        }
        if (candidateTurnCount >= 6 || elapsedSec >= 380)
        {
            return $"[სისტემა: გასული დრო {elapsedSec}წმ, პასუხი #{candidateTurnCount}. თუ დებაგინგის სცენარი უკვე განიხილე, გადადი ეტაპ 4-ზე (დახურვა): მოხსენი დაძაბულობა და ჰკითხე, ხომ არ აქვს კითხვა გასაუბრების პროცესზე (ჯერ shouldComplete=false).]";
        }
        if (candidateTurnCount >= 5 || elapsedSec >= 270)
        {
            return $"[სისტემა: გასული დრო {elapsedSec}წმ, პასუხი #{candidateTurnCount}. ეტაპი 3 (დებაგინგი): კურსის თემებიდან დასვი 1 რეალური ბაგი/სამუშაო პრობლემა და ჰკითხე საიდან დაიწყებს ძებნას და როგორ გამოასწორებს (ან მიეცი მაქს. 2 მსუბუქი მინიშნება თუ გაიჭედა).]";
        }
        return $"[სისტემა: გასული დრო {elapsedSec}წმ, პასუხი #{candidateTurnCount}. ეტაპი 2 (პრაქტიკული შემოწმება): გააგრძელე პრაქტიკული გამოყენების კითხვებით კურსიდან ან მისი პროექტიდან (1-2 დამაზუსტებელი თითო თემაზე).]";
    }

    private async Task<CascadeBrainTurn?> GenerateCascadeBrainTurnAsync(
        string apiKey,
        string baseSystemPrompt,
        List<CascadeHistoryEntry> history,
        string systemDirective,
        CancellationToken ct,
        string? turnAudioWavBase64 = null)
    {
        var contents = BuildBrainContents(history, systemDirective, turnAudioWavBase64);
        var effectiveSystemPrompt = BuildEffectiveCascadeSystemPrompt(baseSystemPrompt, hasTurnAudio: !string.IsNullOrWhiteSpace(turnAudioWavBase64));

        foreach (var modelName in CascadeBrainModels)
        {
            if (ct.IsCancellationRequested) break;

            var thinkingLevel = modelName == "gemini-3.8-flash" ? "low" : "minimal";
            var url = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(modelName)}:generateContent";
            var payload = new
            {
                systemInstruction = new { parts = new[] { new { text = effectiveSystemPrompt } } },
                contents,
                generationConfig = new
                {
                    temperature = 0.35,
                    maxOutputTokens = 650,
                    responseMimeType = "application/json",
                    thinkingConfig = new { thinkingLevel }
                }
            };

            try
            {
                using var req = new HttpRequestMessage(HttpMethod.Post, url);
                req.Headers.Add("x-goog-api-key", apiKey);
                req.Content = JsonContent.Create(payload);

                using var attemptCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
                attemptCts.CancelAfter(TimeSpan.FromSeconds(14));

                using var resp = await _httpClient.SendAsync(req, attemptCts.Token);
                if (!resp.IsSuccessStatusCode)
                {
                    var errBody = await resp.Content.ReadAsStringAsync(attemptCts.Token);
                    _logger.LogWarning("Cascade brain {Model} HTTP {Status}: {Body}", modelName, (int)resp.StatusCode, errBody);
                    continue;
                }

                var rawJson = await resp.Content.ReadAsStringAsync(attemptCts.Token);
                var rawText = ExtractFirstNonThoughtText(rawJson);
                var parsed = ParseCascadeBrainJson(rawText);
                if (parsed != null && !string.IsNullOrWhiteSpace(parsed.Reply))
                    return parsed;
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Cascade brain {Model} call failed, trying next fallback", modelName);
            }
        }

        return null;
    }

    private static List<object> BuildBrainContents(
        List<CascadeHistoryEntry> history,
        string systemDirective,
        string? turnAudioWavBase64)
    {
        var contents = new List<object>();
        foreach (var h in history)
        {
            contents.Add(new
            {
                role = h.Role == "model" ? "model" : "user",
                parts = new[] { new { text = h.Text } }
            });
        }

        if (!string.IsNullOrWhiteSpace(turnAudioWavBase64))
        {
            contents.Add(new
            {
                role = "user",
                parts = new object[]
                {
                    new { text = systemDirective },
                    new { inlineData = new { mimeType = "audio/wav", data = turnAudioWavBase64 } }
                }
            });
        }
        else
        {
            contents.Add(new
            {
                role = "user",
                parts = new[] { new { text = systemDirective } }
            });
        }

        return contents;
    }

    private static string BuildEffectiveCascadeSystemPrompt(string baseSystemPrompt, bool hasTurnAudio)
    {
        var audioCorrectionRule = hasTurnAudio
            ? "- მიმაგრებულია კანდიდატის ბოლო პასუხის რეალური აუდიო ჩანაწერი! აუცილებლად მოუსმინე აუდიოს, რადგან ავტომატური ტრანსკრიპტი (ASR) ხშირად ამახინჯებს ქართულ სიტყვებსა და IT ტერმინებს. უპასუხე იმას, რაც კანდიდატმა რეალურად თქვა აუდიოში, და `correctedCandidateText`-ში ყოველთვის ჩაწერე ზუსტი, სუფთა ქართული/IT ტრანსკრიპტი (აზრის შეცვლის გარეშე)."
            : "- თუ კანდიდატის ბოლო პასუხში აშკარა ხმის ამოცნობის (ASR) ფონეტიკური შეცდომაა (მაგ: „ლელემენტები“ → „ელემენტები“, „სტორი“ → „სწორი“, „Hash ერთი“ → „h1“), `correctedCandidateText`-ში ჩაწერე კონტექსტით გასწორებული ზუსტი ქართული/IT ვერსია; თუ შეცდომა არ არის, დატოვე ცარიელი \"\".";

        return $$"""
            {{baseSystemPrompt}}

            ტექნიკური ფორმატის აუცილებელი წესი:
            - დააბრუნე მხოლოდ ვალიდური JSON ფორმატი ზუსტად ამ ველების თანმიმდევრობით (`reply` ყოველთვის პირველი ველი): {"reply": "...", "stage": "intro|practical|debugging|closing", "shouldComplete": false, "correctedCandidateText": "", "caseCard": null}
            - `reply` ველში ჩაწერე მხოლოდ ხმამაღლა წარმოსათქმელი ქართული ტექსტი (1-2 მოკლე, ბუნებრივი წინადადება, სლაშების `/` და ვარსკვლავების `*` გარეშე).
            {{audioCorrectionRule}}
            - `caseCard`: მხოლოდ მაშინ, როცა `debugging` ეტაპზე პირველად აძლევ კონკრეტულ ბაგს ან სამუშაო პრობლემას, შეავსე ობიექტით `{"title": "მოკლე სათაური", "scenario": "1-2 წინადადებით პრობლემის პირობა", "codeSnippet": "მოკლე კოდი/მაგალითი ან null"}` რათა კანდიდატმა ეკრანზეც დაინახოს ქეისი; სხვა ყველა სვლაზე დატოვე `null`.
            - არასდროს ახსენო `[სისტემა: ...]` ან `shouldComplete` პასუხში.
            """;
    }

    /// <summary>
    /// Streams Gemini brain response via SSE and emits complete sentences from the leading `"reply"` JSON field
    /// as soon as they finish, so TTS can begin playing sentence 1 (~1s latency) while Gemini completes sentence 2.
    /// </summary>
    private async Task<(CascadeBrainTurn? Turn, int StreamedReplyChars)> GenerateCascadeBrainTurnStreamingAsync(
        string apiKey,
        string baseSystemPrompt,
        List<CascadeHistoryEntry> history,
        string systemDirective,
        Action<string> onSentenceReady,
        CancellationToken ct,
        string? turnAudioWavBase64 = null)
    {
        var contents = BuildBrainContents(history, systemDirective, turnAudioWavBase64);
        var effectiveSystemPrompt = BuildEffectiveCascadeSystemPrompt(baseSystemPrompt, hasTurnAudio: !string.IsNullOrWhiteSpace(turnAudioWavBase64));

        foreach (var modelName in CascadeBrainModels)
        {
            if (ct.IsCancellationRequested) break;

            var thinkingLevel = modelName == "gemini-3.8-flash" ? "low" : "minimal";
            var url = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(modelName)}:streamGenerateContent?alt=sse";
            var payload = new
            {
                systemInstruction = new { parts = new[] { new { text = effectiveSystemPrompt } } },
                contents,
                generationConfig = new
                {
                    temperature = 0.35,
                    maxOutputTokens = 650,
                    responseMimeType = "application/json",
                    thinkingConfig = new { thinkingLevel }
                }
            };

            var emittedChars = 0;
            try
            {
                using var req = new HttpRequestMessage(HttpMethod.Post, url);
                req.Headers.Add("x-goog-api-key", apiKey);
                req.Content = JsonContent.Create(payload);

                using var attemptCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
                attemptCts.CancelAfter(TimeSpan.FromSeconds(16));

                using var resp = await _httpClient.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, attemptCts.Token);
                if (!resp.IsSuccessStatusCode)
                {
                    var errBody = await resp.Content.ReadAsStringAsync(attemptCts.Token);
                    _logger.LogWarning("Cascade streaming brain {Model} HTTP {Status}: {Body}", modelName, (int)resp.StatusCode, errBody);
                    continue;
                }

                await using var stream = await resp.Content.ReadAsStreamAsync(attemptCts.Token);
                using var reader = new StreamReader(stream, Encoding.UTF8);

                var fullText = new StringBuilder();
                while (!attemptCts.IsCancellationRequested)
                {
                    var line = await reader.ReadLineAsync(attemptCts.Token);
                    if (line == null) break;
                    if (!line.StartsWith("data:", StringComparison.Ordinal)) continue;

                    var dataJson = line[5..].Trim();
                    if (string.IsNullOrEmpty(dataJson) || dataJson == "[DONE]") continue;

                    var deltaText = ExtractFirstNonThoughtText(dataJson);
                    if (string.IsNullOrEmpty(deltaText)) continue;
                    fullText.Append(deltaText);

                    var (replyPrefix, isReplyComplete) = ExtractStreamingJsonStringFieldPrefix(fullText.ToString(), "reply");
                    if (replyPrefix.Length > emittedChars)
                    {
                        var newlyAvailable = replyPrefix[emittedChars..];
                        var splitIdx = FindCompleteSentenceEnd(newlyAvailable, isReplyComplete);
                        while (splitIdx > 0)
                        {
                            var sentence = NormalizeSpokenGeorgianText(newlyAvailable[..splitIdx]);
                            emittedChars += splitIdx;
                            if (!string.IsNullOrWhiteSpace(sentence))
                            {
                                onSentenceReady(sentence);
                            }
                            newlyAvailable = replyPrefix[emittedChars..];
                            splitIdx = FindCompleteSentenceEnd(newlyAvailable, isReplyComplete);
                        }
                    }
                }

                var parsed = ParseCascadeBrainJson(fullText.ToString());
                if (parsed != null && !string.IsNullOrWhiteSpace(parsed.Reply))
                {
                    return (parsed, emittedChars);
                }
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Cascade streaming brain {Model} failed", modelName);
                if (emittedChars > 0)
                    return (null, emittedChars);
            }
        }

        // Fallback to non-streaming call if no sentence was emitted
        var fallback = await GenerateCascadeBrainTurnAsync(apiKey, baseSystemPrompt, history, systemDirective, ct, turnAudioWavBase64);
        return (fallback, 0);
    }

    public static (string Value, bool IsComplete) ExtractStreamingJsonStringFieldPrefix(string jsonSoFar, string fieldName)
    {
        var token = $"\"{fieldName}\"";
        var keyIdx = jsonSoFar.IndexOf(token, StringComparison.Ordinal);
        if (keyIdx < 0) return (string.Empty, false);

        var colonIdx = jsonSoFar.IndexOf(':', keyIdx + token.Length);
        if (colonIdx < 0) return (string.Empty, false);

        var startQuote = -1;
        for (var i = colonIdx + 1; i < jsonSoFar.Length; i++)
        {
            if (char.IsWhiteSpace(jsonSoFar[i])) continue;
            if (jsonSoFar[i] == '"') startQuote = i;
            break;
        }
        if (startQuote < 0) return (string.Empty, false);

        var sb = new StringBuilder();
        for (var i = startQuote + 1; i < jsonSoFar.Length; i++)
        {
            var ch = jsonSoFar[i];
            if (ch == '\\')
            {
                if (i + 1 >= jsonSoFar.Length) break;
                var next = jsonSoFar[++i];
                switch (next)
                {
                    case '"': sb.Append('"'); break;
                    case '\\': sb.Append('\\'); break;
                    case '/': sb.Append('/'); break;
                    case 'n': sb.Append(' '); break;
                    case 'r': break;
                    case 't': sb.Append(' '); break;
                    case 'u':
                        if (i + 4 < jsonSoFar.Length &&
                            int.TryParse(jsonSoFar.AsSpan(i + 1, 4), System.Globalization.NumberStyles.HexNumber, null, out var code))
                        {
                            sb.Append((char)code);
                            i += 4;
                        }
                        else
                        {
                            return (sb.ToString(), false);
                        }
                        break;
                    default: sb.Append(next); break;
                }
                continue;
            }
            if (ch == '"')
            {
                return (sb.ToString(), true);
            }
            sb.Append(ch);
        }

        return (sb.ToString(), false);
    }

    private static int FindCompleteSentenceEnd(string text, bool isFinal)
    {
        if (string.IsNullOrEmpty(text)) return 0;
        for (var i = 0; i < text.Length; i++)
        {
            var ch = text[i];
            if (ch is '.' or '?' or '!' && i >= 16)
            {
                if (i + 1 < text.Length && char.IsWhiteSpace(text[i + 1]))
                {
                    return i + 1;
                }
            }
        }
        if (isFinal && text.Trim().Length > 0)
        {
            return text.Length;
        }
        return 0;
    }

    public static string ExtractFirstNonThoughtText(string rawGenerateContentJson)
    {
        if (string.IsNullOrWhiteSpace(rawGenerateContentJson)) return string.Empty;
        using var doc = JsonDocument.Parse(rawGenerateContentJson);
        if (!doc.RootElement.TryGetProperty("candidates", out var cands) ||
            cands.ValueKind != JsonValueKind.Array ||
            cands.GetArrayLength() == 0)
        {
            return string.Empty;
        }

        if (!cands[0].TryGetProperty("content", out var contentEl) ||
            !contentEl.TryGetProperty("parts", out var parts) ||
            parts.ValueKind != JsonValueKind.Array)
        {
            return string.Empty;
        }
        var sb = new StringBuilder();
        foreach (var part in parts.EnumerateArray())
        {
            if (part.TryGetProperty("thought", out var th) && th.ValueKind == JsonValueKind.True)
                continue;
            if (part.TryGetProperty("text", out var txt))
                sb.Append(txt.GetString());
        }
        return sb.ToString();
    }

    public static CascadeBrainTurn? ParseCascadeBrainJson(string rawText)
    {
        if (string.IsNullOrWhiteSpace(rawText)) return null;
        var cleaned = StripMarkdownCodeFences(rawText);

        try
        {
            using var doc = JsonDocument.Parse(cleaned);
            var root = doc.RootElement;
            if (root.ValueKind == JsonValueKind.Object)
            {
                var reply = root.TryGetProperty("reply", out var rEl) ? NormalizeSpokenGeorgianText(rEl.GetString()) : string.Empty;
                var stage = root.TryGetProperty("stage", out var sEl) ? (sEl.GetString() ?? "practical") : "practical";
                var shouldComplete = root.TryGetProperty("shouldComplete", out var cEl) && cEl.ValueKind == JsonValueKind.True;
                var corrected = root.TryGetProperty("correctedCandidateText", out var ctEl)
                    ? NormalizeSpokenGeorgianText(ctEl.GetString())
                    : null;
                CascadeCaseCard? caseCard = null;
                if (root.TryGetProperty("caseCard", out var ccEl) && ccEl.ValueKind == JsonValueKind.Object)
                {
                    var ccTitle = ccEl.TryGetProperty("title", out var tEl) ? tEl.GetString()?.Trim() : null;
                    var ccScenario = ccEl.TryGetProperty("scenario", out var scEl) ? scEl.GetString()?.Trim() : null;
                    var ccCode = ccEl.TryGetProperty("codeSnippet", out var codeEl) && codeEl.ValueKind == JsonValueKind.String
                        ? codeEl.GetString()?.Trim()
                        : null;
                    if (!string.IsNullOrWhiteSpace(ccTitle) && !string.IsNullOrWhiteSpace(ccScenario))
                    {
                        caseCard = new CascadeCaseCard(ccTitle, ccScenario, string.IsNullOrWhiteSpace(ccCode) ? null : ccCode);
                    }
                }
                if (!string.IsNullOrWhiteSpace(reply))
                    return new CascadeBrainTurn(reply, stage, shouldComplete, string.IsNullOrWhiteSpace(corrected) ? null : corrected, caseCard);
            }
        }
        catch { }

        // Plain-text safety fallback if model omitted JSON wrapper
        var fallback = NormalizeSpokenGeorgianText(cleaned);
        return string.IsNullOrWhiteSpace(fallback) ? null : new CascadeBrainTurn(fallback, "practical", false);
    }

    public static string NormalizeSpokenGeorgianText(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var text = raw.Replace("*", "").Replace("`", "").Replace("[სისტემა:", "").Trim();
        return Regex.Replace(text, @"\s+", " ").Trim();
    }

    private static readonly HashSet<string> GeorgianHesitationConnectors = new(StringComparer.OrdinalIgnoreCase)
    {
        "და", "რომ", "ანუ", "მაგალითად", "იმიტომ", "რადგან", "ან", "თუ", "ხოლო",
        "თორემ", "ისე", "ერთი", "მოიცა", "ვთქვათ", "ანდა", "ზუსტად"
    };

    public static bool ShouldExtendGeorgianTurnGrace(string? partialText)
    {
        if (string.IsNullOrWhiteSpace(partialText)) return false;
        var trimmed = partialText.TrimEnd();
        if (trimmed.EndsWith("...", StringComparison.Ordinal) || trimmed.EndsWith(','))
            return true;

        var lastSpace = trimmed.LastIndexOfAny([' ', '\t', '\n']);
        var lastToken = (lastSpace >= 0 ? trimmed[(lastSpace + 1)..] : trimmed).Trim(',', '.', '?', '!');
        return GeorgianHesitationConnectors.Contains(lastToken);
    }
}
