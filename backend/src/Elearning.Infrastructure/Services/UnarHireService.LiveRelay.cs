using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using Elearning.Application.DTOs;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

public partial class UnarHireService
{
    private const string GeminiLiveModel = "models/gemini-3.8-live-extended-thinking";
    private const string GeminiBidiEndpoint =
        "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";

    private static readonly ConcurrentDictionary<Guid, SemaphoreSlim> ActiveRelayLocks = new();

    public async Task HandleLiveWebSocketAsync(
        Guid interviewId,
        string? wsTicket,
        Guid? authenticatedUserId,
        WebSocket clientSocket,
        CancellationToken cancellationToken)
    {
        UnarHireLiveSessionInit? init = null;
        if (!string.IsNullOrWhiteSpace(wsTicket))
        {
            var ticketKey = GetWsSessionCacheKey(interviewId, wsTicket.Trim());
            if (_cache.TryGetValue(ticketKey, out UnarHireLiveSessionInit? cached))
            {
                init = cached;
                _cache.Remove(ticketKey);
            }
        }
        else if (authenticatedUserId.HasValue)
        {
            if (_cache.TryGetValue(GetInterviewPromptCacheKey(interviewId), out UnarHireLiveSessionInit? cached) &&
                cached != null &&
                cached.UserId == authenticatedUserId.Value)
            {
                init = cached;
            }
        }

        if (init == null || (authenticatedUserId.HasValue && authenticatedUserId.Value != init.UserId))
        {
            await CloseWithReasonAsync(clientSocket, WebSocketCloseStatus.PolicyViolation, "Unauthorized or expired session.");
            return;
        }

        var interview = await _context.UnarHireInterviews.FirstOrDefaultAsync(i => i.Id == interviewId, cancellationToken);
        if (interview == null || interview.UserId != init.UserId || interview.Status != "Pending")
        {
            await CloseWithReasonAsync(clientSocket, WebSocketCloseStatus.PolicyViolation, "Interview session is no longer available.");
            return;
        }

        var (_, apiKey) = await ResolveGeminiTextConfigAsync();
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            await CloseWithReasonAsync(clientSocket, WebSocketCloseStatus.InternalServerError, "Gemini API key missing.");
            return;
        }

        var sessionLock = ActiveRelayLocks.GetOrAdd(interviewId, _ => new SemaphoreSlim(1, 1));
        if (!await sessionLock.WaitAsync(0, cancellationToken))
        {
            await CloseWithReasonAsync(clientSocket, WebSocketCloseStatus.PolicyViolation, "Session already active.");
            return;
        }

        var startedAt = DateTime.UtcNow;
        interview.Status = "Active";
        interview.StartedAt = startedAt;
        await _context.SaveChangesAsync(cancellationToken);

        // Use dedicated Georgian High-Fluency Cascade (gemini-3.5-transcribe-live -> fast Brain -> gemini-3.8-flash-tts Voice Design)
        // for Georgian interviews so grammar, endings, and Georgian pronunciation stay native and accurate.
        if (!string.Equals(init.Language, "en", StringComparison.OrdinalIgnoreCase))
        {
            await HandleGeorgianCascadeWebSocketAsync(
                interviewId,
                init,
                interview,
                apiKey,
                startedAt,
                clientSocket,
                sessionLock,
                cancellationToken);
            return;
        }

        var transcriptTurns = new List<UnarHireTranscriptTurnDto>();
        var currentSpeaker = string.Empty;
        var currentBuffer = new StringBuilder();
        var transcriptSync = new object();

        void AppendTranscriptChunk(string speaker, string? textChunk)
        {
            if (string.IsNullOrEmpty(textChunk)) return;
            lock (transcriptSync)
            {
                if (!string.Equals(currentSpeaker, speaker, StringComparison.Ordinal))
                {
                    if (currentBuffer.Length > 0 && !string.IsNullOrEmpty(currentSpeaker))
                    {
                        var finished = currentBuffer.ToString().Trim();
                        if (!string.IsNullOrWhiteSpace(finished))
                            transcriptTurns.Add(new UnarHireTranscriptTurnDto { Speaker = currentSpeaker, Text = finished });
                    }
                    currentSpeaker = speaker;
                    currentBuffer.Clear();
                }
                currentBuffer.Append(textChunk);
            }
        }

