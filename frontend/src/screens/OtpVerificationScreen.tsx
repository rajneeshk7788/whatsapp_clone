import React, { useState } from 'react';
import { StyleSheet, Text, View, Alert } from 'react-native';
import { ScreenBackground, GlassCard, Input, GradientButton } from '../components';
import { colors, spacing, typography } from '../theme';
import { useAuthStore } from '../store/authStore';
import { useCallStore } from '../store/callStore';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../navigation/RootNavigator';

const API_URL = 'http://localhost:8000';

interface OtpVerificationScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'OtpVerification'>;
  route: RouteProp<RootStackParamList, 'OtpVerification'>;
}

export function OtpVerificationScreen({ navigation, route }: OtpVerificationScreenProps) {
  const { phone_number } = route.params;
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const signInStore = useAuthStore((s) => s.signIn);
  const initSocket = useCallStore((s) => s.initSocket);

  const handleVerify = async () => {
    if (code.length < 6) {
      Alert.alert('Incomplete Code', 'Please enter the complete 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/otp-verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone_number, code })
      });
      const data = await res.json();
      setLoading(false);

      if (res.ok) {
        // Authenticated! Store globally
        signInStore(data.access_token, data.user);
        
        // Initialize calling WebSockets channel
        initSocket(data.access_token);
        
        navigation.replace('Main');
      } else {
        Alert.alert('Verification Failed', data.detail || 'Incorrect OTP code.');
      }
    } catch (err) {
      setLoading(false);
      Alert.alert('Connection Error', 'Cannot verify code with auth server.');
    }
  };

  return (
    <ScreenBackground>
      <View style={styles.container}>
        
        <View style={styles.header}>
          <Text style={styles.title}>Verify Phone</Text>
          <Text style={styles.desc}>Enter the 6-digit code sent to</Text>
          <Text style={styles.phoneNumber}>{phone_number}</Text>
        </View>

        <GlassCard style={styles.card}>
          <View style={styles.form}>
            <Input 
              placeholder="000 000"
              maxLength={6}
              keyboardType="number-pad"
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, ''))}
              style={styles.codeInput}
              autoFocus
            />
            
            <Text style={styles.helpText}>
              Didn't receive the SMS code? Tap resend on the previous screen. You can also enter master bypass code '123456' for immediate sandbox testing.
            </Text>

            <GradientButton 
              title="Verify & Continue" 
              onPress={handleVerify} 
              loading={loading}
            />
          </View>
        </GlassCard>

      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
    paddingTop: 120,
    gap: spacing.xl,
  },
  header: {
    alignItems: 'center',
    gap: 4,
  },
  title: {
    ...typography.h1,
    fontSize: 28,
  },
  desc: {
    ...typography.caption,
    fontSize: 14,
    color: colors.textMuted,
  },
  phoneNumber: {
    ...typography.body,
    fontWeight: '700',
    color: colors.primaryLight,
  },
  card: {
    width: '100%',
  },
  form: {
    gap: spacing.md,
  },
  codeInput: {
    fontSize: 32,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 8,
    paddingVertical: 18,
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
  },
  helpText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textDim,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
});
