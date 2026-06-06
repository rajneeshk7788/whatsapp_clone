import React from 'react';
import { StyleSheet, Text, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenBackground, GlassCard } from '../components';
import { colors, spacing, typography } from '../theme';

export function AdminScreen({ navigation }: any) {
  return (
    <ScreenBackground>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Admin Console</Text>
        </View>

        <GlassCard style={styles.card}>
          <Text style={styles.title}>Mobile Metrics</Text>
          <Text style={styles.desc}>
            Please connect to the Next.js web panel on http://localhost:3000 to manage user credits, provision virtual numbers, audit SMS routing streams, and audit platforms profit analytics.
          </Text>
        </GlassCard>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, paddingTop: 64 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.xl },
  backBtn: { padding: 6, borderRadius: 8, backgroundColor: colors.surface },
  headerTitle: { ...typography.h2 },
  card: { padding: spacing.lg, gap: spacing.sm },
  title: { ...typography.h3, color: colors.primaryLight },
  desc: { ...typography.caption, lineHeight: 22, color: colors.textMuted },
});
