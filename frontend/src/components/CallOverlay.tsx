import React from 'react';
import { StyleSheet, Text, View, Pressable, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useCallStore } from '../store/callStore';
import { colors, radius, spacing, typography } from '../theme';

export function CallOverlay() {
  const status = useCallStore((s) => s.status);
  const peer = useCallStore((s) => s.peer);
  const callType = useCallStore((s) => s.callType);
  const acceptCall = useCallStore((s) => s.acceptCall);
  const rejectCall = useCallStore((s) => s.rejectCall);
  const hangupCall = useCallStore((s) => s.hangupCall);

  const muted = useCallStore((s) => s.muted);
  const setMuted = useCallStore((s) => s.setMuted);
  const speaker = useCallStore((s) => s.speaker);
  const setSpeaker = useCallStore((s) => s.setSpeaker);

  if (status === 'idle') return null;

  const defaultAvatar = 'https://api.dicebear.com/7.x/pixel-art/svg?seed=Peer';

  return (
    <View style={StyleSheet.absoluteFill}>
      <BlurView intensity={90} tint="dark" style={styles.blur}>
        <View style={styles.content}>
          
          {/* Caller Profile Header info */}
          <View style={styles.header}>
            <Image 
              source={{ uri: peer?.avatar || defaultAvatar }} 
              style={styles.avatar} 
            />
            <Text style={styles.displayName}>{peer?.displayName || 'Unknown Peer'}</Text>
            <Text style={styles.statusText}>
              {status === 'calling' && 'Dialing call...'}
              {status === 'incoming' && `Incoming ${callType} call...`}
              {status === 'connected' && 'Call connected'}
            </Text>
          </View>

          {/* WebRTC Interactive Options (connected state) */}
          {status === 'connected' && (
            <View style={styles.optionsRow}>
              <Pressable 
                onPress={() => setMuted(!muted)} 
                style={[styles.optionBtn, muted && styles.optionBtnActive]}
              >
                <Ionicons 
                  name={muted ? 'mic-off' : 'mic'} 
                  size={24} 
                  color={muted ? '#000' : '#fff'} 
                />
                <Text style={styles.optionLabel}>Mute</Text>
              </Pressable>
              
              <Pressable 
                onPress={() => setSpeaker(!speaker)} 
                style={[styles.optionBtn, speaker && styles.optionBtnActive]}
              >
                <Ionicons 
                  name={speaker ? 'volume-high' : 'volume-mute'} 
                  size={24} 
                  color={speaker ? '#000' : '#fff'} 
                />
                <Text style={styles.optionLabel}>Speaker</Text>
              </Pressable>
            </View>
          )}

          {/* Core Call Action Controls */}
          <View style={styles.controls}>
            {status === 'incoming' ? (
              <View style={styles.incomingControls}>
                <Pressable onPress={rejectCall} style={[styles.controlBtn, styles.declineBtn]}>
                  <Ionicons name="close" size={32} color="#fff" />
                  <Text style={styles.btnLabel}>Decline</Text>
                </Pressable>
                
                <Pressable onPress={acceptCall} style={[styles.controlBtn, styles.acceptBtn]}>
                  <Ionicons name="checkmark" size={32} color="#fff" />
                  <Text style={styles.btnLabel}>Accept</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={hangupCall} style={[styles.controlBtn, styles.declineBtn]}>
                <Ionicons name="call" size={32} color="#fff" style={styles.hangupIcon} />
                <Text style={styles.btnLabel}>End Call</Text>
              </Pressable>
            )}
          </View>
        </View>
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  blur: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 100,
  },
  header: {
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: colors.primary,
    backgroundColor: '#11052C',
  },
  displayName: {
    ...typography.h1,
    fontSize: 28,
  },
  statusText: {
    ...typography.caption,
    fontSize: 15,
    color: colors.primaryLight,
  },
  optionsRow: {
    flexDirection: 'row',
    gap: spacing.xl,
  },
  optionBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  optionBtnActive: {
    backgroundColor: '#fff',
  },
  optionLabel: {
    ...typography.small,
    color: colors.textMuted,
    marginTop: 6,
  },
  controls: {
    width: '100%',
    alignItems: 'center',
  },
  incomingControls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '80%',
  },
  controlBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  declineBtn: {
    backgroundColor: colors.error,
  },
  acceptBtn: {
    backgroundColor: colors.success,
  },
  hangupIcon: {
    transform: [{ rotate: '135deg' }],
  },
  btnLabel: {
    ...typography.small,
    fontSize: 10,
    color: colors.textMuted,
    position: 'absolute',
    bottom: -22,
  },
});
