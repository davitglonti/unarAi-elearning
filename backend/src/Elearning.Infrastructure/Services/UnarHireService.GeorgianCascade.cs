using System.Net.Http.Json;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

public partial class UnarHireService
{
    private const string GeorgianVoiceSettingKey = "UnarHireGeorgianVoiceId";
    private const string GeorgianVoiceCacheKey = "unarhire:voice:ka:prompted:v1";
    private const string GeminiAsrLiveModel = "models/gemini-3.5-transcribe-live";
    private const string ElevenLabsRealtimeAsrEndpoint = "wss://api.elevenlabs.io/v1/speech-to-text/realtime";
    private const string DefaultElevenLabsAsrModel = "scribe_v3_live";

    private static readonly string[] CascadeBrainModels =
    [
        "gemini-3.5-flash-lite",
        "gemini-3.6-flash",
        "gemini-3.8-flash"
    ];

    private static readonly string[] CascadeTtsModels =
    [
        "gemini-3.8-flash-tts",
        "gemini-3.8-flash-lite-tts"
    ];

    private static readonly string[] GeorgianPrebuiltFallbackVoices =
    [
        "Sulafat",
        "Aoede"
    ];

    public sealed record CascadeBrainTurn(string Reply, string Stage, bool ShouldComplete, string? CorrectedCandidateText = null);

    private static readonly string[] DefaultTechnicalKeyterms =
    [
        "HTML", "CSS", "JavaScript", "TypeScript", "React", "C#", ".NET", "SQL", "PostgreSQL",
        "API", "REST", "JSON", "HTTP", "Docker", "Git", "Figma", "UI", "UX",
        "h1", "h2", "h3", "h6", "body", "div", "span", "form", "input", "label", "button",
        "async", "await", "useState", "useEffect", "props", "state", "DOM", "JWT", "CORS"
    ];

    private sealed class CascadeHistoryEntry
    {
        public string Role { get; set; } = "user";
        public string Text { get; set; } = string.Empty;
    }

    private async Task HandleGeorgianCascadeWebSocketAsync(
        Guid interviewId,
        UnarHireLiveSessionInit init,
        UnarHireInterview interview,
        string apiKey,
        DateTime startedAt,
        WebSocket clientSocket,
        SemaphoreSlim sessionLock,
        CancellationToken cancellationToken)
    {
        var transcriptTurns = new List<UnarHireTranscriptTurnDto>();
        var transcriptSync = new object();

        void AddFinalTranscriptTurn(string speaker, string? text)
        {
            var cleaned = NormalizeSpokenGeorgianText(text);
            if (string.IsNullOrWhiteSpace(cleaned)) return;
            lock (transcriptSync)
            {
                transcriptTurns.Add(new UnarHireTranscriptTurnDto
                {
                    Speaker = speaker,
                    Text = cleaned
                });
            }
        }

        using var lifetimeCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        lifetimeCts.CancelAfter(TimeSpan.FromSeconds(MaxInterviewSeconds + 20));

        var sendLock = new SemaphoreSlim(1, 1);
        async Task SafeSendClientAsync(object envelope)
        {
            if (clientSocket.State != WebSocketState.Open) return;
            try
            {
                await sendLock.WaitAsync(lifetimeCts.Token);
                try
                {
                    if (clientSocket.State == WebSocketState.Open)
                        await SendJsonAsync(clientSocket, envelope, lifetimeCts.Token);
                }
                finally
                {
                    sendLock.Release();
                }
            }
            catch (OperationCanceledException) { }
            catch { }
        }

        var asrSendLock = new SemaphoreSlim(1, 1);
        var asrBufferLock = new object();
        var turnFinalBuffer = new StringBuilder();
        var latestInterimText = string.Empty;
        TaskCompletionSource<bool>? asrGenDoneTcs = null;

        ClientWebSocket? asrSocket = null;
        var asrSocketSync = new object();
        var elevenLabsApiKey = _configuration["ElevenLabs:ApiKey"]?.Trim();
        var elevenLabsAsrModel = _configuration["ElevenLabs:AsrModel"]?.Trim();
        if (string.IsNullOrWhiteSpace(elevenLabsAsrModel))
        {
            elevenLabsAsrModel = DefaultElevenLabsAsrModel;
        }
        var preferElevenLabs = !string.IsNullOrWhiteSpace(elevenLabsApiKey);
        var activeAsrIsElevenLabs = false;

        async Task SafeSendAsrAsync(object payloadObj)
        {
            ClientWebSocket? sock;
            lock (asrSocketSync) sock = asrSocket;
            if (sock == null || sock.State != WebSocketState.Open) return;

            try
            {
                await asrSendLock.WaitAsync(lifetimeCts.Token);
                try
                {
                    if (sock.State == WebSocketState.Open)
                        await SendJsonAsync(sock, payloadObj, lifetimeCts.Token);
                }
                finally
                {
                    asrSendLock.Release();
                }
            }
            catch (OperationCanceledException) { }
            catch { }
        }

        async Task<ClientWebSocket?> ConnectElevenLabsAsrSocketAsync()
        {
            if (string.IsNullOrWhiteSpace(elevenLabsApiKey)) return null;

            var ws = new ClientWebSocket();
            try
            {
                ws.Options.SetRequestHeader("xi-api-key", elevenLabsApiKey);
                var uri = new Uri(
                    $"{ElevenLabsRealtimeAsrEndpoint}?model_id={Uri.EscapeDataString(elevenLabsAsrModel)}&audio_format=pcm_16000&commit_strategy=vad&vad_silence_threshold_secs=1.5&language_code=ka&no_verbatim=true&filter_background_audio=true");
                await ws.ConnectAsync(uri, lifetimeCts.Token);

                var buf = new byte[16 * 1024];
                using var setupCts = CancellationTokenSource.CreateLinkedTokenSource(lifetimeCts.Token);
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
                        if (elevenLabsAsrModel.Contains("v3", StringComparison.OrdinalIgnoreCase))
                        {
                            var mergedKeyterms = init.CustomVocabulary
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

                        lock (asrSocketSync)
                        {
                            asrSocket = ws;
                            activeAsrIsElevenLabs = true;
                        }
                        _logger.LogInformation("UnarHire Georgian ASR connected via ElevenLabs ({Model}) for interview {InterviewId}", elevenLabsAsrModel, interviewId);
                        return ws;
                    }

                    if (msgType is "auth_error" or "quota_exceeded" or "error")
                    {
                        var errMsg = doc.RootElement.TryGetProperty("error", out var errEl) ? errEl.GetString() : raw;
                        _logger.LogWarning("ElevenLabs Scribe ASR rejected session ({MsgType}: {Error}) for interview {InterviewId}; falling back to Gemini ASR", msgType, errMsg, interviewId);
                        break;
                    }
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogWarning(ex, "ElevenLabs Scribe ASR connection failed for interview {InterviewId}; falling back to Gemini ASR", interviewId);
            }

            try { ws.Dispose(); } catch { }
            return null;
        }

        async Task<ClientWebSocket?> ConnectGeminiAsrSocketAsync()
        {
            var ws = new ClientWebSocket();
            var uri = new Uri($"{GeminiBidiEndpoint}?key={Uri.EscapeDataString(apiKey)}");
            await ws.ConnectAsync(uri, lifetimeCts.Token);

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
                    inputAudioTranscription = init.CustomVocabulary.Count > 0
                        ? (object)new
                        {
                            mode = "verbatim",
                            languageCodes = new[] { "ka-GE" },
                            customVocabulary = init.CustomVocabulary
                        }
                        : new
                        {
                            mode = "verbatim",
                            languageCodes = new[] { "ka-GE" }
                        }
                }
            };

