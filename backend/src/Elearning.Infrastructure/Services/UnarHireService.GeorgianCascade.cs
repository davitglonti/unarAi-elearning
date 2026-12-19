using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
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

    private sealed class GeorgianCascadeSessionState
    {
        public required Guid InterviewId { get; init; }
        public required UnarHireLiveSessionInit Init { get; init; }
        public required string ApiKey { get; init; }
        public required DateTime StartedAt { get; init; }
        public required WebSocket ClientSocket { get; init; }
        public required CancellationTokenSource LifetimeCts { get; init; }

        public List<UnarHireTranscriptTurnDto> TranscriptTurns { get; } = new();
        public object TranscriptSync { get; } = new();
        public SemaphoreSlim SendLock { get; } = new(1, 1);

        public SemaphoreSlim AsrSendLock { get; } = new(1, 1);
        public object AsrBufferLock { get; } = new();
        public StringBuilder TurnFinalBuffer { get; } = new();
        public string LatestInterimText = string.Empty;
        public bool HasUncommittedInterim;
        public int UncommittedAudioMs;
        public TaskCompletionSource<bool>? AsrGenDoneTcs;

        public ClientWebSocket? AsrSocket;
        public object AsrSocketSync { get; } = new();
        public string? ElevenLabsApiKey { get; init; }
        public string ElevenLabsAsrModel { get; init; } = DefaultElevenLabsAsrModel;
        public bool PreferElevenLabs;
        public bool ActiveAsrIsElevenLabs;

        public volatile bool CompleteToolInvoked;
        public int TabSwitchCount;
        public int LongPauseCount;

        public int IsAiTurnBusy = 1; // 1 while opening greeting is preparing/playing
        public int CandidateSpokeInTurn;
        public int ForceEndTurnRequested;
        public int Nudged11s;
        public int Skipped25s;
        public int CandidateTurnCount;

        public long LastCandidateActivityTicks = DateTime.UtcNow.Ticks;
        public long ActivityEndTicks;
        public long AiPlaybackEndsAtTicks = DateTime.UtcNow.Ticks;
        public long WaitingStartTicks = DateTime.UtcNow.Ticks;

        public CancellationTokenSource? CurrentTtsCts;
        public object TtsCtsSync { get; } = new();

        public List<CascadeHistoryEntry> BrainHistory { get; } = new();
        public string CurrentVoiceId = string.Empty;
    }

    private static void AddFinalTranscriptTurn(GeorgianCascadeSessionState state, string speaker, string? text)
    {
        var cleaned = NormalizeSpokenGeorgianText(text);
        if (string.IsNullOrWhiteSpace(cleaned)) return;
        lock (state.TranscriptSync)
        {
            state.TranscriptTurns.Add(new UnarHireTranscriptTurnDto
            {
                Speaker = speaker,
                Text = cleaned
            });
        }
    }

    private static async Task SafeSendClientAsync(GeorgianCascadeSessionState state, object envelope)
    {
        if (state.ClientSocket.State != WebSocketState.Open) return;
        try
        {
            await state.SendLock.WaitAsync(state.LifetimeCts.Token);
            try
            {
                if (state.ClientSocket.State == WebSocketState.Open)
                    await SendJsonAsync(state.ClientSocket, envelope, state.LifetimeCts.Token);
            }
            finally
            {
                state.SendLock.Release();
            }
        }
        catch (OperationCanceledException) { }
        catch { }
    }

    private static async Task SafeSendAsrAsync(GeorgianCascadeSessionState state, object payloadObj)
    {
        ClientWebSocket? sock;
        lock (state.AsrSocketSync) sock = state.AsrSocket;
        if (sock == null || sock.State != WebSocketState.Open) return;

        try
        {
            await state.AsrSendLock.WaitAsync(state.LifetimeCts.Token);
            try
            {
                if (sock.State == WebSocketState.Open)
                    await SendJsonAsync(sock, payloadObj, state.LifetimeCts.Token);
            }
            finally
            {
                state.AsrSendLock.Release();
            }
        }
        catch (OperationCanceledException) { }
        catch { }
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
        using var lifetimeCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        lifetimeCts.CancelAfter(TimeSpan.FromSeconds(MaxInterviewSeconds + 20));

        var elevenLabsApiKey = _configuration["ElevenLabs:ApiKey"]?.Trim();
        var elevenLabsAsrModel = _configuration["ElevenLabs:AsrModel"]?.Trim();
        if (string.IsNullOrWhiteSpace(elevenLabsAsrModel))
        {
            elevenLabsAsrModel = DefaultElevenLabsAsrModel;
        }

        var state = new GeorgianCascadeSessionState
        {
            InterviewId = interviewId,
            Init = init,
            ApiKey = apiKey,
            StartedAt = startedAt,
            ClientSocket = clientSocket,
            LifetimeCts = lifetimeCts,
            ElevenLabsApiKey = elevenLabsApiKey,
            ElevenLabsAsrModel = elevenLabsAsrModel,
            PreferElevenLabs = !string.IsNullOrWhiteSpace(elevenLabsApiKey)
        };

        state.CurrentVoiceId = await EnsureGeorgianVoiceIdAsync(apiKey, lifetimeCts.Token);

        try
        {
            // Connect Georgian live ASR and pre-generate Turn 1 opener text in parallel for zero dead air
            var asrConnectTask = ConnectAsrSocketAsync(state);
            var openerBrainTask = GenerateCascadeBrainTurnAsync(
                apiKey,
                init.SystemPrompt,
                state.BrainHistory,
                "[სისტემა: ცოცხალი გასაუბრება დაიწყო. თბილად, ცოცხალ სასაუბრო ქართულში 1-2 მოკლე წინადადებით მიესალმე კანდიდატს, მოკლედ უთხარი პრაქტიკული გასაუბრების ფორმატი და სთხოვე გაგაცნოს თავისი თავი და გამოცდილება — ჰქონია თუ არა მუშაობის პრაქტიკა ამ სფეროში. ტექნიკურ კითხვებზე ჯერ ნუ გადახვალ.]",
                lifetimeCts.Token);

            await Task.WhenAll(asrConnectTask, openerBrainTask);
            var activeAsr = await asrConnectTask;
            if (activeAsr == null)
            {
                await SafeSendClientAsync(state, new { type = "error", message = "ქართული ხმოვანი ამოცნობის სერვერთან კავშირი ვერ შედგა." });
                return;
            }

            await SafeSendClientAsync(state, new { type = "ready" });

            // Deliver Turn 1 Opener right away while Pump 1 starts listening
            var openerResult = await openerBrainTask;
            if (openerResult == null || string.IsNullOrWhiteSpace(openerResult.Reply))
            {
                openerResult = new CascadeBrainTurn(
                    "გამარჯობა, სასიამოვნოა შენი გაცნობა. ეს იქნება მოკლე პრაქტიკული გასაუბრება შენს გამოცდილებასა და კურსის თემებზე; მოდი, ჯერ გაგვეცანი და მითხარი, თუ გაქვს მუშაობის ან პრაქტიკული გამოცდილება ამ სფეროში?",
                    "intro",
                    false);
            }

            state.BrainHistory.Add(new CascadeHistoryEntry { Role = "model", Text = openerResult.Reply });

            // Pump 1: Live Transcribe -> Server Turn Accumulator (auto-reconnects if socket closes early)
            var asrReaderTask = Task.Run(() => RunGeorgianAsrReaderLoopAsync(state), lifetimeCts.Token);

            // Pump 2: Browser Client -> Audio/Control Receiver
            var clientReaderTask = Task.Run(() => RunGeorgianClientReaderLoopAsync(state), lifetimeCts.Token);

            // Start speaking Turn 1 Opener
            await SpeakInterviewerTurnAsync(state, openerResult, lifetimeCts.Token);
            Interlocked.Exchange(ref state.IsAiTurnBusy, 0);
            Interlocked.Exchange(ref state.CandidateSpokeInTurn, 0);

            // Pump 3: Turn Finalizer + Anti-Cheat Silence Watchdog (11s nudge -> 25s skip -> 60s inactivity close)
            var coordinatorTask = Task.Run(() => RunGeorgianTurnCoordinatorLoopAsync(state), lifetimeCts.Token);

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
            await FinalizeGeorgianCascadeSessionAsync(state, interview, sessionLock);
        }
    }

    private async Task FinalizeGeorgianCascadeSessionAsync(
        GeorgianCascadeSessionState state,
        UnarHireInterview interview,
        SemaphoreSlim sessionLock)
    {
        try { state.LifetimeCts.Cancel(); } catch { }

        lock (state.TtsCtsSync)
        {
            try { state.CurrentTtsCts?.Cancel(); } catch { }
            try { state.CurrentTtsCts?.Dispose(); } catch { }
        }

        lock (state.AsrSocketSync)
        {
            if (state.AsrSocket != null)
            {
                try { state.AsrSocket.Dispose(); } catch { }
            }
        }

        // Flush any trailing spoken text captured right before disconnect
        string trailingCandidate;
        lock (state.AsrBufferLock)
        {
            var f = state.TurnFinalBuffer.ToString().Trim();
            trailingCandidate = !string.IsNullOrWhiteSpace(f) ? f : state.LatestInterimText.Trim();
        }
        if (!string.IsNullOrWhiteSpace(trailingCandidate) && trailingCandidate.Length >= 2)
        {
            AddFinalTranscriptTurn(state, "candidate", trailingCandidate);
        }

        var endedAt = DateTime.UtcNow;
        var durationSec = Math.Max(0, (int)Math.Round((endedAt - state.StartedAt).TotalSeconds));
        List<UnarHireTranscriptTurnDto> snapshot;
        lock (state.TranscriptSync)
        {
            snapshot = state.TranscriptTurns.ToList();
        }

        var candidateWords = CountWords(
            string.Join(" ", snapshot.Where(t => t.Speaker == "candidate").Select(t => t.Text)));

        interview.DurationSeconds = durationSec;
        interview.StudentWordCount = candidateWords;
        interview.TabSwitchCount = Volatile.Read(ref state.TabSwitchCount);
        interview.LongPauseCount = Volatile.Read(ref state.LongPauseCount);
        interview.TranscriptJson = JsonSerializer.Serialize(snapshot, JsonOptions);
        interview.CompletedAt = endedAt;
        if (state.CompleteToolInvoked && interview.Status == "Active")
        {
            interview.Status = "PendingScore";
        }

        await _context.SaveChangesAsync(CancellationToken.None);
        await CloseWithReasonAsync(state.ClientSocket, WebSocketCloseStatus.NormalClosure, "Call finished");
        sessionLock.Release();
        ActiveRelayLocks.TryRemove(state.InterviewId, out _);
    }
}
