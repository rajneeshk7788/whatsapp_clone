import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, FlatList, Pressable, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenBackground, GlassCard } from '../components';
import { colors, spacing, typography } from '../theme';
import { useAuthStore } from '../store/authStore';
import { useCallStore } from '../store/callStore';

const API_URL = 'http://localhost:8000';

export function CallHistoryScreen({ navigation }: any) {
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  
  const [callLogs, setCallLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const startCall = useCallStore((s) => s.startCall);

  useEffect(() => {
    fetchCallLogs();
  }, []);

  const fetchCallLogs = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/calls/logs`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCallLogs(data);
      }
    } catch (err) {
      console.error('Error fetching call logs:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRedial = (log: any) => {
    if (!user) return;
    
    // Quick dialing trigger
    startCall(
      log.peer_id,
      log.peer_name,
      log.peer_avatar || '',
      log.call_type,
      user.display_name
    );
    navigation.navigate('VideoCall', { peerId: log.peer_id, channelName: '' });
  };

  const formatDuration = (seconds: number) => {
    if (seconds === 0) return 'Missed';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const renderLog = ({ item }: { item: any }) => {
    const formattedTime = new Date(item.created_at).toLocaleString();
    const isMissed = item.direction === 'missed';
    
    return (
      <Pressable 
        onPress={() => handleRedial(item)}
        style={styles.logCard}
      >
        <Image 
          source={{ uri: item.peer_avatar || 'https://api.dicebear.com/7.x/pixel-art/svg?seed=' + item.peer_id }} 
          style={styles.avatar} 
        />
        
        <View style={styles.details}>
          <Text style={styles.peerName}>{item.peer_name}</Text>
          <View style={styles.metaRow}>
            <Ionicons 
              name={item.direction === 'outgoing' ? 'call-outline' : 'incoming-outline'} 
              size={12} 
              color={isMissed ? colors.error : colors.textMuted} 
            />
            <Text style={[styles.metaText, isMissed && styles.missedText]}>
              {item.direction.toUpperCase()} • {formatDuration(item.duration_seconds)}
            </Text>
          </View>
          <Text style={styles.timeText}>{formattedTime}</Text>
        </View>

        <Pressable onPress={() => handleRedial(item)} style={styles.dialBtn}>
          <Ionicons 
            name={item.call_type === 'video' ? 'videocam' : 'call'} 
            size={18} 
            color={colors.primaryLight} 
          />
        </Pressable>
      </Pressable>
    );
  };

  return (
    <ScreenBackground>
      <View style={styles.container}>
        
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Calls History</Text>
          <Text style={styles.headerDesc}>WebRTC voice and video dialing histories</Text>
        </View>

        <FlatList
          data={callLogs}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderLog}
          contentContainerStyle={styles.list}
          refreshing={loading}
          onRefresh={fetchCallLogs}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="call-outline" size={48} color={colors.textDim} />
              <Text style={styles.emptyText}>No call logs recorded.</Text>
              <Text style={styles.emptySubText}>Select any direct contact in chats to make clear voice or video calls.</Text>
            </View>
          }
        />

      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: spacing.md, paddingTop: 64 },
  header: { marginBottom: spacing.lg },
  headerTitle: { ...typography.h1 },
  headerDesc: { ...typography.caption, color: colors.textMuted },
  list: { paddingBottom: 100 },
  logCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.03)',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.backgroundSecondary,
    marginRight: spacing.md,
  },
  details: { flex: 1, justifyContent: 'center' },
  peerName: { ...typography.body, fontSize: 15, fontWeight: '700' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginVertical: 2 },
  metaText: { ...typography.small, fontSize: 10 },
  missedText: { color: colors.error },
  timeText: { ...typography.small, fontSize: 9, color: colors.textDim },
  dialBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(168, 85, 247, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 100, paddingHorizontal: spacing.lg, gap: spacing.sm },
  emptyText: { ...typography.body, fontWeight: '700', color: colors.textMuted },
  emptySubText: { ...typography.caption, textAlign: 'center', color: colors.textDim, lineHeight: 18 },
});
