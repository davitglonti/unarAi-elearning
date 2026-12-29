import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, Users } from 'lucide-react-native';

import { normalizeStudyPartyCode } from '@/src/services/studyPartySyncClient';
import { playSound } from '@/src/services/sounds';

/**
 * Compact Home Screen card allowing mobile learners to join a friend's
 * Study Party (Watch Together) room by entering the room code.
 */
export function StudyPartyJoinCard() {
  const router = useRouter();
  const [code, setCode] = useState('');

  const cleanCode = normalizeStudyPartyCode(code);

  const handleJoin = () => {
    if (!cleanCode) return;
    playSound('tap');
    setCode('');
    router.push({
      pathname: '/study-party/[code]',
      params: { code: cleanCode },
    } as never);
  };

  return (
    <LinearGradient
      colors={['#120B2A', '#1E1148']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.card}
    >
      <View style={styles.topRow}>
        <View style={styles.iconBox}>
          <Users size={18} color="#C4B5FD" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Study Party • ერთად ყურება</Text>
          <Text style={styles.sub}>
            ჩაწერე მეგობრის ოთახის კოდი და ისწავლეთ სინქრონულად
          </Text>
        </View>
      </View>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={code}
          onChangeText={(t) => setCode(normalizeStudyPartyCode(t))}
          placeholder="მაგ. AB12CD"
          placeholderTextColor="#64748B"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          returnKeyType="go"
          onSubmitEditing={handleJoin}
        />
        <Pressable
          style={[styles.joinBtn, !cleanCode && { opacity: 0.45 }]}
          onPress={handleJoin}
          disabled={!cleanCode}
        >
          <Text style={styles.joinText}>შესვლა</Text>
          <ArrowRight size={14} color="#0B0719" />
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(196,181,253,0.22)',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(139,92,246,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  sub: { color: '#CBD5E1', fontSize: 12, marginTop: 2, lineHeight: 16 },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    color: '#FFFFFF',
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
  },
  joinBtn: {
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#C4B5FD',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  joinText: { color: '#0B0719', fontSize: 13, fontWeight: '800' },
});
