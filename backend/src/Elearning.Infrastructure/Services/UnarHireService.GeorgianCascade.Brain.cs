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
