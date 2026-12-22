import React, { useMemo } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, Heart, Share2 } from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { useTheme } from '@/src/context/ThemeContext';
import { findBlogPostBySlug } from '@/src/data/blogPosts';
import type { ThemePalette } from '@/src/theme/colors';

export default function BlogDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const queryClient = useQueryClient();
  const { palette: colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const post = useMemo(() => findBlogPostBySlug(slug), [slug]);
  const coverUri = resolveBackendUrl(post.image);

  const likesQuery = useQuery({
    queryKey: ['blog-likes'],
    queryFn: () => api.blog.getLikesSummary(),
  });

  const likeMutation = useMutation({
    mutationFn: () => api.blog.toggleLike(post.slug),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blog-likes'] });
    },
  });

  const normalizedSlug = post.slug.toLowerCase();
  const likesCount = likesQuery.data?.counts?.[normalizedSlug] ?? 0;
  const isLiked = Boolean(likesQuery.data?.likedSlugs?.includes(normalizedSlug));

  const handleShare = () => {
    const url = `https://unarai.com/blog/${encodeURIComponent(post.slug)}`;
    Share.share({
      message: `${post.title}\n${url}`,
      url,
    }).catch(() => {});
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: post.category || 'ბლოგი' }} />

      {coverUri ? (
        <Image source={{ uri: coverUri }} style={styles.cover} resizeMode="cover" />
      ) : null}

      <View style={styles.content}>
        <View style={styles.topRow}>
          <View style={styles.catBadge}>
            <Text style={styles.catText}>{post.category}</Text>
          </View>
          <View style={styles.metaRow}>
            <Clock size={12} color={colors.textMuted} />
            <Text style={styles.metaText}>{post.readTime}</Text>
          </View>
        </View>

        <Text style={styles.title}>{post.title}</Text>

        <View style={styles.authorBox}>
          {post.authorAvatar ? (
            <Image source={{ uri: post.authorAvatar }} style={styles.authorAvatar} />
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.authorName}>{post.author}</Text>
            <Text style={styles.authorRole}>
              {post.authorRole} • {post.date}
            </Text>
          </View>
        </View>

        <Text style={styles.lead}>{post.desc}</Text>

        {post.quote ? (
          <View style={styles.quoteBox}>
            <Text style={styles.quoteText}>{post.quote}</Text>
          </View>
        ) : null}

        {post.paragraphs.map((p, idx) => (
          <Text key={idx} style={styles.paragraph}>
            {p}
          </Text>
        ))}

        {post.highlights.length > 0 && (
          <View style={styles.highlightsCard}>
            <Text style={styles.highlightsTitle}>მთავარი აქცენტები</Text>
            {post.highlights.map((h, idx) => (
              <View key={idx} style={styles.highlightRow}>
                <CheckCircle2 size={15} color={colors.emerald} />
                <Text style={styles.highlightText}>{h}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Like & Share Bar */}
        <View style={styles.actionsRow}>
          <Pressable
            style={[styles.actionBtn, isLiked && styles.actionBtnLiked]}
            onPress={() => likeMutation.mutate()}
            disabled={likeMutation.isPending}
          >
            <Heart
              size={16}
              color={isLiked ? '#EF4444' : colors.textPrimary}
              fill={isLiked ? '#EF4444' : 'transparent'}
            />
            <Text style={[styles.actionText, isLiked && { color: '#EF4444' }]}>
              მოწონება ({likesCount})
            </Text>
          </Pressable>

          <Pressable style={styles.actionBtn} onPress={handleShare}>
            <Share2 size={16} color={colors.violet} />
            <Text style={[styles.actionText, { color: colors.violet }]}>
              გაზიარება
            </Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    scroll: { paddingBottom: 44 },
    cover: { width: '100%', height: 220 },
    content: { padding: 16, gap: 14 },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    catBadge: {
      backgroundColor: colors.violetLight,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    catText: { color: colors.violet, fontSize: 11.5, fontWeight: '800' },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    metaText: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
    title: { fontSize: 21, fontWeight: '900', color: colors.textPrimary, lineHeight: 28 },
    authorBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.card,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 11,
    },
    authorAvatar: { width: 40, height: 40, borderRadius: 20 },
    authorName: { fontSize: 13.5, fontWeight: '800', color: colors.textPrimary },
    authorRole: { fontSize: 11.5, color: colors.textMuted, marginTop: 1 },
    lead: { fontSize: 15, fontWeight: '600', color: colors.textPrimary, lineHeight: 23 },
    quoteBox: {
      borderLeftWidth: 3,
      borderLeftColor: colors.violet,
      backgroundColor: colors.violetLight,
      padding: 14,
      borderRadius: 12,
    },
    quoteText: { fontSize: 14, fontWeight: '700', color: colors.violet, lineHeight: 21 },
    paragraph: { fontSize: 14.5, color: colors.textSecondary, lineHeight: 23 },
    highlightsCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 9,
    },
    highlightsTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
    highlightRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    highlightText: { flex: 1, fontSize: 13.5, color: colors.textSecondary, lineHeight: 20 },
    actionsRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
    actionBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 13,
      borderRadius: 14,
    },
    actionBtnLiked: {
      borderColor: 'rgba(239, 68, 68, 0.4)',
      backgroundColor: 'rgba(239, 68, 68, 0.08)',
    },
    actionText: { fontSize: 13.5, fontWeight: '800', color: colors.textPrimary },
  });
