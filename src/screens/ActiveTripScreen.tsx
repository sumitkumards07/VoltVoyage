// ═══════════════════════════════════════════════════════════
// 🗺️  ACTIVE TRIP SCREEN — The Hackathon Demo Showpiece
// ═══════════════════════════════════════════════════════════
// Full-screen trip simulation with live map, telemetry
// dashboard, reroute modal, and trip completion state.
// Zero external API calls. Pure simulation magic.
// ═══════════════════════════════════════════════════════════

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Animated,
  Platform,
  Dimensions,
  ScrollView,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Shadows, BorderRadius, Spacing } from '../theme';
import { MOCK_TRIP } from '../data/mockData';
import {
  SimulationEngine,
  SimulationState,
  SimulationStatus,
} from '../data/simulationEngine';

// ── Web Mapbox import ──────────────────────────────────────
if (Platform.OS === 'web') {
  require('mapbox-gl/dist/mapbox-gl.css');
}
const MAPBOX_TOKEN =
  process.env.EXPO_PUBLIC_MAPBOX_TOKEN || 'your_mapbox_token_here';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ── Web Map Component ──────────────────────────────────────

function SimulationMap({ coordIndex }: { coordIndex: number }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || !containerRef.current) return;
    const mapboxgl = require('mapbox-gl');
    mapboxgl.accessToken = MAPBOX_TOKEN;

    const startCoord = MOCK_TRIP.polylineCoords[0];
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: startCoord,
      zoom: 7.5,
    });

    map.on('load', () => {
      // Draw the full route polyline
      map.addSource('route', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: MOCK_TRIP.polylineCoords,
          },
        },
      });

      // Glow layer (under)
      map.addLayer({
        id: 'route-glow',
        type: 'line',
        source: 'route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#0A84FF',
          'line-width': 12,
          'line-opacity': 0.2,
        },
      });

      // Main route line
      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#0A84FF',
          'line-width': 4,
          'line-opacity': 0.9,
        },
      });

      // Add charging station markers
      MOCK_TRIP.chargingStations.forEach((station) => {
        const el = document.createElement('div');
        el.style.cssText =
          'width:24px;height:24px;border-radius:12px;background:#30D158;border:3px solid #1C1C1E;display:flex;align-items:center;justify-content:center;font-size:12px;cursor:pointer;';
        el.innerHTML = '⚡';
        new mapboxgl.Marker({ element: el })
          .setLngLat([station.lng, station.lat])
          .setPopup(new mapboxgl.Popup({ offset: 12 }).setHTML(
            `<strong>${station.name}</strong><br/>${station.kw_power}kW • ⭐ ${station.rating}`
          ))
          .addTo(map);
      });

      // Origin marker
      const originEl = document.createElement('div');
      originEl.style.cssText =
        'width:16px;height:16px;border-radius:8px;background:#30D158;border:3px solid white;box-shadow:0 0 8px rgba(48,209,88,0.6);';
      new mapboxgl.Marker({ element: originEl })
        .setLngLat(MOCK_TRIP.polylineCoords[0])
        .addTo(map);

      // Destination marker
      const destEl = document.createElement('div');
      destEl.style.cssText =
        'width:16px;height:16px;border-radius:8px;background:#FF453A;border:3px solid white;box-shadow:0 0 8px rgba(255,69,58,0.6);';
      new mapboxgl.Marker({ element: destEl })
        .setLngLat(MOCK_TRIP.polylineCoords[MOCK_TRIP.polylineCoords.length - 1])
        .addTo(map);

      // Car marker (will be moved each tick)
      const carEl = document.createElement('div');
      carEl.style.cssText =
        'width:32px;height:32px;border-radius:16px;background:#0A84FF;border:3px solid white;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 0 12px rgba(10,132,255,0.7);';
      carEl.innerHTML = '🚗';
      markerRef.current = new mapboxgl.Marker({ element: carEl })
        .setLngLat(startCoord)
        .addTo(map);

      // Fit bounds
      const lngs = MOCK_TRIP.polylineCoords.map((c) => c[0]);
      const lats = MOCK_TRIP.polylineCoords.map((c) => c[1]);
      map.fitBounds(
        [
          [Math.min(...lngs) - 0.3, Math.min(...lats) - 0.3],
          [Math.max(...lngs) + 0.3, Math.max(...lats) + 0.3],
        ],
        { padding: 40 }
      );
    });

    mapRef.current = map;
    return () => map.remove();
  }, []);

  // Move car marker when coordIndex changes
  useEffect(() => {
    if (markerRef.current && MOCK_TRIP.polylineCoords[coordIndex]) {
      markerRef.current.setLngLat(MOCK_TRIP.polylineCoords[coordIndex]);
      // Pan map to follow car
      if (mapRef.current) {
        mapRef.current.panTo(MOCK_TRIP.polylineCoords[coordIndex], {
          duration: 400,
        });
      }
    }
  }, [coordIndex]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}

