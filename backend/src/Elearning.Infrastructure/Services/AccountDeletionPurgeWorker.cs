using Elearning.Application.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Periodically permanently anonymizes and purges user accounts whose 7-day
/// post-deletion grace period has expired.
/// </summary>
public class AccountDeletionPurgeWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<AccountDeletionPurgeWorker> _logger;
    private static readonly TimeSpan Interval = TimeSpan.FromHours(6);

    public AccountDeletionPurgeWorker(
        IServiceScopeFactory scopeFactory,
        ILogger<AccountDeletionPurgeWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Initial short delay so API startup completes smoothly
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(45), stoppingToken);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var authService = scope.ServiceProvider.GetRequiredService<IAuthService>();
                var purgedCount = await authService.PurgeExpiredDeletedAccountsAsync(stoppingToken);
                if (purgedCount > 0)
                {
                    _logger.LogInformation(
                        "[AccountDeletionPurgeWorker] Permanently purged {Count} expired deleted account(s).",
                        purgedCount);
                }
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                _logger.LogError(ex, "[AccountDeletionPurgeWorker] Error while purging expired deleted accounts.");
            }

            try
            {
                await Task.Delay(Interval, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }
}
