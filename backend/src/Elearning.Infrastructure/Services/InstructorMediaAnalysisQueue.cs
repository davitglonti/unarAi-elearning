using System.Threading.Channels;
using Elearning.Application.Interfaces;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// In-process bounded-free Channel queue for background AI video analysis jobs.
/// </summary>
public class InstructorMediaAnalysisQueue : IInstructorMediaAnalysisQueue
{
    private readonly Channel<Guid> _channel = Channel.CreateUnbounded<Guid>(new UnboundedChannelOptions
    {
        SingleReader = false,
        SingleWriter = false
    });

    public ValueTask EnqueueAsync(Guid assetId, CancellationToken cancellationToken = default) =>
        _channel.Writer.WriteAsync(assetId, cancellationToken);

    public IAsyncEnumerable<Guid> ReadAllAsync(CancellationToken cancellationToken) =>
        _channel.Reader.ReadAllAsync(cancellationToken);
}
