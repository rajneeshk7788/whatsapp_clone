import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withDelay, 
  withSequence, 
  withTiming 
} from 'react-native-reanimated';
import { ScreenBackground } from '../components';
import { colors, spacing, typography } from '../theme';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';

interface SplashScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Splash'>;
}

export function SplashScreen({ navigation }: SplashScreenProps) {
  const scale = useSharedValue(0.3);
  const opacity = useSharedValue(0);

  useEffect(() => {
    // Elegant spring entry sequence
    scale.value = withSpring(1, { damping: 8 });
    opacity.value = withTiming(1, { duration: 1000 });

    // Auto navigate after brief logo display delay
    const timer = setTimeout(() => {
      navigation.replace('Onboarding');
    }, 2500);

    return () => clearTimeout(timer);
  }, []);

  const logoAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <ScreenBackground>
      <View style={styles.container}>
        <Animated.View style={[styles.logoContainer, logoAnimStyle]}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoText}>T+</Text>
          </View>
          <Text style={styles.appName}>TextPlus</Text>
          <Text style={styles.tagline}>Virtual Texting & Calls</Text>
        </Animated.View>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  logoCircle: {
    width: 96,
    height: 96,
    borderRadius: 32,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
    marginBottom: spacing.md,
  },
  logoText: {
    fontSize: 48,
    fontWeight: '900',
    color: '#fff',
  },
  appName: {
    ...typography.h1,
    fontSize: 36,
    letterSpacing: 1,
  },
  tagline: {
    ...typography.caption,
    fontSize: 14,
    color: colors.primaryLight,
    fontWeight: '600',
  },
});