        void FlushTranscript()
        {
            lock (transcriptSync)
            {
                if (currentBuffer.Length > 0 && !string.IsNullOrEmpty(currentSpeaker))
                {
                    var finished = currentBuffer.ToString().Trim();
                    if (!string.IsNullOrWhiteSpace(finished))
                        transcriptTurns.Add(new UnarHireTranscriptTurnDto { Speaker = currentSpeaker, Text = finished });
                    currentBuffer.Clear();
                    currentSpeaker = string.Empty;
                }
            }
        }

        using var geminiSocket = new ClientWebSocket();
        using var lifetimeCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        lifetimeCts.CancelAfter(TimeSpan.FromSeconds(MaxInterviewSeconds + 20));

        var completeToolInvoked = false;
        var tabSwitchCount = 0;
        var longPauseCount = 0;

        try
        {
            var geminiUri = new Uri($"{GeminiBidiEndpoint}?key={Uri.EscapeDataString(apiKey)}");
            await geminiSocket.ConnectAsync(geminiUri, lifetimeCts.Token);

            // 1. Send BidiGenerateContentSetup with server-locked SystemInstruction, languageCodes & customVocabulary
            var languageCodes = init.Language == "en"
                ? new[] { "en-US" }
                : new[] { "ka-GE", "en-US" };

            object inputTranscriptionConfig = init.CustomVocabulary.Count > 0
                ? new { languageCodes, customVocabulary = init.CustomVocabulary }
                : new { languageCodes };

            var setupPayload = new
            {
                setup = new
                {
                    model = GeminiLiveModel,
                    generationConfig = new
                    {
                        responseModalities = new[] { "AUDIO" },
                        thinkingConfig = new
                        {
                            thinkingLevel = "low"
                        },
                        speechConfig = new
                        {
                            voiceConfig = new
                            {
                                prebuiltVoiceConfig = new
                                {
                                    voiceName = "Leda"
                                }
                            }
                        }
                    },
                    realtimeInputConfig = new
                    {
                        automaticActivityDetection = new
                        {
                            prefixPaddingMs = 300,
                            silenceDurationMs = 1100
                        }
                    },
                    systemInstruction = new
                    {
                        parts = new[] { new { text = init.SystemPrompt } }
                    },
                    inputAudioTranscription = inputTranscriptionConfig,
                    outputAudioTranscription = new { },
                    contextWindowCompression = new
                    {
                        triggerTokens = "24000",
                        slidingWindow = new { targetTokens = "8000" }
                    },
                    tools = new[]
                    {
                        new
                        {
                            functionDeclarations = new[]
                            {
                                new
                                {
                                    name = "complete_interview",
                                    description = "Call once after wrapping up the interview questions and thanking the candidate.",
                                    behavior = "NON_BLOCKING",
                                    parameters = new
                                    {
                                        type = "OBJECT",
                                        properties = new
                                        {
                                            reason = new { type = "STRING", description = "Brief completion note" }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            };

            var geminiSendLock = new SemaphoreSlim(1, 1);
            async Task SafeSendGeminiAsync(object payloadObj)
            {
                if (geminiSocket.State != WebSocketState.Open) return;
                await geminiSendLock.WaitAsync(lifetimeCts.Token);
                try
                {
                    if (geminiSocket.State == WebSocketState.Open)
                        await SendJsonAsync(geminiSocket, payloadObj, lifetimeCts.Token);
                }
                finally
                {
                    geminiSendLock.Release();
                }
            }

            await SafeSendGeminiAsync(setupPayload);

            var waitingForCandidate = 0; // 1 = AI finished asking, waiting for candidate voice
            var candidateSpokeSinceLastTurn = 1; // 1 for initial question so first turn starts a fresh clock
            var lastAiTurnCompleteTicks = DateTime.UtcNow.Ticks;
            var nudged11s = 0;
            var skipped25s = 0;

            var sendLock = new SemaphoreSlim(1, 1);
            async Task SafeSendClientAsync(object envelope)
            {
                if (clientSocket.State != WebSocketState.Open) return;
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

            var setupCompleted = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

            // Pump 1: Gemini -> Browser Client (+ server-side authentic transcript capture)
            var geminiToClientTask = Task.Run(async () =>
            {
                var buffer = new byte[64 * 1024];
                while (geminiSocket.State == WebSocketState.Open && !lifetimeCts.IsCancellationRequested)
                {
                    var rawJson = await ReceiveTextMessageAsync(geminiSocket, buffer, lifetimeCts.Token);
                    if (rawJson == null)
                    {
                        var closeReason = geminiSocket.CloseStatusDescription ?? geminiSocket.CloseStatus?.ToString() ?? "Closed";
                        _logger.LogWarning("Gemini Live WebSocket closed for interview {InterviewId}: {Reason}", interviewId, closeReason);
                        if (!setupCompleted.Task.IsCompleted)
                        {
                            setupCompleted.TrySetException(new InvalidOperationException($"Gemini Live closed before setupComplete: {closeReason}"));
                            await SafeSendClientAsync(new { type = "error", message = "ხმოვან სერვერთან კავშირი ვერ შედგა. სცადეთ თავიდან." });
                        }
                        break;
                    }

                    JsonDocument doc;
                    try
                    {
                        doc = JsonDocument.Parse(rawJson);
                    }
                    catch (JsonException ex)
                    {
                        _logger.LogWarning(ex, "Ignoring malformed Gemini Live frame for interview {InterviewId}", interviewId);
                        continue;
                    }
                    using (doc)
                    {
                    var root = doc.RootElement;

                    if (root.TryGetProperty("setupComplete", out _))
                    {
                        setupCompleted.TrySetResult();
                        await SafeSendClientAsync(new { type = "ready" });
                        continue;
                    }

                    if (root.TryGetProperty("serverContent", out var sc))
                    {
                        if (sc.TryGetProperty("interrupted", out var intEl) && intEl.ValueKind == JsonValueKind.True)
                        {
                            await SafeSendClientAsync(new { type = "interrupted" });
                        }

                        if (sc.TryGetProperty("modelTurn", out var mt) &&
                            mt.TryGetProperty("parts", out var parts) &&
                            parts.ValueKind == JsonValueKind.Array)
                        {
                            foreach (var part in parts.EnumerateArray())
                            {
                                if (part.TryGetProperty("inlineData", out var inlineData) &&
                                    inlineData.TryGetProperty("data", out var audioB64El))
                                {
                                    var audioB64 = audioB64El.GetString();
                                    if (!string.IsNullOrEmpty(audioB64))
                                    {
                                        await SafeSendClientAsync(new { type = "audio", data = audioB64 });
                                    }
                                }
                            }
                        }

                        if (sc.TryGetProperty("inputTranscription", out var inTr) &&
                            inTr.TryGetProperty("text", out var inTextEl))
                        {
                            var text = inTextEl.GetString();
                            if (!string.IsNullOrEmpty(text))
                            {
                                Interlocked.Exchange(ref candidateSpokeSinceLastTurn, 1);
                                Interlocked.Exchange(ref waitingForCandidate, 0);
                                AppendTranscriptChunk("candidate", text);
                                await SafeSendClientAsync(new { type = "transcript", speaker = "candidate", text });
                            }
                        }

                        if (sc.TryGetProperty("outputTranscription", out var outTr) &&
                            outTr.TryGetProperty("text", out var outTextEl))
                        {
                            var text = outTextEl.GetString();
                            if (!string.IsNullOrEmpty(text))
                            {
                                AppendTranscriptChunk("interviewer", text);
                                await SafeSendClientAsync(new { type = "transcript", speaker = "interviewer", text });
                            }
                        }

                        if (sc.TryGetProperty("turnComplete", out var tcEl) && tcEl.ValueKind == JsonValueKind.True)
                        {
                            FlushTranscript();
                            // Only reset the silence clock if the candidate actually spoke since AI's previous turn;
                            // otherwise keep counting continuous silence across 11s nudge -> 25s skip -> 60s close.
                            if (Interlocked.Exchange(ref candidateSpokeSinceLastTurn, 0) == 1)
                            {
                                Interlocked.Exchange(ref lastAiTurnCompleteTicks, DateTime.UtcNow.Ticks);
                                Interlocked.Exchange(ref nudged11s, 0);
                                Interlocked.Exchange(ref skipped25s, 0);
                            }
                            Interlocked.Exchange(ref waitingForCandidate, 1);
                            await SafeSendClientAsync(new { type = "turnComplete" });
                        }
                    }

                    if (root.TryGetProperty("toolCall", out var toolCall) &&
                        toolCall.TryGetProperty("functionCalls", out var calls) &&
                        calls.ValueKind == JsonValueKind.Array)
                    {
                        var responses = new List<object>();
                        foreach (var call in calls.EnumerateArray())
                        {
                            var callId = call.TryGetProperty("id", out var idEl) ? idEl.GetString() : null;
                            var callName = call.TryGetProperty("name", out var nameEl) ? nameEl.GetString() : null;
                            if (string.Equals(callName, "complete_interview", StringComparison.Ordinal))
                            {
                                completeToolInvoked = true;
                                responses.Add(new
                                {
                                    id = callId,
                                    name = callName,
                                    response = new
                                    {
                                        status = "ok",
                                        retryable = false,
                                        message = "Interview recorded successfully. Say a brief warm goodbye to the candidate."
                                    }
                                });
                            }
                        }

                        if (responses.Count > 0)
                        {
                            await SafeSendGeminiAsync(new { toolResponse = new { functionResponses = responses } });
                            _ = Task.Run(async () =>
                            {
                                try
                                {
                                    await Task.Delay(5500, lifetimeCts.Token);
                                    await SafeSendClientAsync(new { type = "interview_ready_to_score", interviewId });
                                    lifetimeCts.Cancel();
                                }
                                catch (OperationCanceledException) { }
                                catch (ObjectDisposedException) { }
                            });
                        }
                    }
                    }
                }
            }, lifetimeCts.Token);

            // Wait for setupComplete before sending opening interviewer greeting
            await setupCompleted.Task.WaitAsync(TimeSpan.FromSeconds(12), lifetimeCts.Token);
            var openerPrompt = init.Language == "en"
                ? "(The live interview has started. Greet the candidate in 1-2 short sentences, briefly state the interview format, and ask them to introduce their experience and whether they have work experience. Do NOT ask technical or project questions yet.)"
                : "(ცოცხალი გასაუბრება დაიწყო. მიესალმე კანდიდატს 1-2 მოკლე წინადადებით, მოკლედ უთხარი გასაუბრების ფორმატი და სთხოვე გაგაცნოს თავისი გამოცდილება და თუ აქვს მუშაობის გამოცდილება. ტექნიკურ კითხვებზე ჯერ ნუ გადახვალ.)";

            await SafeSendGeminiAsync(new
            {
                clientContent = new
                {
                    turns = new[] { new { role = "user", parts = new[] { new { text = openerPrompt } } } },
                    turnComplete = true
                }
            });

            // Pump 2: Browser Client -> Gemini
            var clientToGeminiTask = Task.Run(async () =>
            {
                var buffer = new byte[64 * 1024];
                while (clientSocket.State == WebSocketState.Open && !lifetimeCts.IsCancellationRequested)
                {
                    var rawMsg = await ReceiveTextMessageAsync(clientSocket, buffer, lifetimeCts.Token);
                    if (rawMsg == null) break;

                    JsonDocument doc;
                    try
                    {
                        doc = JsonDocument.Parse(rawMsg);
                    }
                    catch (JsonException)
                    {
                        continue;
                    }
                    using (doc)
                    {
                    var msgType = doc.RootElement.TryGetProperty("type", out var tEl) ? tEl.GetString() : null;

                    if (msgType == "audio" && doc.RootElement.TryGetProperty("data", out var dataEl))
                    {
                        var b64 = dataEl.GetString();
                        if (!string.IsNullOrEmpty(b64))
                        {
                            if (HasAudiblePcmActivity(b64))
                            {
                                Interlocked.Exchange(ref candidateSpokeSinceLastTurn, 1);
                                Interlocked.Exchange(ref waitingForCandidate, 0);
                            }

                            await SafeSendGeminiAsync(new
                            {
                                realtimeInput = new
                                {
                                    audio = new { data = b64, mimeType = "audio/pcm;rate=16000" }
                                }
                            });
                        }
                    }
                    else if (msgType == "tab_switch")
                    {
                        Interlocked.Increment(ref tabSwitchCount);
                    }
                    else if (msgType == "audioStreamEnd")
                    {
                        await SafeSendGeminiAsync(new
                        {
                            realtimeInput = new { audioStreamEnd = true }
                        });
                    }
                    else if (msgType == "end")
                    {
                        await SafeSendClientAsync(new { type = "interview_ready_to_score", interviewId });
                        lifetimeCts.Cancel();
                        break;
                    }
                    }
                }
            }, lifetimeCts.Token);

            // Pump 3: Anti-Cheat Silence Watchdog (11s nudge -> 25s skip question -> 60s close)
            var silenceWatchdogTask = Task.Run(async () =>
            {
                while (!lifetimeCts.IsCancellationRequested && !completeToolInvoked)
                {
                    await Task.Delay(2000, lifetimeCts.Token);
                    if (Volatile.Read(ref waitingForCandidate) == 0 || completeToolInvoked)
                        continue;

                    var silenceSec = (DateTime.UtcNow - new DateTime(Interlocked.Read(ref lastAiTurnCompleteTicks), DateTimeKind.Utc)).TotalSeconds;

                    if (silenceSec >= 11 && Interlocked.CompareExchange(ref nudged11s, 1, 0) == 0)
                    {
                        Interlocked.Increment(ref longPauseCount);
                        var nudgeText = init.Language == "en"
                            ? "(System note: The candidate has been silent for 11 seconds. Speak now in 1 short friendly sentence asking for their immediate gut intuition in their own words, so they don't overthink or look it up.)"
                            : "(სისტემური მინიშნება: კანდიდატი 11 წამია დუმს. ახლავე 1 მოკლე მეგობრული წინადადებით ჰკითხე პირველი აზრი თავისი სიტყვებით, რომ დრო არ გაწელოს ან პასუხი არ მოძებნოს.)";

                        await SafeSendClientAsync(new { type = "silence_nudge", seconds = 11 });
                        await SafeSendGeminiAsync(new
                        {
                            clientContent = new
                            {
                                turns = new[] { new { role = "user", parts = new[] { new { text = nudgeText } } } },
                                turnComplete = true
                            }
                        });
                    }
                    else if (silenceSec >= 25 && Interlocked.CompareExchange(ref skipped25s, 1, 0) == 0)
                    {
                        var skipText = init.Language == "en"
                            ? "(System note: 25 seconds of silence elapsed on this question. Do NOT wait longer — briefly acknowledge moving on and ask a fresh, short practical question.)"
                            : "(სისტემური მინიშნება: 25 წამი გავიდა პასუხის გარეშე. აღარ დაელოდო — მოკლედ თქვი, რომ გადადიხარ შემდეგ საკითხზე და დასვი სხვა მოკლე პრაქტიკული კითხვა.)";

                        await SafeSendGeminiAsync(new
                        {
                            clientContent = new
                            {
                                turns = new[] { new { role = "user", parts = new[] { new { text = skipText } } } },
                                turnComplete = true
                            }
                        });
                    }
                    else if (silenceSec >= 60)
                    {
                        await SafeSendClientAsync(new { type = "interview_ready_to_score", interviewId, reason = "inactivity" });
                        lifetimeCts.Cancel();
                        break;
                    }
                }
            }, lifetimeCts.Token);

            await Task.WhenAny(geminiToClientTask, clientToGeminiTask, silenceWatchdogTask);
            try { lifetimeCts.Cancel(); } catch { }
            try
            {
                await Task.WhenAll(geminiToClientTask, clientToGeminiTask, silenceWatchdogTask)
                    .WaitAsync(TimeSpan.FromSeconds(2));
            }
            catch { }
        }
        catch (OperationCanceledException)
        {
            // Normal call termination / timeout
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "UnarHire live relay error for interview {InterviewId}", interviewId);
        }
        finally
        {
            try
            {
                FlushTranscript();

                var endedAt = DateTime.UtcNow;
                var durationSec = Math.Max(0, (int)Math.Round((endedAt - startedAt).TotalSeconds));
                var candidateWords = CountWords(
                    string.Join(" ", transcriptTurns.Where(t => t.Speaker == "candidate").Select(t => t.Text)));

                interview.DurationSeconds = durationSec;
                interview.StudentWordCount = candidateWords;
                interview.TabSwitchCount = Volatile.Read(ref tabSwitchCount);
                interview.LongPauseCount = Volatile.Read(ref longPauseCount);
                interview.TranscriptJson = JsonSerializer.Serialize(transcriptTurns, JsonOptions);
                interview.CompletedAt = endedAt;
                if (completeToolInvoked && interview.Status == "Active")
                {
                    interview.Status = "PendingScore";
                }

                var currentDbStatus = await _context.UnarHireInterviews
                    .AsNoTracking()
                    .Where(i => i.Id == interview.Id)
                    .Select(i => i.Status)
                    .FirstOrDefaultAsync(CancellationToken.None);

                if (currentDbStatus is not ("Completed" or "Incomplete"))
                {
                    await _context.SaveChangesAsync(CancellationToken.None);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to persist UnarHire live relay interview {InterviewId}", interviewId);
            }
            finally
            {
                try { await CloseWithReasonAsync(clientSocket, WebSocketCloseStatus.NormalClosure, "Call finished"); } catch { }
                try { sessionLock.Release(); } catch { }
                ActiveRelayLocks.TryRemove(interviewId, out _);
            }
        }
    }

    private static bool HasAudiblePcmActivity(string base64)
    {
        try
        {
            var bytes = Convert.FromBase64String(base64);
            var activeSamples = 0;
            for (var i = 0; i + 1 < bytes.Length; i += 8)
            {
                var sample = (short)(bytes[i] | (bytes[i + 1] << 8));
                if (sample > 800 || sample < -800)
                {
                    activeSamples++;
                    if (activeSamples >= 6) return true;
                }
            }
            return false;
        }
        catch
        {
            return false;
        }
    }

    private static async Task SendJsonAsync(WebSocket ws, object payload, CancellationToken ct)
    {
        if (ws.State != WebSocketState.Open) return;
        var json = JsonSerializer.Serialize(payload, JsonOptions);
        var bytes = Encoding.UTF8.GetBytes(json);
        await ws.SendAsync(bytes, WebSocketMessageType.Text, endOfMessage: true, ct);
    }

    private static async Task<string?> ReceiveTextMessageAsync(WebSocket ws, byte[] buffer, CancellationToken ct)
    {
        using var ms = new MemoryStream();
        while (true)
        {
            var result = await ws.ReceiveAsync(new ArraySegment<byte>(buffer), ct);
            if (result.MessageType == WebSocketMessageType.Close)
                return null;

            ms.Write(buffer, 0, result.Count);
            if (result.EndOfMessage)
                break;

            if (ms.Length > 2 * 1024 * 1024)
                return null;
        }

        return Encoding.UTF8.GetString(ms.ToArray());
    }

    private static async Task CloseWithReasonAsync(WebSocket ws, WebSocketCloseStatus status, string reason)
    {
        try
        {
            if (ws.State is WebSocketState.Open or WebSocketState.CloseReceived)
            {
                await ws.CloseAsync(status, reason, CancellationToken.None);
            }
        }
        catch { }
    }
}
