import React, { useMemo } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Clock, Heart, Newspaper } from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { useTheme } from '@/src/context/ThemeContext';
import { BLOG_POSTS, type BlogPost } from '@/src/data/blogPosts';
import type { ThemePalette } from '@/src/theme/colors';

export default function BlogListScreen() {
  const router = useRouter();
  const { palette: colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const likesQuery = useQuery({
    queryKey: ['blog-likes'],
    queryFn: () => api.blog.getLikesSummary(),
  });

  const counts = likesQuery.data?.counts || {};
  const likedSet = new Set(likesQuery.data?.likedSlugs || []);

  const renderItem = ({ item }: { item: BlogPost }) => {
    const imgUrl = resolveBackendUrl(item.image);
    const likesCount = counts[item.slug.toLowerCase()] ?? 0;
    const isLiked = likedSet.has(item.slug.toLowerCase());

    return (
      <Pressable
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
        onPress={() =>
          router.push({
            pathname: '/blog/[slug]',
            params: { slug: item.slug, title: item.title },
          } as never)
        }
      >
        {imgUrl ? (
          <Image source={{ uri: imgUrl }} style={styles.cover} resizeMode="cover" />
        ) : (
          <View style={styles.coverFallback}>
            <Newspaper size={28} color={colors.violet} />
          </View>
        )}

        <View style={styles.body}>
          <View style={styles.topRow}>
            <View style={styles.catBadge}>
              <Text style={styles.catText}>{item.category}</Text>
            </View>
            <View style={styles.metaRow}>
              <Clock size={12} color={colors.textMuted} />
              <Text style={styles.metaText}>{item.readTime}</Text>
            </View>
          </View>

          <Text style={styles.title} numberOfLines={2}>
            {item.title}
          </Text>
          <Text style={styles.desc} numberOfLines={3}>
            {item.desc}
          </Text>

          <View style={styles.footerRow}>
            <Text style={styles.authorText} numberOfLines={1}>
              {item.author} • {item.date}
            </Text>
            <View style={styles.likePill}>
              <Heart
                size={13}
                color={isLiked ? '#EF4444' : colors.textMuted}
                fill={isLiked ? '#EF4444' : 'transparent'}
              />
              <Text style={styles.likeText}>{likesCount}</Text>
            </View>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={BLOG_POSTS}
        keyExtractor={(item) => item.slug}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    list: { padding: 16, gap: 14, paddingBottom: 36 },
    card: {
      backgroundColor: colors.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    cover: { width: '100%', height: 164 },
    coverFallback: {
      width: '100%',
      height: 164,
      backgroundColor: colors.violetLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: { padding: 14, gap: 8 },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    catBadge: {
      backgroundColor: colors.violetLight,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
    },
    catText: { color: colors.violet, fontSize: 11, fontWeight: '800' },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    metaText: { color: colors.textMuted, fontSize: 11.5, fontWeight: '600' },
    title: { fontSize: 15.5, fontWeight: '800', color: colors.textPrimary, lineHeight: 22 },
    desc: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 4,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.mutedBg,
    },
    authorText: { flex: 1, fontSize: 11.5, color: colors.textMuted, fontWeight: '600' },
    likePill: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    likeText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  });
