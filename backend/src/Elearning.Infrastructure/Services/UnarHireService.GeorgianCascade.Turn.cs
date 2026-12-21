using System.Net.WebSockets;
using System.Text.Json;
using System.Threading.Channels;

namespace Elearning.Infrastructure.Services;

public partial class UnarHireService
{
    private async Task SpeakInterviewerTurnAsync(
        GeorgianCascadeSessionState state,
        CascadeBrainTurn turn,
        CancellationToken turnToken)
    {
        lock (state.AsrBufferLock)
        {
            state.TurnFinalBuffer.Clear();
            state.LatestInterimText = string.Empty;
            state.HasUncommittedInterim = false;
        }
        Interlocked.Exchange(ref state.UncommittedAudioMs, 0);

        AddFinalTranscriptTurn(state, "interviewer", turn.Reply);
        await SafeSendClientAsync(state, new
        {
            type = "transcript",
            speaker = "interviewer",
            text = turn.Reply,
            isFinalTurn = true
        });

        if (turn.ShouldComplete)
        {
            state.CompleteToolInvoked = true;
        }

        CancellationTokenSource linkedTtsCts;
        lock (state.TtsCtsSync)
        {
            state.CurrentTtsCts?.Cancel();
            state.CurrentTtsCts?.Dispose();
            state.CurrentTtsCts = CancellationTokenSource.CreateLinkedTokenSource(turnToken);
            linkedTtsCts = state.CurrentTtsCts;
        }

        var ttsStyle = ResolveTtsStyleForStage(turn.Stage);
        var (pcmBytesSent, usedVoiceId) = await StreamGeorgianTtsAudioAsync(
            state.ApiKey,
            state.CurrentVoiceId,
            turn.Reply,
            ttsStyle,
            chunk => SafeSendClientAsync(state, new { type = "audio", data = chunk }),
            linkedTtsCts.Token);

        state.CurrentVoiceId = usedVoiceId;

        var estimatedPlaybackMs = pcmBytesSent > 0
            ? Math.Clamp((pcmBytesSent / 48000.0) * 1000.0, 400.0, 28000.0)
            : 600.0;

        if (linkedTtsCts.IsCancellationRequested)
        {
            Interlocked.Exchange(ref state.AiPlaybackEndsAtTicks, DateTime.UtcNow.Ticks);
        }
        else
        {
            var endTicks = DateTime.UtcNow.AddMilliseconds(estimatedPlaybackMs + 350).Ticks;
            Interlocked.Exchange(ref state.AiPlaybackEndsAtTicks, endTicks);
            Interlocked.Exchange(ref state.WaitingStartTicks, endTicks);
            await SafeSendClientAsync(state, new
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
            await SafeSendClientAsync(state, new { type = "interview_ready_to_score", interviewId = state.InterviewId });
            state.LifetimeCts.Cancel();
        }
    }

    private static async Task RunGeorgianClientReaderLoopAsync(GeorgianCascadeSessionState state)
    {
        var buffer = new byte[64 * 1024];
        while (state.ClientSocket.State == WebSocketState.Open && !state.LifetimeCts.IsCancellationRequested)
        {
            var rawMsg = await ReceiveTextMessageAsync(state.ClientSocket, buffer, state.LifetimeCts.Token);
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
                if (string.IsNullOrEmpty(b64)) continue;

                // Echo protection: do not forward mic frames while AI thinks or speaker audio is actively playing
                var nowTicks = DateTime.UtcNow.Ticks;
                if (Volatile.Read(ref state.IsAiTurnBusy) == 1 || nowTicks < Interlocked.Read(ref state.AiPlaybackEndsAtTicks))
                    continue;

                // Capture clean candidate-only PCM16 audio for post-call Opus audio-assisted scoring (capped at 20 MB ≈ 10.5 min)
                if (state.CandidateAudioPcmStream != null && state.CandidateAudioBytesWritten < 20L * 1024 * 1024)
                {
                    try
                    {
                        var pcmBytes = Convert.FromBase64String(b64);
                        lock (state.CandidateAudioSync)
                        {
                            if (state.CandidateAudioPcmStream != null && state.CandidateAudioBytesWritten + pcmBytes.Length <= 20L * 1024 * 1024)
                            {
                                state.CandidateAudioPcmStream.Write(pcmBytes, 0, pcmBytes.Length);
                                state.CandidateAudioBytesWritten += pcmBytes.Length;
                            }
                        }
                    }
                    catch { }
                }

                if (HasAudiblePcmActivity(b64))
                {
                    Interlocked.Exchange(ref state.CandidateSpokeInTurn, 1);
                    Interlocked.Exchange(ref state.LastCandidateActivityTicks, nowTicks);
                    Interlocked.Exchange(ref state.ActivityEndTicks, 0);
                }

                bool useElevenLabsFrame;
                lock (state.AsrSocketSync) useElevenLabsFrame = state.ActiveAsrIsElevenLabs;

                if (useElevenLabsFrame)
                {
                    Interlocked.Add(ref state.UncommittedAudioMs, 100);
                    await SafeSendAsrAsync(state, new
                    {
                        message_type = "input_audio_chunk",
                        audio_base_64 = b64,
                        commit = false,
                        sample_rate = 16000
                    });
                }
                else
                {
                    await SafeSendAsrAsync(state, new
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
                var nextAllowedTicks = DateTime.UtcNow.AddMilliseconds(250).Ticks;
                Interlocked.Exchange(ref state.AiPlaybackEndsAtTicks, nextAllowedTicks);
                Interlocked.Exchange(ref state.WaitingStartTicks, nextAllowedTicks);
            }
            else if (msgType == "interrupt")
            {
                lock (state.TtsCtsSync)
                {
                    state.CurrentTtsCts?.Cancel();
                }
                Interlocked.Exchange(ref state.AiPlaybackEndsAtTicks, DateTime.UtcNow.Ticks);
                Interlocked.Exchange(ref state.IsAiTurnBusy, 0);
                Interlocked.Exchange(ref state.WaitingStartTicks, DateTime.UtcNow.Ticks);
                await SafeSendClientAsync(state, new { type = "interrupted" });
                await SafeSendClientAsync(state, new { type = "ai_thinking", thinking = false });
            }
            else if (msgType == "finish_turn")
            {
                if (Volatile.Read(ref state.CandidateSpokeInTurn) == 1)
                {
                    Interlocked.Exchange(ref state.ForceEndTurnRequested, 1);
                }
            }
            else if (msgType == "audioStreamEnd")
            {
                bool useElevenLabsEnd;
                lock (state.AsrSocketSync) useElevenLabsEnd = state.ActiveAsrIsElevenLabs;
                if (useElevenLabsEnd)
                {
                    if (Interlocked.Exchange(ref state.UncommittedAudioMs, 0) >= 350)
                    {
                        await SafeSendAsrAsync(state, new
                        {
                            message_type = "input_audio_chunk",
                            audio_base_64 = "",
                            commit = true,
                            sample_rate = 16000
                        });
                    }
                }
                else
                {
                    await SafeSendAsrAsync(state, new { realtimeInput = new { audioStreamEnd = true } });
                }
                if (Volatile.Read(ref state.CandidateSpokeInTurn) == 1)
                {
                    Interlocked.Exchange(ref state.ForceEndTurnRequested, 1);
                }
            }
            else if (msgType == "tab_switch")
            {
                Interlocked.Increment(ref state.TabSwitchCount);
            }
            else if (msgType == "turn_mode" && doc.RootElement.TryGetProperty("mode", out var modeEl))
            {
                var mode = (modeEl.GetString() ?? "vad").Trim().ToLowerInvariant();
                state.ManualTurnMode = mode == "manual";
                await SafeSendClientAsync(state, new { type = "turn_mode", mode = state.ManualTurnMode ? "manual" : "vad" });
            }
            else if (msgType == "end")
            {
                await SafeSendClientAsync(state, new { type = "interview_ready_to_score", interviewId = state.InterviewId });
                state.LifetimeCts.Cancel();
                break;
            }
            }
        }
    }

    private async Task RunGeorgianTurnCoordinatorLoopAsync(GeorgianCascadeSessionState state)
    {
        while (!state.LifetimeCts.IsCancellationRequested && !state.CompleteToolInvoked)
        {
            await Task.Delay(150, state.LifetimeCts.Token);

            if (Volatile.Read(ref state.IsAiTurnBusy) == 1 || state.CompleteToolInvoked)
                continue;

            var now = DateTime.UtcNow;
            if (now.Ticks < Interlocked.Read(ref state.AiPlaybackEndsAtTicks))
                continue;

            // Check if candidate finished speaking this turn (fast turnaround on complete phrases,
            // automatic extra grace when paused mid-thought on Georgian conjunctions/fillers)
            if (Volatile.Read(ref state.CandidateSpokeInTurn) == 1)
            {
                await TryFinalizeCandidateTurnAsync(state, now);
                continue;
            }

            // Silence watchdog when candidate has not spoken since AI finished speaking
            var waitTicks = Interlocked.Read(ref state.WaitingStartTicks);
            var silenceSec = (now - new DateTime(waitTicks, DateTimeKind.Utc)).TotalSeconds;
            var nudgeThreshold = state.ManualTurnMode ? 22.0 : 11.0;
            var skipThreshold = state.ManualTurnMode ? 45.0 : 25.0;
            var closeThreshold = state.ManualTurnMode ? 90.0 : 60.0;

            if (silenceSec >= nudgeThreshold && Interlocked.CompareExchange(ref state.Nudged11s, 1, 0) == 0)
            {
                Interlocked.Increment(ref state.LongPauseCount);
                Interlocked.Exchange(ref state.IsAiTurnBusy, 1);
                await SafeSendClientAsync(state, new { type = "silence_nudge", seconds = (int)nudgeThreshold });
                await DeliverProactiveInterviewerTurnAsync(
                    state,
                    "[სისტემა: კანდიდატი დუმს. 1 მოკლე მეგობრული წინადადებით სთხოვე პირველი აზრი თავისი სიტყვებით გაგიზიაროს.]");
            }
            else if (silenceSec >= skipThreshold && Interlocked.CompareExchange(ref state.Skipped25s, 1, 0) == 0)
            {
                Interlocked.Exchange(ref state.IsAiTurnBusy, 1);
                var elapsedSec = Math.Max(0, (int)(DateTime.UtcNow - state.StartedAt).TotalSeconds);
                await DeliverProactiveInterviewerTurnAsync(
                    state,
                    $"[სისტემა: დრო გავიდა პასუხის გარეშე (გასული დრო {elapsedSec}წმ). აღარ დაელოდო — ნეიტრალურად გადადი შემდეგ საკითხზე და დასვი მოკლე პრაქტიკული კითხვა.]");
            }
            else if (silenceSec >= closeThreshold)
            {
                await SafeSendClientAsync(state, new { type = "interview_ready_to_score", interviewId = state.InterviewId, reason = "inactivity" });
                state.LifetimeCts.Cancel();
                break;
            }
        }
    }

    private async Task TryFinalizeCandidateTurnAsync(GeorgianCascadeSessionState state, DateTime now)
    {
        var msSinceActivity = (now - new DateTime(Interlocked.Read(ref state.LastCandidateActivityTicks), DateTimeKind.Utc)).TotalMilliseconds;
        var endSignalTicks = Interlocked.Read(ref state.ActivityEndTicks);
        var msSinceVadEnd = endSignalTicks > 0
            ? (now - new DateTime(endSignalTicks, DateTimeKind.Utc)).TotalMilliseconds
            : 0;

        string partialPreview;
        lock (state.AsrBufferLock)
        {
            var finalNow = state.TurnFinalBuffer.ToString();
            partialPreview = !string.IsNullOrWhiteSpace(finalNow) ? finalNow : state.LatestInterimText;
        }
        var midThought = ShouldExtendGeorgianTurnGrace(partialPreview);
        var rawThresholdMs = midThought ? 3400.0 : 2300.0;
        var vadThresholdMs = midThought ? 2800.0 : 1650.0;

        var shouldFinalize = state.ManualTurnMode
            ? Volatile.Read(ref state.ForceEndTurnRequested) == 1
            : (Volatile.Read(ref state.ForceEndTurnRequested) == 1 ||
               msSinceActivity >= rawThresholdMs ||
               (endSignalTicks > 0 && msSinceVadEnd >= vadThresholdMs && msSinceActivity >= vadThresholdMs));

        if (!shouldFinalize)
            return;

        Interlocked.Exchange(ref state.IsAiTurnBusy, 1);
        await SafeSendClientAsync(state, new { type = "ai_thinking", thinking = true });

        Task<bool>? genDoneTask = null;
        bool useElevenLabsCommit;
        lock (state.AsrSocketSync) useElevenLabsCommit = state.ActiveAsrIsElevenLabs;

        if (useElevenLabsCommit)
        {
            bool needsCommit;
            lock (state.AsrBufferLock)
            {
                needsCommit = state.HasUncommittedInterim || state.TurnFinalBuffer.Length == 0;
                if (needsCommit && Volatile.Read(ref state.UncommittedAudioMs) >= 350)
                {
                    state.AsrGenDoneTcs = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                    genDoneTask = state.AsrGenDoneTcs.Task;
                }
            }

            if (needsCommit && genDoneTask != null)
            {
                Interlocked.Exchange(ref state.UncommittedAudioMs, 0);
                await SafeSendAsrAsync(state, new
                {
                    message_type = "input_audio_chunk",
                    audio_base_64 = "",
                    commit = true,
                    sample_rate = 16000
                });
                await Task.WhenAny(genDoneTask, Task.Delay(1200, state.LifetimeCts.Token));
            }
        }
        else
        {
            lock (state.AsrBufferLock)
            {
                state.AsrGenDoneTcs = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                genDoneTask = state.AsrGenDoneTcs.Task;
            }

            await SafeSendAsrAsync(state, new { realtimeInput = new { audioStreamEnd = true } });
            await Task.WhenAny(genDoneTask, Task.Delay(1200, state.LifetimeCts.Token));
        }

        string candidateAnswer;
        lock (state.AsrBufferLock)
        {
            var finalStr = state.TurnFinalBuffer.ToString().Trim();
            var interimStr = state.LatestInterimText.Trim();
            if (!string.IsNullOrWhiteSpace(finalStr) &&
                !string.IsNullOrWhiteSpace(interimStr) &&
                !finalStr.EndsWith(interimStr, StringComparison.Ordinal))
            {
                candidateAnswer = $"{finalStr} {interimStr}".Trim();
            }
            else
            {
                candidateAnswer = !string.IsNullOrWhiteSpace(finalStr) ? finalStr : interimStr;
            }
            state.TurnFinalBuffer.Clear();
            state.LatestInterimText = string.Empty;
            state.HasUncommittedInterim = false;
            state.AsrGenDoneTcs = null;
        }

        Interlocked.Exchange(ref state.CandidateSpokeInTurn, 0);
        Interlocked.Exchange(ref state.ForceEndTurnRequested, 0);
        Interlocked.Exchange(ref state.ActivityEndTicks, 0);
        await SafeSendClientAsync(state, new { type = "clear_interim" });

        candidateAnswer = NormalizeSpokenGeorgianText(candidateAnswer);
        if (string.IsNullOrWhiteSpace(candidateAnswer) || candidateAnswer.Length < 2)
        {
            Interlocked.Exchange(ref state.IsAiTurnBusy, 0);
            await SafeSendClientAsync(state, new { type = "ai_thinking", thinking = false });
            return;
        }

        var turnId = state.CandidateTurnCount + 1;
        AddFinalTranscriptTurn(state, "candidate", candidateAnswer);
        await SafeSendClientAsync(state, new
        {
            type = "transcript",
            speaker = "candidate",
            text = candidateAnswer,
            isFinalTurn = true,
            turnId
        });

        Interlocked.Exchange(ref state.Nudged11s, 0);
        Interlocked.Exchange(ref state.Skipped25s, 0);
        state.CandidateTurnCount = turnId;

        var elapsedSec = Math.Max(0, (int)(DateTime.UtcNow - state.StartedAt).TotalSeconds);
        var stageHint = ResolveGeorgianStageDirective(state.CandidateTurnCount, elapsedSec);

        state.BrainHistory.Add(new CascadeHistoryEntry { Role = "user", Text = candidateAnswer });

        // Prepare sentence-by-sentence streaming TTS consumer so sentence 1 plays immediately (~1s latency)
        CancellationTokenSource linkedTtsCts;
        lock (state.TtsCtsSync)
        {
            state.CurrentTtsCts?.Cancel();
            state.CurrentTtsCts?.Dispose();
            state.CurrentTtsCts = CancellationTokenSource.CreateLinkedTokenSource(state.LifetimeCts.Token);
            linkedTtsCts = state.CurrentTtsCts;
        }

        var sentenceChannel = Channel.CreateUnbounded<string>(new UnboundedChannelOptions { SingleReader = true });
        var defaultStage = state.CandidateTurnCount >= 8 ? "closing" : (state.CandidateTurnCount >= 5 ? "debugging" : "practical");
        var totalPcmBytesSent = 0;

        var ttsConsumerTask = Task.Run(async () =>
        {
            var ttsStyle = ResolveTtsStyleForStage(defaultStage);
            await foreach (var sentence in sentenceChannel.Reader.ReadAllAsync(linkedTtsCts.Token))
            {
                if (string.IsNullOrWhiteSpace(sentence) || linkedTtsCts.IsCancellationRequested)
                    continue;
                var (bytesSent, usedVoiceId) = await StreamGeorgianTtsAudioAsync(
                    state.ApiKey,
                    state.CurrentVoiceId,
                    sentence,
                    ttsStyle,
                    chunk => SafeSendClientAsync(state, new { type = "audio", data = chunk }),
                    linkedTtsCts.Token);
                totalPcmBytesSent += bytesSent;
                state.CurrentVoiceId = usedVoiceId;
            }
        }, CancellationToken.None);

        var (brainReply, streamedReplyChars) = await GenerateCascadeBrainTurnStreamingAsync(
            state.ApiKey,
            state.Init.SystemPrompt,
            state.BrainHistory,
            stageHint,
            sentence => sentenceChannel.Writer.TryWrite(sentence),
            state.LifetimeCts.Token);

        if (brainReply != null && !string.IsNullOrWhiteSpace(brainReply.Reply))
        {
            // Flush any remaining tail of the reply not yet emitted during streaming.
            // streamedReplyChars tracks the offset in the raw brainReply.Reply, so slice raw BEFORE normalizing.
            var rawReply = brainReply.Reply;
            var normalizedFullReply = NormalizeSpokenGeorgianText(rawReply);
            if (streamedReplyChars == 0)
            {
                if (!string.IsNullOrWhiteSpace(normalizedFullReply))
                    sentenceChannel.Writer.TryWrite(normalizedFullReply);
            }
            else if (streamedReplyChars < rawReply.Length)
            {
                var tail = NormalizeSpokenGeorgianText(rawReply[streamedReplyChars..]);
                if (!string.IsNullOrWhiteSpace(tail))
                    sentenceChannel.Writer.TryWrite(tail);
            }
            sentenceChannel.Writer.TryComplete();

            // Defensive lengthRatio + turnId guard for ASR phonetic self-correction
            var repairedCandidate = NormalizeSpokenGeorgianText(brainReply.CorrectedCandidateText);
            var lengthRatio = candidateAnswer.Length > 0
                ? (double)repairedCandidate.Length / candidateAnswer.Length
                : 0.0;
            if (!string.IsNullOrWhiteSpace(repairedCandidate) &&
                !string.Equals(repairedCandidate, candidateAnswer, StringComparison.Ordinal) &&
                lengthRatio >= 0.5 && lengthRatio <= 1.65)
            {
                lock (state.TranscriptSync)
                {
                    for (var idx = state.TranscriptTurns.Count - 1; idx >= 0; idx--)
                    {
                        if (state.TranscriptTurns[idx].Speaker == "candidate")
                        {
                            state.TranscriptTurns[idx].Text = repairedCandidate;
                            break;
                        }
                    }
                }
                if (state.BrainHistory.Count > 0 && state.BrainHistory[^1].Role == "user")
                {
                    state.BrainHistory[^1].Text = repairedCandidate;
                }
                await SafeSendClientAsync(state, new
                {
                    type = "transcript_corrected",
                    speaker = "candidate",
                    text = repairedCandidate,
                    turnId
                });
            }

            state.BrainHistory.Add(new CascadeHistoryEntry { Role = "model", Text = normalizedFullReply });

            lock (state.AsrBufferLock)
            {
                state.TurnFinalBuffer.Clear();
                state.LatestInterimText = string.Empty;
                state.HasUncommittedInterim = false;
            }
            Interlocked.Exchange(ref state.UncommittedAudioMs, 0);

            AddFinalTranscriptTurn(state, "interviewer", normalizedFullReply);
            await SafeSendClientAsync(state, new
            {
                type = "transcript",
                speaker = "interviewer",
                text = normalizedFullReply,
                isFinalTurn = true
            });

            if (brainReply.ShouldComplete)
            {
                state.CompleteToolInvoked = true;
            }

            try { await ttsConsumerTask; } catch (OperationCanceledException) { }

            var estimatedPlaybackMs = totalPcmBytesSent > 0
                ? Math.Clamp((totalPcmBytesSent / 48000.0) * 1000.0, 400.0, 28000.0)
                : 600.0;

            if (linkedTtsCts.IsCancellationRequested)
            {
                Interlocked.Exchange(ref state.AiPlaybackEndsAtTicks, DateTime.UtcNow.Ticks);
            }
            else
            {
                var endTicks = DateTime.UtcNow.AddMilliseconds(estimatedPlaybackMs + 350).Ticks;
                Interlocked.Exchange(ref state.AiPlaybackEndsAtTicks, endTicks);
                Interlocked.Exchange(ref state.WaitingStartTicks, endTicks);
                await SafeSendClientAsync(state, new
                {
                    type = "turnComplete",
                    audioDurationMs = Math.Round(estimatedPlaybackMs)
                });
            }

            if (brainReply.ShouldComplete && !state.LifetimeCts.IsCancellationRequested)
            {
                var waitBeforeCloseMs = linkedTtsCts.IsCancellationRequested
                    ? 500
                    : (int)Math.Clamp(estimatedPlaybackMs + 1100, 1200, 29000);
                await Task.Delay(waitBeforeCloseMs, state.LifetimeCts.Token);
                await SafeSendClientAsync(state, new { type = "interview_ready_to_score", interviewId = state.InterviewId });
                state.LifetimeCts.Cancel();
            }
        }
        else
        {
            sentenceChannel.Writer.TryComplete();
            try { await ttsConsumerTask; } catch (OperationCanceledException) { }
            await SafeSendClientAsync(state, new { type = "ai_thinking", thinking = false });
        }

        Interlocked.Exchange(ref state.IsAiTurnBusy, 0);
    }

    private async Task DeliverProactiveInterviewerTurnAsync(GeorgianCascadeSessionState state, string directive)
    {
        await SafeSendClientAsync(state, new { type = "ai_thinking", thinking = true });

        var reply = await GenerateCascadeBrainTurnAsync(
            state.ApiKey,
            state.Init.SystemPrompt,
            state.BrainHistory,
            directive,
            state.LifetimeCts.Token);

        if (reply != null && !string.IsNullOrWhiteSpace(reply.Reply))
        {
            state.BrainHistory.Add(new CascadeHistoryEntry { Role = "model", Text = reply.Reply });
            await SpeakInterviewerTurnAsync(state, reply, state.LifetimeCts.Token);
        }
        else
        {
            await SafeSendClientAsync(state, new { type = "ai_thinking", thinking = false });
        }
        Interlocked.Exchange(ref state.IsAiTurnBusy, 0);
    }
}
