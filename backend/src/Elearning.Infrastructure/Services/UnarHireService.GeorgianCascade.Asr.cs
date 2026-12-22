using System.Net.WebSockets;
using System.Text.Json;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

public partial class UnarHireService
{
    private async Task<ClientWebSocket?> ConnectElevenLabsAsrSocketAsync(GeorgianCascadeSessionState state)
    {
        if (string.IsNullOrWhiteSpace(state.ElevenLabsApiKey)) return null;

        var ws = new ClientWebSocket();
        try
        {
            ws.Options.SetRequestHeader("xi-api-key", state.ElevenLabsApiKey);
            // Strict Georgian primary language (without multilang_mode which misclassifies Georgian words as English);
            // English IT terminology is handled cleanly via update_keyterms + multimodal Gemini turn audio.
            var uri = new Uri(
                $"{ElevenLabsRealtimeAsrEndpoint}?model_id={Uri.EscapeDataString(state.ElevenLabsAsrModel)}&audio_format=pcm_16000&commit_strategy=vad&vad_silence_threshold_secs=2.2&language_code=ka");
            await ws.ConnectAsync(uri, state.LifetimeCts.Token);

            var buf = new byte[16 * 1024];
            using var setupCts = CancellationTokenSource.CreateLinkedTokenSource(state.LifetimeCts.Token);
            setupCts.CancelAfter(TimeSpan.FromSeconds(10));

            while (!setupCts.IsCancellationRequested)
            {
                var raw = await ReceiveTextMessageAsync(ws, buf, setupCts.Token);
                if (raw == null) break;

                using var doc = JsonDocument.Parse(raw);
                var msgType = doc.RootElement.TryGetProperty("message_type", out var mtEl)
                    ? mtEl.GetString()
                    : null;

                if (msgType == "session_started")
                {
                    if (state.ElevenLabsAsrModel.Contains("v3", StringComparison.OrdinalIgnoreCase))
                    {
                        var mergedKeyterms = state.Init.CustomVocabulary
                            .Concat(DefaultTechnicalKeyterms)
                            .Where(k => !string.IsNullOrWhiteSpace(k))
                            .Distinct(StringComparer.OrdinalIgnoreCase)
                            .Take(100)
                            .ToArray();
                        if (mergedKeyterms.Length > 0)
                        {
                            try
                            {
                                await SendJsonAsync(ws, new
                                {
                                    message_type = "update_keyterms",
                                    keyterms = mergedKeyterms
                                }, setupCts.Token);
                            }
                            catch { }
                        }
                    }

                    lock (state.AsrSocketSync)
                    {
                        state.AsrSocket = ws;
                        state.ActiveAsrIsElevenLabs = true;
                    }
                    _logger.LogInformation("UnarHire Georgian ASR connected via ElevenLabs ({Model}) for interview {InterviewId}", state.ElevenLabsAsrModel, state.InterviewId);
                    return ws;
                }

                if (msgType is "auth_error" or "quota_exceeded" or "error")
                {
                    var errMsg = doc.RootElement.TryGetProperty("error", out var errEl) ? errEl.GetString() : raw;
                    _logger.LogWarning("ElevenLabs Scribe ASR rejected session ({MsgType}: {Error}) for interview {InterviewId}; falling back to Gemini ASR", msgType, errMsg, state.InterviewId);
                    break;
                }
            }
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex, "ElevenLabs Scribe ASR connection failed for interview {InterviewId}; falling back to Gemini ASR", state.InterviewId);
        }

