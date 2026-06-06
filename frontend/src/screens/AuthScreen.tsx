import React, { useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  KeyboardAvoidingView, 
  Platform, 
  ScrollView, 
  Pressable, 
  Alert 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenBackground, GlassCard, Input, GradientButton } from '../components';
import { colors, radius, spacing, typography } from '../theme';
import { useAuthStore } from '../store/authStore';
import { useCallStore } from '../store/callStore';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';

const API_URL = 'http://localhost:8000';

interface AuthScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Auth'>;
}

export function AuthScreen({ navigation }: AuthScreenProps) {
  const [activeTab, setActiveTab] = useState<'phone' | 'email'>('phone');
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // Auth Form Fields
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  
  const signInStore = useAuthStore((s) => s.signIn);
  const initSocket = useCallStore((s) => s.initSocket);

  const handlePhoneSubmit = async () => {
    if (phone.length < 8) {
      Alert.alert('Invalid Number', 'Please enter a valid phone number (including country code).');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/otp-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone_number: phone })
      });
      const data = await res.json();
      setLoading(false);
      
      if (res.ok) {
        // Wow Developer helper logic: Display direct alert with verification code!
        Alert.alert(
          'Verification Code Sent',
          `Use code: ${data.otp}\n(Note: Direct sandbox alert shown for easy emulator testing.)`,
          [
            { 
              text: 'OK', 
              onPress: () => navigation.navigate('OtpVerification', { phone_number: phone }) 
            }
          ]
        );
      } else {
        Alert.alert('Dispatch Error', data.detail || 'Failed to dispatch verification code.');
      }
    } catch (err) {
      setLoading(false);
      Alert.alert('Connection Failed', 'Cannot connect to backend auth server.');
    }
  };

  const handleEmailSubmit = async () => {
    if (!email.includes('@') || password.length < 6) {
      Alert.alert('Form Error', 'Please complete email address and a password of at least 6 characters.');
      return;
    }

    setLoading(true);
    const endpoint = isRegister ? '/api/auth/signup' : '/api/auth/login';
    const payload = isRegister 
      ? { email, password, display_name: displayName } 
      : { email, password };

    try {
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      setLoading(false);

      if (res.ok) {
        // Cache session globally in stores
        signInStore(data.access_token, data.user);
        
        // Initialize call socket
        initSocket(data.access_token);
        
        navigation.replace('Main');
      } else {
        Alert.alert('Auth Failed', data.detail || 'Incorrect password or account name.');
      }
    } catch (err) {
      setLoading(false);
      Alert.alert('Connection Error', 'Failed to reach API gateways.');
    }
  };

  return (
    <ScreenBackground>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined} 
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Welcome to TextPlus</Text>
            <Text style={styles.headerDesc}>Lease virtual numbers, call and text worldwide</Text>
          </View>

          {/* Secure Double Tab Selector Switch */}
          <View style={styles.tabContainer}>
            <Pressable 
              style={[styles.tabBtn, activeTab === 'phone' && styles.tabBtnActive]} 
              onPress={() => setActiveTab('phone')}
            >
              <Ionicons name="phone-portrait" size={16} color={activeTab === 'phone' ? '#fff' : colors.textMuted} />
              <Text style={[styles.tabText, activeTab === 'phone' && styles.tabTextActive]}>Phone Login</Text>
            </Pressable>
            
            <Pressable 
              style={[styles.tabBtn, activeTab === 'email' && styles.tabBtnActive]} 
              onPress={() => setActiveTab('email')}
            >
              <Ionicons name="mail" size={16} color={activeTab === 'email' ? '#fff' : colors.textMuted} />
              <Text style={[styles.tabText, activeTab === 'email' && styles.tabTextActive]}>Password Login</Text>
            </Pressable>
          </View>

          {/* CORE AUTH CONTAINER */}
          <GlassCard style={styles.card}>
            {activeTab === 'phone' ? (
              /* SMS OTP Form */
              <View style={styles.form}>
                <Text style={styles.sectionHeader}>Enter Phone Number</Text>
                <Input 
                  placeholder="e.g. +12025550143"
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                  autoCapitalize="none"
                />
                <Text style={styles.disclaimer}>
                  We will send you a 6-digit mock OTP code to verify your phone number. Standard text messaging costs may apply.
                </Text>
                <GradientButton 
                  title="Send Verification Code" 
                  onPress={handlePhoneSubmit} 
                  loading={loading}
                />
              </View>
            ) : (
              /* Password Auth Form */
              <View style={styles.form}>
                <Text style={styles.sectionHeader}>{isRegister ? 'Create Account' : 'Sign In'}</Text>
                
                {isRegister && (
                  <Input 
                    placeholder="Display Name"
                    value={displayName}
                    onChangeText={setDisplayName}
                    autoCapitalize="words"
                  />
                )}

                <Input 
                  placeholder="Email address"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                />

                <Input 
                  placeholder="Password"
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                  autoCapitalize="none"
                />

                <GradientButton 
                  title={isRegister ? "Sign Up" : "Log In"} 
                  onPress={handleEmailSubmit} 
                  loading={loading}
                />

                {/* Sub toggle for login/register modes */}
                <Pressable 
                  onPress={() => setIsRegister(!isRegister)} 
                  style={styles.toggleModeBtn}
                >
                  <Text style={styles.toggleModeText}>
                    {isRegister ? "Already have an account? Sign In" : "Don't have an account? Create one"}
                  </Text>
                </Pressable>
              </View>
            )}
          </GlassCard>

        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { 
    padding: spacing.lg, 
    paddingTop: 100, 
    justifyContent: 'center' 
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
    gap: spacing.xs,
  },
  headerTitle: {
    ...typography.h1,
    fontSize: 28,
  },
  headerDesc: {
    ...typography.caption,
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 14,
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
    paddingVertical: 12,
    borderRadius: 10,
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
  card: {
    width: '100%',
  },
  form: {
    gap: spacing.sm,
  },
  sectionHeader: {
    ...typography.h3,
    color: colors.primaryLight,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  disclaimer: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textDim,
    lineHeight: 18,
    marginBottom: spacing.md,
  },
  toggleModeBtn: {
    marginTop: spacing.md,
    alignItems: 'center',
  },
  toggleModeText: {
    ...typography.caption,
    color: colors.primaryLight,
    fontWeight: '600',
  },
});
