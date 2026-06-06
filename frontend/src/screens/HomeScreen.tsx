import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  FlatList, 
  Pressable, 
  Image, 
  Modal, 
  ActivityIndicator 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenBackground, GlassCard, Input, GradientButton } from '../components';
import { colors, radius, spacing, typography } from '../theme';
import { useAuthStore } from '../store/authStore';
import { useChatStore, ChatThread } from '../store/chatStore';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList, MainTabParamList } from '../navigation/RootNavigator';

const API_URL = 'http://localhost:8000';

type HomeScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Chats'>,
  NativeStackNavigationProp<RootStackParamList>
>;

interface HomeScreenProps {
  navigation: HomeScreenNavigationProp;
}

export function HomeScreen({ navigation }: HomeScreenProps) {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  
  const chats = useChatStore((s) => s.chats);
  const setChats = useChatStore((s) => s.setChats);
  
  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    fetchChats();
  }, []);

  const fetchChats = async () => {
    try {
      const res = await fetch(`${API_URL}/api/chats/my`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setChats(data);
      }
    } catch (err) {
      console.error('Error fetching chat lists:', err);
    }
  };

  const handleSearchContacts = async (text: string) => {
    setSearchQuery(text);
    if (text.length < 2) {
      setSearchResults([]);
      return;
    }
    
    setSearching(true);
    try {
      const res = await fetch(`${API_URL}/api/users/search?query=${encodeURIComponent(text)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data);
      }
    } catch (err) {
      console.error('Contact search error', err);
    } finally {
      setSearching(false);
    }
  };

  const handleStartChat = async (recipientId: number) => {
    setModalOpen(false);
    setSearchQuery('');
    setSearchResults([]);
    
    try {
      const res = await fetch(`${API_URL}/api/chats/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ recipient_id: recipientId, type: 'one_to_one' })
      });
      const data = await res.json();
      if (res.ok) {
        // Refresh chats index and navigate to chat screen
        fetchChats();
        navigation.navigate('Chat', {
          chatId: data.chat_id,
          recipientId: recipientId,
          name: data.name,
          avatar: data.avatar
        });
      }
    } catch (err) {
      Alert.alert('Error', 'Unable to initiate conversation.');
    }
  };

  const renderChatCard = ({ item }: { item: ChatThread }) => {
    const formattedTime = new Date(item.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    return (
      <Pressable 
        onPress={() => navigation.navigate('Chat', {
          chatId: item.chat_id,
          recipientId: item.recipient_id || 0,
          name: item.name,
          avatar: item.avatar
        })}
        style={styles.chatCard}
      >
        <Image source={{ uri: item.avatar }} style={styles.avatar} />
        {item.status === 'online' && <View style={styles.onlineDot} />}
        
        <View style={styles.cardDetails}>
          <View style={styles.cardRow}>
            <Text style={styles.chatName} numberOfLines={1}>{item.name}</Text>
            <Text style={styles.chatTime}>{formattedTime}</Text>
          </View>
          <Text style={styles.lastMsg} numberOfLines={1}>{item.last_message || 'Start messaging...'}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <ScreenBackground>
      <View style={styles.container}>
        
        {/* PREMIUM HEADER DISPLAY */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hey, {user?.display_name || 'Texter'}! 👋</Text>
            <Text style={styles.headerDesc}>Your live chat network is online</Text>
          </View>
          
          <Pressable 
            onPress={() => navigation.navigate('RewaAI')} 
            style={styles.aiButton}
          >
            <Ionicons name="sparkles" size={20} color={colors.gold} />
            <Text style={styles.aiLabel}>AI Chatbot</Text>
          </Pressable>
        </View>

        {/* STATUS STORIES STRIP */}
        <View style={styles.statusPanel}>
          <Text style={styles.sectionTitle}>Active Friends</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statusScroll}>
            <View style={styles.statusItem}>
              <View style={[styles.avatarGlowCircle, styles.myStoryCircle]}>
                <Image source={{ uri: user?.avatar }} style={styles.storyAvatar} />
                <View style={styles.addStoryPlus}>
                  <Ionicons name="add" size={12} color="#fff" />
                </View>
              </View>
              <Text style={styles.storyLabel}>My Status</Text>
            </View>
            
            {chats.filter((c) => c.status === 'online').map((chat) => (
              <View key={chat.chat_id} style={styles.statusItem}>
                <View style={styles.avatarGlowCircle}>
                  <Image source={{ uri: chat.avatar }} style={styles.storyAvatar} />
                </View>
                <Text style={styles.storyLabel} numberOfLines={1}>{chat.name.split(' ')[0]}</Text>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* CHAT THREAD FLATLIST */}
        <View style={styles.chatPanel}>
          <Text style={styles.sectionTitle}>Conversations</Text>
          <FlatList
            data={chats}
            keyExtractor={(item) => item.chat_id.toString()}
            renderItem={renderChatCard}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="chatbubble-ellipses-outline" size={48} color={colors.textDim} />
                <Text style={styles.emptyText}>No conversation feeds logged yet.</Text>
                <Text style={styles.emptySubText}>Tap the floating icon below to search contacts and start chatting.</Text>
              </View>
            }
          />
        </View>

        {/* FLOATING ACTION COMPOSE BUTTON */}
        <Pressable 
          onPress={() => setModalOpen(true)} 
          style={styles.floatingButton}
        >
          <Ionicons name="create" size={28} color="#fff" />
        </Pressable>

        {/* CONTACT SEARCH MODAL SCREEN */}
        <Modal
          visible={modalOpen}
          animationType="slide"
          transparent
          onRequestClose={() => setModalOpen(false)}
        >
          <View style={styles.modalBg}>
            <BlurView intensity={95} tint="dark" style={styles.modalBlur}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>New Conversation</Text>
                <Pressable onPress={() => setModalOpen(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color="#fff" />
                </Pressable>
              </View>

              <View style={styles.modalBody}>
                <Input 
                  placeholder="Search contacts display name..."
                  value={searchQuery}
                  onChangeText={handleSearchContacts}
                  autoFocus
                />

                {searching ? (
                  <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
                ) : (
                  <FlatList 
                    data={searchResults}
                    keyExtractor={(item) => item.id.toString()}
                    renderItem={({ item }) => (
                      <Pressable 
                        onPress={() => handleStartChat(item.id)}
                        style={styles.searchItem}
                      >
                        <Image source={{ uri: item.avatar }} style={styles.searchAvatar} />
                        <View>
                          <Text style={styles.searchName}>{item.display_name}</Text>
                          <Text style={styles.searchStatus}>{item.status || 'offline'}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={colors.textDim} style={styles.searchArrow} />
                      </Pressable>
                    )}
                    ListEmptyComponent={
                      searchQuery.length >= 2 ? (
                        <Text style={styles.noResults}>No matches found.</Text>
                      ) : (
                        <Text style={styles.noResults}>Type at least 2 characters to search directory...</Text>
                      )
                    }
                  />
                )}
              </View>
            </BlurView>
          </View>
        </Modal>

      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: spacing.md, paddingTop: 64 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  greeting: { ...typography.h2 },
  headerDesc: { ...typography.caption, fontSize: 13, color: colors.textMuted },
  aiButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.2)',
  },
  aiLabel: {
    ...typography.caption,
    color: colors.gold,
    fontWeight: '700',
  },
  statusPanel: { marginBottom: spacing.md },
  sectionTitle: {
    ...typography.caption,
    color: colors.primaryLight,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  statusScroll: { gap: spacing.md, paddingVertical: 4 },
  statusItem: { alignItems: 'center', gap: 6 },
  avatarGlowCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: colors.primaryLight,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  myStoryCircle: {
    borderColor: colors.textDim,
  },
  storyAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.backgroundSecondary,
  },
  addStoryPlus: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
  storyLabel: {
    ...typography.small,
    fontSize: 10,
    color: colors.textMuted,
    width: 64,
    textAlign: 'center',
  },
  chatPanel: { flex: 1, marginTop: spacing.xs },
  list: { paddingBottom: 100 },
  chatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.03)',
    position: 'relative',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.backgroundSecondary,
    marginRight: spacing.md,
  },
  onlineDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.online,
    borderWidth: 2,
    borderColor: colors.background,
    position: 'absolute',
    left: 42,
    bottom: 14,
  },
  cardDetails: { flex: 1, justifyContent: 'center' },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  chatName: {
    ...typography.h3,
    fontSize: 16,
    fontWeight: '700',
  },
  chatTime: { ...typography.small, color: colors.textDim },
  lastMsg: { ...typography.caption, fontSize: 13, color: colors.textMuted },
  floatingButton: {
    position: 'absolute',
    bottom: 32,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  emptyText: { ...typography.body, fontWeight: '700', color: colors.textMuted },
  emptySubText: { ...typography.caption, textAlign: 'center', color: colors.textDim, lineHeight: 18 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalBlur: { height: '80%', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, overflow: 'hidden' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.glassBorder,
  },
  modalTitle: { ...typography.h2, fontSize: 20 },
  closeBtn: { padding: 4, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.05)' },
  modalBody: { flex: 1, padding: spacing.lg },
  loader: { marginTop: 40 },
  searchItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.02)',
  },
  searchAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.backgroundSecondary, marginRight: spacing.md },
  searchName: { ...typography.body, fontSize: 15, fontWeight: '600' },
  searchStatus: { ...typography.small, color: colors.primaryLight, fontSize: 10, textTransform: 'uppercase' },
  searchArrow: { marginLeft: 'auto' },
  noResults: { ...typography.caption, textAlign: 'center', color: colors.textDim, marginTop: 40 },
});
