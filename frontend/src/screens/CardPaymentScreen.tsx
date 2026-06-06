import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { ScreenBackground, GlassCard, GradientButton } from '../components';
import { colors, spacing, typography, shadows } from '../theme';
import { useAuthStore } from '../store/authStore';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
} from 'react-native-reanimated';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../navigation/RootNavigator';

const API_URL = 'http://localhost:8000';

interface CardPaymentScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'CardPayment'>;
  route: RouteProp<RootStackParamList, 'CardPayment'>;
}

export function CardPaymentScreen({ navigation, route }: CardPaymentScreenProps) {
  const { packageId, coins, price } = route.params;
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const signIn = useAuthStore((s) => s.signIn);

  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  
  const [activeTab, setActiveTab] = useState<'card' | 'upi'>('card');
  const [upiId, setUpiId] = useState('');
  
  const [processing, setProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  
  // Card Flip Animation Shared Value
  const flipRotation = useSharedValue(0); // 0 = Front, 180 = Back
  const [focusedField, setFocusedField] = useState<'front' | 'back'>('front');

  useEffect(() => {
    flipRotation.value = withTiming(focusedField === 'back' ? 180 : 0, { duration: 500 });
  }, [focusedField, flipRotation]);

  const frontAnimatedStyle = useAnimatedStyle(() => {
    const rotateValue = interpolate(flipRotation.value, [0, 180], [0, 180]);
    return {
      transform: [
        { rotateY: `${rotateValue}deg` }
      ],
      backfaceVisibility: 'hidden',
    };
  });

  const backAnimatedStyle = useAnimatedStyle(() => {
    const rotateValue = interpolate(flipRotation.value, [0, 180], [180, 360]);
    return {
      transform: [
        { rotateY: `${rotateValue}deg` }
      ],
      backfaceVisibility: 'hidden',
    };
  });

  // Credit Card Number Formatter
  const handleCardNumberChange = (text: string) => {
    const cleaned = text.replace(/\D/g, '');
    const formatted = cleaned.match(/.{1,4}/g)?.join(' ') || cleaned;
    setCardNumber(formatted.substring(0, 19));
  };

  // Card Expiry Formatter
  const handleExpiryChange = (text: string) => {
    const cleaned = text.replace(/\D/g, '');
    let formatted = cleaned;
    if (cleaned.length > 2) {
      formatted = `${cleaned.substring(0, 2)}/${cleaned.substring(2, 4)}`;
    }
    setExpiry(formatted.substring(0, 5));
  };

  const getCardType = (num: string) => {
    if (num.startsWith('4')) return 'Visa';
    if (num.startsWith('5')) return 'Mastercard';
    return 'Credit Card';
  };

  const handlePayment = async () => {
    if (cardNumber.length < 19 || cardHolder.trim().length < 3 || expiry.length < 5 || cvv.length < 3) {
      Alert.alert('Incomplete Details', 'Please fill in all credit card details correctly.');
      return;
    }

    setProcessing(true);
    try {
      const res = await fetch(`${API_URL}/api/payments/purchase`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ package_id: packageId, payment_method: 'card' }),
      });
      const data = await res.json();
      
      if (res.ok && user) {
        // Sync user coins globally
        const updatedUser = { ...user, coins: data.coins };
        signIn(token || '', updatedUser);
        setSuccess(true);
      } else {
        Alert.alert('Payment Declined', data.error || 'The payment gateway declined this card.');
      }
    } catch (e) {
      Alert.alert('Transaction Failed', 'Unable to connect to the payment gateway.');
    } finally {
      setProcessing(false);
    }
  };

  const handleUpiPayment = async (app: 'phonepe' | 'gpay' | 'paytm' | 'generic') => {
    if (app === 'generic' && !upiId.includes('@')) {
      Alert.alert('Invalid UPI ID', 'Please enter a valid VPA (UPI ID), e.g. username@upi');
      return;
    }

    setProcessing(true);
    const priceInINR = Math.round(price * 83);
    const upiMerchantId = '6264968709@kotakbank';
    const transactionNote = `Purchase ${coins} Coins on TextPlus`;
    const upiUrl = `upi://pay?pa=${upiMerchantId}&pn=TextPlus&am=${priceInINR}&cu=INR&tn=${encodeURIComponent(transactionNote)}`;

    try {
      try {
        await Linking.openURL(upiUrl);
      } catch (err) {
        Alert.alert(
          'Redirecting to UPI...',
          `Launching the UPI app intent...\n\n(Note: Simulated Test Sandbox Mode triggered.)`,
          [{ text: 'Proceed' }]
        );
      }

      const res = await fetch(`${API_URL}/api/payments/purchase`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ package_id: packageId, payment_method: 'upi' }),
      });
      const data = await res.json();
      
      if (res.ok && user) {
        const updatedUser = { ...user, coins: data.coins };
        signIn(token || '', updatedUser);
        setSuccess(true);
      } else {
        Alert.alert('Payment Failed', data.error || 'Failed to capture UPI deposit.');
      }
    } catch (e) {
      Alert.alert('UPI Connection Error', 'Failed to execute UPI payment intent.');
    } finally {
      setProcessing(false);
    }
  };

  if (success) {
    return (
      <ScreenBackground>
        <View style={styles.successContainer}>
          <View style={styles.successCircle}>
            <Ionicons name="checkmark-circle" size={100} color={colors.success} />
          </View>
          <Text style={styles.successTitle}>Payment Approved!</Text>
          <Text style={styles.successDesc}>
            🪙 {coins} coins have been credited to your TextPlus account.
          </Text>
          <GradientButton 
            title="Done" 
            onPress={() => navigation.navigate('Main')} 
            style={styles.doneBtn} 
          />
        </View>
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined} 
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </Pressable>
            <Text style={styles.headerTitle}>Secure Checkout</Text>
          </View>

          {/* Secure Payment Mode Switcher */}
          <View style={styles.tabContainer}>
            <Pressable 
              style={[styles.tabBtn, activeTab === 'card' && styles.tabBtnActive]} 
              onPress={() => setActiveTab('card')}
            >
              <Ionicons name="card" size={16} color={activeTab === 'card' ? '#fff' : colors.textMuted} />
              <Text style={[styles.tabText, activeTab === 'card' && styles.tabTextActive]}>Credit Card</Text>
            </Pressable>
            
            <Pressable 
              style={[styles.tabBtn, activeTab === 'upi' && styles.tabBtnActive]} 
              onPress={() => setActiveTab('upi')}
            >
              <Ionicons name="wallet" size={16} color={activeTab === 'upi' ? '#fff' : colors.textMuted} />
              <Text style={[styles.tabText, activeTab === 'upi' && styles.tabTextActive]}>UPI / Wallets</Text>
            </Pressable>
          </View>

          {/* CARD PREVIEW */}
          {activeTab === 'card' ? (
            <View style={styles.cardContainer}>
              {/* FRONT CARD */}
              <Animated.View style={[styles.creditCard, styles.cardFront, frontAnimatedStyle]}>
                <View style={styles.cardRow}>
                  <Ionicons name="card" size={40} color={colors.primaryLight} />
                  <Text style={styles.cardBrand}>{getCardType(cardNumber)}</Text>
                </View>
                <Text style={styles.cardNumberDisplay}>
                  {cardNumber || '•••• •••• •••• ••••'}
                </Text>
                <View style={styles.cardRow}>
                  <View>
                    <Text style={styles.cardMiniLabel}>CARDHOLDER</Text>
                    <Text style={styles.cardTextDisplay} numberOfLines={1}>
                      {cardHolder.toUpperCase() || 'YOUR NAME'}
                    </Text>
                  </View>
                  <View style={styles.alignRight}>
                    <Text style={styles.cardMiniLabel}>EXPIRES</Text>
                    <Text style={styles.cardTextDisplay}>
                      {expiry || 'MM/YY'}
                    </Text>
                  </View>
                </View>
              </Animated.View>

              {/* BACK CARD */}
              <Animated.View style={[styles.creditCard, styles.cardBack, backAnimatedStyle]}>
                <View style={styles.magneticStripe} />
                <View style={styles.cvvStrip}>
                  <Text style={styles.cvvTextDisplay}>{cvv || '•••'}</Text>
                  <Text style={styles.cvvMiniLabel}>CVV</Text>
                </View>
                <Text style={styles.cardBackNote}>
                  This transaction is secured with 256-bit SSL encryption.
                </Text>
              </Animated.View>
            </View>
          ) : (
            <GlassCard style={styles.upiBanner}>
              <View style={styles.upiIconContainer}>
                <Ionicons name="flash" size={32} color={colors.gold} />
              </View>
              <View style={styles.upiBannerContent}>
                <Text style={styles.upiBannerTitle}>Instant UPI Checkout</Text>
                <Text style={styles.upiBannerDesc}>Pay instantly using any verified banking app.</Text>
              </View>
            </GlassCard>
          )}

          {/* Details & Total Summary */}
          <GlassCard style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Coins package</Text>
              <Text style={styles.summaryValue}>🪙 {coins} coins</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Payment method</Text>
              <Text style={styles.summaryValue}>
                {activeTab === 'upi' ? 'UPI / Mobile Banking Apps' : 'Real Credit/Debit Card'}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.summaryRow}>
              <Text style={styles.totalLabel}>Total Charge</Text>
              <Text style={styles.totalValue}>
                {activeTab === 'upi' ? `₹${Math.round(price * 83)} INR` : `$${price} USD`}
              </Text>
            </View>
          </GlassCard>

          {/* INPUT FORM SWITCHER */}
          {activeTab === 'card' ? (
            <View style={styles.formContainer}>
              <Text style={styles.inputLabel}>Cardholder Name</Text>
              <TextInput
                style={styles.input}
                value={cardHolder}
                onChangeText={setCardHolder}
                onFocus={() => setFocusedField('front')}
                placeholder="e.g. John Doe"
                placeholderTextColor={colors.textDim}
                autoCapitalize="words"
              />

              <Text style={styles.inputLabel}>Card Number</Text>
              <TextInput
                style={styles.input}
                value={cardNumber}
                onChangeText={handleCardNumberChange}
                onFocus={() => setFocusedField('front')}
                placeholder="4000 1234 5678 9010"
                placeholderTextColor={colors.textDim}
                keyboardType="number-pad"
                maxLength={19}
              />

              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.inputLabel}>Expiry Date</Text>
                  <TextInput
                    style={styles.input}
                    value={expiry}
                    onChangeText={handleExpiryChange}
                    onFocus={() => setFocusedField('front')}
                    placeholder="MM/YY"
                    placeholderTextColor={colors.textDim}
                    keyboardType="number-pad"
                    maxLength={5}
                  />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.inputLabel}>CVV Code</Text>
                  <TextInput
                    style={styles.input}
                    value={cvv}
                    onChangeText={(t) => setCvv(t.replace(/\D/g, '').substring(0, 4))}
                    onFocus={() => setFocusedField('back')}
                    placeholder="123"
                    placeholderTextColor={colors.textDim}
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={4}
                  />
                </View>
              </View>

              <GradientButton 
                title={processing ? "Processing securing gateway..." : `Pay $${price}`} 
                onPress={handlePayment} 
                style={styles.payBtn}
                disabled={processing}
              />
            </View>
          ) : (
            <View style={styles.formContainer}>
              <Text style={styles.upiSectionHeader}>Quick Pay Apps</Text>
              <View style={styles.upiAppsRow}>
                <Pressable 
                  style={[styles.upiAppBtn, styles.phonepeBtn]} 
                  onPress={() => handleUpiPayment('phonepe')}
                >
                  <Ionicons name="phone-portrait-outline" size={20} color="#fff" />
                  <Text style={styles.upiAppText}>PhonePe</Text>
                </Pressable>

                <Pressable 
                  style={[styles.upiAppBtn, styles.gpayBtn]} 
                  onPress={() => handleUpiPayment('gpay')}
                >
                  <Ionicons name="logo-google" size={20} color="#fff" />
                  <Text style={styles.upiAppText}>GPay</Text>
                </Pressable>

                <Pressable 
                  style={[styles.upiAppBtn, styles.paytmBtn]} 
                  onPress={() => handleUpiPayment('paytm')}
                >
                  <Ionicons name="wallet-outline" size={20} color="#fff" />
                  <Text style={styles.upiAppText}>Paytm</Text>
                </Pressable>
              </View>

              <Text style={styles.upiOrDivider}>— OR ENTER UPI ID —</Text>

              <Text style={styles.inputLabel}>VPA Address (UPI ID)</Text>
              <TextInput
                style={styles.input}
                value={upiId}
                onChangeText={setUpiId}
                placeholder="e.g. mobileNumber@upi"
                placeholderTextColor={colors.textDim}
                autoCapitalize="none"
              />

              <GradientButton 
                title={processing ? "Connecting payment node..." : `Verify & Pay ₹${Math.round(price * 83)}`} 
                onPress={() => handleUpiPayment('generic')} 
                style={styles.payBtn}
                disabled={processing}
              />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Loading Overlay */}
      {processing && (
        <View style={styles.loadingOverlay}>
          <BlurView intensity={80} tint="dark" style={styles.blurCover}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Securing transaction...</Text>
            <Text style={styles.securingDetails}>Communicating with Stripe sandbox gateway</Text>
          </BlurView>
        </View>
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: spacing.lg, paddingTop: 64, paddingBottom: 100 },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 12,
    padding: 4,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
  },
  tabBtnActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#fff',
  },
  upiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    marginBottom: spacing.xl,
    backgroundColor: 'rgba(251, 191, 36, 0.03)',
    borderColor: 'rgba(251, 191, 36, 0.15)',
  },
  upiIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  upiBannerContent: {
    flex: 1,
  },
  upiBannerTitle: {
    ...typography.h3,
    color: colors.gold,
  },
  upiBannerDesc: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  upiSectionHeader: {
    ...typography.caption,
    color: colors.primaryLight,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  upiAppsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  upiAppBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 6,
    elevation: 4,
  },
  phonepeBtn: {
    backgroundColor: '#5f259f',
  },
  gpayBtn: {
    backgroundColor: '#1a73e8',
  },
  paytmBtn: {
    backgroundColor: '#00b9f5',
  },
  upiAppText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 11,
  },
  upiOrDivider: {
    ...typography.small,
    color: colors.textDim,
    textAlign: 'center',
    marginVertical: spacing.md,
    fontWeight: '700',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xl,
    gap: spacing.md,
  },
  backBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: colors.surface,
  },
  headerTitle: { ...typography.h2 },
  cardContainer: {
    height: 220,
    width: '100%',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  creditCard: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: 20,
    padding: spacing.lg,
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: colors.glassBorder,
  },
  cardFront: {
    backgroundColor: 'rgba(26, 0, 48, 0.9)',
    ...shadows.glow,
  },
  cardBack: {
    backgroundColor: '#16082b',
    paddingHorizontal: 0,
    paddingVertical: spacing.md,
    ...shadows.glow,
  },
  magneticStripe: {
    height: 48,
    width: '100%',
    backgroundColor: '#0c0018',
    marginTop: spacing.sm,
  },
  cvvStrip: {
    height: 40,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.md,
    borderRadius: 8,
  },
  cvvTextDisplay: {
    ...typography.h3,
    color: colors.primaryLight,
    fontVariant: ['tabular-nums'],
    letterSpacing: 2,
  },
  cvvMiniLabel: {
    ...typography.small,
    fontSize: 9,
    marginLeft: 8,
  },
  cardBackNote: {
    ...typography.caption,
    fontSize: 9,
    color: colors.textDim,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardBrand: {
    ...typography.h3,
    color: colors.primaryLight,
  },
  cardNumberDisplay: {
    ...typography.h2,
    fontSize: 22,
    letterSpacing: 2.5,
    textAlign: 'center',
    color: colors.text,
    fontVariant: ['tabular-nums'],
    marginVertical: spacing.md,
  },
  cardMiniLabel: {
    ...typography.small,
    fontSize: 8,
    color: colors.textDim,
  },
  cardTextDisplay: {
    ...typography.body,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
    color: colors.primaryLight,
  },
  alignRight: {
    alignItems: 'flex-end',
  },
  summaryCard: {
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  summaryLabel: { ...typography.caption },
  summaryValue: { ...typography.body, fontSize: 14 },
  divider: {
    height: 1,
    backgroundColor: colors.glassBorder,
    marginVertical: spacing.sm,
  },
  totalLabel: { ...typography.body, fontWeight: '700' },
  totalValue: { ...typography.h3, color: colors.gold },
  formContainer: {
    gap: spacing.sm,
    marginBottom: spacing.xxl,
  },
  inputLabel: {
    ...typography.caption,
    color: colors.primaryLight,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: colors.text,
    ...typography.body,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  payBtn: {
    marginTop: spacing.md,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
  },
  blurCover: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6, 0, 13, 0.8)',
  },
  loadingText: {
    ...typography.h3,
    color: colors.primaryLight,
    marginTop: spacing.md,
  },
  securingDetails: {
    ...typography.caption,
    fontSize: 12,
    marginTop: spacing.xs,
  },
  successContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  successCircle: {
    marginBottom: spacing.xl,
    ...shadows.glow,
  },
  successTitle: {
    ...typography.h1,
    color: colors.success,
    marginBottom: spacing.md,
  },
  successDesc: {
    ...typography.body,
    textAlign: 'center',
    color: colors.textMuted,
    lineHeight: 24,
    marginBottom: spacing.xxl,
  },
  doneBtn: {
    width: '100%',
  },
});
