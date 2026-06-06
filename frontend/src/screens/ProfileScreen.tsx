import React, { useState } from 'react';
import { StyleSheet, Text, View, Image, Pressable, ScrollView, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenBackground, GlassCard, GradientButton } from '../components';
import { colors, radius, spacing, typography } from '../theme';
import { useAuthStore } from '../store/authStore';
import { useCallStore } from '../store/callStore';

export function ProfileScreen({ navigation }: any) {
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const resetCall = useCallStore((s) => s.resetCall);

  const [darkMode, setDarkMode] = useState(true);
  const [notifications, setNotifications] = useState(true);

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out from TextPlus?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Sign Out', 
          style: 'destructive',
          onPress: () => {
            // Clean up session and sockets
            const socket = useCallStore.getState().socket;
            if (socket) {
              socket.disconnect();
            }
            resetCall();
            signOut();
            navigation.replace('Auth');
          } 
        }
      ]
    );
  };

  const defaultAvatar = 'https://api.dicebear.com/7.x/pixel-art/svg?seed=MyProfile';

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={styles.scroll}>
        
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Settings</Text>
          <Text style={styles.headerDesc}>Customize your profile and line preferences</Text>
        </View>

        {/* PROFILE PROFILE PREVIEW */}
        <GlassCard style={styles.profileCard}>
          <View style={styles.profileContent}>
            <Image source={{ uri: user?.avatar || defaultAvatar }} style={styles.avatar} />
            <View>
              <Text style={styles.displayName}>{user?.display_name}</Text>
              <Text style={styles.metaInfo}>{user?.email || user?.phone_number || 'No contact linked'}</Text>
              <View style={styles.coinsBadge}>
                <Text style={styles.coinsText}>🪙 {user?.coins || 0} Coins</Text>
              </View>
            </View>
          </View>
        </GlassCard>

        {/* SYSTEM CONTROLS LIST */}
        <View style={styles.menuList}>
          
          <Text style={styles.sectionHeader}>Preferences</Text>
          
          {/* Dark Mode toggle */}
          <View style={styles.menuRow}>
            <View style={styles.menuLabelCol}>
              <View style={[styles.menuIcon, { backgroundColor: 'rgba(168,85,247,0.06)' }]}>
                <Ionicons name="moon" size={18} color={colors.primaryLight} />
              </View>
              <Text style={styles.menuLabel}>Vibrant Dark Mode</Text>
            </View>
            <Pressable onPress={() => setDarkMode(!darkMode)}>
              <Ionicons 
                name={darkMode ? 'toggle' : 'toggle-outline'} 
                size={36} 
                color={darkMode ? colors.primaryLight : colors.textDim} 
              />
            </Pressable>
          </View>

          {/* Notifications toggle */}
          <View style={styles.menuRow}>
            <View style={styles.menuLabelCol}>
              <View style={[styles.menuIcon, { backgroundColor: 'rgba(232,121,249,0.06)' }]}>
                <Ionicons name="notifications" size={18} color={colors.accent} />
              </View>
              <Text style={styles.menuLabel}>Push Notifications</Text>
            </View>
            <Pressable onPress={() => setNotifications(!notifications)}>
              <Ionicons 
                name={notifications ? 'toggle' : 'toggle-outline'} 
                size={36} 
                color={notifications ? colors.primaryLight : colors.textDim} 
              />
            </Pressable>
          </View>

          <Text style={styles.sectionHeader}>Security & Account</Text>

          {/* Devices link */}
          <Pressable 
            onPress={() => Alert.alert('Multi-device linked', 'Standard session active. Multi-device syncing complete.')}
            style={styles.menuRow}
          >
            <View style={styles.menuLabelCol}>
              <View style={[styles.menuIcon, { backgroundColor: 'rgba(251,191,36,0.06)' }]}>
                <Ionicons name="desktop" size={18} color={colors.gold} />
              </View>
              <Text style={styles.menuLabel}>Multi-Device Sessions</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textDim} />
          </Pressable>

          {/* QR log link */}
          <Pressable 
            onPress={() => Alert.alert('QR Scanner', 'QR scanning activated. Scan admin barcodes to sync profiles.')}
            style={styles.menuRow}
          >
            <View style={styles.menuLabelCol}>
              <View style={[styles.menuIcon, { backgroundColor: 'rgba(34,197,94,0.06)' }]}>
                <Ionicons name="qr-code" size={18} color={colors.success} />
              </View>
              <Text style={styles.menuLabel}>QR Code Sign In</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textDim} />
          </Pressable>

        </View>

        <GradientButton 
          title="Sign Out Account" 
          onPress={handleSignOut} 
          variant="outline"
          style={styles.signOutBtn}
        />

      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.md, paddingTop: 64, paddingBottom: 100 },
  header: { marginBottom: spacing.lg },
  headerTitle: { ...typography.h1 },
  headerDesc: { ...typography.caption, color: colors.textMuted },
  profileCard: {
    padding: spacing.md,
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  profileContent: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: colors.primaryLight, backgroundColor: colors.backgroundSecondary },
  displayName: { ...typography.h2, fontSize: 20 },
  metaInfo: { ...typography.caption, fontSize: 12, color: colors.textDim, marginVertical: 2 },
  coinsBadge: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.2)',
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  coinsText: { ...typography.small, fontSize: 10, color: colors.gold, fontWeight: '700' },
  menuList: { marginTop: spacing.xl, gap: spacing.sm },
  sectionHeader: { ...typography.caption, color: colors.primaryLight, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginTop: spacing.md, marginBottom: spacing.xs },
  menuRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.02)',
  },
  menuLabelCol: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  menuIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { ...typography.body, fontSize: 15, fontWeight: '500' },
  signOutBtn: { marginTop: spacing.xxl },
});
