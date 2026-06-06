import React, { useState, useRef } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  FlatList, 
  TextInput, 
  Pressable, 
  Image, 
  KeyboardAvoidingView, 
  Platform 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenBackground, GlassCard } from '../components';
import { colors, radius, spacing, typography } from '../theme';
import { useAuthStore } from '../store/authStore';

const API_URL = 'http://localhost:8000';

interface AIMessage {
  id: string;
  text: string;
  sender: 'user' | 'ai';
  time: string;
}

export function RewaAIScreen({ navigation }: any) {
  const token = useAuthStore((s) => s.token);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  
  const [messages, setMessages] = useState<AIMessage[]>([
    {
      id: 'welcome',
      text: 'Hello! I am your TextPlus AI assistant companion. You can ask me anything about virtual numbers leasing, SMS rates, or WebRTC video calling. How can I help you today?',
      sender: 'ai',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  const handleSend = async () => {
    if (!text.trim() || loading) return;

    const userPrompt = text;
    setText('');
    
    // 1. Add user message
    const userMsg: AIMessage = {
      id: `u_${Date.now()}`,
      text: userPrompt,
      sender: 'user',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setMessages((prev) => [...prev, userMsg]);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/ai/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ prompt: userPrompt })
      });
      const data = await res.json();
      setLoading(false);

      if (res.ok) {
        // 2. Add AI reply
        const aiMsg: AIMessage = {
          id: `ai_${Date.now()}`,
          text: data.reply,
          sender: 'ai',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        setMessages((prev) => [...prev, aiMsg]);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      }
    } catch (err) {
      setLoading(false);
      const errMsg: AIMessage = {
        id: `err_${Date.now()}`,
        text: 'Sorry, I am having trouble connecting to the AI companion gateways. Please try again.',
        sender: 'ai',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, errMsg]);
    }
  };

  const renderItem = ({ item }: { item: AIMessage }) => {
    const isMine = item.sender === 'user';
    return (
      <View style={[styles.bubbleWrapper, isMine ? styles.bubbleRight : styles.bubbleLeft]}>
        {!isMine && (
          <Image 
            source={{ uri: 'https://api.dicebear.com/7.x/bottts/svg?seed=CompanionAI' }} 
            style={styles.aiAvatar} 
          />
        )}
        <View style={[
          styles.bubble,
          isMine ? styles.bubbleMine : styles.bubbleAI
        ]}>
          <Text style={styles.bubbleText}>{item.text}</Text>
          <Text style={styles.bubbleTime}>{item.time}</Text>
        </View>
      </View>
    );
  };

  return (
    <ScreenBackground>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined} 
        style={styles.flex}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
          <View style={styles.headerDetails}>
            <Text style={styles.headerTitle}>AI Assistant</Text>
            <Text style={styles.headerDesc}>Intelligent TextPlus companion</Text>
          </View>
        </View>

        {/* MESSAGES VIEW */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        />

        {/* LOADING INDICATOR STATUS */}
        {loading && (
          <View style={styles.loadingBubbleWrapper}>
            <Image 
              source={{ uri: 'https://api.dicebear.com/7.x/bottts/svg?seed=CompanionAI' }} 
              style={styles.aiAvatar} 
            />
            <View style={styles.loadingBubble}>
              <Text style={styles.loadingText}>Companion is typing...</Text>
            </View>
          </View>
        )}

        {/* COMPOSER SENDER */}
        <View style={styles.composer}>
          <GlassCard style={styles.composerCard}>
            <TextInput
              placeholder="Ask me anything..."
              placeholderTextColor={colors.textDim}
              value={text}
              onChangeText={setText}
              style={styles.composerInput}
              multiline
            />
            <Pressable onPress={handleSend} style={styles.sendBtn}>
              <Ionicons name="send" size={20} color="#fff" />
            </Pressable>
          </GlassCard>
        </View>

      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 54,
    paddingBottom: 16,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
    backgroundColor: '#0a0014',
    gap: spacing.md,
  },
  backBtn: { padding: 4, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.04)' },
  headerDetails: { flex: 1 },
  headerTitle: { ...typography.h3, fontSize: 18, fontWeight: '700' },
  headerDesc: { ...typography.small, color: colors.gold, fontSize: 10, fontWeight: '600' },
  list: { padding: spacing.md, paddingBottom: spacing.xl },
  bubbleWrapper: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    width: '100%',
    gap: 8,
  },
  bubbleLeft: { justifyContent: 'flex-start' },
  bubbleRight: { justifyContent: 'flex-end' },
  aiAvatar: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#11052c', borderWidth: 1, borderColor: colors.gold },
  bubble: {
    maxWidth: '75%',
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  bubbleMine: {
    backgroundColor: colors.primaryDark,
    borderTopRightRadius: 2,
  },
  bubbleAI: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderTopLeftRadius: 2,
  },
  bubbleText: { ...typography.body, fontSize: 14, lineHeight: 20 },
  bubbleTime: { ...typography.small, fontSize: 8, color: colors.textDim, textAlign: 'right', marginTop: 4 },
  loadingBubbleWrapper: { flexDirection: 'row', marginLeft: spacing.md, marginBottom: spacing.md, gap: 8 },
  loadingBubble: { padding: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.02)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  loadingText: { ...typography.small, fontSize: 10, fontStyle: 'italic', color: colors.gold },
  composer: { padding: spacing.md, backgroundColor: '#0a0014' },
  composerCard: { flexDirection: 'row', alignItems: 'center', padding: 6, borderRadius: radius.lg },
  composerInput: { flex: 1, color: colors.text, fontSize: 15, maxHeight: 100, paddingHorizontal: 12 },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
});
