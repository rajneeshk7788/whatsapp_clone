import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  FlatList, 
  TextInput, 
  Pressable, 
  Image, 
  KeyboardAvoidingView, 
  Platform,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenBackground, GlassCard } from '../components';
import { colors, radius, spacing, typography } from '../theme';
import { useAuthStore } from '../store/authStore';
import { useChatStore, ChatMessage } from '../store/chatStore';
import { useCallStore } from '../store/callStore';

const API_URL = 'http://localhost:8000';

interface ChatScreenProps {
  route: any;
  navigation: any;
}

export function ChatScreen({ route, navigation }: ChatScreenProps) {
  const { chatId, recipientId, name, avatar } = route.params;
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const typingTimeoutRef = useRef<any>(null);
  const flatListRef = useRef<FlatList>(null);
  
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  
  const activeMessages = useChatStore((s) => s.activeMessages);
  const setActiveMessages = useChatStore((s) => s.setActiveMessages);
  const addMessage = useChatStore((s) => s.addMessage);
  const typingUsers = useChatStore((s) => s.typingUsers);
  const updateMessageReactions = useChatStore((s) => s.updateMessageReactions);
  const deleteMessage = useChatStore((s) => s.deleteMessage);

  const startCall = useCallStore((s) => s.startCall);
  const socket = useCallStore((s) => s.socket);

  const isPeerTyping = typingUsers[recipientId] || false;

  // Initialize and load historical messages
  useEffect(() => {
    fetchMessages();

    // Bind real-time Socket.IO listeners
    const chatSocket = socket;
    if (chatSocket) {
      chatSocket.emit('chat:join', { chatId });

      chatSocket.on('chat:message:receive', (msg: ChatMessage) => {
        if (msg.chat_id === chatId) {
          addMessage(msg);
          setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
        }
      });

      chatSocket.on('chat:typing:state', (data: any) => {
        if (data.chatId === chatId) {
          const setTypingStore = useChatStore.getState().setTyping;
          setTypingStore(data.userId, data.isTyping);
        }
      });

      chatSocket.on('chat:reaction:update', (data: any) => {
        if (data.chatId === chatId) {
          updateMessageReactions(data.messageId, data.reactions);
        }
      });

      chatSocket.on('chat:message:delete', (data: any) => {
        if (data.chatId === chatId) {
          deleteMessage(data.messageId);
        }
      });
    }

    return () => {
      if (chatSocket) {
        chatSocket.off('chat:message:receive');
        chatSocket.off('chat:typing:state');
        chatSocket.off('chat:reaction:update');
        chatSocket.off('chat:message:delete');
      }
    };
  }, [chatId]);

  const fetchMessages = async () => {
    try {
      const res = await fetch(`${API_URL}/api/chats/messages/${chatId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setActiveMessages(data);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 200);
      }
    } catch (err) {
      console.error('Error fetching chat message histories', err);
    }
  };

  const handleTextChange = (val: string) => {
    setText(val);
    
    // Manage socket typing events
    if (socket) {
      if (!typing) {
        setTyping(true);
        socket.emit('chat:typing', { chatId, isTyping: true });
      }

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        setTyping(false);
        socket.emit('chat:typing', { chatId, isTyping: false });
      }, 1500);
    }
  };

  const handleSend = async () => {
    if (!text.trim()) return;
    
    const messageContent = text;
    setText('');
    
    // Clear typing indicator
    if (socket && typing) {
      setTyping(false);
      socket.emit('chat:typing', { chatId, isTyping: false });
    }

    try {
      const res = await fetch(`${API_URL}/api/chats/messages/${chatId}/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ message_text: messageContent })
      });
      if (res.ok) {
        const data = await res.json();
        addMessage(data);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      }
    } catch (err) {
      Alert.alert('Send Error', 'Unable to dispatch text message.');
    }
  };

  const handleTriggerCall = (type: 'voice' | 'video') => {
    if (!user) return;
    
    Alert.alert(
      `Initiate ${type} call`,
      `Are you sure you want to dial ${name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Dial', 
          onPress: () => {
            // Trigger store calling transitions
            startCall(recipientId, name, avatar, type, user.display_name);
            navigation.navigate('VideoCall', { peerId: recipientId, channelName: '' });
          } 
        }
      ]
    );
  };

  const handleLongPressMessage = (msg: ChatMessage) => {
    if (msg.is_deleted) return;
    
    const isMine = msg.sender_id === user?.id;
    const actions: any[] = [
      {
        text: 'React with 👍',
        onPress: () => sendReaction(msg.id, '👍')
      },
      {
        text: 'React with ❤️',
        onPress: () => sendReaction(msg.id, '❤️')
      },
      {
        text: 'React with 😂',
        onPress: () => sendReaction(msg.id, '😂')
      }
    ];

    if (isMine) {
      actions.push({
        text: 'Delete for Everyone',
        style: 'destructive',
        onPress: () => confirmDeleteMessage(msg.id)
      });
    }

    actions.push({ text: 'Cancel', style: 'cancel' });

    Alert.alert('Message Options', 'Select an action:', actions);
  };

  const sendReaction = async (messageId: number, emoji: string) => {
    try {
      await fetch(`${API_URL}/api/chats/messages/${messageId}/react`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ emoji })
      });
    } catch (err) {
      console.error('Reaction sending failure:', err);
    }
  };

  const confirmDeleteMessage = (messageId: number) => {
    Alert.alert(
      'Delete Message',
      'Are you sure you want to delete this message for everyone?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              await fetch(`${API_URL}/api/chats/messages/${messageId}/delete`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` }
              });
            } catch (err) {
              Alert.alert('Error', 'Unable to retract message.');
            }
          } 
        }
      ]
    );
  };

  const renderBubble = ({ item }: { item: ChatMessage }) => {
    const isMine = item.sender_id === user?.id;
    const msgTime = new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const reactionsList = Object.values(item.reactions || {});

    return (
      <Pressable 
        onLongPress={() => handleLongPressMessage(item)}
        style={[
          styles.bubbleWrapper,
          isMine ? styles.bubbleRight : styles.bubbleLeft
        ]}
      >
        <View style={[
          styles.bubble,
          isMine ? styles.bubbleMine : styles.bubblePeer,
          item.is_deleted && styles.bubbleDeleted
        ]}>
          <Text style={[styles.bubbleText, item.is_deleted && styles.deletedText]}>
            {item.message_text}
          </Text>
          <Text style={styles.bubbleTime}>{msgTime}</Text>
          
          {reactionsList.length > 0 && (
            <View style={styles.reactionsBadge}>
              <Text style={styles.reactionsText}>{reactionsList.join(' ')}</Text>
            </View>
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <ScreenBackground>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined} 
        style={styles.flex}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {/* HEADER CONTROL BAR */}
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
          
          <Image source={{ uri: avatar }} style={styles.headerAvatar} />
          
          <View style={styles.headerDetails}>
            <Text style={styles.headerName} numberOfLines={1}>{name}</Text>
            <Text style={styles.headerStatus}>
              {isPeerTyping ? 'typing...' : 'online'}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable onPress={() => handleTriggerCall('voice')} style={styles.actionIcon}>
              <Ionicons name="call" size={20} color={colors.primaryLight} />
            </Pressable>
            <Pressable onPress={() => handleTriggerCall('video')} style={styles.actionIcon}>
              <Ionicons name="videocam" size={20} color={colors.primaryLight} />
            </Pressable>
          </View>
        </View>

        {/* CHAT MESSAGES STREAM */}
        <FlatList
          ref={flatListRef}
          data={activeMessages}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderBubble}
          contentContainerStyle={styles.chatList}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        />

        {/* TYPING STATUS INDICATOR PREVIEW */}
        {isPeerTyping && (
          <View style={styles.typingIndicator}>
            <Text style={styles.typingText}>{name} is typing...</Text>
          </View>
        )}

        {/* FOOTER MESSAGES SENDER COMPOSER */}
        <View style={styles.composer}>
          <GlassCard style={styles.composerCard}>
            <TextInput
              placeholder="Write a message..."
              placeholderTextColor={colors.textDim}
              value={text}
              onChangeText={handleTextChange}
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
    gap: spacing.sm,
  },
  backBtn: { padding: 4, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.04)' },
  headerAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.backgroundSecondary },
  headerDetails: { flex: 1 },
  headerName: { ...typography.h3, fontSize: 16, fontWeight: '700' },
  headerStatus: { ...typography.small, color: colors.online, fontSize: 10 },
  headerActions: { flexDirection: 'row', gap: spacing.md },
  actionIcon: { padding: 8, borderRadius: 10, backgroundColor: 'rgba(168,85,247,0.06)' },
  chatList: { padding: spacing.md, paddingBottom: spacing.xl },
  bubbleWrapper: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    width: '100%',
  },
  bubbleLeft: { justifyContent: 'flex-start' },
  bubbleRight: { justifyContent: 'flex-end' },
  bubble: {
    maxWidth: '75%',
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    position: 'relative',
  },
  bubbleMine: {
    backgroundColor: colors.primaryDark,
    borderTopRightRadius: 2,
  },
  bubblePeer: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderTopLeftRadius: 2,
  },
  bubbleDeleted: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  deletedText: {
    color: colors.textDim,
    fontStyle: 'italic',
  },
  bubbleText: {
    ...typography.body,
    fontSize: 15,
    lineHeight: 20,
  },
  bubbleTime: {
    ...typography.small,
    fontSize: 9,
    color: colors.textDim,
    textAlign: 'right',
    marginTop: 4,
  },
  reactionsBadge: {
    position: 'absolute',
    bottom: -10,
    right: 12,
    backgroundColor: '#1b0d2d',
    borderColor: colors.glassBorder,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  reactionsText: {
    fontSize: 10,
  },
  typingIndicator: {
    paddingLeft: spacing.xl,
    paddingBottom: spacing.sm,
  },
  typingText: {
    ...typography.small,
    fontSize: 11,
    color: colors.primaryLight,
    fontStyle: 'italic',
  },
  composer: {
    padding: spacing.md,
    backgroundColor: '#0a0014',
  },
  composerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    borderRadius: radius.lg,
  },
  composerInput: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    maxHeight: 100,
    paddingHorizontal: 12,
  },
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
