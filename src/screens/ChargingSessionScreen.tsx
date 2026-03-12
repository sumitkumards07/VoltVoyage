import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Shadows } from '../theme';
import { useAuth } from '../context/AuthContext';
import { getChargingSocketCandidates } from '../config/backend';

type UIState = 'pre-charge' | 'connecting' | 'charging' | 'receipt';

export default function ChargingSessionScreen({ navigation }: any) {
  const { user } = useAuth();
  const [uiState, setUiState] = useState<UIState>('pre-charge');
  const [connectionStatus, setConnectionStatus] = useState<string>('Ready to connect');
  
  // Driving the UI off the new backend payload
  const [soc, setSoc] = useState(15);
  const [powerKw, setPowerKw] = useState(0);
  const [energyKwh, setEnergyKwh] = useState(0);
  const [eta, setEta] = useState(0);
  
  const [receipt, setReceipt] = useState<any>(null);
  
  const wsRef = useRef<WebSocket | null>(null);
  const uiStateRef = useRef<UIState>('pre-charge');
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const manualCloseRef = useRef(false);
  const powerPulse = useRef(new Animated.Value(1)).current;

  // Thruster glow animation while charging
  useEffect(() => {
    if (uiState === 'charging') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(powerPulse, { toValue: 1.08, duration: 800, useNativeDriver: true }),
          Animated.timing(powerPulse, { toValue: 0.96, duration: 800, useNativeDriver: true }),
        ])
      ).start();
    } else {
      powerPulse.stopAnimation();
    }
  }, [uiState]);

  useEffect(() => {
    uiStateRef.current = uiState;
  }, [uiState]);

  useEffect(() => {
    return () => {
      manualCloseRef.current = true;
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  const scheduleReturnToIdle = useCallback((delayMs: number = 2000) => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
    }

    resetTimerRef.current = setTimeout(() => {
      setUiState('pre-charge');
      setConnectionStatus('Ready to connect');
    }, delayMs);
  }, []);

  const sendStartRequests = useCallback((ws: WebSocket) => {
    const payload = {
      userId: user?.id || 'demo_user',
      amount: 500,
      targetSoc: 80,
    };
    const paymentId = `pay_razorpay_${Date.now()}`;

    // Support both socket contracts currently present in the repo.
    ws.send(JSON.stringify({ type: 'START_CHARGE', payload }));
    ws.send(JSON.stringify({ action: 'RemoteStartTransaction', paymentId, payload }));
  }, [user?.id]);

  const handleSocketMessage = useCallback((rawData: string) => {
    let msg: any;

    try {
      msg = JSON.parse(rawData);
    } catch (error) {
      console.warn('Ignoring non-JSON charging message', error);
      return;
    }

    switch (msg.type) {
      case 'StartTransactionResponse':
        if (msg.payload?.status === 'Accepted') {
          setConnectionStatus('Payment authorized. Locking connector...');
          setTimeout(() => setUiState('charging'), 1000);
        } else {
          Alert.alert('Charge Failed', msg.payload?.reason || 'Unknown error');
          setUiState('pre-charge');
        }
        break;
      case 'StatusNotification':
        setConnectionStatus(`Station: ${msg.payload?.status || 'Online'}`);
        break;
      case 'PAYMENT_PENDING':
        setConnectionStatus('Simulating Razorpay handshake...');
        break;
      case 'PAYMENT_SUCCESS':
        setConnectionStatus('Payment authorized. Locking connector...');
        break;
      case 'CHARGE_STARTED':
        setUiState('charging');
        break;
      case 'MeterValues':
        if (msg.payload?.values) {
          const { soc, energy_delivered_kwh, current_power_kw } = msg.payload.values;
          setSoc(soc || 0);
          setEnergyKwh(energy_delivered_kwh || 0);
          setPowerKw(current_power_kw || 0);
          setEta(msg.payload.eta_minutes || 0);
        }
        break;
      case 'METER_VALUES':
        if (msg.payload) {
          setSoc(msg.payload.soc || 0);
          setEnergyKwh(msg.payload.energyDeliveredKwh || 0);
          setPowerKw(msg.payload.powerKw || 0);
          setEta(msg.payload.estimatedTimeRemainingMin || 0);
        }
        break;
      case 'TransactionSummary':
      case 'CHARGE_COMPLETED':
      case 'CHARGE_STOPPED':
        setReceipt(msg.payload || { totalEnergyKwh: energyKwh });
        setUiState('receipt');
        if (wsRef.current) {
          wsRef.current.close();
          wsRef.current = null;
        }
        break;
      case 'ERROR':
        Alert.alert('Error', msg.message || 'Charging session failed');
        setUiState('pre-charge');
        break;
      default:
        break;
    }
  }, [energyKwh]);

  const startChargingFlow = useCallback(() => {
    setUiState('connecting');
    setReceipt(null);
    manualCloseRef.current = false;

    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
    }

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    const socketCandidates = getChargingSocketCandidates();

    const connectToCandidate = (index: number) => {
      const nextUrl = socketCandidates[index];

      if (!nextUrl) {
        setConnectionStatus('Charging backend unavailable. Set EXPO_PUBLIC_CHARGING_WS_URL or EXPO_PUBLIC_API_BASE_URL.');
        scheduleReturnToIdle(3000);
        return;
      }

      const shortUrl = nextUrl.replace(/^wss?:\/\//, '');
      setConnectionStatus(
        index === 0 ? `Connecting to ${shortUrl}...` : `Retrying with ${shortUrl}...`
      );

      try {
        const ws = new WebSocket(nextUrl);
        wsRef.current = ws;
        let opened = false;

        ws.onopen = () => {
          opened = true;
          setConnectionStatus('Secure link established.');
          sendStartRequests(ws);
        };

        ws.onmessage = (event) => {
          if (typeof event.data === 'string') {
            handleSocketMessage(event.data);
          }
        };

        ws.onerror = (error) => {
          console.error(`Charging socket error on ${nextUrl}`, error);
        };

        ws.onclose = () => {
          if (!opened && !manualCloseRef.current) {
            connectToCandidate(index + 1);
            return;
          }

          if (!manualCloseRef.current && uiStateRef.current !== 'receipt') {
            setConnectionStatus('Disconnected');

            if (uiStateRef.current !== 'charging') {
              scheduleReturnToIdle();
            }
          }
        };
      } catch (error) {
        console.error(`Charging socket setup failed for ${nextUrl}`, error);
        connectToCandidate(index + 1);
      }
    };

    connectToCandidate(0);
  }, [handleSocketMessage, scheduleReturnToIdle, sendStartRequests]);

  const stopCharging = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'STOP_CHARGE' }));
      wsRef.current.send(JSON.stringify({ action: 'RemoteStopTransaction' }));
    }
  }, []);

  const getBatteryColor = (currentSoc: number) => {
    if (currentSoc > 70) return Colors.green500;
    if (currentSoc > 35) return Colors.primary;
    if (currentSoc > 15) return '#f59e0b';
    return Colors.red500;
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerBack} onPress={() => {
          manualCloseRef.current = true;
          if (wsRef.current) wsRef.current.close();
          navigation.goBack();
        }}>
          <MaterialIcons name="close" size={24} color={Colors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Live Charging</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* ── PRE-CHARGE ── */}
        {uiState === 'pre-charge' && (
          <View style={styles.preChargeContainer}>
            <View style={styles.chargerIllustration}>
              <MaterialIcons name="ev-station" size={80} color={Colors.primary} />
            </View>

            <Text style={styles.preChargeTitle}>Tata Power Supercharger</Text>
            <Text style={styles.preChargeSubtitle}>NH65 • 50kW CCS2</Text>

            <View style={styles.detailBox}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Authentication</Text>
                <Text style={styles.detailValue}>RFID / App</Text>
              </View>
              <View style={styles.detailDivider} />
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Rate</Text>
                <Text style={styles.detailValue}>₹15 / kWh + GST</Text>
              </View>
              <View style={styles.detailDivider} />
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Mock Charge Amount</Text>
                <Text style={styles.detailValueAuth}>₹500</Text>
              </View>
            </View>

            <TouchableOpacity style={styles.paymentButton} onPress={startChargingFlow}>
              <MaterialIcons name="bolt" size={24} color={Colors.white} />
              <Text style={styles.paymentButtonText}>Initiate Razorpay & Charge</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── CONNECTING ── */}
        {uiState === 'connecting' && (
          <View style={styles.connectingContainer}>
            <ActivityIndicator size="large" color={Colors.primary} style={{ marginBottom: 20 }} />
            <Text style={styles.connectingTitle}>Establishing Link</Text>
            <Text style={styles.connectingStatus}>{connectionStatus}</Text>
          </View>
        )}

        {/* ── CHARGING ── */}
        {uiState === 'charging' && (
          <View style={styles.chargingContainer}>
            {/* Battery Core */}
            <View style={styles.socContainer}>
              <View style={[styles.socRing, { borderColor: getBatteryColor(soc) }]}>
                <Text style={[styles.socText, { color: getBatteryColor(soc) }]}>{soc}</Text>
                <Text style={styles.socPercent}>%</Text>
              </View>
            </View>

            {/* Glowing Power Module */}
            <Animated.View style={[styles.powerModule, { transform: [{ scale: powerPulse }] }]}>
              <Text style={styles.powerLabel}>ACTIVE POWER DRAW</Text>
              <Text style={styles.powerValue}>{powerKw}<Text style={styles.powerUnit}> kW</Text></Text>
              <View style={styles.powerBarContainer}>
                <View style={[styles.powerBarFill, { width: `${(powerKw / 50) * 100}%` }]} />
              </View>
            </Animated.View>

            {/* Sub-telemetry */}
            <View style={styles.telemetryGrid}>
              <View style={styles.telemetryCard}>
                <MaterialIcons name="offline-bolt" size={24} color={Colors.slate400} />
                <Text style={styles.tCardValue}>{energyKwh} <Text style={styles.tCardUnit}>kWh</Text></Text>
                <Text style={styles.tCardLabel}>Delivered</Text>
              </View>
              <View style={styles.telemetryCard}>
                <MaterialIcons name="timer" size={24} color={Colors.slate400} />
                <Text style={styles.tCardValue}>{eta} <Text style={styles.tCardUnit}>min</Text></Text>
                <Text style={styles.tCardLabel}>Till 80%</Text>
              </View>
            </View>

            <TouchableOpacity style={styles.stopButton} onPress={stopCharging}>
              <MaterialIcons name="pan-tool" size={20} color={Colors.white} />
              <Text style={styles.stopButtonText}>STOP SESSION</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── RECEIPT ── */}
        {uiState === 'receipt' && (
          <View style={styles.receiptContainer}>
            <MaterialIcons name="check-circle" size={64} color={Colors.green500} style={{ marginBottom: 20 }} />
            <Text style={styles.receiptTitle}>Session Complete</Text>
            
            <View style={styles.receiptBox}>
              <View style={styles.receiptRow}>
                <Text style={styles.rLabel}>Total Energy Added</Text>
                <Text style={styles.rValue}>
                  {receipt?.energySummary?.total_energy_kwh || receipt?.totalEnergyKwh || energyKwh} kWh
                </Text>
              </View>
              <View style={styles.receiptRow}>
                <Text style={styles.rLabel}>Cost (₹15/kWh)</Text>
                <Text style={styles.rValue}>
                  ₹{(receipt?.billing?.energy_cost || (receipt?.totalEnergyKwh || energyKwh) * 15).toFixed(2)}
                </Text>
              </View>
              <View style={styles.receiptRow}>
                <Text style={styles.rLabel}>GST (18%)</Text>
                <Text style={styles.rValue}>
                  ₹{(receipt?.billing?.gst || ((receipt?.totalEnergyKwh || energyKwh) * 15) * 0.18).toFixed(2)}
                </Text>
              </View>
              <View style={styles.receiptDivider} />
              <View style={styles.receiptRow}>
                <Text style={styles.rLabelBold}>Paid via Razorpay</Text>
                <Text style={styles.rValueBold}>
                  ₹{(receipt?.billing?.grand_total || ((receipt?.totalEnergyKwh || energyKwh) * 15) * 1.18).toFixed(2)}
                </Text>
              </View>
            </View>

            <TouchableOpacity style={styles.doneButton} onPress={() => navigation.goBack()}>
              <Text style={styles.doneButtonText}>Back to Dashboard</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.black },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 56, paddingBottom: 20,
    backgroundColor: '#111827', borderBottomWidth: 1, borderBottomColor: '#1F2937'
  },
  headerBack: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.white },
  scroll: { flex: 1 },

  // Pre-charge
  preChargeContainer: { padding: 30, alignItems: 'center' },
  chargerIllustration: {
    width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(59,130,246,0.1)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 30,
    borderWidth: 2, borderColor: 'rgba(59,130,246,0.3)'
  },
  preChargeTitle: { fontSize: 24, fontWeight: '800', color: Colors.white, marginBottom: 8 },
  preChargeSubtitle: { fontSize: 15, color: Colors.slate400, marginBottom: 40 },
  detailBox: { width: '100%', backgroundColor: '#111827', borderRadius: 16, padding: 20, marginBottom: 40, borderWidth: 1, borderColor: '#1F2937' },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  detailLabel: { fontSize: 14, color: Colors.slate400, fontWeight: '500' },
  detailValue: { fontSize: 14, color: Colors.white, fontWeight: '700' },
  detailValueAuth: { fontSize: 14, color: Colors.green500, fontWeight: '800' },
  detailDivider: { height: 1, backgroundColor: '#1F2937' },
  paymentButton: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#6366F1', paddingVertical: 20, borderRadius: 16, gap: 10, ...Shadows.primaryGlow },
  paymentButtonText: { fontSize: 16, fontWeight: '800', color: Colors.white },

  // Connecting
  connectingContainer: { padding: 40, alignItems: 'center', justifyContent: 'center', minHeight: 400 },
  connectingTitle: { fontSize: 24, fontWeight: '700', color: Colors.white, marginBottom: 12 },
  connectingStatus: { fontSize: 15, color: '#6366F1', textAlign: 'center', fontWeight: '600' },

  // Charging
  chargingContainer: { padding: 20, alignItems: 'center' },
  socContainer: { marginTop: 20, marginBottom: 40 },
  socRing: { width: 180, height: 180, borderRadius: 90, borderWidth: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#111827', ...Shadows.lg },
  socText: { fontSize: 64, fontWeight: '800' },
  socPercent: { fontSize: 24, fontWeight: '600', color: Colors.slate400, marginTop: -10 },
  
  powerModule: { width: '100%', backgroundColor: '#111827', borderRadius: 24, padding: 30, alignItems: 'center', marginBottom: 20, borderWidth: 1, borderColor: 'rgba(59,130,246,0.3)', ...Shadows.primaryGlow },
  powerLabel: { fontSize: 12, fontWeight: '800', color: Colors.primary, letterSpacing: 2, marginBottom: 8 },
  powerValue: { fontSize: 64, fontWeight: '900', color: Colors.white, marginBottom: 20 },
  powerUnit: { fontSize: 24, fontWeight: '600', color: Colors.slate400 },
  powerBarContainer: { width: '100%', height: 8, backgroundColor: '#1F2937', borderRadius: 4, overflow: 'hidden' },
  powerBarFill: { height: '100%', backgroundColor: Colors.primary },

  telemetryGrid: { flexDirection: 'row', width: '100%', gap: 16, marginBottom: 40 },
  telemetryCard: { flex: 1, backgroundColor: '#111827', borderRadius: 20, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: '#1F2937' },
  tCardValue: { fontSize: 28, fontWeight: '800', color: Colors.white, marginTop: 12, marginBottom: 4 },
  tCardUnit: { fontSize: 14, fontWeight: '600', color: Colors.slate400 },
  tCardLabel: { fontSize: 12, fontWeight: '600', color: Colors.slate500, textTransform: 'uppercase', letterSpacing: 1 },

  stopButton: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#EF4444', paddingVertical: 20, borderRadius: 16, gap: 10, ...Shadows.md },
  stopButtonText: { fontSize: 16, fontWeight: '800', color: Colors.white, letterSpacing: 1 },

  // Receipt
  receiptContainer: { padding: 30, alignItems: 'center', minHeight: 500, justifyContent: 'center' },
  receiptTitle: { fontSize: 28, fontWeight: '800', color: Colors.white, marginBottom: 40 },
  receiptBox: { width: '100%', backgroundColor: '#111827', borderRadius: 20, padding: 24, marginBottom: 40, borderWidth: 1, borderColor: '#1F2937' },
  receiptRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12 },
  rLabel: { fontSize: 15, color: Colors.slate400 },
  rValue: { fontSize: 15, color: Colors.white, fontWeight: '600' },
  receiptDivider: { height: 1, backgroundColor: '#374151', marginVertical: 12 },
  rLabelBold: { fontSize: 16, color: Colors.white, fontWeight: '700' },
  rValueBold: { fontSize: 18, color: Colors.green500, fontWeight: '800' },
  doneButton: { width: '100%', alignItems: 'center', backgroundColor: '#374151', paddingVertical: 18, borderRadius: 16 },
  doneButtonText: { fontSize: 16, fontWeight: '700', color: Colors.white }
});
