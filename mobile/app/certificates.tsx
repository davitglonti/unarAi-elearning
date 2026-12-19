import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { Award, ExternalLink, Share2 } from 'lucide-react-native';

import { api } from '@/src/api';
import { API_BASE, resolveBackendUrl } from '@/src/api/httpClient';
import { UnarFox } from '@/src/components/UnarFox';
import { colors } from '@/src/theme/colors';
import type { CertificateItem } from '@/src/types/api';

export default function CertificatesScreen() {
  const certsQuery = useQuery({
    queryKey: ['my-certificates'],
    queryFn: () => api.certificates.getMyCertificates(),
  });

  const handleShare = async (cert: CertificateItem) => {
    const shareUrl =
      cert.verificationUrl ||
      `https://unarai.com/certificate/${encodeURIComponent(cert.certificateNumber)}`;
    await Share.share({
      message: `მოვიპოვე სერტიფიკატი კურსში „${cert.courseTitle}“ — UnarAi!\n${shareUrl}`,
      url: shareUrl,
    });
  };

  const handleOpenPdf = async (cert: CertificateItem) => {
    const url = cert.pdfUrl
      ? resolveBackendUrl(cert.pdfUrl)
      : `${API_BASE}/certificates/${encodeURIComponent(cert.certificateNumber)}/download`;
    await WebBrowser.openBrowserAsync(url);
  };

  const renderItem = ({ item }: { item: CertificateItem }) => {
    const issued = item.issuedAt
      ? new Date(item.issuedAt).toLocaleDateString('ka-GE')
      : '';

    return (
      <LinearGradient
        colors={['#0B0719', '#1D1044', '#3E1599']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
      >
        <View style={styles.topRow}>
          <View style={styles.iconBadge}>
            <Award size={20} color="#FCD34D" />
          </View>
          <Text style={styles.certNum}>{item.certificateNumber}</Text>
        </View>

        <Text style={styles.courseTitle}>{item.courseTitle}</Text>
        <Text style={styles.meta}>
          ინსტრუქტორი: {item.instructorName} {issued ? `• ${issued}` : ''}
        </Text>

        <View style={styles.actions}>
          <Pressable style={styles.primaryBtn} onPress={() => handleOpenPdf(item)}>
            <ExternalLink size={15} color={colors.obsidian} />
            <Text style={styles.primaryBtnText}>გახსნა / PDF</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={() => handleShare(item)}>
            <Share2 size={15} color={colors.white} />
            <Text style={styles.secondaryBtnText}>გაზიარება</Text>
          </Pressable>
        </View>
      </LinearGradient>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={certsQuery.data || []}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={certsQuery.isRefetching}
            onRefresh={() => {
              certsQuery.refetch();
            }}
            tintColor={colors.violet}
          />
        }
        ListEmptyComponent={
          certsQuery.isLoading ? (
            <ActivityIndicator
              size="large"
              color={colors.violet}
              style={{ marginTop: 48 }}
            />
          ) : (
            <View style={styles.emptyBox}>
              <UnarFox
                mood="empty"
                size={80}
                message="ჯერ სერტიფიკატი არ გაქვს. დაასრულე ნებისმიერი კურსი და სერტიფიკატი აქ გამოჩნდება!"
              />
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  list: { padding: 16, gap: 14, paddingBottom: 32 },
  card: {
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.35)',
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(252,211,77,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  certNum: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.75)',
  },
  courseTitle: { fontSize: 17, fontWeight: '800', color: colors.white, lineHeight: 23 },
  meta: { fontSize: 12.5, color: 'rgba(255,255,255,0.72)' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#6FFBBE',
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryBtnText: { fontSize: 13, fontWeight: '800', color: colors.obsidian },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700', color: colors.white },
  emptyBox: { paddingVertical: 56, alignItems: 'center' },
});
