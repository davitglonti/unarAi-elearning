using System.Collections.Concurrent;
using System.Diagnostics.CodeAnalysis;
using System.Threading.Channels;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Thread-safe singleton pub-sub broadcaster backed by per-subscriber bounded System.Threading.Channels
/// with per-client and global connection caps to prevent SSE exhaustion DoS.
/// </summary>
public class LessonRatingBroadcaster : ILessonRatingBroadcaster
{
    public const int DefaultMaxGlobalSubscribers = 1000;
    public const int DefaultMaxSubscribersPerClient = 12;

    private readonly int _maxGlobalSubscribers;
    private readonly int _maxSubscribersPerClient;
    private readonly object _gate = new();
    private readonly ConcurrentDictionary<Guid, SubscriberEntry> _subscribers = new();
    private readonly Dictionary<string, int> _clientCounts = new(StringComparer.Ordinal);

    public LessonRatingBroadcaster()
        : this(DefaultMaxGlobalSubscribers, DefaultMaxSubscribersPerClient)
    {
    }

    public LessonRatingBroadcaster(int maxGlobalSubscribers, int maxSubscribersPerClient)
    {
        if (maxGlobalSubscribers <= 0)
            throw new ArgumentOutOfRangeException(nameof(maxGlobalSubscribers));
        if (maxSubscribersPerClient <= 0)
            throw new ArgumentOutOfRangeException(nameof(maxSubscribersPerClient));

        _maxGlobalSubscribers = maxGlobalSubscribers;
        _maxSubscribersPerClient = maxSubscribersPerClient;
    }

    public int ActiveSubscriberCount => _subscribers.Count;

    public void Publish(LessonRatingLiveEvent ratingEvent)
    {
        ArgumentNullException.ThrowIfNull(ratingEvent);

        foreach (var entry in _subscribers.Values)
        {
            if (entry.CourseId.HasValue && entry.CourseId.Value != ratingEvent.CourseId)
            {
                continue;
            }

            entry.Channel.Writer.TryWrite(ratingEvent);
        }
    }

    public ILessonRatingSubscription Subscribe(Guid? courseId = null)
    {
        if (!TrySubscribe(courseId, clientKey: null, out var subscription))
        {
            throw new InvalidOperationException("Maximum number of live rating stream subscribers reached.");
        }

        return subscription;
    }

    public bool TrySubscribe(
        Guid? courseId,
        string? clientKey,
        [NotNullWhen(true)] out ILessonRatingSubscription? subscription)
    {
        var normalizedKey = string.IsNullOrWhiteSpace(clientKey) ? "anonymous" : clientKey.Trim();

        lock (_gate)
        {
            if (_subscribers.Count >= _maxGlobalSubscribers)
            {
                subscription = null;
                return false;
            }

            var currentClientCount = _clientCounts.GetValueOrDefault(normalizedKey);
            if (currentClientCount >= _maxSubscribersPerClient)
            {
                subscription = null;
                return false;
            }

            var subscriptionId = Guid.NewGuid();
            var channel = Channel.CreateBounded<LessonRatingLiveEvent>(new BoundedChannelOptions(256)
            {
                SingleReader = true,
                SingleWriter = false,
                FullMode = BoundedChannelFullMode.DropOldest
            });

            var entry = new SubscriberEntry(courseId, normalizedKey, channel);
            _subscribers[subscriptionId] = entry;
            _clientCounts[normalizedKey] = currentClientCount + 1;

            subscription = new SubscriptionHandle(this, subscriptionId, channel);
            return true;
        }
    }

    private void Unsubscribe(Guid subscriptionId)
    {
        lock (_gate)
        {
            if (_subscribers.TryRemove(subscriptionId, out var entry))
            {
                if (_clientCounts.TryGetValue(entry.ClientKey, out var count))
                {
                    if (count <= 1)
                    {
                        _clientCounts.Remove(entry.ClientKey);
                    }
                    else
                    {
                        _clientCounts[entry.ClientKey] = count - 1;
                    }
                }

                entry.Channel.Writer.TryComplete();
            }
        }
    }

    private sealed record SubscriberEntry(Guid? CourseId, string ClientKey, Channel<LessonRatingLiveEvent> Channel);

    private sealed class SubscriptionHandle : ILessonRatingSubscription
    {
        private readonly LessonRatingBroadcaster _owner;
        private readonly Guid _subscriptionId;
        private readonly Channel<LessonRatingLiveEvent> _channel;
        private int _disposed;

        public SubscriptionHandle(
            LessonRatingBroadcaster owner,
            Guid subscriptionId,
            Channel<LessonRatingLiveEvent> channel)
        {
            _owner = owner;
            _subscriptionId = subscriptionId;
            _channel = channel;
        }

        public ChannelReader<LessonRatingLiveEvent> Reader => _channel.Reader;

        public void Dispose()
        {
            if (Interlocked.Exchange(ref _disposed, 1) == 0)
            {
                _owner.Unsubscribe(_subscriptionId);
            }
        }
    }
}
