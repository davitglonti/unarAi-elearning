using Elearning.Application.DTOs;
using Elearning.Domain.Entities;

namespace Elearning.Infrastructure.Services;

public partial class DeviceSecurityService
{
    public static string BuildSuspensionMessage(string? reason) =>
        string.IsNullOrWhiteSpace(reason)
            ? "თქვენი ანგარიში დროებით შეზღუდულია უსაფრთხოების წესების დარღვევის გამო."
            : $"თქვენი ანგარიში დროებით შეზღუდულია: {reason}";

    public static (int Score, string Level, List<string> Reasons) ComputeRisk(
        int activeDevicesCount,
        int uniqueIps24h,
        int uniqueIps7d,
        int concurrentBlocks7d,
        int takeovers7d,
        int deviceLimitBlocks7d,
        bool isSuspended)
    {
        var score = 0;
        var reasons = new List<string>();

        if (concurrentBlocks7d > 0)
        {
            score += Math.Min(45, concurrentBlocks7d * 15);
            reasons.Add($"ერთდროული ყურების მცდელობა: {concurrentBlocks7d}");
        }

        if (deviceLimitBlocks7d > 0)
        {
            score += Math.Min(40, deviceLimitBlocks7d * 25);
            reasons.Add($"4-მოწყობილობის ლიმიტის გადაჭარბება: {deviceLimitBlocks7d}");
        }

        if (takeovers7d >= 2)
        {
            score += Math.Min(30, (takeovers7d - 1) * 10);
            reasons.Add($"ხშირი მოწყობილობის გადმორთვა: {takeovers7d}");
        }

        if (uniqueIps24h >= 4)
        {
            score += 30;
            reasons.Add($"{uniqueIps24h} განსხვავებული IP (24 სთ)");
        }
        else if (uniqueIps24h == 3)
        {
            score += 15;
            reasons.Add("3 განსხვავებული IP (24 სთ)");
        }

        if (uniqueIps7d >= 6)
        {
            score += 15;
            reasons.Add($"{uniqueIps7d} IP მისამართი (7 დღე)");
        }
        else if (uniqueIps7d >= 4)
        {
            score += 5;
        }

        if (activeDevicesCount >= MaxBoundDevices)
        {
            score += 10;
            reasons.Add($"მიბმულია მაქს. {activeDevicesCount}/{MaxBoundDevices} მოწყობილობა");
        }

        if (isSuspended)
        {
            score = Math.Max(score, 90);
            reasons.Insert(0, "ანგარიში დაბლოკილია");
        }

        score = Math.Clamp(score, 0, 100);
        var level = score >= 50 || isSuspended
            ? "High"
            : score >= 20
                ? "Medium"
                : "Low";

        return (score, level, reasons);
    }

    public static (string DeviceName, string Browser, string OsName, string DeviceType) ParseUserAgent(string? userAgent)
    {
        var ua = (userAgent ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(ua))
        {
            return ("უცნობი ბრაუზერი", "Unknown", "Unknown", "Desktop");
        }

        var browser = "ბრაუზერი";
        if (ua.Contains("Edg/", StringComparison.OrdinalIgnoreCase)) browser = "Edge";
        else if (ua.Contains("OPR/", StringComparison.OrdinalIgnoreCase) || ua.Contains("Opera", StringComparison.OrdinalIgnoreCase)) browser = "Opera";
        else if (ua.Contains("Chrome/", StringComparison.OrdinalIgnoreCase) && !ua.Contains("Edg/", StringComparison.OrdinalIgnoreCase)) browser = "Chrome";
        else if (ua.Contains("Firefox/", StringComparison.OrdinalIgnoreCase)) browser = "Firefox";
        else if (ua.Contains("Safari/", StringComparison.OrdinalIgnoreCase) && !ua.Contains("Chrome/", StringComparison.OrdinalIgnoreCase)) browser = "Safari";

        var osName = "Unknown OS";
        var deviceType = "Desktop";
        if (ua.Contains("iPhone", StringComparison.OrdinalIgnoreCase))
        {
            osName = "iPhone (iOS)";
            deviceType = "Mobile";
        }
        else if (ua.Contains("iPad", StringComparison.OrdinalIgnoreCase))
        {
            osName = "iPadOS";
            deviceType = "Tablet";
        }
        else if (ua.Contains("Android", StringComparison.OrdinalIgnoreCase))
        {
            osName = "Android";
            deviceType = ua.Contains("Mobile", StringComparison.OrdinalIgnoreCase) ? "Mobile" : "Tablet";
        }
        else if (ua.Contains("Windows", StringComparison.OrdinalIgnoreCase))
        {
            osName = "Windows";
        }
        else if (ua.Contains("Mac OS X", StringComparison.OrdinalIgnoreCase) || ua.Contains("Macintosh", StringComparison.OrdinalIgnoreCase))
        {
            osName = "macOS";
        }
        else if (ua.Contains("Linux", StringComparison.OrdinalIgnoreCase))
        {
            osName = "Linux";
        }

        return ($"{browser} • {osName}", browser, osName, deviceType);
    }

