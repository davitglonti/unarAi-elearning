using System.Net.Http.Headers;
using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Blocks known disposable / temporary email services (via static blocklist, live DNS MX exchange inspection,
/// and Debounce disposable API) and canonicalizes +alias / Gmail dot variants.
/// </summary>
public static class DisposableEmailValidator
{
    private static readonly HttpClient SharedHttpClient = new()
    {
        Timeout = TimeSpan.FromMilliseconds(2000)
    };

    private static readonly HashSet<string> TrustedMajorProviders = new(StringComparer.OrdinalIgnoreCase)
    {
        "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com",
        "yahoo.com", "icloud.com", "me.com", "proton.me", "protonmail.com",
        "mail.ru", "yandex.ru", "unarai.com"
    };

    private static readonly HashSet<string> DisposableDomains = new(StringComparer.OrdinalIgnoreCase)
    {
        "10minutemail.com", "10minutemail.net", "10minutemail.org", "10minutemail.co.uk", "10minutemail.de",
        "10minemail.com", "10mail.org", "20minutemail.com", "30minutemail.com", "33mail.com",
        "vtmpj.net", "cazlq.com", "inboxes.com", "tmail.ws",
        "anonaddy.me", "binkmail.com", "bobmail.info", "burnermail.io", "byom.de",
        "chammy.info", "crazymailing.com", "devnullmail.com", "discard.email", "discardmail.com",
        "dispostable.com", "dodgeit.com", "dropmail.me", "e4ward.com", "emailfake.com",
        "emailondeck.com", "fakeinbox.com", "fakemailgenerator.com", "filzmail.com", "generator.email",
        "getnada.com", "gishpuppy.com", "grr.la", "guerillamail.com", "guerrillamail.biz",
        "guerrillamail.com", "guerrillamail.de", "guerrillamail.info", "guerrillamail.net", "guerrillamail.org",
        "guerrillamailblock.com", "haltospam.com", "harakirimail.com", "hulapla.de", "inboxkitten.com",
        "incognitomail.org", "jetable.org", "kasmail.com", "kurzepost.de", "lifebyfood.com",
        "lookugly.com", "lr78.com", "luxusmail.org", "mail-temporaire.fr", "mail.gw",
        "mail.tm", "mailcatch.com", "maildrop.cc", "maileater.com", "mailexpire.com",
        "mailinator.com", "mailinator.net", "mailinator.org", "mailinator2.com", "mailnesia.com",
        "mailnull.com", "mailpoof.com", "mbx.cc", "mega.zik.dj", "meltmail.com",
        "mierdamail.com", "mintemail.com", "minuteinbox.com", "moakt.com", "mohmal.com",
        "msgos.com", "mytemp.email", "nada.email", "nervmich.net", "nervtmich.net",
        "netmails.net", "netzidiot.de", "no-spam.ws", "nobulk.com", "noclickemail.com",
        "nogmailspam.info", "nomail.xl.cx", "nomail2me.com", "nospam.ze.tc", "nospam4.us",
        "nospamfor.us", "nowmymail.com", "objectmail.com", "obobbo.com", "oneoffemail.com",
        "otherinbox.com", "owlpic.com", "pjjkp.com", "pokemail.net", "proxymail.eu",
        "punkass.com", "putthisinyourspamdatabase.com", "quickinbox.com", "rcpt.at", "recode.me",
        "regbypass.com", "rmqkr.net", "safe-mail.net", "safetymail.info", "sandelf.de",
        "saynotospams.com", "selfdestructingmail.com", "sendspamhere.com", "sharklasers.com", "shiftmail.com",
        "shitmail.me", "shortmail.net", "sibmail.com", "skeefmail.com", "slaskpost.se",
        "slopsbox.com", "smellfear.com", "snakemail.com", "sneakemail.com", "snkmail.com",
        "sofimail.com", "sofort-mail.de", "sogetthis.com", "soodonims.com", "spam.la",
        "spam4.me", "spamavert.com", "spambob.com", "spambog.com", "spambog.de",
        "spambog.ru", "spambox.us", "spamcannon.com", "spamcero.com", "spamcorptastic.com",
        "spamcowboy.com", "spamday.com", "spamex.com", "spamfree24.org", "spamgourmet.com",
        "spamherelots.com", "spamhereplease.com", "spamhole.com", "spaml.com", "spammotel.com",
        "spamobox.com", "spamspot.com", "spamthis.co.uk", "spamthisplease.com", "speed.1s.fr",
        "supergreatmail.com", "supermailer.jp", "suremail.info", "teewars.org", "teleworm.us",
        "temp-mail.io", "temp-mail.org", "temp-mail.ru", "tempail.com", "tempalias.com",
        "tempe-mail.com", "tempemail.biz", "tempemail.co", "tempemail.com", "tempemail.net",
        "tempinbox.co.uk", "tempinbox.com", "tempmail.com", "tempmail.de", "tempmail.eu",
        "tempmail.it", "tempmail.net", "tempmail.org", "tempmail2.com", "tempmailaddress.com",
        "tempmaildemo.com", "tempmailer.com", "tempmailo.com", "tempomail.fr", "temporaryemail.net",
        "temporaryforwarding.com", "temporaryinbox.com", "tempr.email", "thanksnospam.info", "thankyou2010.com",
        "thisisnotmyrealemail.com", "throwawayemailaddress.com", "throwawaymail.com", "tilien.com", "tmailinator.com",
        "tmpmail.net", "tmpmail.org", "tradermail.info", "trash-amil.com", "trash-mail.at",
        "trash-mail.com", "trash-mail.de", "trash2009.com", "trashemail.de", "trashmail.at",
        "trashmail.com", "trashmail.de", "trashmail.me", "trashmail.net", "trashmail.org",
        "trashymail.com", "tyldd.com", "uggsrock.com", "upliftnow.com", "uplipht.com",
        "venompen.com", "veryrealemail.com", "viditag.com", "viewcastmedia.com", "webm4il.info",
        "wegwerfadresse.de", "wegwerfemail.de", "wegwerfmail.de", "wegwerfmail.net", "wegwerfmail.org",
        "wh4f.org", "whyspam.me", "willselfdestruct.com", "winemaven.info", "wronghead.com",
        "wuzupmail.net", "xagloo.com", "xemaps.com", "xents.com", "xmaily.com",
        "xoxy.net", "yep.it", "yogamaven.com", "yomail.info", "yopmail.com",
        "yopmail.fr", "yopmail.net", "yuurok.com", "zehnminutenmail.de", "zippymail.info",
        "zoemail.org"
    };

    public static bool IsDisposableEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email)) return false;
        var atIdx = email.LastIndexOf('@');
        if (atIdx < 0 || atIdx == email.Length - 1) return false;

        var domain = email[(atIdx + 1)..].Trim().TrimEnd('.').ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(domain)) return false;

        if (DisposableDomains.Contains(domain))
            return true;

        // Also block subdomains of disposable providers (e.g., foo.10minutemail.com, mail.yopmail.com)
        var dotIdx = domain.IndexOf('.');
        while (dotIdx >= 0 && dotIdx < domain.Length - 1)
        {
            var parent = domain[(dotIdx + 1)..];
            if (DisposableDomains.Contains(parent))
                return true;
            dotIdx = domain.IndexOf('.', dotIdx + 1);
        }

        return false;
    }

    public static async Task<bool> IsDisposableEmailAsync(
        string? email,
        IMemoryCache? cache = null,
        HttpClient? httpClient = null,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(email)) return false;
        var atIdx = email.LastIndexOf('@');
        if (atIdx < 0 || atIdx == email.Length - 1) return false;

        var domain = email[(atIdx + 1)..].Trim().TrimEnd('.').ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(domain)) return false;

        if (TrustedMajorProviders.Contains(domain))
            return false;

        if (IsDisposableEmail(email))
            return true;

        var cacheKey = $"unarai:disposable-domain:{domain}";
        if (cache != null && cache.TryGetValue(cacheKey, out bool cachedResult))
            return cachedResult;

        var client = httpClient ?? SharedHttpClient;
        var (detectedDisposable, definitive) = await CheckDomainLiveAsync(domain, client, cancellationToken);

        if (cache != null)
        {
            var ttl = definitive ? TimeSpan.FromHours(12) : TimeSpan.FromMinutes(5);
            cache.Set(cacheKey, detectedDisposable, ttl);
        }

        return detectedDisposable;
    }

    private static async Task<(bool IsDisposable, bool Definitive)> CheckDomainLiveAsync(
        string domain,
        HttpClient client,
        CancellationToken cancellationToken)
    {
        try
        {
            using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(TimeSpan.FromMilliseconds(2200));

            var mxTask = CheckMxViaDohAsync(domain, client, cts.Token);
            var debounceTask = CheckDebounceApiAsync(domain, client, cts.Token);
            await Task.WhenAll(mxTask, debounceTask);

            var (mxBlocked, mxDefinitive) = mxTask.Result;
            var (debounceBlocked, debounceDefinitive) = debounceTask.Result;

            return (mxBlocked || debounceBlocked, mxDefinitive || debounceDefinitive);
        }
        catch
        {
            return (false, false);
        }
    }

    private static async Task<(bool IsBlocked, bool Definitive)> CheckMxViaDohAsync(
        string domain,
        HttpClient client,
        CancellationToken cancellationToken)
    {
        try
        {
            using var req = new HttpRequestMessage(
                HttpMethod.Get,
                $"https://cloudflare-dns.com/dns-query?name={Uri.EscapeDataString(domain)}&type=MX");
            req.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/dns-json"));

            using var resp = await client.SendAsync(req, cancellationToken);
            if (!resp.IsSuccessStatusCode) return (false, false);

            await using var stream = await resp.Content.ReadAsStreamAsync(cancellationToken);
            using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);

            if (doc.RootElement.TryGetProperty("Answer", out var answers) && answers.ValueKind == JsonValueKind.Array)
            {
                foreach (var ans in answers.EnumerateArray())
                {
                    var data = ans.TryGetProperty("data", out var dataEl) ? dataEl.GetString() : null;
                    if (string.IsNullOrWhiteSpace(data)) continue;

                    // MX data format: "50 prd-smtp.10minutemail.com."
                    var parts = data.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                    var mxHost = (parts.Length >= 2 ? parts[^1] : parts[0]).Trim().TrimEnd('.').ToLowerInvariant();
                    if (!string.IsNullOrWhiteSpace(mxHost) && IsDisposableEmail($"probe@{mxHost}"))
                        return (true, true);
                }
            }

            return (false, true);
        }
        catch
        {
            return (false, false);
        }
    }

    private static async Task<(bool IsBlocked, bool Definitive)> CheckDebounceApiAsync(
        string domain,
        HttpClient client,
        CancellationToken cancellationToken)
    {
        try
        {
            using var resp = await client.GetAsync(
                $"https://disposable.debounce.io/?email={Uri.EscapeDataString($"check@{domain}")}",
                cancellationToken);
            if (!resp.IsSuccessStatusCode) return (false, false);

            await using var stream = await resp.Content.ReadAsStreamAsync(cancellationToken);
            using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);

            if (doc.RootElement.TryGetProperty("disposable", out var dispEl))
            {
                var isDisp = dispEl.ValueKind == JsonValueKind.True ||
                             (dispEl.ValueKind == JsonValueKind.String &&
                              string.Equals(dispEl.GetString(), "true", StringComparison.OrdinalIgnoreCase));
                return (isDisp, true);
            }

            return (false, true);
        }
        catch
        {
            return (false, false);
        }
    }

    public static string CanonicalizeEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email)) return string.Empty;
        var trimmed = email.Trim().ToLowerInvariant();
        var atIdx = trimmed.LastIndexOf('@');
        if (atIdx <= 0 || atIdx == trimmed.Length - 1) return trimmed;

        var local = trimmed[..atIdx];
        var domain = trimmed[(atIdx + 1)..];

        var plusIdx = local.IndexOf('+');
        if (plusIdx > 0)
            local = local[..plusIdx];

        if (domain is "gmail.com" or "googlemail.com")
        {
            local = local.Replace(".", string.Empty, StringComparison.Ordinal);
            domain = "gmail.com";
        }

        return $"{local}@{domain}";
    }
}
