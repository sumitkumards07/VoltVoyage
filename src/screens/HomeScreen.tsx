import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Dimensions,
  Platform,
  TextInput,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Shadows, BorderRadius, Spacing } from '../theme';
import { apiService, TelemetryData } from '../services/api';

// Import mapbox CSS for web
if (Platform.OS === 'web') {
  require('mapbox-gl/dist/mapbox-gl.css');
}

const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN || 'your_mapbox_token_here';

// Platform-specific Mapbox setup
let Mapbox: any = null;
if (Platform.OS !== 'web') {
  Mapbox = require('@rnmapbox/maps').default;
  Mapbox.setAccessToken(MAPBOX_TOKEN);
}

// Web Map Component using mapbox-gl directly
function WebMapView({ style }: { style: any }) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || !mapContainerRef.current) return;

    const mapboxgl = require('mapbox-gl');
    mapboxgl.accessToken = MAPBOX_TOKEN;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [-122.084, 37.422],
      zoom: 13,
    });

    // Add a marker
    new mapboxgl.Marker({ color: Colors.primary })
      .setLngLat([-122.084, 37.422])
      .addTo(map);

    mapRef.current = map;
    return () => map.remove();
  }, []);

  return (
    <View style={style}>
      <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
    </View>
  );
}

const { width } = Dimensions.get('window');

const CHART_DATA = [
  { day: 'Mon', value: 0.4 },
  { day: 'Tue', value: 0.65 },
  { day: 'Wed', value: 0.85 },
  { day: 'Thu', value: 0.55 },
  { day: 'Fri', value: 0.75 },
  { day: 'Sat', value: 0.45 },
  { day: 'Sun', value: 0.3 },
];

import * as Location from 'expo-location';
import { useAuth } from '../context/AuthContext';