    private static UserDeviceDto MapDeviceDto(UserDevice d, string? currentDeviceId) => new()
    {
        Id = d.Id,
        DeviceId = d.DeviceId,
        DeviceName = d.DeviceName,
        Browser = d.Browser,
        OsName = d.OsName,
        DeviceType = d.DeviceType,
        LastIpAddress = d.LastIpAddress,
        FirstSeenAt = d.FirstSeenAt,
        LastActiveAt = d.LastActiveAt,
        IsCurrentDevice = !string.IsNullOrEmpty(currentDeviceId) && string.Equals(d.DeviceId, currentDeviceId, StringComparison.Ordinal),
        IsRevoked = d.IsRevoked,
        RevokedAt = d.RevokedAt
    };

    private static string MapEventLabel(string eventType) => eventType switch
    {
        "LOGIN" => "შესვლა (ელ-ფოსტა/პაროლი)",
        "GOOGLE_LOGIN" => "Google-ით შესვლა",
        "REGISTER" => "რეგისტრაცია",
        "DEVICE_REGISTERED" => "ახალი მოწყობილობა მიება",
        "DEVICE_FIFO_REVOKED" => "ძველი მოწყობილობის ავტომატური ჩანაცვლება (FIFO)",
        "DEVICE_LIMIT_BLOCKED" => "4 მოწყობილობის ლიმიტზე დაბლოკვა",
        "CONCURRENT_PLAYBACK_BLOCKED" => "ერთდროული ვიდეო ყურების დაბლოკვა",
        "PLAYBACK_TAKEOVER" => "სხვა მოწყობილობაზე ვიდეოს გადმორთვა",
        "DEVICE_REMOVED" => "მოწყობილობის წაშლა",
        "LOGOUT_ALL" => "ყველა სხვა სესიის გაუქმება",
        "SESSION_IP_ACTIVE" => "ახალი IP მისამართით აქტივობა",
        "ACCOUNT_SUSPENDED" => "ანგარიში დაიბლოკა",
        "ACCOUNT_UNSUSPENDED" => "ანგარიში განიბლოკა",
        _ => eventType
    };

    private static string NormalizeDeviceId(string? deviceId)
    {
        var trimmed = (deviceId ?? string.Empty).Trim();
        return trimmed.Length > 128 ? trimmed[..128] : trimmed;
    }

    private static string NormalizeIp(string? ipAddress)
    {
        var trimmed = (ipAddress ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(trimmed)) return string.Empty;
        return trimmed.Length > 64 ? trimmed[..64] : trimmed;
    }

    private static bool ShouldLogDebounced(string key, TimeSpan window, DateTime now)
    {
        if (DebouncedEvents.Count > 2000)
        {
            foreach (var k in DebouncedEvents.Keys.Take(500))
            {
                DebouncedEvents.TryRemove(k, out _);
            }
        }

        var accepted = false;
        DebouncedEvents.AddOrUpdate(
            key,
            _ =>
            {
                accepted = true;
                return now;
            },
            (_, prev) =>
            {
                if ((now - prev) >= window)
                {
                    accepted = true;
                    return now;
                }
                accepted = false;
                return prev;
            });

        return accepted;
    }
}