        try { ws.Dispose(); } catch { }
        return null;
    }

    private async Task<ClientWebSocket?> ConnectGeminiAsrSocketAsync(GeorgianCascadeSessionState state)
    {
        var ws = new ClientWebSocket();
        var uri = new Uri($"{GeminiBidiEndpoint}?key={Uri.EscapeDataString(state.ApiKey)}");
        await ws.ConnectAsync(uri, state.LifetimeCts.Token);

        // Important: use mode="verbatim" with ka-GE ONLY.
        // Combined ["ka-GE", "en-US"] or mode="smart" can transliterate Georgian into Latin on finalize.
        var setupPayload = new
        {
            setup = new
            {
                model = GeminiAsrLiveModel,
                generationConfig = new
                {
                    responseModalities = new[] { "TEXT" }
                },
                inputAudioTranscription = state.Init.CustomVocabulary.Count > 0
                    ? (object)new
                    {
                        mode = "verbatim",
                        languageCodes = new[] { "ka-GE" },
                        customVocabulary = state.Init.CustomVocabulary
                    }
                    : new
                    {
                        mode = "verbatim",
                        languageCodes = new[] { "ka-GE" }
                    }
            }
        };

        await SendJsonAsync(ws, setupPayload, state.LifetimeCts.Token);

        var buf = new byte[16 * 1024];
        using var setupCts = CancellationTokenSource.CreateLinkedTokenSource(state.LifetimeCts.Token);
        setupCts.CancelAfter(TimeSpan.FromSeconds(10));

        while (!setupCts.IsCancellationRequested)
        {
            var raw = await ReceiveTextMessageAsync(ws, buf, setupCts.Token);
            if (raw == null) return null;
            JsonDocument doc;
            try
            {
                doc = JsonDocument.Parse(raw);
            }
            catch (JsonException ex)
            {
                _logger.LogWarning(ex, "Ignoring malformed Gemini ASR setup frame for interview {InterviewId}", state.InterviewId);
                continue;
            }
            using (doc)
            if (doc.RootElement.TryGetProperty("setupComplete", out _))
            {
                lock (state.AsrSocketSync)
                {
                    state.AsrSocket = ws;
                    state.ActiveAsrIsElevenLabs = false;
                }
                _logger.LogInformation("UnarHire Georgian ASR connected via Gemini ({Model}) for interview {InterviewId}", GeminiAsrLiveModel, state.InterviewId);
                return ws;
            }
        }

        return null;
    }

    private async Task<ClientWebSocket?> ConnectAsrSocketAsync(GeorgianCascadeSessionState state)
    {
        if (state.PreferElevenLabs)
        {
            var elWs = await ConnectElevenLabsAsrSocketAsync(state);
            if (elWs != null) return elWs;
            state.PreferElevenLabs = false;
        }

        return await ConnectGeminiAsrSocketAsync(state);
    }

    private async Task RunGeorgianAsrReaderLoopAsync(GeorgianCascadeSessionState state)
    {
        var buffer = new byte[64 * 1024];
        while (!state.LifetimeCts.IsCancellationRequested)
        {
            ClientWebSocket? sock;
            lock (state.AsrSocketSync) sock = state.AsrSocket;

            if (sock == null || sock.State != WebSocketState.Open)
            {
                try
                {
                    sock = await ConnectAsrSocketAsync(state);
                }
                catch (OperationCanceledException)
                {
                    break;
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "ASR reconnect failed for interview {InterviewId}", state.InterviewId);
                    await Task.Delay(750, state.LifetimeCts.Token);
                    continue;
                }
                if (sock == null) break;
            }

            string? rawJson;
            try
            {
                rawJson = await ReceiveTextMessageAsync(sock, buffer, state.LifetimeCts.Token);
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogDebug(ex, "ASR receive interrupted for interview {InterviewId}, will reconnect", state.InterviewId);
                lock (state.AsrSocketSync)
                {
                    try { sock.Dispose(); } catch { }
                    if (ReferenceEquals(state.AsrSocket, sock)) state.AsrSocket = null;
                }
                continue;
            }

            if (rawJson == null)
            {
                lock (state.AsrSocketSync)
                {
                    try { sock.Dispose(); } catch { }
                    if (ReferenceEquals(state.AsrSocket, sock)) state.AsrSocket = null;
                }
                continue;
            }

            JsonDocument doc;
            try
            {
                doc = JsonDocument.Parse(rawJson);
            }
            catch (JsonException ex)
            {
                _logger.LogWarning(ex, "Ignoring malformed ASR WebSocket frame for interview {InterviewId}", state.InterviewId);
                continue;
            }

            using (doc)
            {
                var root = doc.RootElement;

                if (root.TryGetProperty("message_type", out var elMsgTypeEl))
                {
                    await HandleElevenLabsAsrMessageAsync(state, sock, elMsgTypeEl.GetString(), root, rawJson);
                    continue;
                }

                HandleGeminiAsrVoiceActivity(state, root);
                await HandleGeminiAsrServerContentAsync(state, root);
            }
        }
    }

    private async Task HandleElevenLabsAsrMessageAsync(
        GeorgianCascadeSessionState state,
        ClientWebSocket sock,
        string? elMsgType,
        JsonElement root,
        string rawJson)
    {
        if (elMsgType == "partial_transcript" &&
            root.TryGetProperty("text", out var elPartialEl))
        {
            if (DateTime.UtcNow.Ticks < Interlocked.Read(ref state.AiPlaybackEndsAtTicks))
                return;

            var interim = elPartialEl.GetString()?.Trim();
            if (!string.IsNullOrEmpty(interim))
            {
                lock (state.AsrBufferLock)
                {
                    state.LatestInterimText = interim;
                    state.HasUncommittedInterim = true;
                }
                Interlocked.Exchange(ref state.CandidateSpokeInTurn, 1);
                Interlocked.Exchange(ref state.LastCandidateActivityTicks, DateTime.UtcNow.Ticks);
                await SafeSendClientAsync(state, new
                {
                    type = "interim_transcript",
                    speaker = "candidate",
                    text = interim
                });
            }
        }
        else if ((elMsgType == "committed_transcript" || elMsgType == "committed_transcript_with_timestamps") &&
                 root.TryGetProperty("text", out var elFinalEl))
        {
            Interlocked.Exchange(ref state.UncommittedAudioMs, 0);
            var finalSeg = elFinalEl.GetString()?.Trim();
            if (!string.IsNullOrEmpty(finalSeg))
            {
                lock (state.AsrBufferLock)
                {
                    var existing = state.TurnFinalBuffer.ToString();
                    if (!existing.EndsWith(finalSeg, StringComparison.Ordinal))
                    {
                        if (state.TurnFinalBuffer.Length > 0) state.TurnFinalBuffer.Append(' ');
                        state.TurnFinalBuffer.Append(finalSeg);
                    }
                    state.LatestInterimText = string.Empty;
                    state.HasUncommittedInterim = false;
                    state.AsrGenDoneTcs?.TrySetResult(true);
                }
                Interlocked.Exchange(ref state.CandidateSpokeInTurn, 1);
                Interlocked.Exchange(ref state.LastCandidateActivityTicks, DateTime.UtcNow.Ticks);
            }
            else
            {
                lock (state.AsrBufferLock)
                {
                    state.LatestInterimText = string.Empty;
                    state.HasUncommittedInterim = false;
                    state.AsrGenDoneTcs?.TrySetResult(true);
                }
            }
        }
        else if (elMsgType is "commit_throttled" or "input_error")
        {
            var errText = root.TryGetProperty("error", out var elErr) ? elErr.GetString() : rawJson;
            _logger.LogDebug("ElevenLabs Scribe ASR notice ({MsgType}: {Error}) for interview {InterviewId}", elMsgType, errText, state.InterviewId);
            lock (state.AsrBufferLock) state.AsrGenDoneTcs?.TrySetResult(true);
        }
        else if (elMsgType is "auth_error" or "quota_exceeded" or "error")
        {
            var errText = root.TryGetProperty("error", out var elErr) ? elErr.GetString() : rawJson;
            _logger.LogWarning("ElevenLabs Scribe ASR runtime error ({MsgType}: {Error}) for interview {InterviewId}; switching to Gemini ASR", elMsgType, errText, state.InterviewId);
            if (elMsgType is "auth_error" or "quota_exceeded")
            {
                state.PreferElevenLabs = false;
            }
            lock (state.AsrSocketSync)
            {
                try { sock.Dispose(); } catch { }
                if (ReferenceEquals(state.AsrSocket, sock)) state.AsrSocket = null;
                state.ActiveAsrIsElevenLabs = false;
            }
        }
    }

    private static void HandleGeminiAsrVoiceActivity(GeorgianCascadeSessionState state, JsonElement root)
    {
        if (root.TryGetProperty("voiceActivity", out var va) &&
            va.TryGetProperty("type", out var vaTypeEl))
        {
            var vaType = vaTypeEl.GetString();
            if (vaType == "ACTIVITY_START" && Volatile.Read(ref state.IsAiTurnBusy) == 0)
            {
                Interlocked.Exchange(ref state.CandidateSpokeInTurn, 1);
                Interlocked.Exchange(ref state.LastCandidateActivityTicks, DateTime.UtcNow.Ticks);
                Interlocked.Exchange(ref state.ActivityEndTicks, 0);
            }
            else if (vaType == "ACTIVITY_END" && Volatile.Read(ref state.CandidateSpokeInTurn) == 1)
            {
                Interlocked.Exchange(ref state.ActivityEndTicks, DateTime.UtcNow.Ticks);
            }
        }
    }

    private static async Task HandleGeminiAsrServerContentAsync(GeorgianCascadeSessionState state, JsonElement root)
    {
        if (!root.TryGetProperty("serverContent", out var sc))
            return;

        if (sc.TryGetProperty("interimInputTranscription", out var interimEl) &&
            interimEl.TryGetProperty("text", out var interimTextEl))
        {
            var interim = interimTextEl.GetString()?.Trim();
            if (!string.IsNullOrEmpty(interim))
            {
                lock (state.AsrBufferLock) state.LatestInterimText = interim;
                Interlocked.Exchange(ref state.CandidateSpokeInTurn, 1);
                Interlocked.Exchange(ref state.LastCandidateActivityTicks, DateTime.UtcNow.Ticks);
                await SafeSendClientAsync(state, new
                {
                    type = "interim_transcript",
                    speaker = "candidate",
                    text = interim
                });
            }
        }

        if (sc.TryGetProperty("inputTranscription", out var finalEl) &&
            finalEl.TryGetProperty("text", out var finalTextEl))
        {
            var finalSeg = finalTextEl.GetString()?.Trim();
            if (!string.IsNullOrEmpty(finalSeg))
            {
                lock (state.AsrBufferLock)
                {
                    var existing = state.TurnFinalBuffer.ToString();
                    if (!existing.EndsWith(finalSeg, StringComparison.Ordinal))
                    {
                        if (state.TurnFinalBuffer.Length > 0) state.TurnFinalBuffer.Append(' ');
                        state.TurnFinalBuffer.Append(finalSeg);
                    }
                }
                Interlocked.Exchange(ref state.CandidateSpokeInTurn, 1);
                Interlocked.Exchange(ref state.LastCandidateActivityTicks, DateTime.UtcNow.Ticks);
            }
        }

        if (sc.TryGetProperty("generationComplete", out var genDoneEl) &&
            genDoneEl.ValueKind == JsonValueKind.True)
        {
            lock (state.AsrBufferLock)
            {
                state.AsrGenDoneTcs?.TrySetResult(true);
            }
        }
    }
}
