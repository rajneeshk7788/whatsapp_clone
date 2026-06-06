import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, Pressable, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenBackground, GlassCard, GradientButton } from '../components';
import { colors, radius, spacing, typography } from '../theme';
import { useAuthStore } from '../store/authStore';
import { useWalletStore, CoinPackage } from '../store/walletStore';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';

const API_URL = 'http://localhost:8000';

interface WalletScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Main'>;
}

export function WalletScreen({ navigation }: WalletScreenProps) {
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  
  const packages = useWalletStore((s) => s.packages);
  const setPackages = useWalletStore((s) => s.setPackages);
  const transactions = useWalletStore((s) => s.transactions);
  const setTransactions = useWalletStore((s) => s.setTransactions);

  useEffect(() => {
    fetchPackages();
    fetchTransactionsHistory();
  }, []);

  const fetchPackages = async () => {
    try {
      const res = await fetch(`${API_URL}/api/payments/packages`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setPackages(data);
      }
    } catch (err) {
      console.error('Error fetching packages:', err);
    }
  };

  const fetchTransactionsHistory = async () => {
    try {
      const res = await fetch(`${API_URL}/api/payments/history`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setTransactions(data);
      }
    } catch (err) {
      console.error('Error fetching transaction histories:', err);
    }
  };

  const handleSelectPackage = (pkg: CoinPackage) => {
    navigation.navigate('CardPayment', {
      packageId: pkg.package_id,
      coins: pkg.coins,
      price: pkg.price
    });
  };

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={styles.scroll}>
        
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Credit Wallet</Text>
          <Text style={styles.headerDesc}>Purchase credit coins to buy numbers and text</Text>
        </View>

        {/* GLOWING COINS BALANCE DISPLAY */}
        <GlassCard style={styles.balanceCard}>
          <View style={styles.balanceContent}>
            <View style={styles.coinIcon}>
              <Ionicons name="logo-bitcoin" size={40} color={colors.gold} />
            </View>
            <View>
              <Text style={styles.balanceLabel}>CURRENT COINS LEVEL</Text>
              <Text style={styles.balanceVal}>🪙 {user?.coins || 0}</Text>
            </View>
          </View>
        </GlassCard>

        {/* PACKAGES SELECTION PANEL */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Credit Coin Packages</Text>
          <View style={styles.packagesGrid}>
            {packages.map((pkg) => (
              <GlassCard key={pkg.package_id} style={styles.pkgCard}>
                <View style={styles.pkgRow}>
                  <View style={styles.pkgCoinInfo}>
                    <Text style={styles.pkgName}>{pkg.name}</Text>
                    <Text style={styles.pkgCoins}>🪙 {pkg.coins} Coins</Text>
                  </View>
                  <GradientButton 
                    title={pkg.display_price} 
                    onPress={() => handleSelectPackage(pkg)}
                    style={styles.buyPkgBtn}
                  />
                </View>
              </GlassCard>
            ))}
          </View>
        </View>

        {/* TRANSACTION LEDGERS HISTORY */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Purchase Ledger Logs</Text>
          
          {transactions.length > 0 ? (
            transactions.map((tx) => (
              <View key={tx.id} style={styles.transRow}>
                <View>
                  <Text style={styles.transName}>Package purchase via {tx.payment_method.toUpperCase()}</Text>
                  <Text style={styles.transId}>Stripe Reference: {tx.transaction_id}</Text>
                  <Text style={styles.transTime}>{new Date(tx.created_at).toLocaleString()}</Text>
                </View>
                <View style={styles.transAdded}>
                  <Text style={styles.transCoinAmt}>+🪙{tx.coins_added}</Text>
                  <Text style={styles.transCost}>${tx.amount_usd} USD</Text>
                </View>
              </View>
            ))
          ) : (
            <GlassCard style={styles.emptyCard}>
              <Text style={styles.emptyText}>No coin transactions logged yet.</Text>
            </GlassCard>
          )}
        </View>

      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.md, paddingTop: 64, paddingBottom: 100 },
  header: { marginBottom: spacing.lg },
  headerTitle: { ...typography.h1 },
  headerDesc: { ...typography.caption, color: colors.textMuted },
  balanceCard: {
    padding: spacing.lg,
    backgroundColor: 'rgba(251, 191, 36, 0.05)',
    borderColor: 'rgba(251, 191, 36, 0.2)',
  },
  balanceContent: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  coinIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceLabel: { ...typography.small, color: colors.gold, fontWeight: '700', letterSpacing: 0.5 },
  balanceVal: { ...typography.h1, fontSize: 32, marginTop: 2 },
  section: { marginTop: spacing.xl },
  sectionTitle: { ...typography.caption, color: colors.primaryLight, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginBottom: spacing.md },
  packagesGrid: { gap: spacing.sm },
  pkgCard: { padding: spacing.md },
  pkgRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pkgCoinInfo: { gap: 2 },
  pkgName: { ...typography.caption, color: colors.textMuted },
  pkgCoins: { ...typography.h3, fontSize: 16, fontWeight: '700' },
  buyPkgBtn: { paddingVertical: 10, paddingHorizontal: 16 },
  transRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.03)',
  },
  transName: { ...typography.body, fontSize: 14, fontWeight: '600' },
  transId: { ...typography.small, fontSize: 9, color: colors.textDim, marginVertical: 2 },
  transTime: { ...typography.small, fontSize: 9, color: colors.textDim },
  transAdded: { alignItems: 'flex-end' },
  transCoinAmt: { ...typography.body, fontSize: 14, fontWeight: '700', color: colors.gold },
  transCost: { ...typography.small, color: colors.textMuted },
  emptyCard: { padding: spacing.lg, alignItems: 'center' },
  emptyText: { ...typography.caption, color: colors.textDim },
});
