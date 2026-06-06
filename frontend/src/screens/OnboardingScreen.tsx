import React, { useState } from 'react';
import { StyleSheet, Text, View, ScrollView, Dimensions, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenBackground, GlassCard, GradientButton } from '../components';
import { colors, radius, spacing, typography } from '../theme';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';

const { width } = Dimensions.get('window');

interface OnboardingScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Onboarding'>;
}

const SLIDES = [
  {
    icon: 'phone-portrait-outline',
    title: 'Lease Virtual Numbers',
    desc: 'Secure second numbers instantly for private standard international texting and business management lines.',
    color: colors.primary
  },
  {
    icon: 'chatbubbles-outline',
    title: 'Global SMS & Chats',
    desc: 'Send international standard SMS texts anywhere or enjoy rapid media-rich chats with modern typing indicators.',
    color: colors.accent
  },
  {
    icon: 'videocam-outline',
    title: 'WebRTC Clear Calls',
    desc: 'Dial friends over voice or crystal-clear HD video calls featuring end-to-end P2P encryption.',
    color: colors.neonPink
  }
];

export function OnboardingScreen({ navigation }: OnboardingScreenProps) {
  const [activeSlide, setActiveSlide] = useState(0);

  const handleScroll = (event: any) => {
    const scrollOffset = event.nativeEvent.contentOffset.x;
    const index = Math.round(scrollOffset / width);
    setActiveSlide(index);
  };

  return (
    <ScreenBackground>
      <View style={styles.container}>
        
        {/* Horizontal Slider Panel */}
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          contentContainerStyle={styles.scroll}
        >
          {SLIDES.map((slide, index) => (
            <View key={index} style={styles.slide}>
              <GlassCard style={styles.card}>
                <View style={[styles.iconContainer, { backgroundColor: `${slide.color}15`, borderColor: `${slide.color}25` }]}>
                  <Ionicons name={slide.icon as any} size={64} color={slide.color} />
                </View>
                <Text style={styles.title}>{slide.title}</Text>
                <Text style={styles.desc}>{slide.desc}</Text>
              </GlassCard>
            </View>
          ))}
        </ScrollView>

        {/* Dynamic Pagination dots indicators */}
        <View style={styles.pagination}>
          {SLIDES.map((_, index) => (
            <View 
              key={index} 
              style={[
                styles.dot, 
                activeSlide === index ? styles.dotActive : null,
                activeSlide === index ? { backgroundColor: SLIDES[index].color } : null
              ]} 
            />
          ))}
        </View>

        {/* CTA Footer Navigation Buttons */}
        <View style={styles.footer}>
          <GradientButton 
            title="Get Started" 
            onPress={() => navigation.navigate('Auth')} 
            style={styles.btn}
          />
        </View>

      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingBottom: spacing.xxl,
  },
  scroll: {
    paddingTop: 100,
  },
  slide: {
    width: width,
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  card: {
    width: '100%',
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 40,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.h2,
    fontSize: 26,
    textAlign: 'center',
  },
  desc: {
    ...typography.caption,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    color: colors.textMuted,
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginVertical: spacing.xl,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  dotActive: {
    width: 24,
    backgroundColor: colors.primary,
  },
  footer: {
    paddingHorizontal: spacing.lg,
  },
  btn: {
    width: '100%',
  },
});