export default function HomeScreen({ navigation }: any) {
  const { user } = useAuth();
  const [telemetry, setTelemetry] = useState<TelemetryData>({
    soc: 85,
    range_km: 386,
    efficiency_wh_per_km: 156,
    is_charging: false,
  });
  const [userLocation, setUserLocation] = useState<[number, number]>([-122.084, 37.422]);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    apiService.getTelemetry().then(setTelemetry).catch(() => {});

    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        console.warn('Permission to access location was denied');
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      setUserLocation([location.coords.longitude, location.coords.latitude]);
    })();
  }, []);

  const batteryColor =
    telemetry.soc > 50
      ? Colors.primary
      : telemetry.soc > 30
      ? '#f59e0b'
      : Colors.red500;

  // ── Skeleton Loader Animation ─────────────────────────
  const [mapLoaded, setMapLoaded] = useState(false);
  const skeletonAnim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(skeletonAnim, { toValue: 0.6, duration: 1000, useNativeDriver: true }),
        Animated.timing(skeletonAnim, { toValue: 0.3, duration: 1000, useNativeDriver: true }),
      ])
    ).start();
    // Simulate map load after 1.5s
    const timer = setTimeout(() => setMapLoaded(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  // ── Semantic Color Logic ──────────────────────────────
  // For Efficiency (Wh/km): LOWER is better → negative trend = green
  // For Distance: neutral metric → always use default color
  // For CO₂ saved: MORE is better → positive trend = green

  const userName = user?.user_metadata?.name || 'Rahul';

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header — Vehicle Status */}
        <View style={styles.header}>
        <TouchableOpacity 
          style={styles.headerLeft} 
          onPress={() => navigation.navigate('Account')}
        >
          <Image
            source={{
              uri: user?.user_metadata?.avatar_url || 'https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y',
            }}
            style={styles.avatar}
          />
          <View style={styles.headerText}>
            <Text style={styles.welcomeText}>Welcome back, {userName}</Text>
            <Text style={styles.userName}>Nexon EV Max • <Text style={{ color: Colors.green500 }}>Online</Text></Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.notifButton}
          onPress={() => alert('No new notifications')}
        >
          <MaterialIcons name="notifications" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Global Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputWrapper}>
          <MaterialIcons name="search" size={24} color={Colors.white} />
          <TextInput
            style={styles.searchInput}
            placeholder="Where do you want to go?"
            placeholderTextColor="rgba(255,255,255,0.6)"
            value={searchText}
            onChangeText={setSearchText}
            returnKeyType="search"
            onSubmitEditing={() => {
              if (searchText.trim()) {
                navigation.navigate('Trip', { destination: searchText.trim() });
                setSearchText('');
              }
            }}
          />
        </View>
      </View>

      <View style={styles.content}>
        {/* Battery Status Card */}
        <View style={styles.batteryCard}>
          <View style={styles.batteryHeader}>
            <View>
              <Text style={styles.batteryLabel}>Battery Status</Text>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryPercent}>{telemetry.soc}%</Text>
                <Text style={styles.batteryUnit}> Charged</Text>
              </View>
            </View>
            <View style={styles.boltBadge}>
              <MaterialIcons name="bolt" size={32} color={Colors.primary} />
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${telemetry.soc}%`, backgroundColor: batteryColor },
              ]}
            />
          </View>

          <View style={styles.batteryFooter}>
            <View>
              <Text style={styles.rangeLabel}>Estimated Range</Text>
              <Text style={styles.rangeValue}>
                {Math.round(telemetry.range_km)} km
              </Text>
            </View>
            <TouchableOpacity
              style={styles.chargeButton}
              onPress={() => navigation.navigate('Charging')}
            >
              <MaterialIcons name="bolt" size={16} color={Colors.white} style={{ marginRight: 4 }} />
              <Text style={styles.chargeButtonText}>Find Fast Charger</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Stats Grid — Metric Units + Semantic Colors */}
        <View style={styles.statsGrid}>
          {/* Efficiency: lower Wh/km = better → down trend = GREEN */}
          <TouchableOpacity 
            style={styles.statCard}
            onPress={() => navigation.navigate('Community', { tab: 'My Efficiency' })}
          >
            <Text style={styles.statLabel}>EFFICIENCY</Text>
            <View style={styles.statValueRow}>
              <Text style={styles.statValue}>{telemetry.efficiency_wh_per_km}</Text>
              <Text style={styles.statUnit}> Wh/km</Text>
            </View>
            <View style={styles.trendRow}>
              <MaterialIcons name="trending-down" size={12} color={Colors.green500} />
              <Text style={[styles.trendText, { color: Colors.green500 }]}> 5%</Text>
            </View>
          </TouchableOpacity>
          {/* Last Trip: neutral metric */}
          <TouchableOpacity 
            style={styles.statCard}
            onPress={() => navigation.navigate('Trip')}
          >
            <Text style={styles.statLabel}>LAST TRIP</Text>
            <View style={styles.statValueRow}>
              <Text style={styles.statValue}>19.8</Text>
              <Text style={styles.statUnit}> km</Text>
            </View>
            <View style={styles.trendRow}>
              <MaterialIcons name="trending-up" size={12} color={Colors.primary} />
              <Text style={[styles.trendText, { color: Colors.primary }]}> 8%</Text>
            </View>
          </TouchableOpacity>
          {/* CO₂ Saved: more = better → up trend = GREEN */}
          <TouchableOpacity 
            style={styles.statCard}
            onPress={() => navigation.navigate('Community', { tab: 'My Efficiency' })}
          >
            <Text style={styles.statLabel}>CO₂ SAVED</Text>
            <View style={styles.statValueRow}>
              <Text style={styles.statValue}>4.2</Text>
              <Text style={styles.statUnit}> kg</Text>
            </View>
            <View style={styles.trendRow}>
              <MaterialIcons name="trending-up" size={12} color={Colors.green500} />
              <Text style={[styles.trendText, { color: Colors.green500 }]}> 10%</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* ── Active Station Map (ABOVE analytics — navigation first) */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Active Station Map</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Charging')}>
            <Text style={styles.expandLink}>EXPAND</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.mapPreview}>
          {!mapLoaded ? (
            /* ── Skeleton Loader — Pulsing Dark Slate ──── */
            <Animated.View style={[styles.mapImage, styles.skeletonMap, { opacity: skeletonAnim }]}>
              <View style={styles.skeletonContent}>
                <View style={styles.skeletonBar} />
                <View style={[styles.skeletonBar, { width: '60%' }]} />
                <View style={[styles.skeletonBar, { width: '40%' }]} />
              </View>
            </Animated.View>
          ) : Platform.OS === 'web' ? (
            <WebMapView style={styles.mapImage} />
          ) : (
            Mapbox && (
              <Mapbox.MapView style={styles.mapImage} styleURL={Mapbox.StyleURL.Street} scrollEnabled={false} zoomEnabled={false}>
                <Mapbox.Camera
                  zoomLevel={13}
                  centerCoordinate={userLocation}
                />
                <Mapbox.PointAnnotation id="userLocation" coordinate={userLocation}>
                  <View style={styles.stationIcon}>
                    <MaterialIcons name="person-pin-circle" size={24} color={Colors.white} style={{ backgroundColor: Colors.primary, borderRadius: 12, overflow: 'hidden' }} />
                  </View>
                </Mapbox.PointAnnotation>
              </Mapbox.MapView>
            )
          )}
          <View style={[styles.mapOverlay, { pointerEvents: 'none' }]}>
            <View style={styles.stationIcon}>
              <MaterialIcons name="ev-station" size={24} color={Colors.primary} />
            </View>
            <View>
              <Text style={styles.stationName}>Tata Power EZ Charge</Text>
              <Text style={styles.stationInfo}>
                1.8 km away • 4/6 stalls available
              </Text>
            </View>
          </View>
        </View>

        {/* Efficiency Analytics (BELOW map) */}
        <View style={styles.analyticsCard}>
          <View style={styles.analyticsHeader}>
            <Text style={styles.analyticsTitle}>Efficiency Analytics</Text>
            <View style={styles.periodBadge}>
              <Text style={styles.periodText}>Last 7 Days</Text>
            </View>
          </View>
          <View style={styles.chartContainer}>
            {CHART_DATA.map((bar, idx) => (
              <View key={bar.day} style={styles.chartBar}>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: `${bar.value * 100}%`,
                        backgroundColor:
                          idx === 2 ? Colors.primary : Colors.primaryMedium,
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.barLabel,
                    idx === 2 && { color: Colors.primary },
                  ]}
                >
                  {bar.day}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={{ height: 100 }} />
      </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.black, // Cyber-Eco Dark Background
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl, // More breathing room
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.md,
    backgroundColor: 'transparent',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.slate100,
  },
  headerText: {
    marginLeft: Spacing.md,
  },
  welcomeText: {
    fontSize: 12,
    color: Colors.primary,
    fontWeight: '500',
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
  },
  notifButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchContainer: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.black,
    borderRadius: BorderRadius.xl,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    ...Shadows.md,
    borderWidth: 1,
    borderColor: Colors.slate800,
  },
  searchInput: {
    flex: 1,
    marginLeft: Spacing.sm,
    fontSize: 16,
    color: Colors.white,
    fontWeight: '500',
  },
  content: {
    padding: Spacing.lg,
  },
  batteryCard: {
    backgroundColor: Colors.backgroundGrouped,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    ...Shadows.lg, // Soft long shadow
    marginBottom: Spacing.lg,
  },
  batteryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.xxl,
  },
  batteryLabel: {
    fontSize: 14,
    color: Colors.slate400,
    fontWeight: '500',
  },
  batteryRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  batteryPercent: {
    fontSize: 30,
    fontWeight: '700',
    color: Colors.white,
  },
  batteryUnit: {
    fontSize: 14,
    color: Colors.slate400,
  },
  boltBadge: {
    backgroundColor: Colors.primaryLight,
    padding: 8,
    borderRadius: BorderRadius.lg,
  },
  progressTrack: {
    height: 16,
    backgroundColor: '#1F2937',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: Spacing.xxl,
  },
  progressFill: {
    height: '100%',
    borderRadius: 8,
  },
  batteryFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.slate100,
    paddingTop: Spacing.lg,
  },
  rangeLabel: {
    fontSize: 12,
    color: Colors.slate500,
  },
  rangeValue: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
  },
  chargeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: BorderRadius.lg,
    ...Shadows.md,
  },
  chargeButtonText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 13,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: Spacing.lg,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.backgroundGrouped,
    padding: Spacing.lg,
    borderRadius: BorderRadius.xl,
    ...Shadows.md,
  },
  statLabel: {
    fontSize: 9,
    color: Colors.slate500,
    letterSpacing: 1,
    fontWeight: '700',
    marginBottom: 4,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
  },
  statUnit: {
    fontSize: 9,
    color: Colors.slate400,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  trendText: {
    fontSize: 10,
    fontWeight: '700',
  },
  analyticsCard: {
    backgroundColor: Colors.backgroundGrouped,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    ...Shadows.md,
    marginBottom: Spacing.lg,
  },
  analyticsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  analyticsTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
  },
  periodBadge: {
    backgroundColor: Colors.backgroundLight,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: BorderRadius.lg,
  },
  periodText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.slate600,
  },
  chartContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 160,
    gap: 8,
    paddingHorizontal: 8,
  },
  chartBar: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    height: '100%',
  },
  barTrack: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
  },
  barFill: {
    width: '100%',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  barLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.slate400,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
  },
  expandLink: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: 1,
  },
  mapPreview: {
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    ...Shadows.md,
    height: 200,
  },
  mapImage: {
    width: '100%',
    height: '100%',
  },
  mapOverlay: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(28,28,30,0.92)',
    padding: 12,
    borderRadius: BorderRadius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  stationIcon: {
    width: 40,
    height: 40,
    backgroundColor: Colors.primaryMedium,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stationName: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.white,
  },
  stationInfo: {
    fontSize: 10,
    color: Colors.slate500,
  },
  // ── Skeleton Loader ────────────────────────────────────
  skeletonMap: {
    backgroundColor: Colors.backgroundElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skeletonContent: {
    width: '60%',
    gap: 12,
    alignItems: 'center',
  },
  skeletonBar: {
    width: '80%',
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
});