// ── Helper Functions ───────────────────────────────────────

function formatTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function getBatteryColor(pct: number): string {
  if (pct > 50) return Colors.green500;
  if (pct > 30) return '#f59e0b';
  return Colors.red500;
}

// ── Main Screen Component ──────────────────────────────────

export default function ActiveTripScreen({ navigation }: any) {
  const [simState, setSimState] = useState<SimulationState | null>(null);
  const [showRerouteModal, setShowRerouteModal] = useState(false);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const engineRef = useRef<SimulationEngine | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const modalAnim = useRef(new Animated.Value(0)).current;

  // Pulse animation for the start button
  useEffect(() => {
    if (!simState || simState.status === 'idle') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.08,
            duration: 1200,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1200,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [simState]);

  // Modal slide-up animation
  const showModal = useCallback(() => {
    setShowRerouteModal(true);
    Animated.spring(modalAnim, {
      toValue: 1,
      tension: 50,
      friction: 8,
      useNativeDriver: true,
    }).start();
  }, [modalAnim]);

  const hideModal = useCallback(() => {
    Animated.timing(modalAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setShowRerouteModal(false));
  }, [modalAnim]);

  // ── Start the Demo Trip ────────────────────────────────

  const startDemoTrip = () => {
    const engine = new SimulationEngine({
      startBattery: 100,
      tickIntervalMs: 500,
      distancePerTick: 3,
      batteryDrainPerKm: 0.28,
      batteryThreshold: 30,
      onTick: (state) => {
        setSimState(state);
      },
      onRerouteAlert: (state) => {
        setSimState(state);
        showModal();
      },
      onComplete: (state) => {
        setSimState(state);
        setShowCompletionModal(true);
      },
    });

    engineRef.current = engine;
    engine.start();
    setSimState(engine.getState());
  };

  // ── Accept Reroute ─────────────────────────────────────

  const acceptReroute = () => {
    hideModal();
    engineRef.current?.acceptReroute();
  };

  // ── Reset / Go Back ────────────────────────────────────

  const resetTrip = () => {
    engineRef.current?.stop();
    setSimState(null);
    setShowRerouteModal(false);
    setShowCompletionModal(false);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      engineRef.current?.stop();
    };
  }, []);

  const isIdle = !simState || simState.status === 'idle';
  const batteryColor = simState ? getBatteryColor(simState.batteryPct) : Colors.green500;

  return (
    <View style={styles.container}>
      {/* ── Map Section ────────────────────────────────── */}
      <View style={styles.mapContainer}>
        {Platform.OS === 'web' ? (
          <SimulationMap coordIndex={simState?.currentCoordIndex || 0} />
        ) : (
          <View style={styles.mapPlaceholder}>
            <MaterialIcons name="map" size={48} color={Colors.slate400} />
            <Text style={styles.mapPlaceholderText}>Map (Web Only)</Text>
          </View>
        )}

        {/* Top Bar Overlay */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              resetTrip();
              navigation.goBack();
            }}
          >
            <MaterialIcons name="arrow-back" size={22} color={Colors.white} />
          </TouchableOpacity>
          <View style={styles.routeBadge}>
            <Text style={styles.routeBadgeText}>
              {MOCK_TRIP.origin.name} → {MOCK_TRIP.destination.name}
            </Text>
          </View>
          <View style={styles.liveBadge}>
            <View style={[styles.liveDot, { backgroundColor: simState?.status === 'running' ? Colors.green500 : Colors.slate400 }]} />
            <Text style={styles.liveText}>
              {simState?.status === 'running' ? 'LIVE' : simState?.status?.toUpperCase() || 'READY'}
            </Text>
          </View>
        </View>
      </View>

      {/* ── Dashboard Section ──────────────────────────── */}
      <ScrollView style={styles.dashboard} showsVerticalScrollIndicator={false}>
        {isIdle ? (
          /* ── Idle State: Start Demo Button ────────── */
          <View style={styles.idleContainer}>
            <MaterialIcons name="ev-station" size={64} color={Colors.primary} />
            <Text style={styles.idleTitle}>Ready to Demo</Text>
            <Text style={styles.idleSubtitle}>
              {MOCK_TRIP.origin.name} → {MOCK_TRIP.destination.name} • {MOCK_TRIP.totalDistanceKm} km
            </Text>
            <Text style={styles.idleDesc}>
              This simulation runs entirely offline. Battery will drain as you "drive" and trigger a smart reroute at 30%.
            </Text>

            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
              <TouchableOpacity style={styles.startButton} onPress={startDemoTrip}>
                <MaterialIcons name="play-arrow" size={28} color={Colors.white} />
                <Text style={styles.startButtonText}>Start Demo Trip</Text>
              </TouchableOpacity>
            </Animated.View>

            {/* Station Preview Cards */}
            <Text style={styles.stationsHeader}>Stations Along Route</Text>
            {MOCK_TRIP.chargingStations.map((station) => (
              <View key={station.id} style={styles.stationPreviewCard}>
                <View style={styles.stationPreviewLeft}>
                  <View style={styles.stationIconBadge}>
                    <MaterialIcons name="bolt" size={18} color={Colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stationPreviewName} numberOfLines={1}>{station.name}</Text>
                    <Text style={styles.stationPreviewInfo}>
                      {station.kw_power}kW • {station.distanceFromRouteStart_km}km • ₹{station.price_per_kwh}/kWh
                    </Text>
                  </View>
                </View>
                <View style={styles.ratingPill}>
                  <Text style={styles.ratingPillText}>⭐ {station.rating}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          /* ── Active State: Telemetry Dashboard ──── */
          <View style={styles.telemetryContainer}>
            {/* Big Battery Circle */}
            <View style={styles.batteryCircle}>
              <View style={[styles.batteryCircleInner, { borderColor: batteryColor }]}>
                <Text style={[styles.batteryPctBig, { color: batteryColor }]}>
                  {Math.round(simState!.batteryPct)}
                </Text>
                <Text style={styles.batteryPctUnit}>%</Text>
              </View>
              <Text style={styles.batteryLabel}>BATTERY</Text>
            </View>

            {/* Stats Grid */}
            <View style={styles.statsGrid}>
              <View style={styles.statBox}>
                <MaterialIcons name="speed" size={20} color={Colors.primary} />
                <Text style={styles.statValue}>{Math.round(simState!.speedKmh)}</Text>
                <Text style={styles.statUnit}>km/h</Text>
              </View>
              <View style={styles.statBox}>
                <MaterialIcons name="straighten" size={20} color={Colors.primary} />
                <Text style={styles.statValue}>{Math.round(simState!.distanceRemainingKm)}</Text>
                <Text style={styles.statUnit}>km left</Text>
              </View>
              <View style={styles.statBox}>
                <MaterialIcons name="timer" size={20} color={Colors.primary} />
                <Text style={styles.statValue}>{formatTime(simState!.elapsedSeconds)}</Text>
                <Text style={styles.statUnit}>elapsed</Text>
              </View>
            </View>

            {/* Distance Progress Bar */}
            <View style={styles.progressSection}>
              <View style={styles.progressLabelRow}>
                <Text style={styles.progressLabel}>{MOCK_TRIP.origin.name}</Text>
                <Text style={styles.progressLabel}>{MOCK_TRIP.destination.name}</Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${(simState!.distanceTravelledKm / MOCK_TRIP.totalDistanceKm) * 100}%`,
                      backgroundColor: Colors.primary,
                    },
                  ]}
                />
              </View>
              <Text style={styles.progressPct}>
                {Math.round((simState!.distanceTravelledKm / MOCK_TRIP.totalDistanceKm) * 100)}% complete
              </Text>
            </View>

            {/* Charging State Indicator */}
            {simState!.status === 'charging' && (
              <View style={styles.chargingBanner}>
                <MaterialIcons name="bolt" size={24} color={Colors.green500} />
                <Text style={styles.chargingBannerText}>
                  Charging at {simState!.chargingStation?.name}...
                </Text>
              </View>
            )}

            {/* Stop Button */}
            <TouchableOpacity style={styles.stopButton} onPress={resetTrip}>
              <MaterialIcons name="stop" size={22} color={Colors.white} />
              <Text style={styles.stopButtonText}>End Demo</Text>
            </TouchableOpacity>
          </View>
        )}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* ── Reroute Modal ──────────────────────────────── */}
      <Modal visible={showRerouteModal} transparent animationType="none">
        <View style={styles.modalBackdrop}>
          <Animated.View
            style={[
              styles.rerouteModal,
              {
                transform: [
                  {
                    translateY: modalAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [600, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            {/* Alert Header */}
            <View style={styles.modalAlertHeader}>
              <View style={styles.modalAlertIcon}>
                <MaterialIcons name="warning" size={36} color="#f59e0b" />
              </View>
            </View>

            <Text style={styles.modalTitle}>⚡ Critical Battery Predicted</Text>
            <Text style={styles.modalSubtitle}>
              Battery will drop below safe threshold. Smart reroute recommended.
            </Text>

            {/* Station Card */}
            {simState?.rerouteStation && (
              <View style={styles.modalStationCard}>
                <View style={styles.modalStationHeader}>
                  <MaterialIcons name="ev-station" size={22} color={Colors.primary} />
                  <Text style={styles.modalStationName} numberOfLines={2}>
                    {simState.rerouteStation.name}
                  </Text>
                </View>

                <View style={styles.modalStatsRow}>
                  <View style={styles.modalStat}>
                    <Text style={styles.modalStatValue}>
                      {Math.abs(simState.rerouteStation.distanceFromRouteStart_km - simState.distanceTravelledKm).toFixed(0)} km
                    </Text>
                    <Text style={styles.modalStatLabel}>away</Text>
                  </View>
                  <View style={styles.modalStatDivider} />
                  <View style={styles.modalStat}>
                    <Text style={styles.modalStatValue}>~25 min</Text>
                    <Text style={styles.modalStatLabel}>charge time</Text>
                  </View>
                  <View style={styles.modalStatDivider} />
                  <View style={styles.modalStat}>
                    <Text style={styles.modalStatValue}>{simState.rerouteStation.kw_power}kW</Text>
                    <Text style={styles.modalStatLabel}>speed</Text>
                  </View>
                </View>

                <View style={styles.modalAmenitiesRow}>
                  {simState.rerouteStation.amenities.map((a) => (
                    <View key={a} style={styles.amenityChip}>
                      <Text style={styles.amenityText}>{a}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.modalReviewsSection}>
                  <Text style={styles.modalReviewsTitle}>
                    ⭐ {simState.rerouteStation.rating} • {simState.rerouteStation.reviews.length} reviews
                  </Text>
                  {simState.rerouteStation.reviews.slice(0, 2).map((r, i) => (
                    <View key={i} style={styles.miniReview}>
                      <Text style={styles.miniReviewUser}>{r.user}</Text>
                      <Text style={styles.miniReviewText} numberOfLines={2}>"{r.comment}"</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Action Buttons */}
            <TouchableOpacity style={styles.acceptButton} onPress={acceptReroute}>
              <MaterialIcons name="navigation" size={20} color={Colors.white} />
              <Text style={styles.acceptButtonText}>Accept Reroute</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>

      {/* ── Completion Modal ───────────────────────────── */}
      <Modal visible={showCompletionModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.completionModal}>
            <Text style={styles.completionEmoji}>🎉</Text>
            <Text style={styles.completionTitle}>Trip Complete!</Text>
            <Text style={styles.completionSubtitle}>
              {MOCK_TRIP.origin.name} → {MOCK_TRIP.destination.name}
            </Text>

            <View style={styles.completionStatsGrid}>
              <View style={styles.completionStat}>
                <Text style={styles.completionStatValue}>{MOCK_TRIP.totalDistanceKm} km</Text>
                <Text style={styles.completionStatLabel}>Distance</Text>
              </View>
              <View style={styles.completionStat}>
                <Text style={styles.completionStatValue}>
                  {simState ? formatTime(simState.elapsedSeconds) : '—'}
                </Text>
                <Text style={styles.completionStatLabel}>Total Time</Text>
              </View>
              <View style={styles.completionStat}>
                <Text style={styles.completionStatValue}>
                  {simState ? Math.round(simState.batteryPct) : 0}%
                </Text>
                <Text style={styles.completionStatLabel}>Battery Left</Text>
              </View>
            </View>

            {simState?.hasRerouted && (
              <View style={styles.completionBadge}>
                <MaterialIcons name="verified" size={16} color={Colors.green500} />
                <Text style={styles.completionBadgeText}>
                  Smart reroute saved your trip! 🔋
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={styles.completionButton}
              onPress={() => {
                resetTrip();
                navigation.goBack();
              }}
            >
              <Text style={styles.completionButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ═══════════════════════════════════════════════════════════
// 🎨  Styles — Premium Dark Mode iOS Design
// ═══════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.backgroundCore,
  },

  // ── Map ─────────────────────────────────────────────
  mapContainer: {
    height: 300,
    backgroundColor: Colors.backgroundGrouped,
  },
  mapPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.backgroundGrouped,
  },
  mapPlaceholderText: {
    color: Colors.slate400,
    marginTop: 8,
    fontSize: 14,
  },

  // ── Top Bar ─────────────────────────────────────────
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Platform.OS === 'ios' ? 56 : 40,
    paddingBottom: Spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.md,
  },
  routeBadge: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
  },
  routeBadgeText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  liveText: {
    color: Colors.white,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },

  // ── Dashboard ───────────────────────────────────────
  dashboard: {
    flex: 1,
  },

  // ── Idle State ──────────────────────────────────────
  idleContainer: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  idleTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.white,
    marginTop: Spacing.lg,
  },
  idleSubtitle: {
    fontSize: 14,
    color: Colors.slate500,
    marginTop: Spacing.sm,
    fontWeight: '600',
  },
  idleDesc: {
    fontSize: 13,
    color: Colors.slate400,
    textAlign: 'center',
    marginTop: Spacing.md,
    marginBottom: Spacing.xxl,
    lineHeight: 20,
    paddingHorizontal: Spacing.lg,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Colors.primary,
    paddingVertical: 18,
    paddingHorizontal: 48,
    borderRadius: 20,
    ...Shadows.primaryGlow,
    marginBottom: Spacing.xxxl,
  },
  startButtonText: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.white,
    letterSpacing: 0.5,
  },
  stationsHeader: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.slate500,
    alignSelf: 'flex-start',
    marginBottom: Spacing.md,
    letterSpacing: 0.5,
  },
  stationPreviewCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.backgroundGrouped,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  stationPreviewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  stationIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stationPreviewName: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
  stationPreviewInfo: {
    fontSize: 11,
    color: Colors.slate400,
    marginTop: 2,
    fontWeight: '500',
  },
  ratingPill: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    marginLeft: 8,
  },
  ratingPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.white,
  },

  // ── Telemetry Dashboard ─────────────────────────────
  telemetryContainer: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  batteryCircle: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  batteryCircleInner: {
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 5,
    backgroundColor: Colors.backgroundGrouped,
    alignItems: 'center',
    justifyContent: 'center',
  },
  batteryPctBig: {
    fontSize: 44,
    fontWeight: '800',
  },
  batteryPctUnit: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.slate400,
    marginTop: -4,
  },
  batteryLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.slate500,
    letterSpacing: 2,
    marginTop: 8,
  },

  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginBottom: Spacing.xl,
  },
  statBox: {
    flex: 1,
    backgroundColor: Colors.backgroundGrouped,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.white,
    marginTop: 6,
  },
  statUnit: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.slate500,
    marginTop: 2,
    letterSpacing: 0.5,
  },

  // ── Progress Bar ────────────────────────────────────
  progressSection: {
    width: '100%',
    marginBottom: Spacing.xl,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.slate500,
  },
  progressTrack: {
    height: 10,
    backgroundColor: Colors.backgroundGrouped,
    borderRadius: 5,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  progressFill: {
    height: '100%',
    borderRadius: 5,
  },
  progressPct: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.slate400,
    textAlign: 'center',
    marginTop: 6,
  },

  // ── Charging Banner ─────────────────────────────────
  chargingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.green100,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    width: '100%',
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(48,209,88,0.3)',
  },
  chargingBannerText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.green500,
    flex: 1,
  },

  // ── Stop Button ─────────────────────────────────────
  stopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.red500,
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: 16,
    width: '100%',
  },
  stopButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.white,
  },

  // ── Reroute Modal ───────────────────────────────────
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  rerouteModal: {
    backgroundColor: Colors.backgroundGrouped,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Spacing.xxl,
    paddingBottom: 40,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  modalAlertHeader: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  modalAlertIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.white,
    textAlign: 'center',
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 14,
    color: Colors.slate400,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    lineHeight: 20,
  },
  modalStationCard: {
    backgroundColor: Colors.backgroundCore,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  modalStationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: Spacing.lg,
  },
  modalStationName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
    flex: 1,
  },
  modalStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.lg,
  },
  modalStat: {
    alignItems: 'center',
  },
  modalStatValue: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.white,
  },
  modalStatLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.slate500,
    marginTop: 2,
  },
  modalStatDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  modalAmenitiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: Spacing.lg,
  },
  amenityChip: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  amenityText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  modalReviewsSection: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: Spacing.md,
  },
  modalReviewsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: Spacing.sm,
  },
  miniReview: {
    marginBottom: 8,
  },
  miniReviewUser: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.slate400,
  },
  miniReviewText: {
    fontSize: 12,
    color: Colors.slate500,
    fontStyle: 'italic',
    lineHeight: 17,
  },
  acceptButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Colors.primary,
    paddingVertical: 18,
    borderRadius: 18,
    ...Shadows.primaryGlow,
  },
  acceptButtonText: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.white,
  },

  // ── Completion Modal ────────────────────────────────
  completionModal: {
    backgroundColor: Colors.backgroundGrouped,
    borderRadius: 28,
    padding: Spacing.xxl,
    marginHorizontal: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  completionEmoji: {
    fontSize: 56,
    marginBottom: Spacing.lg,
  },
  completionTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.white,
    marginBottom: 4,
  },
  completionSubtitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.slate400,
    marginBottom: Spacing.xl,
  },
  completionStatsGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: Spacing.xl,
  },
  completionStat: {
    alignItems: 'center',
    flex: 1,
  },
  completionStatValue: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.white,
  },
  completionStatLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.slate500,
    marginTop: 2,
  },
  completionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.green100,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: BorderRadius.full,
    marginBottom: Spacing.xl,
  },
  completionBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.green500,
  },
  completionButton: {
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderRadius: 16,
    ...Shadows.primaryGlow,
  },
  completionButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.white,
  },
});
