namespace Elearning.Application.DTOs;

public class SiteSettingsDto
{
    public string LogoUrl { get; set; } = string.Empty;
    public string DarkLogoUrl { get; set; } = string.Empty;
    public string FaviconUrl { get; set; } = string.Empty;
    public string VideoWatermarkUrl { get; set; } = string.Empty;
    public string MobileAppIconUrl { get; set; } = string.Empty;
    public string WindowsAppIconUrl { get; set; } = string.Empty;
    public string SiteName { get; set; } = "UnarAi";
    public string HeroTitle { get; set; } = "ისწავლეთ ონლაინ შეუზღუდავად";
    public string HeroSubtitle { get; set; } = "თანამედროვე საგანმანათლებლო პლატფორმა პროფესიონალური კურსებით, სერტიფიკატებითა და ინტერაქტიული ლექციებით.";
    public string ContactEmail { get; set; } = "support@unarai.ge";
    public string ContactPhone { get; set; } = "+995 32 200 00 00";
    public string FooterText { get; set; } = "ვირტუალური საკლასო ოთახი და ონლაინ განათლების სისტემა";
    public string? HomeContentJson { get; set; }
    public string? MembershipContentJson { get; set; }
    public string? AchievementRewardsJson { get; set; }
    public string? PartnersJson { get; set; }
    public string? BlogPostsJson { get; set; }
    public string? InstructorGuideJson { get; set; }
    public string? UnarHireLandingJson { get; set; }
    public string? BusinessContentJson { get; set; }

    // Revenue Sharing and Payout Rules
    public int InstructorReferralShare { get; set; } = 80;
    public int PlatformReferralShare { get; set; } = 20;
    public int InstructorOrganicShare { get; set; } = 60;
    public int PlatformOrganicShare { get; set; } = 40;
    public int SubscriptionPoolShare { get; set; } = 80;
    public int PlatformSubscriptionShare { get; set; } = 20;
    public decimal MinimumPayoutThreshold { get; set; } = 50m;
    public string PayoutScheduleDays { get; set; } = "5-10";
    public int RefundBufferDays { get; set; } = 14;

    // Platform Feature Flags & Operational Controls
    public bool UnarHirePublicEnabled { get; set; } = false;
    public bool MaintenanceModeEnabled { get; set; } = false;
    public string MaintenanceMessage { get; set; } = "პლატფორმაზე მიმდინარეობს გეგმიური ტექნიკური განახლება. მალე დავბრუნდებით!";
    public bool RegistrationsEnabled { get; set; } = true;
    public int DailyAiRequestLimit { get; set; } = 100;
}

public class UpdateSiteSettingsDto
{
    public string? LogoUrl { get; set; }
    public string? DarkLogoUrl { get; set; }
    public string? FaviconUrl { get; set; }
    public string? VideoWatermarkUrl { get; set; }
    public string? MobileAppIconUrl { get; set; }
    public string? WindowsAppIconUrl { get; set; }
    public string? SiteName { get; set; }
    public string? HeroTitle { get; set; }
    public string? HeroSubtitle { get; set; }
    public string? ContactEmail { get; set; }
    public string? ContactPhone { get; set; }
    public string? FooterText { get; set; }
    public string? HomeContentJson { get; set; }
    public string? MembershipContentJson { get; set; }
    public string? AchievementRewardsJson { get; set; }
    public string? PartnersJson { get; set; }
    public string? BlogPostsJson { get; set; }
    public string? InstructorGuideJson { get; set; }
    public string? UnarHireLandingJson { get; set; }
    public string? BusinessContentJson { get; set; }

    // Revenue Sharing and Payout Rules
    public int? InstructorReferralShare { get; set; }
    public int? PlatformReferralShare { get; set; }
    public int? InstructorOrganicShare { get; set; }
    public int? PlatformOrganicShare { get; set; }
    public int? SubscriptionPoolShare { get; set; }
    public int? PlatformSubscriptionShare { get; set; }
    public decimal? MinimumPayoutThreshold { get; set; }
    public string? PayoutScheduleDays { get; set; }
    public int? RefundBufferDays { get; set; }

    // Platform Feature Flags & Operational Controls
    public bool? UnarHirePublicEnabled { get; set; }
    public bool? MaintenanceModeEnabled { get; set; }
    public string? MaintenanceMessage { get; set; }
    public bool? RegistrationsEnabled { get; set; }
    public int? DailyAiRequestLimit { get; set; }
}
