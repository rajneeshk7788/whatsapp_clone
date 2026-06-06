import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  FlatList, 
  Pressable, 
  Modal, 
  ActivityIndicator, 
  Alert 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenBackground, GlassCard, Input, GradientButton } from '../components';
import { colors, radius, spacing, typography } from '../theme';
import { useAuthStore } from '../store/authStore';
import { useSMSStore, SMSThreadItem, SMSHistoryLog } from '../store/smsStore';
import { useCallStore } from '../store/callStore';

const API_URL = 'http://localhost:8000';

export function SmsInboxScreen() {
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const updateUserCoins = useAuthStore((s) => s.updateUserCoins);

  const myNumbers = useSMSStore((s) => s.myNumbers);
  const setMyNumbers = useSMSStore((s) => s.setMyNumbers);
  const smsThreads = useSMSStore((s) => s.smsThreads);
  const setSmsThreads = useSMSStore((s) => s.setSmsThreads);
  const addSMSLog = useSMSStore((s) => s.addSMSLog);

  const socket = useCallStore((s) => s.socket);

  // Modal Compose States
  const [composeOpen, setComposeOpen] = useState(false);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Form states
  const [recipient, setRecipient] = useState('');
  const [smsText, setSmsText] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('US');
  const [availableNumbers, setAvailableNumbers] = useState<any[]>([]);

  useEffect(() => {
    fetchMyNumbers();
    fetchThreads();

    // Set up real-time SMS socket receiver
    if (socket) {
      socket.on('sms:receive', (data: SMSHistoryLog) => {
        console.log('Real-time SMS received:', data);
        addSMSLog(data);
      });
    }

    return () => {
      if (socket) {
        socket.off('sms:receive');
      }
    };
  }, [socket]);

  const fetchMyNumbers = async () => {
    try {
      const res = await fetch(`${API_URL}/api/sms/numbers/my`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMyNumbers(data);
      }
    } catch (err) {
      console.error('Error fetching leased numbers:', err);
    }
  };

  const fetchThreads = async () => {
    try {
      const res = await fetch(`${API_URL}/api/sms/threads`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSmsThreads(data);
      }
    } catch (err) {
      console.error('Error fetching SMS threads:', err);
    }
  };

  const loadAvailableNumbers = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/sms/numbers/available?country=${selectedCountry}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAvailableNumbers(data);
      }
    } catch (err) {
      console.error('Error listing catalog:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleBuyNumber = async (number: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/sms/numbers/buy`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ country: selectedCountry })
      });
      const data = await res.json();
      setLoading(false);

      if (res.ok) {
        // Sync coins balance
        updateUserCoins(data.coins_remaining);
        
        Alert.alert(
          'Purchase Successful!',
          `You have allocated virtual phone number: ${data.number.phone_number}.\nThis line is active.`,
          [
            { 
              text: 'Acknowledge', 
              onPress: () => { setPurchaseOpen(false); fetchMyNumbers(); } 
            }
          ]
        );
      } else {
        Alert.alert('Purchase Refused', data.detail || 'Unable to lease number.');
      }
    } catch (err) {
      setLoading(false);
      Alert.alert('Connection Failure', 'Cannot complete allocation transaction.');
    }
  };

  const handleSendSMS = async () => {
    if (myNumbers.length === 0) {
      Alert.alert('No Number Leased', 'You must lease a virtual number to send texts.');
      return;
    }
    if (!recipient.trim() || !smsText.trim()) {
      Alert.alert('Empty fields', 'Please complete recipient and body body.');
      return;
    }

    setLoading(true);
    const activeNumber = myNumbers[0].phone_number;
    
    try {
      const res = await fetch(`${API_URL}/api/sms/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          virtual_number: activeNumber,
          recipient,
          message_text: smsText
        })
      });
      const data = await res.json();
      setLoading(false);

      if (res.ok) {
        updateUserCoins(data.coins_remaining);
        setComposeOpen(false);
        setRecipient('');
        setSmsText('');
        
        // Save to store thread log
        addSMSLog({
          id: data.log.id,
          sender: activeNumber,
          recipient,
          message_text: data.log.message_text,
          direction: 'outbound',
          created_at: data.log.created_at,
          status: 'delivered'
        });

        Alert.alert('SMS Dispatched', 'Your SMS text has been successfully routed.');
      } else {
        Alert.alert('Routing Failed', data.detail || 'Failed to dispatch text.');
      }
    } catch (err) {
      setLoading(false);
      Alert.alert('Gateway Connection Error', 'Failed to reach SMS server.');
    }
  };

  const handleSimulateIncoming = async () => {
    if (myNumbers.length === 0) return;
    const myNumber = myNumbers[0].phone_number;

    try {
      await fetch(`${API_URL}/api/sms/simulated-receive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: '+15551239999',
          recipient_virtual_number: myNumber,
          message_text: 'Hey! This is a simulated real-time inbound SMS. Socket.IO pushed this perfectly!'
        })
      });
    } catch (e) {
      console.error(e);
    }
  };

  const renderThread = ({ item }: { item: SMSThreadItem }) => {
    const formattedTime = new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    return (
      <Pressable 
        onPress={() => {
          Alert.alert(
            `SMS thread with ${item.peer_number}`,
            `"${item.last_message}"\n\nSent: ${formattedTime}\nLine: ${item.virtual_number}`,
            [
              { text: 'OK' },
              myNumbers.length > 0 ? {
                text: 'Trigger Quick Simulation Reply',
                onPress: handleSimulateIncoming
              } : null
            ].filter(Boolean) as any
          );
        }}
        style={styles.threadCard}
      >
        <View style={styles.threadIcon}>
          <Ionicons name="mail" size={22} color={colors.primaryLight} />
        </View>
        
        <View style={styles.threadDetails}>
          <View style={styles.threadRow}>
            <Text style={styles.peerText}>{item.peer_number}</Text>
            <Text style={styles.threadTime}>{formattedTime}</Text>
          </View>
          <Text style={styles.threadMsg} numberOfLines={1}>{item.last_message}</Text>
          <Text style={styles.ownedNumberInfo}>routed via {item.virtual_number}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <ScreenBackground>
      <View style={styles.container}>
        
        <View style={styles.header}>
          <Text style={styles.headerTitle}>SMS Inbox</Text>
          <Text style={styles.headerDesc}>Leased phone lines and texting logs</Text>
        </View>

        {/* ASSIGNED NUMBERS PANEL CARDS */}
        {myNumbers.length > 0 ? (
          <GlassCard style={styles.ownedCard}>
            <View style={styles.ownedRow}>
              <View>
                <Text style={styles.cardMiniLabel}>PRIMARY VIRTUAL LINE</Text>
                <Text style={styles.ownedPhone}>{myNumbers[0].phone_number}</Text>
                <Text style={styles.cardExp}>Expires: {new Date(myNumbers[0].expires_at).toLocaleDateString()}</Text>
              </View>
              <View style={styles.countryBadge}>
                <Text style={styles.countryBadgeText}>{myNumbers[0].country}</Text>
              </View>
            </View>
          </GlassCard>
        ) : (
          <GlassCard style={styles.unownedCard}>
            <Ionicons name="alert-circle" size={32} color={colors.gold} />
            <Text style={styles.unownedText}>No active virtual number allocated.</Text>
            <GradientButton 
              title="Buy a Number (100 Coins)" 
              onPress={() => { setPurchaseOpen(true); loadAvailableNumbers(); }}
              style={styles.buyBtn}
            />
          </GlassCard>
        )}

        {/* THREADS INBOX */}
        <View style={styles.threadsPanel}>
          <Text style={styles.sectionTitle}>Messages inbox</Text>
          
          <FlatList
            data={smsThreads}
            keyExtractor={(item) => `${item.virtual_number}:${item.peer_number}`}
            renderItem={renderThread}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="chatbox-outline" size={48} color={colors.textDim} />
                <Text style={styles.emptyText}>Inbox is empty.</Text>
                <Text style={styles.emptySubText}>Compose an outbound SMS or trigger mock SMS inputs in the simulator.</Text>
              </View>
            }
          />
        </View>

        {/* FLOATING ACTION SMS COMPOSE */}
        {myNumbers.length > 0 && (
          <Pressable 
            onPress={() => setComposeOpen(true)} 
            style={styles.floatingButton}
          >
            <Ionicons name="add" size={32} color="#fff" />
          </Pressable>
        )}

        {/* MODAL 1: PURCHASE VIRTUAL NUMBER */}
        <Modal
          visible={purchaseOpen}
          animationType="slide"
          transparent
          onRequestClose={() => setPurchaseOpen(false)}
        >
          <View style={styles.modalBg}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Purchase Number</Text>
                <Pressable onPress={() => setPurchaseOpen(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color="#fff" />
                </Pressable>
              </View>

              <View style={styles.modalBody}>
                <Text style={styles.modalLabel}>SELECT COUNTRY REGION</Text>
                <View style={styles.countryRow}>
                  {['US', 'GB', 'IN', 'CA'].map((c) => (
                    <Pressable 
                      key={c}
                      onPress={() => { setSelectedCountry(c); setTimeout(loadAvailableNumbers, 100); }}
                      style={[styles.countrySelect, selectedCountry === c && styles.countrySelectActive]}
                    >
                      <Text style={[styles.countryText, selectedCountry === c && styles.countryTextActive]}>{c}</Text>
                    </Pressable>
                  ))}
                </View>

                {loading ? (
                  <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
                ) : (
                  <View style={styles.numbersList}>
                    {availableNumbers.map((n, i) => (
                      <Pressable 
                        key={i}
                        onPress={() => handleBuyNumber(n.phone_number)}
                        style={styles.availableNumberCard}
                      >
                        <Text style={styles.availNumber}>{n.phone_number}</Text>
                        <Text style={styles.availCost}>{n.display_cost}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            </View>
          </View>
        </Modal>

        {/* MODAL 2: COMPOSE SMS DIALOG */}
        <Modal
          visible={composeOpen}
          animationType="slide"
          transparent
          onRequestClose={() => setComposeOpen(false)}
        >
          <View style={styles.modalBg}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>New Outbound SMS</Text>
                <Pressable onPress={() => setComposeOpen(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color="#fff" />
                </Pressable>
              </View>

              <View style={styles.modalBody}>
                {myNumbers.length > 0 && (
                  <Text style={styles.sendInfo}>Sending from: {myNumbers[0].phone_number} (Costs 5 coins)</Text>
                )}
                
                <Input 
                  placeholder="Recipient (e.g. +15558887777)"
                  keyboardType="phone-pad"
                  value={recipient}
                  onChangeText={setRecipient}
                />

                <Input 
                  placeholder="Message body text..."
                  value={smsText}
                  onChangeText={setSmsText}
                  multiline
                  style={styles.smsInputBody}
                />

                <GradientButton 
                  title="Dispatch Text" 
                  onPress={handleSendSMS} 
                  loading={loading}
                />
              </View>
            </View>
          </View>
        </Modal>

      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: spacing.md, paddingTop: 64 },
  header: { marginBottom: spacing.lg },
  headerTitle: { ...typography.h1 },
  headerDesc: { ...typography.caption, color: colors.textMuted },
  ownedCard: {
    padding: spacing.md,
    backgroundColor: 'rgba(168, 85, 247, 0.05)',
  },
  ownedRow: { flexDirection: 'row', justify: 'space-between', alignItems: 'center', justifyContent: 'space-between' },
  cardMiniLabel: { ...typography.small, fontSize: 8, color: colors.primaryLight, fontWeight: '700' },
  ownedPhone: { ...typography.h2, fontSize: 22, color: '#fff', letterSpacing: 1, marginVertical: 4 },
  cardExp: { ...typography.small, color: colors.textDim },
  countryBadge: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  countryBadgeText: { ...typography.caption, fontWeight: '700', color: '#fff' },
  unownedCard: {
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
    borderColor: 'rgba(251, 191, 36, 0.2)',
  },
  unownedText: { ...typography.caption, color: colors.textMuted, fontWeight: '600' },
  buyBtn: { marginTop: spacing.sm, width: '100%' },
  threadsPanel: { flex: 1, marginTop: spacing.lg },
  sectionTitle: { ...typography.caption, color: colors.primaryLight, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginBottom: spacing.md },
  list: { paddingBottom: 100 },
  threadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.03)',
  },
  threadIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(168,85,247,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  threadDetails: { flex: 1 },
  threadRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
  peerText: { ...typography.body, fontSize: 15, fontWeight: '700' },
  threadTime: { ...typography.small, color: colors.textDim },
  threadMsg: { ...typography.caption, fontSize: 13, color: colors.textMuted },
  ownedNumberInfo: { ...typography.small, fontSize: 9, color: colors.textDim, textTransform: 'lowercase', marginTop: 2 },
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
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80, paddingHorizontal: spacing.lg, gap: spacing.sm },
  emptyText: { ...typography.body, fontWeight: '700', color: colors.textMuted },
  emptySubText: { ...typography.caption, textAlign: 'center', color: colors.textDim, lineHeight: 18 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: { height: '65%', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, overflow: 'hidden', backgroundColor: '#0d0716', borderTopWidth: 1.5, borderColor: colors.glassBorder },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.04)' },
  modalTitle: { ...typography.h2, fontSize: 20 },
  closeBtn: { padding: 4, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.05)' },
  modalBody: { padding: spacing.lg, gap: spacing.md },
  modalLabel: { ...typography.small, color: colors.primaryLight, fontWeight: '700' },
  countryRow: { flexDirection: 'row', gap: spacing.sm },
  countrySelect: { flex: 1, paddingVertical: 8, borderStyle: 'solid', borderWidth: 1, borderColor: colors.glassBorder, borderRadius: 10, alignItems: 'center' },
  countrySelectActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  countryText: { ...typography.caption, color: colors.textMuted, fontWeight: '700' },
  countryTextActive: { color: '#fff' },
  loader: { marginTop: 40 },
  numbersList: { gap: spacing.sm, marginTop: spacing.md },
  availableNumberCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, backgroundColor: 'rgba(255,255,255,0.02)', borderWidth: 1, borderColor: colors.glassBorder, borderRadius: 12 },
  availNumber: { ...typography.body, fontWeight: '700', fontMono: true },
  availCost: { ...typography.caption, color: colors.gold, fontWeight: '600' },
  sendInfo: { ...typography.caption, color: colors.gold, fontWeight: '600', marginBottom: 4 },
  smsInputBody: { height: 100, textAlignVertical: 'top' },
});
