using System.Text;
using Elearning.API.Health;
using Elearning.Application.Interfaces;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Security;
using Elearning.Infrastructure.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.IdentityModel.Tokens;

namespace Elearning.API.Extensions;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddElearningApplicationServices(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddMemoryCache();
        services.AddSingleton<IPlaybackSessionService, PlaybackSessionService>();
        services.AddSingleton<BlitzDuelService>();
        services.AddScoped<IStudyPartyService, StudyPartyService>();
        services.AddScoped<IKnowledgeGalaxyService, KnowledgeGalaxyService>();
        services.AddScoped<IGamesService, GamesService>();
        services.AddScoped<IVideoConfusionService, VideoConfusionService>();
        services.AddScoped<IDeviceSecurityService, DeviceSecurityService>();
        services.AddHttpClient("BunnyClient", client =>
        {
            client.Timeout = TimeSpan.FromMinutes(30);
        });
        services.AddHttpClient();

        services.AddScoped<ITokenService, TokenService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<ICourseService, CourseService>();
        services.AddScoped<IEnrollmentService, EnrollmentService>();
        services.AddScoped<IPaymentService, PaymentService>();
        services.AddScoped<IPaymentMethodService, PaymentMethodService>();
        services.AddScoped<IRefundService, RefundService>();
        services.AddScoped<IMediaService, LocalMediaService>();
        services.AddScoped<ICertificateService, CertificateService>();
        services.AddScoped<IQuizService, QuizService>();
        services.AddScoped<ISubscriptionService, SubscriptionService>();
        services.AddScoped<IAdminService, AdminService>();
        services.AddScoped<IAdminOperationsService, AdminOperationsService>();
        services.AddScoped<IPromoCodeService, PromoCodeService>();
        services.AddScoped<ISettingsService, SettingsService>();
        services.AddScoped<IVideoService, VideoService>();
        services.AddScoped<IInstructorCourseService, InstructorCourseService>();
        services.AddSingleton<IInstructorMediaAnalysisQueue, InstructorMediaAnalysisQueue>();
        services.AddScoped<IInstructorMediaService, InstructorMediaService>();
        services.AddHostedService<InstructorMediaAnalysisWorker>();
        services.AddHostedService<AccountDeletionPurgeWorker>();
        services.AddScoped<IEmailService, EmailService>();
        services.AddScoped<IWatchTimeService, WatchTimeService>();
        services.AddScoped<ICourseAccessService, CourseAccessService>();
        services.AddScoped<IOrganizationService, OrganizationService>();
        services.AddSingleton<ILessonRatingBroadcaster, LessonRatingBroadcaster>();
        services.AddScoped<ILessonRatingService, LessonRatingService>();
        services.AddScoped<ILessonQuestionService, LessonQuestionService>();
        services.AddScoped<INotificationService, NotificationService>();
        services.AddScoped<ICareerTrackService, CareerTrackService>();
        services.AddScoped<ISitemapService, SitemapService>();
        services.AddHttpClient<ISeoMetaService, SeoMetaService>(client =>
        {
            client.Timeout = TimeSpan.FromSeconds(5);
        });

        services.AddHttpClient<IAiAssistantService, AiAssistantService>(client =>
        {
            client.Timeout = TimeSpan.FromMinutes(15);
        });
        services.AddHttpClient<IStudentLearningInsightsService, StudentLearningInsightsService>(client =>
        {
            client.Timeout = TimeSpan.FromSeconds(45);
        });

        services.AddHttpClient<IUnarHireService, UnarHireService>(client =>
        {
            client.Timeout = TimeSpan.FromSeconds(45);
        });

        services.AddHealthChecks()
            .AddCheck("self", () => HealthCheckResult.Healthy("UnarAi LMS API is alive."), tags: new[] { "live" })
            .AddCheck<DatabaseHealthCheck>("database", tags: new[] { "ready" });

        var bunnyApiKey = configuration["BunnyStream:ApiKey"];
        var bunnyLibId = configuration["BunnyStream:LibraryId"];
        if (string.IsNullOrWhiteSpace(bunnyApiKey) || string.IsNullOrWhiteSpace(bunnyLibId))
        {
            throw new InvalidOperationException(
                "FATAL SECURITY CONFIGURATION ERROR: 'BunnyStream:ApiKey' or 'BunnyStream:LibraryId' is missing or unconfigured. " +
                "Configure them via environment variables (BunnyStream__ApiKey, BunnyStream__LibraryId), .NET user-secrets, or appsettings.Local.json.");
        }
        services.AddHttpClient<IBunnyStreamService, BunnyStreamService>(client =>
        {
            client.Timeout = TimeSpan.FromMinutes(30);
        });

        return services;
    }

    public static IServiceCollection AddElearningJwtAuthentication(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var jwtSecret = configuration["Jwt:Secret"];
        if (string.IsNullOrWhiteSpace(jwtSecret) || jwtSecret.Length < 32)
        {
            throw new InvalidOperationException(
                "FATAL SECURITY CONFIGURATION ERROR: 'Jwt:Secret' is missing, empty, or insecure (must be at least 32 characters). " +
                "Configure 'Jwt:Secret' via environment variables (Jwt__Secret), .NET user-secrets, or appsettings.Local.json.");
        }
        var key = Encoding.UTF8.GetBytes(jwtSecret);

        services.AddAuthentication(options =>
        {
            options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
            options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
        })
        .AddJwtBearer(options =>
        {
            options.RequireHttpsMetadata = false;
            options.SaveToken = true;
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(key),
                ValidateIssuer = true,
                ValidIssuer = configuration["Jwt:Issuer"] ?? "UnarAi-LMS",
                ValidateAudience = true,
                ValidAudience = configuration["Jwt:Audience"] ?? "UnarAi-Students",
                ValidateLifetime = true,
                ClockSkew = TimeSpan.Zero
            };
            options.Events = new JwtBearerEvents
            {
                OnMessageReceived = context =>
                {
                    var path = context.HttpContext.Request.Path;
                    if (string.IsNullOrEmpty(context.Token)
                        && path.StartsWithSegments("/hubs")
                        && context.Request.Query.TryGetValue("access_token", out var queryToken)
                        && !string.IsNullOrWhiteSpace(queryToken))
                    {
                        context.Token = queryToken;
                    }
                    if (string.IsNullOrEmpty(context.Token)
                        && context.Request.Cookies.TryGetValue(Elearning.API.Security.AuthCookieHelper.CookieName, out var cookieToken)
                        && !string.IsNullOrWhiteSpace(cookieToken))
                    {
                        context.Token = cookieToken;
                    }
                    return Task.CompletedTask;
                },
                OnTokenValidated = async context =>
                {
                    var dbContext = context.HttpContext.RequestServices.GetRequiredService<ElearningDbContext>();
                    var deviceSecurity = context.HttpContext.RequestServices.GetService<IDeviceSecurityService>();
                    var (deviceId, userAgent, ipAddress) = Elearning.API.Security.HttpRequestContextHelper.Extract(context.HttpContext);
                    var (isValid, failureReason) = await JwtTokenValidationHelper.ValidateTokenAsync(
                        context.Principal,
                        dbContext,
                        context.HttpContext.RequestAborted,
                        deviceSecurity,
                        deviceId,
                        userAgent,
                        ipAddress);

                    if (!isValid)
                    {
                        context.Fail(failureReason ?? "Token is invalid or has been revoked.");
                    }
                }
            };
        });

        services.AddAuthorization();
        return services;
    }
}
