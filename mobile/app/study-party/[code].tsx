import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { WebView } from 'react-native-webview';
import {
  Bot,
  ChevronLeft,
  Send,
  Share2,
  Users,
  Wifi,
  WifiOff,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { getStoredToken, resolveBackendUrl } from '@/src/api/httpClient';
import { useTheme } from '@/src/context/ThemeContext';
import {
  createStudyPartySyncClient,
  normalizeStudyPartyCode,
} from '@/src/services/studyPartySyncClient';
import { playSound } from '@/src/services/sounds';
import type {
  StudyPartyMessage,
  StudyPartyReaction,
  StudyPartyRoom,
  StudyPartySyncState,
} from '@/src/types/api';

const REACTIONS = ['🔥', '👏', '💡', '❓', '❤️'];

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export default function StudyPartyRoomScreen() {
  const { code: rawCode } = useLocalSearchParams<{ code?: string }>();
  const code = normalizeStudyPartyCode(rawCode);
  const router = useRouter();
  const { palette } = useTheme();

  const [room, setRoom] = useState<StudyPartyRoom | null>(null);
  const [messages, setMessages] = useState<StudyPartyMessage[]>([]);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [chatText, setChatText] = useState('');
  const [askAiMode, setAskAiMode] = useState(false);
  const [sending, setSending] = useState(false);
  const [floatingReaction, setFloatingReaction] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionSec, setPositionSec] = useState(0);

  const applyingRemoteRef = useRef(false);
  const reactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const player = useVideoPlayer(videoUrl || '', (p) => {
    p.loop = false;
  });

  const showReaction = useCallback((emoji: string) => {
    setFloatingReaction(emoji);
    if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current);
    reactionTimerRef.current = setTimeout(() => setFloatingReaction(null), 1800);
  }, []);

  const applyRemoteSync = useCallback(
    (state: StudyPartySyncState) => {
      if (!player) return;
      applyingRemoteRef.current = true;
      try {
        const target = Math.max(0, state.positionSeconds || 0);
        if (Math.abs((player.currentTime || 0) - target) > 2) {
          player.currentTime = target;
        }
        if (typeof state.playbackRate === 'number' && state.playbackRate > 0) {
          player.playbackRate = state.playbackRate;
        }
        if (state.isPlaying) {
          player.play();
          setIsPlaying(true);
        } else {
          player.pause();
          setIsPlaying(false);
        }
        setPositionSec(target);
      } catch {
        // ignore if player not ready
      } finally {
        setTimeout(() => {
          applyingRemoteRef.current = false;
        }, 400);
      }
    },
    [player]
  );

  useEffect(() => {
    let active = true;
    if (!code) {
      setError('ოთახის კოდი არასწორია.');
      setLoading(false);
      return;
    }

    (async () => {
      try {
        // Join room FIRST so backend guarantees membership before requesting signed playback
        const roomData = await api.studyParty.joinOrGetRoom(code);
        if (!active) return;
        setRoom(roomData);
        setMessages(roomData.messages || []);
        setPositionSec(roomData.lastPositionSeconds || 0);
        setIsPlaying(Boolean(roomData.lastIsPlaying));

        const [playback, storedToken] = await Promise.all([
          api.studyParty.getRoomPlayback(roomData.code).catch(() => null),
          getStoredToken().catch(() => null),
        ]);
        if (!active) return;
        setAuthToken(storedToken);

        const rawDirect = playback?.directPlayUrl || '';
        const rawHls = playback?.hlsUrl || '';
        const rawEmbed = playback?.embedUrl || '';
        const resolvedDirect = rawDirect ? resolveBackendUrl(rawDirect) : '';
        const resolvedHls = rawHls ? resolveBackendUrl(rawHls) : '';
        const resolvedEmbed = rawEmbed ? resolveBackendUrl(rawEmbed) : '';
        const isBunnyIframe = resolvedEmbed.includes('iframe.mediadelivery.net/embed/');

        if (resolvedDirect || resolvedHls) {
          setVideoUrl(resolvedDirect || resolvedHls);
          setEmbedUrl(null);
        } else if (isBunnyIframe) {
          setVideoUrl(null);
          setEmbedUrl(resolvedEmbed);
        } else if (resolvedEmbed) {
          setVideoUrl(resolvedEmbed);
          setEmbedUrl(null);
        }
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'ოთახში შესვლა ვერ მოხერხდა.'
        );
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [code]);

  useEffect(() => {
    if (!videoUrl || !player) return;
    const isProtected = videoUrl.includes('/api/media/') || videoUrl.includes('unarai.com');
    const source = isProtected && authToken
      ? { uri: videoUrl, headers: { Authorization: `Bearer ${authToken}` } }
      : { uri: videoUrl };
    try {
      player.replaceAsync(source).catch(() => {});
    } catch {
      // ignore if player disposed
    }
  }, [videoUrl, authToken, player]);

  useEffect(() => {
    if (!code || !room) return;
    const client = createStudyPartySyncClient(code, {
      onConnectionChange: setConnected,
      onPlaybackSynced: applyRemoteSync,
      onChatMessage: (msg) => {
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
        );
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
      },
      onReaction: (rx: StudyPartyReaction) => {
        showReaction(rx.emoji);
      },
    });
    client.connect();
    return () => {
      client.disconnect();
      if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current);
    };
  }, [code, room?.id, applyRemoteSync, showReaction]);

  const sendPlaybackUpdate = async (
    nextPos: number,
    nextPlaying: boolean,
    eventType: string
  ) => {
    if (!code || applyingRemoteRef.current) return;
    await api.studyParty
      .syncPlayback(code, {
        positionSeconds: Math.max(0, Math.floor(nextPos)),
        isPlaying: nextPlaying,
        playbackRate: player?.playbackRate || 1,
        eventType,
      })
      .catch(() => {});
  };

  const handleTogglePlay = async () => {
    playSound('tap');
    const nextPlaying = !isPlaying;
    try {
      if (nextPlaying) player.play();
      else player.pause();
    } catch {
      // ignore
    }
    setIsPlaying(nextPlaying);
    const pos = Math.floor(player?.currentTime || positionSec || 0);
    setPositionSec(pos);
    await sendPlaybackUpdate(pos, nextPlaying, nextPlaying ? 'play' : 'pause');
  };

  const handleSeek = async (delta: number) => {
    playSound('tap');
    const nextPos = Math.max(0, Math.floor((player?.currentTime || positionSec || 0) + delta));
    try {
      player.currentTime = nextPos;
    } catch {
      // ignore
    }
    setPositionSec(nextPos);
    await sendPlaybackUpdate(nextPos, isPlaying, 'seek');
  };

  const handleReaction = async (emoji: string) => {
    playSound('tap');
    showReaction(emoji);
    await api.studyParty.sendReaction(code, emoji).catch(() => {});
  };

  const handleSend = async () => {
    const clean = chatText.trim();
    if (!clean || sending || !code) return;
    setSending(true);
    setChatText('');
    const ts = Math.floor(player?.currentTime || positionSec || 0);
    try {
      if (askAiMode) {
        const res = await api.studyParty.askAi(code, clean, ts);
        setMessages((prev) => {
          const ids = new Set(prev.map((m) => m.id));
          const add = [res.question, res.answer].filter((m) => m && !ids.has(m.id));
          return [...prev, ...add];
        });
        setAskAiMode(false);
      } else {
        const msg = await api.studyParty.sendChat(code, clean, ts);
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch {
      setChatText(clean);
    } finally {
      setSending(false);
    }
  };

  const handleShare = async () => {
    if (!code) return;
    playSound('tap');
    await Share.share({
      message: `შემომიერთდი Study Party-ში UnarAi-ზე!\nკოდი: ${code}\nhttps://unarai.com/study-party/${code}`,
    }).catch(() => {});
  };

  const styles = useMemo(() => createStyles(palette), [palette]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: '#0B0719' }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color="#8B5CF6" />
        <Text style={styles.loadingText}>Study Party ოთახი იხსნება...</Text>
      </View>
    );
  }

  if (error || !room) {
    return (
      <View style={[styles.center, { backgroundColor: '#0B0719', padding: 24 }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={styles.errorTitle}>ოთახი ვერ გაიხსნა</Text>
        <Text style={styles.errorSub}>{error || 'სცადეთ ხელახლა.'}</Text>
        <Pressable style={styles.primaryBtn} onPress={() => router.back()}>
          <Text style={styles.primaryBtnText}>უკან დაბრუნება</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.iconBtn} onPress={() => router.back()}>
          <ChevronLeft size={20} color="#FFFFFF" />
        </Pressable>
        <View style={styles.headerMeta}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {room.lessonTitle}
          </Text>
          <View style={styles.headerSubRow}>
            <Text style={styles.codeBadge}>{room.code}</Text>
            <View style={styles.membersBadge}>
              <Users size={11} color="#C4B5FD" />
              <Text style={styles.membersText}>
                {room.members.length}/{room.maxParticipants}
              </Text>
            </View>
            <View style={[styles.liveBadge, connected && styles.liveBadgeOn]}>
              {connected ? (
                <Wifi size={10} color="#34D399" />
              ) : (
                <WifiOff size={10} color="#FBBF24" />
              )}
              <Text style={styles.liveText}>{connected ? 'LIVE' : 'SYNC'}</Text>
            </View>
          </View>
        </View>
        <Pressable style={styles.iconBtn} onPress={handleShare}>
          <Share2 size={18} color="#C4B5FD" />
        </Pressable>
      </View>

      {/* Video Area */}
      <View style={styles.videoWrap}>
        {videoUrl ? (
          <VideoView
            player={player}
            style={styles.video}
            allowsPictureInPicture
            nativeControls={false}
          />
        ) : embedUrl ? (
          <WebView
            source={{ uri: embedUrl }}
            style={styles.video}
            allowsFullscreenVideo
            javaScriptEnabled
            domStorageEnabled
            mediaPlaybackRequiresUserAction={false}
          />
        ) : (
          <View style={[styles.video, styles.videoPlaceholder]}>
            <Text style={styles.placeholderText}>
              ვიდეო ამ ოთახში დროებით მიუწვდომელია — გამოიყენე ჩატი და AI მენტორი.
            </Text>
          </View>
        )}
        {floatingReaction && (
          <View style={styles.reactionBubble}>
            <Text style={styles.reactionBubbleText}>{floatingReaction}</Text>
          </View>
        )}
      </View>

      {/* Sync Controls */}
      <View style={styles.controlsBar}>
        <Pressable style={styles.ctrlBtn} onPress={() => handleSeek(-10)}>
          <RotateCcw size={18} color="#E2E8F0" />
          <Text style={styles.ctrlText}>-10</Text>
        </Pressable>
        <Pressable style={styles.playBtn} onPress={handleTogglePlay}>
          {isPlaying ? (
            <Pause size={22} color="#0B0719" />
          ) : (
            <Play size={22} color="#0B0719" />
          )}
        </Pressable>
        <Pressable style={styles.ctrlBtn} onPress={() => handleSeek(10)}>
          <RotateCw size={18} color="#E2E8F0" />
          <Text style={styles.ctrlText}>+10</Text>
        </Pressable>
        <Text style={styles.timeText}>{formatSec(positionSec)}</Text>
      </View>

      {/* Room Code & Share Bar */}
      <Pressable
        onPress={handleShare}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 14,
          paddingVertical: 8,
          backgroundColor: 'rgba(124,58,237,0.14)',
          borderBottomWidth: 1,
          borderBottomColor: 'rgba(196,181,253,0.18)',
        }}
      >
        <Text style={{ color: '#E2E8F0', fontSize: 12, fontWeight: '700' }}>
          ოთახის კოდი:{' '}
          <Text style={{ color: '#C4B5FD', fontWeight: '900', letterSpacing: 1.5 }}>
            {room.code}
          </Text>
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Share2 size={13} color="#C4B5FD" />
          <Text style={{ color: '#C4B5FD', fontSize: 11, fontWeight: '800' }}>
            გაზიარება
          </Text>
        </View>
      </Pressable>

      {/* Emoji Reactions */}
      <View style={styles.reactionsRow}>
        {REACTIONS.map((emoji) => (
          <Pressable
            key={emoji}
            style={styles.emojiBtn}
            onPress={() => handleReaction(emoji)}
          >
            <Text style={styles.emojiText}>{emoji}</Text>
          </Pressable>
        ))}
      </View>

      {/* Shared Chat */}
      <ScrollView
        ref={scrollRef}
        style={styles.chatList}
        contentContainerStyle={styles.chatContent}
      >
        {messages.map((m) => {
          const isAi = m.messageType === 'ai';
          const isSystem = m.messageType === 'system';
          return (
            <View
              key={m.id}
              style={[
                styles.msgCard,
                isAi && styles.msgAi,
                isSystem && styles.msgSystem,
              ]}
            >
              {!isSystem && (
                <Text style={[styles.msgSender, isAi && { color: '#6EE7B7' }]}>
                  {isAi ? 'UnarAi მენტორი' : m.senderName}
                  {typeof m.videoTimestampSeconds === 'number'
                    ? ` · ${formatSec(m.videoTimestampSeconds)}`
                    : ''}
                </Text>
              )}
              <Text style={[styles.msgBody, isSystem && styles.msgSystemText]}>
                {m.content}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      {/* Input */}
      <View style={styles.inputRow}>
        <Pressable
          style={[styles.aiToggle, askAiMode && styles.aiToggleActive]}
          onPress={() => setAskAiMode((v) => !v)}
        >
          <Bot size={18} color={askAiMode ? '#0B0719' : '#C4B5FD'} />
        </Pressable>
        <TextInput
          style={styles.input}
          value={chatText}
          onChangeText={setChatText}
          placeholder={askAiMode ? 'ჰკითხე AI მენტორს ოთახში...' : 'დაწერე მესიჯი...'}
          placeholderTextColor="#64748B"
          onSubmitEditing={handleSend}
        />
        <Pressable
          style={[styles.sendBtn, (!chatText.trim() || sending) && { opacity: 0.4 }]}
          onPress={handleSend}
          disabled={!chatText.trim() || sending}
        >
          <Send size={17} color="#FFFFFF" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function createStyles(_palette: unknown) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0B0719' },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    loadingText: { color: '#CBD5E1', marginTop: 12, fontSize: 13, fontWeight: '600' },
    errorTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginBottom: 6 },
    errorSub: { color: '#94A3B8', fontSize: 13, textAlign: 'center', marginBottom: 18 },
    primaryBtn: {
      backgroundColor: '#7C3AED',
      paddingHorizontal: 20,
      paddingVertical: 11,
      borderRadius: 12,
    },
    primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingTop: Platform.OS === 'ios' ? 54 : 38,
      paddingBottom: 10,
      paddingHorizontal: 12,
      gap: 10,
      borderBottomWidth: 1,
      borderBottomColor: 'rgba(255,255,255,0.08)',
    },
    iconBtn: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: 'rgba(255,255,255,0.08)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerMeta: { flex: 1 },
    headerTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
    headerSubRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
    codeBadge: {
      color: '#C4B5FD',
      fontSize: 10,
      fontWeight: '800',
      backgroundColor: 'rgba(139,92,246,0.2)',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
    },
    membersBadge: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    membersText: { color: '#CBD5E1', fontSize: 11, fontWeight: '700' },
    liveBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: 'rgba(251,191,36,0.16)',
    },
    liveBadgeOn: { backgroundColor: 'rgba(52,211,153,0.16)' },
    liveText: { color: '#E2E8F0', fontSize: 9, fontWeight: '800' },
    videoWrap: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', position: 'relative' },
    video: { width: '100%', height: '100%' },
    videoPlaceholder: { alignItems: 'center', justifyContent: 'center', padding: 20 },
    placeholderText: { color: '#94A3B8', textAlign: 'center', fontSize: 12 },
    reactionBubble: {
      position: 'absolute',
      right: 16,
      bottom: 16,
      backgroundColor: 'rgba(11,7,25,0.85)',
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: 'rgba(196,181,253,0.4)',
    },
    reactionBubbleText: { fontSize: 28 },
    controlsBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 18,
      paddingVertical: 10,
      backgroundColor: '#120C27',
    },
    ctrlBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 6 },
    ctrlText: { color: '#E2E8F0', fontSize: 11, fontWeight: '700' },
    playBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: '#C4B5FD',
      alignItems: 'center',
      justifyContent: 'center',
    },
    timeText: { color: '#94A3B8', fontSize: 12, fontWeight: '700', marginLeft: 4 },
    reactionsRow: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: 'rgba(255,255,255,0.06)',
    },
    emojiBtn: {
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 16,
      backgroundColor: 'rgba(255,255,255,0.06)',
    },
    emojiText: { fontSize: 17 },
    chatList: { flex: 1 },
    chatContent: { padding: 12, gap: 8 },
    msgCard: {
      backgroundColor: 'rgba(255,255,255,0.06)',
      borderRadius: 12,
      padding: 10,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.06)',
    },
    msgAi: {
      backgroundColor: 'rgba(16,185,129,0.12)',
      borderColor: 'rgba(52,211,153,0.35)',
    },
    msgSystem: { backgroundColor: 'transparent', borderWidth: 0, paddingVertical: 4 },
    msgSender: { color: '#C4B5FD', fontSize: 11, fontWeight: '800', marginBottom: 3 },
    msgBody: { color: '#F1F5F9', fontSize: 13, lineHeight: 18 },
    msgSystemText: { color: '#94A3B8', fontSize: 11, textAlign: 'center', fontStyle: 'italic' },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 12,
      paddingTop: 8,
      paddingBottom: Platform.OS === 'ios' ? 28 : 14,
      borderTopWidth: 1,
      borderTopColor: 'rgba(255,255,255,0.08)',
      backgroundColor: '#120C27',
    },
    aiToggle: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: 'rgba(139,92,246,0.2)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    aiToggleActive: { backgroundColor: '#6EE7B7' },
    input: {
      flex: 1,
      height: 40,
      borderRadius: 12,
      backgroundColor: 'rgba(255,255,255,0.08)',
      color: '#FFFFFF',
      paddingHorizontal: 12,
      fontSize: 13,
    },
    sendBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: '#7C3AED',
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
