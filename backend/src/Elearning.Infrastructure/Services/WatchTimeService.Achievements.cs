using System.Text.Json;
using Elearning.Application.DTOs;

namespace Elearning.Infrastructure.Services;

public partial class WatchTimeService
{
    private readonly record struct AchievementMetrics(
        int TotalWatchMinutes,
        int TotalCompletedLessonsCount,
        int WatchedCoursesCount,
        int ActiveStudyDaysTotal,
        int LessonNotesCount,
        int PassedQuizzesCount,
        int LessonRatingsCount,
        int BestStreakMetric,
        int FlashcardReviewsCount,
        int WeeklyProgressPercent,
        int CompletedCoursesCount,
        int CertificatesCount,
        int AiRequestsCount);

    private readonly record struct AchievementEvaluationResult(
        List<AchievementLevelDto> Levels,
        AchievementLevelDto CurrentLevel,
        List<StudentAchievementBadgeDto> Achievements,
        int TotalXp,
        int NextLevelMinXp,
        int BonusAiDailyLimit);

    private static AchievementEvaluationResult BuildAchievementLevels(
        string? achievementRewardsJson,
        AchievementMetrics metrics)
    {
        static StudentAchievementBadgeDto BuildAchievement(
            string key,
            string title,
            string description,
            string category,
            int xpReward,
            string actionKey,
            string actionLabel,
            int current,
            int target,
            bool levelUnlocked = true)
        {
            var safeTarget = Math.Max(1, target);
            var clamped = Math.Min(safeTarget, Math.Max(0, current));
            var unlocked = levelUnlocked && current >= safeTarget;
            return new StudentAchievementBadgeDto
            {
                Key = key,
                Title = title,
                Description = description,
                Category = category,
                XpReward = xpReward,
                ActionKey = actionKey,
                ActionLabel = actionLabel,
                Unlocked = unlocked,
                ProgressCurrent = levelUnlocked ? (unlocked ? safeTarget : clamped) : 0,
                ProgressTarget = safeTarget,
                ProgressPercent = levelUnlocked
                    ? (unlocked ? 100 : (int)Math.Round((double)clamped / safeTarget * 100.0))
                    : 0
            };
        }

        var rewardConfigMap = ParseAchievementRewardConfig(achievementRewardsJson);

        var levelDefs = new (int LevelNumber, string Title, string Subtitle, Func<bool, List<StudentAchievementBadgeDto>> BuildQuests)[]
        {
            (1, "დამწყები მკვლევარი", "10 საბაზისო დავალება პლატფორმაზე პირველი ნაბიჯებისთვის", (isUnlocked) => new List<StudentAchievementBadgeDto>
            {
                BuildAchievement("l1_watch_5m", "პირველი 5 წუთი", "უყურეთ ვიდეო-ლექციებს მინიმუმ 5 წუთი", "onboarding", 25, "continue-course", "ლექციის გახსნა", metrics.TotalWatchMinutes, 5, isUnlocked),
                BuildAchievement("l1_watch_15m", "15 წუთი სწავლაში", "დააგროვეთ 15 წუთი სასწავლო დრო", "onboarding", 35, "continue-course", "ყურების გაგრძელება", metrics.TotalWatchMinutes, 15, isUnlocked),
                BuildAchievement("l1_watch_30m", "ნახევარი საათი", "დააგროვეთ 30 წუთი სასწავლო დრო", "onboarding", 45, "continue-course", "ყურების გაგრძელება", metrics.TotalWatchMinutes, 30, isUnlocked),
                BuildAchievement("l1_lesson_1", "პირველი ლექცია", "დაასრულეთ პირველი ლექცია", "mastery", 40, "continue-course", "ლექციის დასრულება", metrics.TotalCompletedLessonsCount, 1, isUnlocked),
                BuildAchievement("l1_lesson_2", "2 ლექცია", "წარმატებით დაასრულეთ 2 ლექცია", "mastery", 50, "continue-course", "შემდეგი ლექცია", metrics.TotalCompletedLessonsCount, 2, isUnlocked),
                BuildAchievement("l1_course_1", "პირველი კურსი", "დაიწყეთ სწავლა მინიმუმ 1 კურსში", "onboarding", 30, "courses", "კურსების ნახვა", metrics.WatchedCoursesCount, 1, isUnlocked),
                BuildAchievement("l1_days_2", "2 აქტიური დღე", "ისწავლეთ სულ მცირე 2 სხვადასხვა დღეს", "streak", 40, "continue-course", "სწავლა დღეს", metrics.ActiveStudyDaysTotal, 2, isUnlocked),
                BuildAchievement("l1_note_1", "პირველი ჩანიშვნა", "შეინახეთ 1 სასწავლო ჩანიშვნა ლექციაში", "mastery", 35, "continue-course", "ჩანიშვნის დამატება", metrics.LessonNotesCount, 1, isUnlocked),
                BuildAchievement("l1_quiz_1", "პირველი ქვიზი", "წარმატებით ჩააბარეთ 1 ქვიზი", "mastery", 50, "continue-course", "ქვიზზე გადასვლა", metrics.PassedQuizzesCount, 1, isUnlocked),
                BuildAchievement("l1_rate_1", "პირველი შეფასება", "შეაფასეთ 1 ლექცია ვარსკვლავებით", "onboarding", 30, "continue-course", "ლექციის შეფასება", metrics.LessonRatingsCount, 1, isUnlocked),
            }),
            (2, "აქტიური სტუდენტი", "12 დავალება სწავლის რიტმისა და პრაქტიკის გასაძლიერებლად", (isUnlocked) => new List<StudentAchievementBadgeDto>
            {
                BuildAchievement("l2_watch_60m", "1 საათი ცოდნაში", "დააგროვეთ 60 წუთი ვიდეო-ლექციებში", "mastery", 60, "continue-course", "ყურების გაგრძელება", metrics.TotalWatchMinutes, 60, isUnlocked),
                BuildAchievement("l2_watch_120m", "2 საათი ცოდნაში", "დააგროვეთ 120 წუთი სწავლაში", "mastery", 80, "continue-course", "ყურების გაგრძელება", metrics.TotalWatchMinutes, 120, isUnlocked),
                BuildAchievement("l2_lesson_4", "4 ლექციის ეტაპი", "დაასრულეთ 4 ლექცია", "mastery", 60, "continue-course", "შემდეგი ლექცია", metrics.TotalCompletedLessonsCount, 4, isUnlocked),
                BuildAchievement("l2_lesson_6", "6 ლექციის ეტაპი", "დაასრულეთ 6 ლექცია", "mastery", 75, "continue-course", "შემდეგი ლექცია", metrics.TotalCompletedLessonsCount, 6, isUnlocked),
                BuildAchievement("l2_course_2", "2 კურსის მკვლევარი", "ისწავლეთ 2 განსხვავებულ კურსში", "onboarding", 60, "courses", "კურსების ნახვა", metrics.WatchedCoursesCount, 2, isUnlocked),
                BuildAchievement("l2_streak_3", "3-დღიანი სტრიქი", "ისწავლეთ ზედიზედ 3 დღე", "streak", 80, "continue-course", "რიტმის შენარჩუნება", metrics.BestStreakMetric, 3, isUnlocked),
                BuildAchievement("l2_days_4", "4 აქტიური დღე", "დააგროვეთ სულ 4 აქტიური სასწავლო დღე", "streak", 60, "continue-course", "სწავლა დღეს", metrics.ActiveStudyDaysTotal, 4, isUnlocked),
                BuildAchievement("l2_note_3", "3 კონსპექტი", "შეინახეთ მინიმუმ 3 სასწავლო ჩანიშვნა", "mastery", 65, "continue-course", "ჩანიშვნის დამატება", metrics.LessonNotesCount, 3, isUnlocked),
                BuildAchievement("l2_quiz_2", "2 ჩაბარებული ქვიზი", "წარმატებით ჩააბარეთ 2 განსხვავებული ქვიზი", "mastery", 75, "continue-course", "ქვიზზე გადასვლა", metrics.PassedQuizzesCount, 2, isUnlocked),
                BuildAchievement("l2_flash_3", "3 ფლეშბარათი", "გადაიმეორეთ მინიმუმ 3 AI ფლეშბარათი", "mastery", 60, "continue-course", "ფლეშბარათები", metrics.FlashcardReviewsCount, 3, isUnlocked),
                BuildAchievement("l2_rate_2", "აქტიური შემფასებელი", "შეაფასეთ 2 ლექცია", "onboarding", 45, "continue-course", "ლექციის შეფასება", metrics.LessonRatingsCount, 2, isUnlocked),
                BuildAchievement("l2_week_50", "კვირის ნახევარი", "შეასრულეთ კვირის მიზნის მინიმუმ 50%", "goal", 70, "settings-goal", "მიზნის ნახვა", metrics.WeeklyProgressPercent, 50, isUnlocked),
            }),
            (3, "პრაქტიკოსი", "12 დავალება სიღრმისეული ცოდნისა და სტაბილური პროგრესისთვის", (isUnlocked) => new List<StudentAchievementBadgeDto>
            {
                BuildAchievement("l3_watch_240m", "4 საათი პრაქტიკაში", "დააგროვეთ 4 საათი (240 წთ) სწავლა", "mastery", 90, "continue-course", "ყურების გაგრძელება", metrics.TotalWatchMinutes, 240, isUnlocked),
                BuildAchievement("l3_watch_360m", "6 საათი პრაქტიკაში", "დააგროვეთ 6 საათი (360 წთ) სწავლა", "mastery", 110, "continue-course", "ყურების გაგრძელება", metrics.TotalWatchMinutes, 360, isUnlocked),
                BuildAchievement("l3_lesson_10", "10 ლექციის ეტაპი", "დაასრულეთ 10 ლექცია", "mastery", 100, "continue-course", "შემდეგი ლექცია", metrics.TotalCompletedLessonsCount, 10, isUnlocked),
                BuildAchievement("l3_lesson_14", "14 ლექციის ეტაპი", "დაასრულეთ 14 ლექცია", "mastery", 115, "continue-course", "შემდეგი ლექცია", metrics.TotalCompletedLessonsCount, 14, isUnlocked),
                BuildAchievement("l3_course_3", "3 კურსის ოსტატი", "ისწავლეთ 3 განსხვავებულ კურსში", "onboarding", 90, "courses", "კურსების ნახვა", metrics.WatchedCoursesCount, 3, isUnlocked),
                BuildAchievement("l3_streak_5", "5-დღიანი სტრიქი", "ისწავლეთ ზედიზედ 5 დღე", "streak", 120, "continue-course", "რიტმის შენარჩუნება", metrics.BestStreakMetric, 5, isUnlocked),
                BuildAchievement("l3_days_7", "7 აქტიური დღე", "დააგროვეთ სულ 7 აქტიური დღე", "streak", 90, "continue-course", "სწავლა დღეს", metrics.ActiveStudyDaysTotal, 7, isUnlocked),
                BuildAchievement("l3_note_5", "5 კონსპექტი", "შეინახეთ 5 ჩანიშვნა ლექციებში", "mastery", 85, "continue-course", "ჩანიშვნის დამატება", metrics.LessonNotesCount, 5, isUnlocked),
                BuildAchievement("l3_quiz_4", "4 ჩაბარებული ქვიზი", "ჩააბარეთ 4 განსხვავებული ქვიზი", "mastery", 110, "continue-course", "ქვიზზე გადასვლა", metrics.PassedQuizzesCount, 4, isUnlocked),
                BuildAchievement("l3_flash_8", "8 ფლეშბარათი", "გადაიმეორეთ 8 AI ფლეშბარათი", "mastery", 90, "continue-course", "ფლეშბარათები", metrics.FlashcardReviewsCount, 8, isUnlocked),
                BuildAchievement("l3_rate_4", "4 ლექციის შეფასება", "დატოვეთ შეფასება 4 ლექციაზე", "onboarding", 70, "continue-course", "ლექციის შეფასება", metrics.LessonRatingsCount, 4, isUnlocked),
                BuildAchievement("l3_week_100", "კვირის მიზანი 100%", "შეასრულეთ მიმდინარე კვირის მიზანი სრულად", "goal", 120, "settings-goal", "მიზნის ნახვა", metrics.WeeklyProgressPercent, 100, isUnlocked),
            }),
            (4, "პროფესიონალი", "14 დავალება სრული კურსის დახურვისა და სერტიფიცირებისთვის", (isUnlocked) => new List<StudentAchievementBadgeDto>
            {
                BuildAchievement("l4_watch_600m", "10 საათი ცოდნაში", "დააგროვეთ 10 საათი (600 წთ) სწავლა", "mastery", 140, "continue-course", "ყურების გაგრძელება", metrics.TotalWatchMinutes, 600, isUnlocked),
                BuildAchievement("l4_watch_720m", "12 საათი ცოდნაში", "დააგროვეთ 12 საათი (720 წთ) სწავლა", "mastery", 160, "continue-course", "ყურების გაგრძელება", metrics.TotalWatchMinutes, 720, isUnlocked),
                BuildAchievement("l4_lesson_18", "18 ლექციის ეტაპი", "დაასრულეთ 18 ლექცია", "mastery", 130, "continue-course", "შემდეგი ლექცია", metrics.TotalCompletedLessonsCount, 18, isUnlocked),
                BuildAchievement("l4_lesson_22", "22 ლექციის ეტაპი", "დაასრულეთ 22 ლექცია", "mastery", 150, "continue-course", "შემდეგი ლექცია", metrics.TotalCompletedLessonsCount, 22, isUnlocked),
                BuildAchievement("l4_course_done_1", "დასრულებული კურსი", "დახურეთ მინიმუმ 1 კურსი 100%-ით", "certificate", 180, "continue-course", "კურსის დასრულება", metrics.CompletedCoursesCount, 1, isUnlocked),
                BuildAchievement("l4_cert_1", "პირველი სერტიფიკატი", "მოიპოვეთ 1 ოფიციალური სერტიფიკატი", "certificate", 200, "certificates", "სერტიფიკატები", metrics.CertificatesCount, 1, isUnlocked),
                BuildAchievement("l4_course_4", "4 კურსის გამოცდილება", "ისწავლეთ 4 განსხვავებულ კურსში", "onboarding", 120, "courses", "კურსების ნახვა", metrics.WatchedCoursesCount, 4, isUnlocked),
                BuildAchievement("l4_streak_7", "7-დღიანი სტრიქი", "შეინარჩუნეთ სტრიქი 7 დღე ზედიზედ", "streak", 160, "continue-course", "რიტმის შენარჩუნება", metrics.BestStreakMetric, 7, isUnlocked),
                BuildAchievement("l4_days_12", "12 აქტიური დღე", "დააგროვეთ სულ 12 აქტიური დღე", "streak", 130, "continue-course", "სწავლა დღეს", metrics.ActiveStudyDaysTotal, 12, isUnlocked),
                BuildAchievement("l4_note_10", "10 კონსპექტი", "შეინახეთ 10 სასწავლო ჩანიშვნა", "mastery", 120, "continue-course", "ჩანიშვნის დამატება", metrics.LessonNotesCount, 10, isUnlocked),
                BuildAchievement("l4_quiz_7", "7 ჩაბარებული ქვიზი", "წარმატებით ჩააბარეთ 7 ქვიზი", "mastery", 150, "continue-course", "ქვიზზე გადასვლა", metrics.PassedQuizzesCount, 7, isUnlocked),
                BuildAchievement("l4_flash_15", "15 ფლეშბარათი", "გადაიმეორეთ 15 AI ფლეშბარათი", "mastery", 130, "continue-course", "ფლეშბარათები", metrics.FlashcardReviewsCount, 15, isUnlocked),
                BuildAchievement("l4_rate_6", "6 ლექციის შეფასება", "შეაფასეთ 6 ლექცია", "onboarding", 100, "continue-course", "ლექციის შეფასება", metrics.LessonRatingsCount, 6, isUnlocked),
                BuildAchievement("l4_ai_10", "AI პრაქტიკოსი", "გამოიყენეთ AI ასისტენტი 10-ჯერ", "mastery", 120, "continue-course", "AI სტუდია", metrics.AiRequestsCount, 10, isUnlocked),
            }),
            (5, "UnarAi ექსპერტი", "15 ელიტური დავალება მაქსიმალური ოსტატობისა და სერტიფიცირებისთვის", (isUnlocked) => new List<StudentAchievementBadgeDto>
            {
                BuildAchievement("l5_watch_1080m", "18 საათი ცოდნაში", "დააგროვეთ 18 საათი (1080 წთ) სწავლა", "mastery", 200, "continue-course", "ყურების გაგრძელება", metrics.TotalWatchMinutes, 1080, isUnlocked),
                BuildAchievement("l5_watch_1500m", "25 საათი ცოდნაში", "დააგროვეთ 25 საათი (1500 წთ) სწავლა", "mastery", 250, "continue-course", "ყურების გაგრძელება", metrics.TotalWatchMinutes, 1500, isUnlocked),
                BuildAchievement("l5_lesson_30", "30 ლექციის ეტაპი", "დაასრულეთ 30 ლექცია", "mastery", 180, "continue-course", "შემდეგი ლექცია", metrics.TotalCompletedLessonsCount, 30, isUnlocked),
                BuildAchievement("l5_lesson_40", "40 ლექციის ეტაპი", "დაასრულეთ 40 ლექცია", "mastery", 220, "continue-course", "შემდეგი ლექცია", metrics.TotalCompletedLessonsCount, 40, isUnlocked),
                BuildAchievement("l5_course_done_2", "2 სრული კურსი", "დაასრულეთ მინიმუმ 2 კურსი 100%-ით", "certificate", 250, "continue-course", "კურსის დასრულება", metrics.CompletedCoursesCount, 2, isUnlocked),
                BuildAchievement("l5_cert_2", "ორმაგი სერტიფიკატი", "მოიპოვეთ 2 ოფიციალური სერტიფიკატი", "certificate", 300, "certificates", "სერტიფიკატები", metrics.CertificatesCount, 2, isUnlocked),
                BuildAchievement("l5_course_5", "5 კურსის ოსტატი", "ისწავლეთ 5 განსხვავებულ კურსში", "onboarding", 180, "courses", "კურსების ნახვა", metrics.WatchedCoursesCount, 5, isUnlocked),
                BuildAchievement("l5_streak_14", "14-დღიანი სტრიქი", "შეინარჩუნეთ სტრიქი 14 დღე ზედიზედ", "streak", 260, "continue-course", "რიტმის შენარჩუნება", metrics.BestStreakMetric, 14, isUnlocked),
                BuildAchievement("l5_days_20", "20 აქტიური დღე", "დააგროვეთ სულ 20 აქტიური დღე", "streak", 200, "continue-course", "სწავლა დღეს", metrics.ActiveStudyDaysTotal, 20, isUnlocked),
                BuildAchievement("l5_note_15", "15 კონსპექტი", "შეინახეთ 15 სასწავლო ჩანიშვნა", "mastery", 180, "continue-course", "ჩანიშვნის დამატება", metrics.LessonNotesCount, 15, isUnlocked),
                BuildAchievement("l5_quiz_12", "12 ჩაბარებული ქვიზი", "ჩააბარეთ 12 განსხვავებული ქვიზი", "mastery", 220, "continue-course", "ქვიზზე გადასვლა", metrics.PassedQuizzesCount, 12, isUnlocked),
                BuildAchievement("l5_flash_25", "25 ფლეშბარათი", "გადაიმეორეთ 25 AI ფლეშბარათი", "mastery", 190, "continue-course", "ფლეშბარათები", metrics.FlashcardReviewsCount, 25, isUnlocked),
                BuildAchievement("l5_rate_10", "10 ლექციის შეფასება", "შეაფასეთ 10 ლექცია", "onboarding", 150, "continue-course", "ლექციის შეფასება", metrics.LessonRatingsCount, 10, isUnlocked),
                BuildAchievement("l5_ai_25", "AI მენტორის ოსტატი", "გამოიყენეთ AI ასისტენტი 25-ჯერ", "mastery", 190, "continue-course", "AI სტუდია", metrics.AiRequestsCount, 25, isUnlocked),
                BuildAchievement("l5_week_100", "უწყვეტი კვირა", "შეასრულეთ კვირის მიზანი 100%-ით", "goal", 200, "settings-goal", "მიზნის ნახვა", metrics.WeeklyProgressPercent, 100, isUnlocked),
            }),
        };

        var levels = new List<AchievementLevelDto>(levelDefs.Length);
        var previousLevelCompleted = true; // Level 1 always starts unlocked
        var bonusAiDailyLimit = 0;

        foreach (var def in levelDefs)
        {
            var isUnlocked = previousLevelCompleted;
            var quests = def.BuildQuests(isUnlocked);
            var completedQuests = quests.Count(q => q.Unlocked);
            var totalQuests = quests.Count;
            var isCompleted = isUnlocked && totalQuests > 0 && completedQuests >= totalQuests;
            var progressPct = isUnlocked && totalQuests > 0
                ? (int)Math.Round((double)completedQuests / totalQuests * 100.0)
                : 0;

            var hasRewardCfg = rewardConfigMap.TryGetValue(def.LevelNumber, out var rc);
            var rewardEnabled = hasRewardCfg && rc.Enabled;
            var rewardType = hasRewardCfg && !string.IsNullOrWhiteSpace(rc.Type) ? rc.Type : "open";
            var rewardTitle = hasRewardCfg && !string.IsNullOrWhiteSpace(rc.Title)
                ? rc.Title
                : "ჯილდო მალე დაემატება";
            var rewardDesc = hasRewardCfg && !string.IsNullOrWhiteSpace(rc.Description)
                ? rc.Description
                : "დონის დახურვის ჯილდო ადმინისტრატორის მიერ იქნება დანიშნული";
            var rewardVal = hasRewardCfg ? rc.Value : 0;

            if (isCompleted && rewardEnabled && string.Equals(rewardType, "ai_limit", StringComparison.OrdinalIgnoreCase) && rewardVal > 0)
            {
                bonusAiDailyLimit += rewardVal;
            }

            levels.Add(new AchievementLevelDto
            {
                LevelNumber = def.LevelNumber,
                Title = def.Title,
                Subtitle = def.Subtitle,
                IsUnlocked = isUnlocked,
                IsCompleted = isCompleted,
                CompletedQuestsCount = completedQuests,
                TotalQuestsCount = totalQuests,
                ProgressPercent = progressPct,
                RewardEnabled = rewardEnabled,
                RewardType = rewardType,
                RewardTitle = rewardTitle,
                RewardDescription = rewardDesc,
                RewardValue = rewardVal,
                Quests = quests
            });

            previousLevelCompleted = isCompleted;
        }

        // Current active level starts at Level 1 and only advances sequentially when prior level's quests are completed
        var currentLevel = levels.LastOrDefault(l => l.IsUnlocked) ?? levels[0];
        var achievements = currentLevel.Quests;

        var totalXp = levels
            .SelectMany(l => l.Quests)
            .Where(q => q.Unlocked)
            .Sum(q => q.XpReward);
        var nextLevelMinXp = levels
            .Where(l => l.LevelNumber > currentLevel.LevelNumber)
            .Select(l => l.Quests.Sum(q => q.XpReward))
            .FirstOrDefault();

        return new AchievementEvaluationResult(
            levels,
            currentLevel,
            achievements,
            totalXp,
            nextLevelMinXp,
            bonusAiDailyLimit);
    }

