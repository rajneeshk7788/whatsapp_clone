import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, Pressable, Image, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useAuthStore } from '../store/authStore';
import { useCallStore } from '../store/callStore';
import { colors, radius, spacing, typography } from '../theme';

const API_URL = 'http://localhost:8000';

export function VideoCallScreen({ navigation }: any) {
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);

  const status = useCallStore((s) => s.status);
  const peer = useCallStore((s) => s.peer);
  const callType = useCallStore((s) => s.callType);
  const duration = useCallStore((s) => s.duration);
  const setDuration = useCallStore((s) => s.setDuration);
  const hangupCall = useCallStore((s) => s.hangupCall);

  const muted = useCallStore((s) => s.muted);
  const setMuted = useCallStore((s) => s.setMuted);
  const speaker = useCallStore((s) => s.speaker);
  const setSpeaker = useCallStore((s) => s.setSpeaker);
  
  const [cameraOff, setCameraOff] = useState(false);

  // Active call duration counter timer loop
  useEffect(() => {
    let interval: any = null;
    if (status === 'connected') {
      interval = setInterval(() => {
        setDuration((prev: number) => prev + 1);
      }, 1000);
    } else if (status === 'idle') {
      // Call ended, save log to backend
      saveCallHistory();
      navigation.navigate('Main');
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [status]);

  const saveCallHistory = async () => {
    if (!peer) return;
    try {
      await fetch(`${API_URL}/api/calls/logs/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          peer_id: peer.id,
          direction: 'outgoing', // simplified logging helper
          call_type: callType,
          duration_seconds: duration
        })
      });
    } catch (err) {
      console.error('Call logging failure:', err);
    }
  };

  const handleHangup = () => {
    hangupCall();
    // Redirect handled by status dependency
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    return `${mins}:${remainingSecs < 10 ? '0' : ''}${remainingSecs}`;
  };

  const defaultAvatar = 'https://api.dicebear.com/7.x/pixel-art/svg?seed=Companion';

  return (
    <View style={styles.container}>
      {/* REMOTE VIDEO SCREEN FEED (simulated background) */}
      <View style={styles.remoteVideoContainer}>
        {callType === 'video' ? (
          <Image 
            source={{ uri: peer?.avatar || defaultAvatar }} 
            style={styles.remoteVideoFrame} 
            blurRadius={status === 'connected' ? 0 : 10}
          />
        ) : (
          <View style={styles.voiceCallBg}>
            <Image source={{ uri: peer?.avatar || defaultAvatar }} style={styles.voiceAvatar} />
            <Text style={styles.voicePeerName}>{peer?.displayName}</Text>
          </View>
        )}
      </View>

      {/* LOCAL VIDEO PREVIEW BUBBLE (video call only) */}
      {callType === 'video' && status === 'connected' && !cameraOff && (
        <View style={styles.localVideoFrame}>
          <Image source={{ uri: user?.avatar }} style={styles.localVideoImage} />
        </View>
      )}

      {/* FLOATING TOP DIALING HEADERS */}
      <View style={styles.topBar}>
        <BlurView intensity={30} tint="dark" style={styles.topDetails}>
          <Text style={styles.peerLabel} numberOfLines={1}>{peer?.displayName || 'Unknown Connection'}</Text>
          <Text style={styles.timerLabel}>
            {status === 'connected' ? formatTime(duration) : 'DIALING...'}
          </Text>
        </BlurView>
      </View>

      {/* CALL UTILITIES BAR (CONNECTED STATE OPTIONS) */}
      <View style={styles.controlPanel}>
        <BlurView intensity={70} tint="dark" style={styles.controlBlur}>
          
          {callType === 'video' && (
            <Pressable 
              onPress={() => setCameraOff(!cameraOff)}
              style={[styles.utilityBtn, cameraOff && styles.utilityBtnActive]}
            >
              <Ionicons name={cameraOff ? 'videocam-off' : 'videocam'} size={22} color={cameraOff ? '#000' : '#fff'} />
            </Pressable>
          )}

          <Pressable 
            onPress={() => setMuted(!muted)}
            style={[styles.utilityBtn, muted && styles.utilityBtnActive]}
          >
            <Ionicons name={muted ? 'mic-off' : 'mic'} size={22} color={muted ? '#000' : '#fff'} />
          </Pressable>

          <Pressable 
            onPress={() => setSpeaker(!speaker)}
            style={[styles.utilityBtn, speaker && styles.utilityBtnActive]}
          >
            <Ionicons name={speaker ? 'volume-high' : 'volume-mute'} size={22} color={speaker ? '#000' : '#fff'} />
          </Pressable>

          <Pressable onPress={handleHangup} style={styles.hangupBtn}>
            <Ionicons name="call" size={28} color="#fff" style={styles.hangupIcon} />
          </Pressable>

        </BlurView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  remoteVideoContainer: { ...StyleSheet.absoluteFillObject },
  remoteVideoFrame: { width: '100%', height: '100%', resizeMode: 'cover' },
  voiceCallBg: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#130426', gap: spacing.lg },
  voiceAvatar: { width: 140, height: 140, borderRadius: 70, borderWidth: 3, borderColor: colors.primaryLight },
  voicePeerName: { ...typography.h1, fontSize: 26 },
  localVideoFrame: {
    position: 'absolute',
    top: 120,
    right: 20,
    width: 100,
    height: 150,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: '#fff',
    overflow: 'hidden',
    backgroundColor: '#222',
  },
  localVideoImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  topBar: { position: 'absolute', top: 60, left: 0, right: 0, alignItems: 'center', zIndex: 10 },
  topDetails: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 20, overflow: 'hidden', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  peerLabel: { ...typography.body, fontWeight: '700', color: '#fff' },
  timerLabel: { ...typography.caption, fontSize: 13, color: colors.primaryLight, fontWeight: '600', marginTop: 2 },
  controlPanel: { position: 'absolute', bottom: 48, left: 24, right: 24, zIndex: 10 },
  controlBlur: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingVertical: 16, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.glassBorder },
  utilityBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  utilityBtnActive: { backgroundColor: '#fff' },
  hangupBtn: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.error, alignItems: 'center', justify: 'center', justifyContent: 'center' },
  hangupIcon: { transform: [{ rotate: '135deg' }] },
});
