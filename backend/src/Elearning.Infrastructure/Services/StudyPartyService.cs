using System.Security.Cryptography;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public class StudyPartyService : IStudyPartyService
{
    public const int DefaultMaxParticipants = 4;
    public const int FreeMaxParticipants = 2;
    public const int MonthlyFreeGuestLectureLimit = 2;
    private static readonly TimeSpan RoomLifetime = TimeSpan.FromHours(12);
    private const string CodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private readonly ElearningDbContext _context;
    private readonly ICourseAccessService _courseAccessService;
    private readonly IBunnyStreamService _bunnyStreamService;
    private readonly IAiAssistantService _aiAssistantService;

    public StudyPartyService(
        ElearningDbContext context,
        ICourseAccessService courseAccessService,
        IBunnyStreamService bunnyStreamService,
        IAiAssistantService aiAssistantService)
    {
        _context = context;
        _courseAccessService = courseAccessService;
        _bunnyStreamService = bunnyStreamService;
        _aiAssistantService = aiAssistantService;
    }

    private static string CurrentMonthKey()
    {
        // Georgia Standard Time (UTC+4) for consistent monthly guest quota boundaries
        var georgiaNow = DateTime.UtcNow.AddHours(4);
        return georgiaNow.ToString("yyyy-MM");
    }

    private static string NormalizeCode(string raw) => (raw ?? string.Empty).Trim().ToUpperInvariant();

    private static string GenerateRoomCode()
    {
        Span<byte> bytes = stackalloc byte[8];
        RandomNumberGenerator.Fill(bytes);
        var chars = new char[8];
        for (int i = 0; i < chars.Length; i++)
        {
            chars[i] = CodeAlphabet[bytes[i] % CodeAlphabet.Length];
        }
        return new string(chars);
    }

    private static string ResolveDisplayName(User? user)
    {
        if (user == null) return "სტუდენტი";
        var full = user.FullName?.Trim();
        if (!string.IsNullOrWhiteSpace(full)) return full;
        if (!string.IsNullOrWhiteSpace(user.Email))
        {
            var local = user.Email.Split('@')[0];
            if (!string.IsNullOrWhiteSpace(local)) return local;
        }
        return "სტუდენტი";
    }

    private async Task<bool> HasProOrFullCourseAccessAsync(Guid userId, Guid courseId, bool isFreePreview)
    {
        if (isFreePreview) return true;
        return await _courseAccessService.HasCourseAccessAsync(userId, courseId);
    }

    private async Task<bool> HasAnyProStatusAsync(Guid userId)
    {
        var user = await _context.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.Role, u.IsSubscribed, u.SubscriptionExpiresAt })
            .FirstOrDefaultAsync();
        if (user == null) return false;
        var now = DateTime.UtcNow;
        if (user.Role == UserRole.Admin) return true;
        if (user.IsSubscribed && (user.SubscriptionExpiresAt == null || user.SubscriptionExpiresAt > now))
            return true;

        return await _context.OrganizationMembers
            .AsNoTracking()
            .AnyAsync(m =>
                m.UserId == userId
                && m.ConsumesSeat
                && m.Status == OrganizationMemberStatus.Active
                && m.RevokedAt == null
                && !m.IsDeleted
                && m.Organization != null
                && m.Organization.IsActive
                && !m.Organization.IsDeleted
                && m.Organization.SubscriptionStartAt <= now
                && m.Organization.SubscriptionEndAt > now);
    }

    private async Task<int> CountUsedFreeGuestLessonsAsync(Guid userId, string monthKey)
    {
        return await _context.StudyPartyMembers
            .AsNoTracking()
            .Where(m => m.UserId == userId && m.MonthKey == monthKey && m.UsedFreeGuestPass && !m.IsDeleted)
            .Select(m => m.LessonId)
            .Distinct()
            .CountAsync();
    }

    public async Task<StudyPartyGuestQuotaDto> GetGuestQuotaAsync(Guid userId)
    {
        var hasPro = await HasAnyProStatusAsync(userId);
        var monthKey = CurrentMonthKey();
        var used = await CountUsedFreeGuestLessonsAsync(userId, monthKey);
        var remaining = hasPro ? MonthlyFreeGuestLectureLimit : Math.Max(0, MonthlyFreeGuestLectureLimit - used);
        return new StudyPartyGuestQuotaDto(used, MonthlyFreeGuestLectureLimit, remaining, hasPro);
    }

    public async Task<StudyPartyRoomDto> CreateRoomAsync(Guid userId, CreateStudyPartyRequest request)
    {
        if (request == null || request.CourseId == Guid.Empty || request.LessonId == Guid.Empty)
            throw new StudyPartyException("INVALID_REQUEST", "კურსი და ლექცია სავალდებულოა.", 400);

        var lesson = await _context.Lessons
            .Include(l => l.Section)
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.Id == request.LessonId && l.Section != null && l.Section.CourseId == request.CourseId);

        if (lesson == null)
            throw new StudyPartyException("LESSON_NOT_FOUND", "ლექცია ვერ მოიძებნა.", 404);

        var hasAccess = await HasProOrFullCourseAccessAsync(userId, request.CourseId, lesson.IsFreePreview);
        if (!hasAccess)
            throw new StudyPartyException("HOST_ACCESS_REQUIRED", "ოთახის შესაქმნელად საჭიროა ამ კურსზე წვდომა ან Pro გამოწერა.", 403);

        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null)
            throw new StudyPartyException("UNAUTHORIZED", "მომხმარებელი ვერ მოიძებნა.", 401);

        // Reuse an existing active non-expired room by this host for the same lesson if available
        var now = DateTime.UtcNow;
        var existing = await _context.StudyPartyRooms
            .Include(r => r.Course)
            .Include(r => r.Lesson)
            .Include(r => r.HostUser)
            .Include(r => r.Members).ThenInclude(m => m.User)
            .Include(r => r.Messages.OrderByDescending(msg => msg.SentAtUtc).Take(60))
            .FirstOrDefaultAsync(r =>
                r.HostUserId == userId
                && r.CourseId == request.CourseId
                && r.LessonId == request.LessonId
                && r.IsActive
                && r.ExpiresAt > now);

        if (existing != null)
        {
            return await MapRoomDtoAsync(existing, userId, true);
        }

        string code;
        do
        {
            code = GenerateRoomCode();
        } while (await _context.StudyPartyRooms.AnyAsync(r => r.Code == code));

        var hostIsPro = await HasAnyProStatusAsync(userId);
        var maxParticipants = hostIsPro ? DefaultMaxParticipants : FreeMaxParticipants;

        var room = new StudyPartyRoom
        {
            Code = code,
            HostUserId = userId,
            CourseId = request.CourseId,
            LessonId = request.LessonId,
            MaxParticipants = maxParticipants,
            IsActive = true,
            ExpiresAt = now.Add(RoomLifetime),
            LastPositionSeconds = 0,
            LastIsPlaying = false,
            LastPlaybackRate = 1.0,
            LastSyncAtUtc = now,
        };

        var hostMember = new StudyPartyMember
        {
            RoomId = room.Id,
            UserId = userId,
            Role = "Host",
            UsedFreeGuestPass = false,
            MonthKey = CurrentMonthKey(),
            LessonId = request.LessonId,
            JoinedAt = now,
            LastSeenAt = now,
        };

        var welcome = new StudyPartyMessage
        {
            RoomId = room.Id,
            UserId = null,
            SenderName = "Study Party",
            MessageType = "system",
            Content = hostIsPro
                ? $"{ResolveDisplayName(user)}-მ გახსნა „უყურე მეგობართან ერთად“ ოთახი. გაუზიარე ლინკი 1–3 მეგობარს!"
                : $"{ResolveDisplayName(user)}-მ გახსნა „უყურე მეგობართან ერთად“ ოთახი (უფასო რეჟიმი: მაქს. 2 მონაწილე). Pro-თი 4 მონაწილემდე!",
            SentAtUtc = now,
        };

        _context.StudyPartyRooms.Add(room);
        _context.StudyPartyMembers.Add(hostMember);
        _context.StudyPartyMessages.Add(welcome);
        await _context.SaveChangesAsync();

        var loaded = await LoadRoomFullAsync(room.Code);
        return await MapRoomDtoAsync(loaded!, userId, true);
    }

    public async Task<StudyPartyRoomDto> JoinOrGetRoomAsync(Guid userId, string rawCode)
    {
        var code = NormalizeCode(rawCode);
        if (string.IsNullOrWhiteSpace(code))
            throw new StudyPartyException("INVALID_CODE", "ოთახის კოდი არასწორია.", 400);

        var room = await LoadRoomFullAsync(code);
        if (room == null)
            throw new StudyPartyException("ROOM_NOT_FOUND", "ოთახი ვერ მოიძებნა.", 404);

        var now = DateTime.UtcNow;
        if (!room.IsActive || room.ExpiresAt <= now)
            throw new StudyPartyException("ROOM_EXPIRED", "ეს ოთახი უკვე დასრულებულია ან ვადა გაუვიდა.", 410);

        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null)
            throw new StudyPartyException("UNAUTHORIZED", "მომხმარებელი ვერ მოიძებნა.", 401);

        var isFreePreview = room.Lesson?.IsFreePreview ?? false;
        var hasFullAccess = await HasProOrFullCourseAccessAsync(userId, room.CourseId, isFreePreview);
        var existingMember = room.Members.FirstOrDefault(m => m.UserId == userId);

        if (existingMember != null)
        {
            existingMember.LastSeenAt = now;
            await _context.SaveChangesAsync();
            return await MapRoomDtoAsync(room, userId, hasFullAccess);
        }

        if (room.Members.Count >= room.MaxParticipants)
        {
            throw new StudyPartyException(
                "ROOM_FULL",
                $"ოთახი სავსეა (მაქსიმუმ {room.MaxParticipants} მონაწილე).",
                409);
        }

        var monthKey = CurrentMonthKey();
        var usedFreeGuestPass = false;

        if (!hasFullAccess)
        {
            // Check if this user already used a free pass for this exact lesson this month
            var alreadyUnlockedThisLesson = await _context.StudyPartyMembers
                .AsNoTracking()
                .AnyAsync(m =>
                    m.UserId == userId
                    && m.MonthKey == monthKey
                    && m.UsedFreeGuestPass
                    && m.LessonId == room.LessonId
                    && !m.IsDeleted);

            if (!alreadyUnlockedThisLesson)
            {
                var usedCount = await CountUsedFreeGuestLessonsAsync(userId, monthKey);
                if (usedCount >= MonthlyFreeGuestLectureLimit)
                {
                    throw new StudyPartyException(
                        "STUDY_PARTY_LIMIT_REACHED",
                        "ამ თვის 2 უფასო სტუმრის ლექცია უკვე გამოყენებული გაქვს. გაააქტიურე Pro ულიმიტო ყურებისთვის!",
                        403);
                }
            }

            usedFreeGuestPass = true;
        }

        var member = new StudyPartyMember
        {
            RoomId = room.Id,
            UserId = userId,
            Role = room.HostUserId == userId ? "Host" : "Guest",
            UsedFreeGuestPass = usedFreeGuestPass,
            MonthKey = monthKey,
            LessonId = room.LessonId,
            JoinedAt = now,
            LastSeenAt = now,
        };

        var joinedNotice = new StudyPartyMessage
        {
            RoomId = room.Id,
            UserId = null,
            SenderName = "Study Party",
            MessageType = "system",
            Content = $"{ResolveDisplayName(user)} შემოუერთდა ოთახს{(usedFreeGuestPass ? " (სტუმრის უფასო ვიზიტი)" : "")}.",
            SentAtUtc = now,
        };

        _context.StudyPartyMembers.Add(member);
        _context.StudyPartyMessages.Add(joinedNotice);
        await _context.SaveChangesAsync();

        var refreshed = await LoadRoomFullAsync(code);
        return await MapRoomDtoAsync(refreshed!, userId, hasFullAccess);
    }

    public async Task<SignedVideoPlaybackDto> GetRoomSignedPlaybackAsync(Guid userId, string rawCode)
    {
        var code = NormalizeCode(rawCode);
        var room = await _context.StudyPartyRooms
            .Include(r => r.Lesson)
            .Include(r => r.Members)
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Code == code);

        if (room == null || !room.IsActive || room.ExpiresAt <= DateTime.UtcNow)
            throw new StudyPartyException("ROOM_NOT_FOUND", "ოთახი ვერ მოიძებნა ან დასრულებულია.", 404);

        var isMember = room.Members.Any(m => m.UserId == userId && !m.IsDeleted);
        if (!isMember)
            throw new StudyPartyException("NOT_A_MEMBER", "ჯერ უნდა შემოხვიდე ოთახში.", 403);

        var rawVideo = room.Lesson?.VideoUrl?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(rawVideo))
            throw new StudyPartyException("VIDEO_NOT_FOUND", "ამ ლექციაზე ვიდეო ვერ მოიძებნა.", 404);

        // Local protected/static videos or direct external MP4/HLS URLs should be returned directly
        // without wrapping them in Bunny Stream's CDN hostname.
        if (rawVideo.StartsWith("/api/media/", StringComparison.OrdinalIgnoreCase)
            || rawVideo.StartsWith("/uploads/", StringComparison.OrdinalIgnoreCase)
            || rawVideo.StartsWith("uploads/", StringComparison.OrdinalIgnoreCase))
        {
            var normalizedLocal = rawVideo.StartsWith("/") ? rawVideo : $"/{rawVideo}";
            return new SignedVideoPlaybackDto
            {
                VideoId = room.LessonId.ToString(),
                EmbedUrl = normalizedLocal,
                HlsUrl = normalizedLocal,
                DirectPlayUrl = normalizedLocal,
                ExpiresAt = DateTimeOffset.UtcNow.AddHours(2).ToUnixTimeSeconds(),
                Token = string.Empty,
                TtlSeconds = 7200
            };
        }

        if (rawVideo.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
            || rawVideo.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
        {
            var bunnyGuid = TryExtractBunnyVideoId(rawVideo);
            if (!string.IsNullOrWhiteSpace(bunnyGuid))
            {
                return _bunnyStreamService.GenerateSignedPlayback(bunnyGuid, ttlSeconds: 3600);
            }

            return new SignedVideoPlaybackDto
            {
                VideoId = room.LessonId.ToString(),
                EmbedUrl = rawVideo,
                HlsUrl = rawVideo,
                DirectPlayUrl = rawVideo,
                ExpiresAt = DateTimeOffset.UtcNow.AddSeconds(3600).ToUnixTimeSeconds(),
                Token = string.Empty,
                TtlSeconds = 3600
            };
        }

        return _bunnyStreamService.GenerateSignedPlayback(rawVideo, ttlSeconds: 3600);
    }

    public static string? TryExtractBunnyVideoId(string? rawVideo)
    {
        if (string.IsNullOrWhiteSpace(rawVideo)) return null;
        if (!Uri.TryCreate(rawVideo.Trim(), UriKind.Absolute, out var uri)) return null;

        var host = uri.Host.ToLowerInvariant();
        var segments = uri.AbsolutePath
            .Split('/', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

        if (host.Contains("iframe.mediadelivery.net") || host.Contains("video.bunnycdn.com"))
        {
            var embedIdx = Array.FindIndex(segments, s => s.Equals("embed", StringComparison.OrdinalIgnoreCase));
            if (embedIdx >= 0 && embedIdx + 2 < segments.Length && Guid.TryParse(segments[embedIdx + 2], out var embedGuid))
                return embedGuid.ToString();
            if (segments.Length > 0 && Guid.TryParse(segments[^1], out var tailGuid))
                return tailGuid.ToString();
        }

        if (host.EndsWith(".b-cdn.net", StringComparison.Ordinal))
        {
            foreach (var seg in segments)
            {
                if (Guid.TryParse(seg, out var cdnGuid))
                    return cdnGuid.ToString();
            }
        }

        return null;
    }

    public async Task<StudyPartySyncStateDto> UpdateSyncStateAsync(Guid userId, string rawCode, StudyPartySyncUpdateRequest request)
    {
        var code = NormalizeCode(rawCode);
        var room = await _context.StudyPartyRooms
            .Include(r => r.Members)
            .FirstOrDefaultAsync(r => r.Code == code);

        if (room == null || !room.IsActive)
            throw new StudyPartyException("ROOM_NOT_FOUND", "ოთახი ვერ მოიძებნა.", 404);

        if (!room.Members.Any(m => m.UserId == userId && !m.IsDeleted))
            throw new StudyPartyException("NOT_A_MEMBER", "ოთახის წევრი არ ხარ.", 403);

        var actor = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        var now = DateTime.UtcNow;
        var pos = Math.Max(0, request.PositionSeconds);
        var rate = Math.Clamp(request.PlaybackRate <= 0 ? 1.0 : request.PlaybackRate, 0.5, 2.5);
        var eventType = string.IsNullOrWhiteSpace(request.EventType) ? "heartbeat" : request.EventType.Trim().ToLowerInvariant();

        room.LastPositionSeconds = pos;
        room.LastIsPlaying = request.IsPlaying;
        room.LastPlaybackRate = rate;
        room.LastSyncAtUtc = now;

        var member = room.Members.FirstOrDefault(m => m.UserId == userId);
        if (member != null) member.LastSeenAt = now;

        await _context.SaveChangesAsync();

        return new StudyPartySyncStateDto(
            Code: room.Code,
            PositionSeconds: pos,
            IsPlaying: request.IsPlaying,
            PlaybackRate: rate,
            ActorUserId: userId,
            ActorName: ResolveDisplayName(actor),
            EventType: eventType,
            ServerTimestampUtc: now
        );
    }

    public async Task<StudyPartyMessageDto> AddChatMessageAsync(Guid userId, string rawCode, StudyPartyChatRequest request)
    {
        var code = NormalizeCode(rawCode);
        var text = (request?.Content ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(text))
            throw new StudyPartyException("EMPTY_MESSAGE", "შეტყობინება ცარიელია.", 400);
        if (text.Length > 2000) text = text[..2000];

        var room = await _context.StudyPartyRooms
            .Include(r => r.Members)
            .FirstOrDefaultAsync(r => r.Code == code && r.IsActive);
        if (room == null)
            throw new StudyPartyException("ROOM_NOT_FOUND", "ოთახი ვერ მოიძებნა.", 404);
        if (!room.Members.Any(m => m.UserId == userId && !m.IsDeleted))
            throw new StudyPartyException("NOT_A_MEMBER", "ოთახის წევრი არ ხარ.", 403);

        var sender = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        var now = DateTime.UtcNow;

        var msg = new StudyPartyMessage
        {
            RoomId = room.Id,
            UserId = userId,
            SenderName = ResolveDisplayName(sender),
            MessageType = "chat",
            Content = text,
            VideoTimestampSeconds = request?.VideoTimestampSeconds,
            SentAtUtc = now,
        };

        _context.StudyPartyMessages.Add(msg);
        await _context.SaveChangesAsync();

        return MapMessageDto(msg);
    }

    public async Task<StudyPartyAiExchangeDto> AskSharedAiAsync(Guid userId, string rawCode, StudyPartyAiRequest request)
    {
        var code = NormalizeCode(rawCode);
        var prompt = (request?.Prompt ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(prompt))
            throw new StudyPartyException("EMPTY_PROMPT", "შეიყვანე კითხვა AI მენტორისთვის.", 400);
        if (prompt.Length > 2000) prompt = prompt[..2000];

        var room = await _context.StudyPartyRooms
            .Include(r => r.Members)
            .Include(r => r.Messages.OrderByDescending(m => m.SentAtUtc).Take(20))
            .FirstOrDefaultAsync(r => r.Code == code && r.IsActive);
        if (room == null)
            throw new StudyPartyException("ROOM_NOT_FOUND", "ოთახი ვერ მოიძებნა.", 404);
        if (!room.Members.Any(m => m.UserId == userId && !m.IsDeleted))
            throw new StudyPartyException("NOT_A_MEMBER", "ოთახის წევრი არ ხარ.", 403);

        var asker = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        var askerName = ResolveDisplayName(asker);
        var now = DateTime.UtcNow;

        var timestampNote = request?.VideoTimestampSeconds is int sec && sec >= 0
            ? $" [ვიდეოს წამი: {sec / 60:D2}:{sec % 60:D2}]"
            : string.Empty;

        var recentAiHistory = room.Messages
            .Where(m => m.MessageType == "ai_question" || m.MessageType == "ai_answer")
            .OrderBy(m => m.SentAtUtc)
            .TakeLast(6)
            .Select(m => new AiChatMessageDto
            {
                Role = m.MessageType == "ai_answer" ? "model" : "user",
                Text = m.Content
            })
            .ToList();

        var aiRequest = new AiChatRequestDto
        {
            CourseId = room.CourseId,
            LessonId = room.LessonId,
            Message = $"{prompt}{timestampNote}",
            History = recentAiHistory,
        };

        AiResponseDto aiResponse;
        try
        {
            aiResponse = await _aiAssistantService.ChatAsync(userId, aiRequest);
        }
        catch (Exception) when (userId != room.HostUserId)
        {
            // Shared AI Mentor: if a guest doesn't have AI Pro quota, fall back to the host's AI context
            aiResponse = await _aiAssistantService.ChatAsync(room.HostUserId, aiRequest);
        }

        var questionMsg = new StudyPartyMessage
        {
            RoomId = room.Id,
            UserId = userId,
            SenderName = askerName,
            MessageType = "ai_question",
            Content = prompt,
            VideoTimestampSeconds = request?.VideoTimestampSeconds,
            SentAtUtc = now,
        };

        var answerMsg = new StudyPartyMessage
        {
            RoomId = room.Id,
            UserId = null,
            SenderName = "AI მენტორი",
            MessageType = "ai_answer",
            Content = string.IsNullOrWhiteSpace(aiResponse?.Reply)
                ? "ბოდიში, ამჯერად პასუხის მიღება ვერ მოხერხდა."
                : aiResponse.Reply,
            VideoTimestampSeconds = request?.VideoTimestampSeconds,
            SentAtUtc = now.AddMilliseconds(50),
        };

        _context.StudyPartyMessages.Add(questionMsg);
        _context.StudyPartyMessages.Add(answerMsg);
        await _context.SaveChangesAsync();

        return new StudyPartyAiExchangeDto(MapMessageDto(questionMsg), MapMessageDto(answerMsg));
    }

    public async Task<StudyPartyMemberDto?> GetMemberAsync(Guid userId, string rawCode)
    {
        var code = NormalizeCode(rawCode);
        var member = await _context.StudyPartyMembers
            .Include(m => m.User)
            .Include(m => m.Room)
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.Room != null && m.Room.Code == code && m.UserId == userId && !m.IsDeleted);

        if (member == null) return null;
        return new StudyPartyMemberDto(
            member.UserId,
            ResolveDisplayName(member.User),
            member.User?.AvatarUrl,
            member.Role,
            member.UsedFreeGuestPass,
            member.JoinedAt);
    }

    public async Task CloseRoomAsync(Guid userId, string rawCode)
    {
        var code = NormalizeCode(rawCode);
        var room = await _context.StudyPartyRooms.FirstOrDefaultAsync(r => r.Code == code);
        if (room == null)
            throw new StudyPartyException("ROOM_NOT_FOUND", "ოთახი ვერ მოიძებნა.", 404);
        if (room.HostUserId != userId)
            throw new StudyPartyException("FORBIDDEN", "მხოლოდ ოთახის შემქმნელს შეუძლია მისი დახურვა.", 403);

        room.IsActive = false;
        await _context.SaveChangesAsync();
    }

    private async Task<StudyPartyRoom?> LoadRoomFullAsync(string code)
    {
        return await _context.StudyPartyRooms
            .Include(r => r.Course)
            .Include(r => r.Lesson)
            .Include(r => r.HostUser)
            .Include(r => r.Members.Where(m => !m.IsDeleted)).ThenInclude(m => m.User)
            .Include(r => r.Messages.OrderByDescending(msg => msg.SentAtUtc).Take(80))
            .FirstOrDefaultAsync(r => r.Code == code);
    }

    private async Task<StudyPartyRoomDto> MapRoomDtoAsync(StudyPartyRoom room, Guid currentUserId, bool hasFullAccess)
    {
        var monthKey = CurrentMonthKey();
        var usedPasses = await CountUsedFreeGuestLessonsAsync(currentUserId, monthKey);

        var members = room.Members
            .OrderBy(m => m.JoinedAt)
            .Select(m => new StudyPartyMemberDto(
                m.UserId,
                ResolveDisplayName(m.User),
                m.User?.AvatarUrl,
                m.Role,
                m.UsedFreeGuestPass,
                m.JoinedAt))
            .ToList();

        var messages = room.Messages
            .OrderBy(m => m.SentAtUtc)
            .Select(MapMessageDto)
            .ToList();

        return new StudyPartyRoomDto(
            Id: room.Id,
            Code: room.Code,
            HostUserId: room.HostUserId,
            HostName: ResolveDisplayName(room.HostUser),
            CourseId: room.CourseId,
            CourseTitle: room.Course?.Title ?? "კურსი",
            LessonId: room.LessonId,
            LessonTitle: room.Lesson?.Title ?? "ლექცია",
            MaxParticipants: room.MaxParticipants,
            IsActive: room.IsActive,
            ExpiresAt: room.ExpiresAt,
            LastPositionSeconds: room.LastPositionSeconds,
            LastIsPlaying: room.LastIsPlaying,
            LastPlaybackRate: room.LastPlaybackRate,
            LastSyncAtUtc: room.LastSyncAtUtc,
            IsCurrentUserHost: room.HostUserId == currentUserId,
            GuestPassesUsedThisMonth: usedPasses,
            GuestPassesLimitPerMonth: MonthlyFreeGuestLectureLimit,
            CurrentUserHasFullAccess: hasFullAccess,
            Members: members,
            Messages: messages
        );
    }

    private static StudyPartyMessageDto MapMessageDto(StudyPartyMessage m) =>
        new(
            Id: m.Id,
            UserId: m.UserId,
            SenderName: m.SenderName,
            MessageType: m.MessageType,
            Content: m.Content,
            VideoTimestampSeconds: m.VideoTimestampSeconds,
            SentAtUtc: m.SentAtUtc
        );
}