    // Parse Admin-configurable rewards per level (defaulting to open/pending until configured)
    private static Dictionary<int, (bool Enabled, string Type, string Title, string Description, int Value)> ParseAchievementRewardConfig(
        string? achievementRewardsJson)
    {
        var rewardConfigMap = new Dictionary<int, (bool Enabled, string Type, string Title, string Description, int Value)>();
        if (string.IsNullOrWhiteSpace(achievementRewardsJson))
        {
            return rewardConfigMap;
        }

        try
        {
            using var doc = JsonDocument.Parse(achievementRewardsJson);
            if (doc.RootElement.ValueKind == JsonValueKind.Array)
            {
                foreach (var el in doc.RootElement.EnumerateArray())
                {
                    var lvlNum = el.TryGetProperty("levelNumber", out var ln) && ln.TryGetInt32(out var lni) ? lni : 0;
                    if (lvlNum <= 0) continue;
                    var enabled = el.TryGetProperty("rewardEnabled", out var re) && re.ValueKind == JsonValueKind.True;
                    var rType = el.TryGetProperty("rewardType", out var rt) ? (rt.GetString() ?? "open") : "open";
                    var rTitle = el.TryGetProperty("rewardTitle", out var rti) ? (rti.GetString() ?? string.Empty) : string.Empty;
                    var rDesc = el.TryGetProperty("rewardDescription", out var rde) ? (rde.GetString() ?? string.Empty) : string.Empty;
                    var rVal = el.TryGetProperty("rewardValue", out var rva) && rva.TryGetInt32(out var rvai) ? rvai : 0;
                    rewardConfigMap[lvlNum] = (enabled, rType, rTitle, rDesc, rVal);
                }
            }
        }
        catch
        {
            // Ignore malformed JSON and fall back to default open rewards
        }

        return rewardConfigMap;
    }
}
