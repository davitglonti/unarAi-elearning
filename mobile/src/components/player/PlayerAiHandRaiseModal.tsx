import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Clock, Hand, Send, Sparkles, X } from 'lucide-react-native';

import { api } from '@/src/api';
import { UnarFox } from '@/src/components/UnarFox';
import { useTheme } from '@/src/context/ThemeContext';
import type { AiChatMessage } from '@/src/types/api';

export function formatPlayerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

interface PlayerAiHandRaiseModalProps {
  visible: boolean;
  onClose: () => void;
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  timestampSeconds: number;
  /** Render as a right-side glass drawer inside the Fullscreen video modal */
  inlineOverlay?: boolean;
}

export function PlayerAiHandRaiseModal({
  visible,
  onClose,
  courseId,
  lessonId,
  lessonTitle,
  timestampSeconds,
  inlineOverlay = false,
}: PlayerAiHandRaiseModalProps) {
  const { palette } = useTheme();
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const autoExplainedKeyRef = useRef<string>('');

  const timeLabel = formatPlayerClock(timestampSeconds);

  const askQuestion = useCallback(
    async (promptText: string, useTimestampNote = false) => {
      if (!promptText.trim()) return;
      const userMsg: AiChatMessage = { role: 'user', content: promptText.trim() };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setLoading(true);

      try {
        let reply = '';
        if (useTimestampNote) {
          try {
            const noteRes = await api.ai.generateTimestampNote(
              lessonId,
              timestampSeconds
            );
            reply =
              noteRes.note ||
              noteRes.explanation ||
              noteRes.content ||
              noteRes.reply ||
              '';
          } catch {
            // fallback to timestamp-aware chat if timestamp-note endpoint isn't cached
          }
        }

        if (!reply) {
          const groundedPrompt = `[ვიდეოს მომენტი ${timeLabel} — ლექცია: "${lessonTitle}"] ${promptText.trim()}`;
          const res = await api.ai.chat(courseId, lessonId, groundedPrompt, []);
          reply = res.reply || res.answer || res.message || 'პასუხი ვერ მოიძებნა.';
        }

        setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'AI მენტორთან კავშირი ვერ მოხერხდა.';
        setMessages((prev) => [...prev, { role: 'assistant', content: msg }]);
      } finally {
        setLoading(false);
      }
    },
    [courseId, lessonId, lessonTitle, timeLabel, timestampSeconds]
  );

  // Automatically explain the exact paused moment as soon as AI Explain opens (matching web)
  useEffect(() => {
    if (!visible) return;
    const key = `${lessonId}:${timestampSeconds}`;
    if (autoExplainedKeyRef.current === key) return;
    autoExplainedKeyRef.current = key;
    setMessages([]);
    askQuestion(`ამიხსენი ${timeLabel} მომენტი დეტალურად`, true);
  }, [visible, lessonId, timestampSeconds, timeLabel, askQuestion]);

  if (inlineOverlay) {
    if (!visible) return null;
    return (
      <KeyboardAvoidingView
        style={styles.inlineOverlayWrap}
        behavior="padding"
        keyboardVerticalOffset={12}
      >
        <View
          style={[
            styles.inlineDrawer,
            { backgroundColor: 'rgba(13, 9, 28, 0.96)', borderColor: 'rgba(168, 85, 247, 0.35)' },
          ]}
        >
          {/* Drawer Header */}
          <View style={[styles.header, { borderBottomColor: 'rgba(255,255,255,0.12)' }]}>
            <View style={[styles.iconBadge, { backgroundColor: 'rgba(124, 58, 237, 0.28)' }]}>
              <Hand size={16} color="#C4B5FD" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: '#FFFFFF', fontSize: 13.5 }]} numberOfLines={1}>
                AI ახსნა
              </Text>
              <View style={styles.tsRow}>
                <Clock size={11} color="#6FFBBE" />
                <Text style={[styles.tsText, { color: '#6FFBBE', fontSize: 11 }]}>
                  {timeLabel}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: 'rgba(255,255,255,0.12)' }]}
              hitSlop={8}
            >
              <X size={16} color="#FFFFFF" />
            </Pressable>
          </View>

          <ScrollView
            style={styles.messagesScroll}
            contentContainerStyle={styles.messagesContent}
            keyboardShouldPersistTaps="handled"
          >
            {messages.map((m, idx) => (
              <View
                key={idx}
                style={[
                  styles.bubble,
                  m.role === 'user'
                    ? { alignSelf: 'flex-end', backgroundColor: '#6C2BFF' }
                    : {
                        alignSelf: 'flex-start',
                        backgroundColor: 'rgba(255,255,255,0.09)',
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.12)',
                      },
                ]}
              >
                <Text style={[styles.bubbleText, { color: '#FFFFFF', fontSize: 12.5 }]}>
                  {m.content}
                </Text>
              </View>
            ))}
            {loading && (
              <View
                style={[
                  styles.bubble,
                  {
                    alignSelf: 'flex-start',
                    backgroundColor: 'rgba(255,255,255,0.09)',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                  },
                ]}
              >
                <ActivityIndicator size="small" color="#6FFBBE" />
                <Text style={{ color: '#CBD5E1', fontSize: 12 }}>AI ფიქრობს...</Text>
              </View>
            )}
          </ScrollView>

          <View style={[styles.inputBar, { borderTopColor: 'rgba(255,255,255,0.12)' }]}>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  borderColor: 'rgba(255,255,255,0.18)',
                  color: '#FFFFFF',
                  fontSize: 12.5,
                  paddingVertical: 8,
                },
              ]}
              placeholder="დაუსვი კითხვა ამ მომენტზე..."
              placeholderTextColor="#94A3B8"
              value={input}
              onChangeText={setInput}
              returnKeyType="send"
              onSubmitEditing={() => askQuestion(input, false)}
            />
            <Pressable
              style={[
                styles.sendBtn,
                { backgroundColor: '#6C2BFF', width: 36, height: 36 },
                (!input.trim() || loading) && { opacity: 0.5 },
              ]}
              onPress={() => askQuestion(input, false)}
              disabled={!input.trim() || loading}
            >
              <Send size={15} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={[
            styles.sheet,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          {/* Sheet Header */}
          <View style={[styles.header, { borderBottomColor: palette.border }]}>
            <View style={[styles.iconBadge, { backgroundColor: palette.violetLight }]}>
              <Hand size={18} color={palette.violet} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.textPrimary }]}>
                AI ახსნა • ხელის აწევა
              </Text>
              <View style={styles.tsRow}>
                <Clock size={12} color={palette.emerald} />
                <Text style={[styles.tsText, { color: palette.emerald }]}>
                  დაპაუზებულია {timeLabel}-ზე
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: palette.mutedBg }]}
              hitSlop={8}
            >
              <X size={18} color={palette.textPrimary} />
            </Pressable>
          </View>

          {/* Quick One-Tap Actions */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickRow}
            style={{ flexGrow: 0 }}
          >
            <Pressable
              style={[
                styles.quickChip,
                { backgroundColor: palette.violetLight, borderColor: palette.violet },
              ]}
              onPress={() => askQuestion(`ამიხსენი ${timeLabel} მომენტი დეტალურად`, true)}
            >
              <Sparkles size={13} color={palette.violet} />
              <Text style={[styles.quickChipText, { color: palette.violet }]}>
                ამ მომენტის ახსნა ({timeLabel})
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.quickChip,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
              onPress={() =>
                askQuestion(`ამიხსენი ${timeLabel} მომენტი მარტივი რეალური მაგალითით`)
              }
            >
              <Text style={[styles.quickChipText, { color: palette.textPrimary }]}>
                მარტივი მაგალითით
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.quickChip,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
              onPress={() =>
                askQuestion(`შეაჯამე რაც ამ ლექციაში ${timeLabel}-მდე იყო ნათქვამი`)
              }
            >
              <Text style={[styles.quickChipText, { color: palette.textPrimary }]}>
                შეაჯამე აქამდე
              </Text>
            </Pressable>
          </ScrollView>

          {/* Messages */}
          <ScrollView
            style={styles.messagesScroll}
            contentContainerStyle={styles.messagesContent}
          >
            {messages.length === 0 ? (
              <View style={styles.emptyWrap}>
                <UnarFox
                  mood="mentor"
                  size={96}
                  message={`დააჭირე „ამ მომენტის ახსნა“-ს ან დამისვი ნებისმიერი კითხვა ${timeLabel} მომენტზე!`}
                />
              </View>
            ) : (
              messages.map((m, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.bubble,
                    m.role === 'user'
                      ? { alignSelf: 'flex-end', backgroundColor: palette.violet }
                      : {
                          alignSelf: 'flex-start',
                          backgroundColor: palette.surface,
                          borderWidth: 1,
                          borderColor: palette.border,
                        },
                  ]}
                >
                  <Text
                    style={[
                      styles.bubbleText,
                      { color: m.role === 'user' ? palette.white : palette.textPrimary },
                    ]}
                  >
                    {m.content}
                  </Text>
                </View>
              ))
            )}
            {loading && (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={palette.violet} />
                <Text style={[styles.loadingText, { color: palette.textSecondary }]}>
                  AI მენტორი ფიქრობს...
                </Text>
              </View>
            )}
          </ScrollView>

          {/* Input Bar */}
          <View style={[styles.inputBar, { borderTopColor: palette.border }]}>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  color: palette.textPrimary,
                },
              ]}
              value={input}
              onChangeText={setInput}
              placeholder={`კითხვა ${timeLabel} მომენტზე...`}
              placeholderTextColor={palette.textMuted}
              onSubmitEditing={() => askQuestion(input)}
            />
            <Pressable
              style={[styles.sendBtn, { backgroundColor: palette.violet }]}
              onPress={() => askQuestion(input)}
              disabled={loading || !input.trim()}
            >
              <Send size={17} color={palette.white} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  inlineOverlayWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '46%',
    minWidth: 270,
    maxWidth: 400,
    zIndex: 50,
    padding: 10,
  },
  inlineDrawer: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 7, 25, 0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '78%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    borderBottomWidth: 1,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 15.5, fontWeight: '800' },
  tsRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  tsText: { fontSize: 12, fontWeight: '700' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickRow: { paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  quickChipText: { fontSize: 12, fontWeight: '700' },
  messagesScroll: { flex: 1 },
  messagesContent: { padding: 14, gap: 10 },
  emptyWrap: { paddingVertical: 24 },
  bubble: { maxWidth: '86%', padding: 12, borderRadius: 14 },
  bubbleText: { fontSize: 14, lineHeight: 20 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4 },
  loadingText: { fontSize: 12.5 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