            await SendJsonAsync(ws, setupPayload, lifetimeCts.Token);

            var buf = new byte[16 * 1024];
            using var setupCts = CancellationTokenSource.CreateLinkedTokenSource(lifetimeCts.Token);
            setupCts.CancelAfter(TimeSpan.FromSeconds(10));

            while (!setupCts.IsCancellationRequested)
            {
                var raw = await ReceiveTextMessageAsync(ws, buf, setupCts.Token);
                if (raw == null) return null;
                using var doc = JsonDocument.Parse(raw);
                if (doc.RootElement.TryGetProperty("setupComplete", out _))
                {
                    lock (asrSocketSync)
                    {
                        asrSocket = ws;
                        activeAsrIsElevenLabs = false;
                    }
                    _logger.LogInformation("UnarHire Georgian ASR connected via Gemini ({Model}) for interview {InterviewId}", GeminiAsrLiveModel, interviewId);
                    return ws;
                }
            }

            return null;
        }

        async Task<ClientWebSocket?> ConnectAsrSocketAsync()
        {
            if (preferElevenLabs)
            {
                var elWs = await ConnectElevenLabsAsrSocketAsync();
                if (elWs != null) return elWs;
                preferElevenLabs = false;
            }

            return await ConnectGeminiAsrSocketAsync();
        }

        var completeToolInvoked = false;
        var tabSwitchCount = 0;
        var longPauseCount = 0;

        var isAiTurnBusy = 1; // 1 while opening greeting is preparing/playing
        var candidateSpokeInTurn = 0;
        var forceEndTurnRequested = 0;
        var nudged11s = 0;
        var skipped25s = 0;
        var candidateTurnCount = 0;

        var lastCandidateActivityTicks = DateTime.UtcNow.Ticks;
        var activityEndTicks = 0L;
        var aiPlaybackEndsAtTicks = DateTime.UtcNow.Ticks;
        var waitingStartTicks = DateTime.UtcNow.Ticks;

        CancellationTokenSource? currentTtsCts = null;
        var ttsCtsSync = new object();

        var brainHistory = new List<CascadeHistoryEntry>();
        var currentVoiceId = await EnsureGeorgianVoiceIdAsync(apiKey, lifetimeCts.Token);

        try
        {
            // Connect Georgian live ASR and pre-generate Turn 1 opener text in parallel for zero dead air
            var asrConnectTask = ConnectAsrSocketAsync();
            var openerBrainTask = GenerateCascadeBrainTurnAsync(
                apiKey,
                init.SystemPrompt,
                brainHistory,
                "[სისტემა: ცოცხალი გასაუბრება დაიწყო. თბილად, ცოცხალ სასაუბრო ქართულში 1-2 მოკლე წინადადებით მიესალმე კანდიდატს, მოკლედ უთხარი პრაქტიკული გასაუბრების ფორმატი და სთხოვე გაგაცნოს თავისი თავი და გამოცდილება — ჰქონია თუ არა მუშაობის პრაქტიკა ამ სფეროში. ტექნიკურ კითხვებზე ჯერ ნუ გადახვალ.]",
                lifetimeCts.Token);

            await Task.WhenAll(asrConnectTask, openerBrainTask);
            var activeAsr = await asrConnectTask;
            if (activeAsr == null)
            {
                await SafeSendClientAsync(new { type = "error", message = "ქართული ხმოვანი ამოცნობის სერვერთან კავშირი ვერ შედგა." });
                return;
            }

            await SafeSendClientAsync(new { type = "ready" });

            async Task SpeakInterviewerTurnAsync(CascadeBrainTurn turn, CancellationToken turnToken)
            {
                AddFinalTranscriptTurn("interviewer", turn.Reply);
                await SafeSendClientAsync(new
                {
                    type = "transcript",
                    speaker = "interviewer",
                    text = turn.Reply,
                    isFinalTurn = true
                });

                if (turn.ShouldComplete)
                {
                    completeToolInvoked = true;
                }

                CancellationTokenSource linkedTtsCts;
                lock (ttsCtsSync)
                {
                    currentTtsCts?.Cancel();
                    currentTtsCts?.Dispose();
                    currentTtsCts = CancellationTokenSource.CreateLinkedTokenSource(turnToken);
                    linkedTtsCts = currentTtsCts;
                }

                var ttsStyle = ResolveTtsStyleForStage(turn.Stage);
                var (pcmBytesSent, usedVoiceId) = await StreamGeorgianTtsAudioAsync(
                    apiKey,
                    currentVoiceId,
                    turn.Reply,
                    ttsStyle,
                    chunk => SafeSendClientAsync(new { type = "audio", data = chunk }),
                    linkedTtsCts.Token);

                currentVoiceId = usedVoiceId;

                var estimatedPlaybackMs = pcmBytesSent > 0
                    ? Math.Clamp((pcmBytesSent / 48000.0) * 1000.0, 400.0, 28000.0)
                    : 600.0;

                if (linkedTtsCts.IsCancellationRequested)
                {
                    Interlocked.Exchange(ref aiPlaybackEndsAtTicks, DateTime.UtcNow.Ticks);
                }
                else
                {
                    var endTicks = DateTime.UtcNow.AddMilliseconds(estimatedPlaybackMs + 350).Ticks;
                    Interlocked.Exchange(ref aiPlaybackEndsAtTicks, endTicks);
                    Interlocked.Exchange(ref waitingStartTicks, endTicks);
                    await SafeSendClientAsync(new
                    {
                        type = "turnComplete",
                        audioDurationMs = Math.Round(estimatedPlaybackMs)
                    });
                }

                if (turn.ShouldComplete && !turnToken.IsCancellationRequested)
                {
                    var waitBeforeCloseMs = linkedTtsCts.IsCancellationRequested
                        ? 500
                        : (int)Math.Clamp(estimatedPlaybackMs + 1100, 1200, 29000);
                    await Task.Delay(waitBeforeCloseMs, turnToken);
                    await SafeSendClientAsync(new { type = "interview_ready_to_score", interviewId });
                    lifetimeCts.Cancel();
                }
            }

            // Deliver Turn 1 Opener right away while Pump 1 starts listening
            var openerResult = await openerBrainTask;
            if (openerResult == null || string.IsNullOrWhiteSpace(openerResult.Reply))
            {
                openerResult = new CascadeBrainTurn(
                    "გამარჯობა, სასიამოვნოა შენი გაცნობა. ეს იქნება მოკლე პრაქტიკული გასაუბრება შენს გამოცდილებასა და კურსის თემებზე; მოდი, ჯერ გაგვეცანი და მითხარი, თუ გაქვს მუშაობის ან პრაქტიკული გამოცდილება ამ სფეროში?",
                    "intro",
                    false);
            }

            brainHistory.Add(new CascadeHistoryEntry { Role = "model", Text = openerResult.Reply });

            // Pump 1: Gemini Live Transcribe -> Server Turn Accumulator (auto-reconnects if socket closes early)
            var asrReaderTask = Task.Run(async () =>
            {
                var buffer = new byte[64 * 1024];
                while (!lifetimeCts.IsCancellationRequested)
                {
                    ClientWebSocket? sock;
                    lock (asrSocketSync) sock = asrSocket;

                    if (sock == null || sock.State != WebSocketState.Open)
                    {
                        try
                        {
                            sock = await ConnectAsrSocketAsync();
                        }
                        catch (OperationCanceledException)
                        {
                            break;
                        }
                        catch (Exception ex)
                        {
                            _logger.LogWarning(ex, "ASR reconnect failed for interview {InterviewId}", interviewId);
                            await Task.Delay(750, lifetimeCts.Token);
                            continue;
                        }
                        if (sock == null) break;
                    }

                    string? rawJson;
                    try
                    {
                        rawJson = await ReceiveTextMessageAsync(sock, buffer, lifetimeCts.Token);
                    }
                    catch (OperationCanceledException)
                    {
                        break;
                    }
                    catch (Exception ex)
                    {
                        _logger.LogDebug(ex, "ASR receive interrupted for interview {InterviewId}, will reconnect", interviewId);
                        lock (asrSocketSync)
                        {
                            try { sock.Dispose(); } catch { }
                            if (ReferenceEquals(asrSocket, sock)) asrSocket = null;
                        }
                        continue;
                    }

                    if (rawJson == null)
                    {
                        lock (asrSocketSync)
                        {
                            try { sock.Dispose(); } catch { }
                            if (ReferenceEquals(asrSocket, sock)) asrSocket = null;
                        }
                        continue;
                    }

                    using var doc = JsonDocument.Parse(rawJson);
                    var root = doc.RootElement;

                    if (root.TryGetProperty("message_type", out var elMsgTypeEl))
                    {
                        var elMsgType = elMsgTypeEl.GetString();
                        if (elMsgType == "partial_transcript" &&
                            root.TryGetProperty("text", out var elPartialEl))
                        {
                            var interim = elPartialEl.GetString()?.Trim();
                            if (!string.IsNullOrEmpty(interim))
                            {
                                lock (asrBufferLock) latestInterimText = interim;
                                Interlocked.Exchange(ref candidateSpokeInTurn, 1);
                                Interlocked.Exchange(ref lastCandidateActivityTicks, DateTime.UtcNow.Ticks);
                                await SafeSendClientAsync(new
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
                            var finalSeg = elFinalEl.GetString()?.Trim();
                            if (!string.IsNullOrEmpty(finalSeg))
                            {
                                lock (asrBufferLock)
                                {
                                    var existing = turnFinalBuffer.ToString();
                                    if (!existing.EndsWith(finalSeg, StringComparison.Ordinal))
                                    {
                                        if (turnFinalBuffer.Length > 0) turnFinalBuffer.Append(' ');
                                        turnFinalBuffer.Append(finalSeg);
                                    }
                                    asrGenDoneTcs?.TrySetResult(true);
                                }
                                Interlocked.Exchange(ref candidateSpokeInTurn, 1);
                                Interlocked.Exchange(ref lastCandidateActivityTicks, DateTime.UtcNow.Ticks);
                            }
                            else
                            {
                                lock (asrBufferLock) asrGenDoneTcs?.TrySetResult(true);
                            }
                        }
                        else if (elMsgType is "auth_error" or "quota_exceeded" or "error")
                        {
                            var errText = root.TryGetProperty("error", out var elErr) ? elErr.GetString() : rawJson;
                            _logger.LogWarning("ElevenLabs Scribe ASR runtime error ({MsgType}: {Error}) for interview {InterviewId}; switching to Gemini ASR", elMsgType, errText, interviewId);
                            if (elMsgType is "auth_error" or "quota_exceeded")
                            {
                                preferElevenLabs = false;
                            }
                            lock (asrSocketSync)
                            {
                                try { sock.Dispose(); } catch { }
                                if (ReferenceEquals(asrSocket, sock)) asrSocket = null;
                                activeAsrIsElevenLabs = false;
                            }
                        }

                        continue;
                    }

                    if (root.TryGetProperty("voiceActivity", out var va) &&
                        va.TryGetProperty("type", out var vaTypeEl))
                    {
                        var vaType = vaTypeEl.GetString();
                        if (vaType == "ACTIVITY_START" && Volatile.Read(ref isAiTurnBusy) == 0)
                        {
                            Interlocked.Exchange(ref candidateSpokeInTurn, 1);
                            Interlocked.Exchange(ref lastCandidateActivityTicks, DateTime.UtcNow.Ticks);
                            Interlocked.Exchange(ref activityEndTicks, 0);
                        }
                        else if (vaType == "ACTIVITY_END" && Volatile.Read(ref candidateSpokeInTurn) == 1)
                        {
                            Interlocked.Exchange(ref activityEndTicks, DateTime.UtcNow.Ticks);
                        }
                    }

                    if (root.TryGetProperty("serverContent", out var sc))
                    {
                        if (sc.TryGetProperty("interimInputTranscription", out var interimEl) &&
                            interimEl.TryGetProperty("text", out var interimTextEl))
                        {
                            var interim = interimTextEl.GetString()?.Trim();
                            if (!string.IsNullOrEmpty(interim))
                            {
                                lock (asrBufferLock) latestInterimText = interim;
                                Interlocked.Exchange(ref candidateSpokeInTurn, 1);
                                Interlocked.Exchange(ref lastCandidateActivityTicks, DateTime.UtcNow.Ticks);
                                await SafeSendClientAsync(new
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
                                lock (asrBufferLock)
                                {
                                    var existing = turnFinalBuffer.ToString();
                                    if (!existing.EndsWith(finalSeg, StringComparison.Ordinal))
                                    {
                                        if (turnFinalBuffer.Length > 0) turnFinalBuffer.Append(' ');
                                        turnFinalBuffer.Append(finalSeg);
                                    }
                                }
                                Interlocked.Exchange(ref candidateSpokeInTurn, 1);
                                Interlocked.Exchange(ref lastCandidateActivityTicks, DateTime.UtcNow.Ticks);
                            }
                        }

                        if (sc.TryGetProperty("generationComplete", out var genDoneEl) &&
                            genDoneEl.ValueKind == JsonValueKind.True)
                        {
                            lock (asrBufferLock)
                            {
                                asrGenDoneTcs?.TrySetResult(true);
                            }
                        }
                    }
                }
            }, lifetimeCts.Token);

            // Pump 2: Browser Client -> Audio/Control Receiver
            var clientReaderTask = Task.Run(async () =>
            {
                var buffer = new byte[64 * 1024];
                while (clientSocket.State == WebSocketState.Open && !lifetimeCts.IsCancellationRequested)
                {
                    var rawMsg = await ReceiveTextMessageAsync(clientSocket, buffer, lifetimeCts.Token);
                    if (rawMsg == null) break;

                    using var doc = JsonDocument.Parse(rawMsg);
                    var msgType = doc.RootElement.TryGetProperty("type", out var tEl) ? tEl.GetString() : null;

                    if (msgType == "audio" && doc.RootElement.TryGetProperty("data", out var dataEl))
                    {
                        var b64 = dataEl.GetString();
                        if (string.IsNullOrEmpty(b64)) continue;

                        // Echo protection: do not forward mic frames while AI thinks or speaker audio is actively playing
                        var nowTicks = DateTime.UtcNow.Ticks;
                        if (Volatile.Read(ref isAiTurnBusy) == 1 || nowTicks < Interlocked.Read(ref aiPlaybackEndsAtTicks))
                            continue;

                        if (HasAudiblePcmActivity(b64))
                        {
                            Interlocked.Exchange(ref candidateSpokeInTurn, 1);
                            Interlocked.Exchange(ref lastCandidateActivityTicks, nowTicks);
                            Interlocked.Exchange(ref activityEndTicks, 0);
                        }

                        bool useElevenLabsFrame;
                        lock (asrSocketSync) useElevenLabsFrame = activeAsrIsElevenLabs;

                        if (useElevenLabsFrame)
                        {
                            await SafeSendAsrAsync(new
                            {
                                message_type = "input_audio_chunk",
                                audio_base_64 = b64,
                                commit = false,
                                sample_rate = 16000
                            });
                        }
                        else
                        {
                            await SafeSendAsrAsync(new
                            {
                                realtimeInput = new
                                {
                                    audio = new { data = b64, mimeType = "audio/pcm;rate=16000" }
                                }
                            });
                        }
                    }
                    else if (msgType == "ai_playback_ended")
                    {
                        var nextAllowedTicks = DateTime.UtcNow.AddMilliseconds(50).Ticks;
                        Interlocked.Exchange(ref aiPlaybackEndsAtTicks, nextAllowedTicks);
                        Interlocked.Exchange(ref waitingStartTicks, nextAllowedTicks);
                    }
                    else if (msgType == "interrupt")
                    {
                        lock (ttsCtsSync)
                        {
                            currentTtsCts?.Cancel();
                        }
                        Interlocked.Exchange(ref aiPlaybackEndsAtTicks, DateTime.UtcNow.Ticks);
                        Interlocked.Exchange(ref isAiTurnBusy, 0);
                        Interlocked.Exchange(ref waitingStartTicks, DateTime.UtcNow.Ticks);
                        await SafeSendClientAsync(new { type = "interrupted" });
                        await SafeSendClientAsync(new { type = "ai_thinking", thinking = false });
                    }
                    else if (msgType == "finish_turn")
                    {
                        if (Volatile.Read(ref candidateSpokeInTurn) == 1)
                        {
                            Interlocked.Exchange(ref forceEndTurnRequested, 1);
                        }
                    }
                    else if (msgType == "audioStreamEnd")
                    {
                        bool useElevenLabsEnd;
                        lock (asrSocketSync) useElevenLabsEnd = activeAsrIsElevenLabs;
                        await SafeSendAsrAsync(useElevenLabsEnd
                            ? (object)new { message_type = "commit" }
                            : new { realtimeInput = new { audioStreamEnd = true } });
                        if (Volatile.Read(ref candidateSpokeInTurn) == 1)
                        {
                            Interlocked.Exchange(ref forceEndTurnRequested, 1);
                        }
                    }
                    else if (msgType == "tab_switch")
                    {
                        Interlocked.Increment(ref tabSwitchCount);
                    }
                    else if (msgType == "end")
                    {
                        await SafeSendClientAsync(new { type = "interview_ready_to_score", interviewId });
                        lifetimeCts.Cancel();
                        break;
                    }
                }
            }, lifetimeCts.Token);

            // Start speaking Turn 1 Opener
            await SpeakInterviewerTurnAsync(openerResult, lifetimeCts.Token);
            Interlocked.Exchange(ref isAiTurnBusy, 0);
            Interlocked.Exchange(ref candidateSpokeInTurn, 0);

            // Pump 3: Turn Finalizer + Anti-Cheat Silence Watchdog (11s nudge -> 25s skip -> 60s inactivity close)
            var coordinatorTask = Task.Run(async () =>
            {
                while (!lifetimeCts.IsCancellationRequested && !completeToolInvoked)
                {
                    await Task.Delay(150, lifetimeCts.Token);

                    if (Volatile.Read(ref isAiTurnBusy) == 1 || completeToolInvoked)
                        continue;

                    var now = DateTime.UtcNow;
                    if (now.Ticks < Interlocked.Read(ref aiPlaybackEndsAtTicks))
                        continue;

                    // Check if candidate finished speaking this turn (fast turnaround on complete phrases,
                    // automatic extra grace when paused mid-thought on Georgian conjunctions/fillers)
                    if (Volatile.Read(ref candidateSpokeInTurn) == 1)
                    {
                        var msSinceActivity = (now - new DateTime(Interlocked.Read(ref lastCandidateActivityTicks), DateTimeKind.Utc)).TotalMilliseconds;
                        var endSignalTicks = Interlocked.Read(ref activityEndTicks);
                        var msSinceVadEnd = endSignalTicks > 0
                            ? (now - new DateTime(endSignalTicks, DateTimeKind.Utc)).TotalMilliseconds
                            : 0;

                        string partialPreview;
                        lock (asrBufferLock)
                        {
                            var finalNow = turnFinalBuffer.ToString();
                            partialPreview = !string.IsNullOrWhiteSpace(finalNow) ? finalNow : latestInterimText;
                        }
                        var midThought = ShouldExtendGeorgianTurnGrace(partialPreview);
                        var rawThresholdMs = midThought ? 2750.0 : 1650.0;
                        var vadThresholdMs = midThought ? 2300.0 : 1150.0;

                        var shouldFinalize =
                            Volatile.Read(ref forceEndTurnRequested) == 1 ||
                            msSinceActivity >= rawThresholdMs ||
                            (endSignalTicks > 0 && msSinceVadEnd >= vadThresholdMs && msSinceActivity >= vadThresholdMs);

                        if (!shouldFinalize)
                            continue;

                        Interlocked.Exchange(ref isAiTurnBusy, 1);
                        await SafeSendClientAsync(new { type = "ai_thinking", thinking = true });

                        Task<bool>? genDoneTask = null;
                        bool useElevenLabsCommit;
                        lock (asrSocketSync) useElevenLabsCommit = activeAsrIsElevenLabs;

                        if (useElevenLabsCommit)
                        {
                            bool alreadyCommitted;
                            lock (asrBufferLock)
                            {
                                alreadyCommitted = turnFinalBuffer.Length > 0;
                                if (!alreadyCommitted)
                                {
                                    asrGenDoneTcs = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                                    genDoneTask = asrGenDoneTcs.Task;
                                }
                            }

                            if (!alreadyCommitted && genDoneTask != null)
                            {
                                await SafeSendAsrAsync(new { message_type = "commit" });
                                await Task.WhenAny(genDoneTask, Task.Delay(750, lifetimeCts.Token));
                            }
                        }
                        else
                        {
                            lock (asrBufferLock)
                            {
                                asrGenDoneTcs = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                                genDoneTask = asrGenDoneTcs.Task;
                            }

                            await SafeSendAsrAsync(new { realtimeInput = new { audioStreamEnd = true } });
                            await Task.WhenAny(genDoneTask, Task.Delay(750, lifetimeCts.Token));
                        }

                        string candidateAnswer;
                        lock (asrBufferLock)
                        {
                            var finalStr = turnFinalBuffer.ToString().Trim();
                            candidateAnswer = !string.IsNullOrWhiteSpace(finalStr)
                                ? finalStr
                                : latestInterimText.Trim();
                            turnFinalBuffer.Clear();
                            latestInterimText = string.Empty;
                            asrGenDoneTcs = null;
                        }

                        Interlocked.Exchange(ref candidateSpokeInTurn, 0);
                        Interlocked.Exchange(ref forceEndTurnRequested, 0);
                        Interlocked.Exchange(ref activityEndTicks, 0);
                        await SafeSendClientAsync(new { type = "clear_interim" });

                        candidateAnswer = NormalizeSpokenGeorgianText(candidateAnswer);
                        if (string.IsNullOrWhiteSpace(candidateAnswer) || candidateAnswer.Length < 2)
                        {
                            Interlocked.Exchange(ref isAiTurnBusy, 0);
                            await SafeSendClientAsync(new { type = "ai_thinking", thinking = false });
                            continue;
                        }

                        AddFinalTranscriptTurn("candidate", candidateAnswer);
                        await SafeSendClientAsync(new
                        {
                            type = "transcript",
                            speaker = "candidate",
                            text = candidateAnswer,
                            isFinalTurn = true
                        });

                        Interlocked.Exchange(ref nudged11s, 0);
                        Interlocked.Exchange(ref skipped25s, 0);
                        candidateTurnCount++;

                        var elapsedSec = Math.Max(0, (int)(DateTime.UtcNow - startedAt).TotalSeconds);
                        var stageHint = ResolveGeorgianStageDirective(candidateTurnCount, elapsedSec);

                        brainHistory.Add(new CascadeHistoryEntry { Role = "user", Text = candidateAnswer });
                        var brainReply = await GenerateCascadeBrainTurnAsync(
                            apiKey,
                            init.SystemPrompt,
                            brainHistory,
                            stageHint,
                            lifetimeCts.Token);

                        if (brainReply != null && !string.IsNullOrWhiteSpace(brainReply.Reply))
                        {
                            var repairedCandidate = NormalizeSpokenGeorgianText(brainReply.CorrectedCandidateText);
                            if (!string.IsNullOrWhiteSpace(repairedCandidate) &&
                                !string.Equals(repairedCandidate, candidateAnswer, StringComparison.Ordinal))
                            {
                                lock (transcriptSync)
                                {
                                    for (var idx = transcriptTurns.Count - 1; idx >= 0; idx--)
                                    {
                                        if (transcriptTurns[idx].Speaker == "candidate")
                                        {
                                            transcriptTurns[idx].Text = repairedCandidate;
                                            break;
                                        }
                                    }
                                }
                                if (brainHistory.Count > 0 && brainHistory[^1].Role == "user")
                                {
                                    brainHistory[^1].Text = repairedCandidate;
                                }
                                await SafeSendClientAsync(new
                                {
                                    type = "transcript_corrected",
                                    speaker = "candidate",
                                    text = repairedCandidate
                                });
                            }

                            brainHistory.Add(new CascadeHistoryEntry { Role = "model", Text = brainReply.Reply });
                            await SpeakInterviewerTurnAsync(brainReply, lifetimeCts.Token);
                        }
                        else
                        {
                            await SafeSendClientAsync(new { type = "ai_thinking", thinking = false });
                        }

                        Interlocked.Exchange(ref isAiTurnBusy, 0);
                        continue;
                    }

                    // Silence watchdog when candidate has not spoken since AI finished speaking
                    var waitTicks = Interlocked.Read(ref waitingStartTicks);
                    var silenceSec = (now - new DateTime(waitTicks, DateTimeKind.Utc)).TotalSeconds;

                    if (silenceSec >= 11 && Interlocked.CompareExchange(ref nudged11s, 1, 0) == 0)
                    {
                        Interlocked.Increment(ref longPauseCount);
                        Interlocked.Exchange(ref isAiTurnBusy, 1);
                        await SafeSendClientAsync(new { type = "silence_nudge", seconds = 11 });
                        await SafeSendClientAsync(new { type = "ai_thinking", thinking = true });

                        var nudgeReply = await GenerateCascadeBrainTurnAsync(
                            apiKey,
                            init.SystemPrompt,
                            brainHistory,
                            "[სისტემა: კანდიდატი 11 წამია დუმს. 1 მოკლე მეგობრული წინადადებით სთხოვე პირველი აზრი თავისი სიტყვებით გაგიზიაროს.]",
                            lifetimeCts.Token);

                        if (nudgeReply != null && !string.IsNullOrWhiteSpace(nudgeReply.Reply))
                        {
                            brainHistory.Add(new CascadeHistoryEntry { Role = "model", Text = nudgeReply.Reply });
                            await SpeakInterviewerTurnAsync(nudgeReply, lifetimeCts.Token);
                        }
                        else
                        {
                            await SafeSendClientAsync(new { type = "ai_thinking", thinking = false });
                        }
                        Interlocked.Exchange(ref isAiTurnBusy, 0);
                    }
                    else if (silenceSec >= 25 && Interlocked.CompareExchange(ref skipped25s, 1, 0) == 0)
                    {
                        Interlocked.Exchange(ref isAiTurnBusy, 1);
                        await SafeSendClientAsync(new { type = "ai_thinking", thinking = true });

                        var elapsedSec = Math.Max(0, (int)(DateTime.UtcNow - startedAt).TotalSeconds);
                        var skipReply = await GenerateCascadeBrainTurnAsync(
                            apiKey,
                            init.SystemPrompt,
                            brainHistory,
                            $"[სისტემა: 25 წამი გავიდა პასუხის გარეშე (გასული დრო {elapsedSec}წმ). აღარ დაელოდო — ნეიტრალურად გადადი შემდეგ საკითხზე და დასვი მოკლე პრაქტიკული კითხვა.]",
                            lifetimeCts.Token);

                        if (skipReply != null && !string.IsNullOrWhiteSpace(skipReply.Reply))
                        {
                            brainHistory.Add(new CascadeHistoryEntry { Role = "model", Text = skipReply.Reply });
                            await SpeakInterviewerTurnAsync(skipReply, lifetimeCts.Token);
                        }
                        else
                        {
                            await SafeSendClientAsync(new { type = "ai_thinking", thinking = false });
                        }
                        Interlocked.Exchange(ref isAiTurnBusy, 0);
                    }
                    else if (silenceSec >= 60)
                    {
                        await SafeSendClientAsync(new { type = "interview_ready_to_score", interviewId, reason = "inactivity" });
                        lifetimeCts.Cancel();
                        break;
                    }
                }
            }, lifetimeCts.Token);

            await Task.WhenAny(asrReaderTask, clientReaderTask, coordinatorTask);
        }
        catch (OperationCanceledException)
        {
            // Normal call termination
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "UnarHire Georgian cascade error for interview {InterviewId}", interviewId);
        }
        finally
        {
            try { lifetimeCts.Cancel(); } catch { }

            lock (ttsCtsSync)
            {
                try { currentTtsCts?.Cancel(); } catch { }
                try { currentTtsCts?.Dispose(); } catch { }
            }

            lock (asrSocketSync)
            {
                if (asrSocket != null)
                {
                    try { asrSocket.Dispose(); } catch { }
                }
            }

            // Flush any trailing spoken text captured right before disconnect
            string trailingCandidate;
            lock (asrBufferLock)
            {
                var f = turnFinalBuffer.ToString().Trim();
                trailingCandidate = !string.IsNullOrWhiteSpace(f) ? f : latestInterimText.Trim();
            }
            if (!string.IsNullOrWhiteSpace(trailingCandidate) && trailingCandidate.Length >= 2)
            {
                AddFinalTranscriptTurn("candidate", trailingCandidate);
            }

            var endedAt = DateTime.UtcNow;
            var durationSec = Math.Max(0, (int)Math.Round((endedAt - startedAt).TotalSeconds));
            List<UnarHireTranscriptTurnDto> snapshot;
            lock (transcriptSync)
            {
                snapshot = transcriptTurns.ToList();
            }

            var candidateWords = CountWords(
                string.Join(" ", snapshot.Where(t => t.Speaker == "candidate").Select(t => t.Text)));

            interview.DurationSeconds = durationSec;
            interview.StudentWordCount = candidateWords;
            interview.TabSwitchCount = Volatile.Read(ref tabSwitchCount);
            interview.LongPauseCount = Volatile.Read(ref longPauseCount);
            interview.TranscriptJson = JsonSerializer.Serialize(snapshot, JsonOptions);
            interview.CompletedAt = endedAt;
            if (completeToolInvoked && interview.Status == "Active")
            {
                interview.Status = "PendingScore";
            }

            await _context.SaveChangesAsync(CancellationToken.None);
            await CloseWithReasonAsync(clientSocket, WebSocketCloseStatus.NormalClosure, "Call finished");
            sessionLock.Release();
            ActiveRelayLocks.TryRemove(interviewId, out _);
        }
    }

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

    private async Task<CascadeBrainTurn?> GenerateCascadeBrainTurnAsync(
        string apiKey,
        string baseSystemPrompt,
        List<CascadeHistoryEntry> history,
        string systemDirective,
        CancellationToken ct)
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

        // Attach strict JSON formatting & turn stage directive cleanly
        contents.Add(new
        {
            role = "user",
            parts = new[] { new { text = systemDirective } }
        });

        var effectiveSystemPrompt = $$"""
            {{baseSystemPrompt}}

            ტექნიკური ფორმატის აუცილებელი წესი:
            - დააბრუნე მხოლოდ ვალიდური JSON ფორმატი: {"correctedCandidateText": "...", "reply": "...", "stage": "intro|practical|debugging|closing", "shouldComplete": false}
            - თუ კანდიდატის ბოლო პასუხში აშკარა ხმის ამოცნობის (ASR) ფონეტიკური შეცდომაა (მაგ: „ლელემენტები“ → „ელემენტები“, „სტორი“ → „სწორი“, „Hash ერთი“ → „h1“), `correctedCandidateText`-ში ჩაწერე კონტექსტით გასწორებული ზუსტი ქართული/IT ვერსია აზრის შეცვლისა და სიტყვების დამატების გარეშე; თუ შეცდომა არ არის ან საუბარი ჯერ არ დაწყებულა, დატოვე ცარიელი "".
            - `reply` ველში ჩაწერე მხოლოდ ხმამაღლა წარმოსათქმელი ქართული ტექსტი (1-2 მოკლე, ბუნებრივი წინადადება, სლაშების `/` და ვარსკვლავების `*` გარეშე).
            - არასდროს ახსენო `[სისტემა: ...]` ან `shouldComplete` პასუხში.
            """;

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
                    maxOutputTokens = 450,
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

        var parts = cands[0].GetProperty("content").GetProperty("parts");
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
        var cleaned = rawText.Trim();
        if (cleaned.StartsWith("```", StringComparison.Ordinal))
        {
            cleaned = Regex.Replace(cleaned, @"^```(?:json)?\s*", "", RegexOptions.IgnoreCase);
            cleaned = Regex.Replace(cleaned, @"\s*```$", "");
        }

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
                if (!string.IsNullOrWhiteSpace(reply))
                    return new CascadeBrainTurn(reply, stage, shouldComplete, string.IsNullOrWhiteSpace(corrected) ? null : corrected);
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

    public static string ResolveTtsStyleForStage(string? stage) => (stage ?? string.Empty).Trim().ToLowerInvariant() switch
    {
        "intro" => "Warm, welcoming, relaxed conversational Georgian with a gentle friendly tone at an everyday speaking pace",
        "debugging" => "Engaged, calm, collaborative colleague discussing a real problem in natural everyday Georgian",
        "closing" => "Warm, encouraging, genuine friendly farewell in natural conversational Georgian",
        _ => "Attentive, natural conversational Georgian at a comfortable everyday pace"
    };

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
