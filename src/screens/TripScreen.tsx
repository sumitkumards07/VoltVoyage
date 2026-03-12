import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import * as Location from 'expo-location';
import { Colors, Shadows, BorderRadius, Spacing } from '../theme';
import { MaterialIcons, Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { apiService, ChargerWaypoint, RouteResponse } from '../services/api';

import { useRoute, useNavigation } from '@react-navigation/native';
import { useTripStore, TripLeg, TripData } from '../store/tripStore';
import {
  generateSmartItinerary,
  NEXON_EV_MAX,
  DELHI_DARBHANGA_CHARGERS,
  VIJAYAWADA_BHOPAL_CHARGERS,
  UserChargingPreferences
} from '../engine/TripOrchestrationEngine';
import { usePreferenceStore } from '../store/preferenceStore';

if (Platform.OS === 'web') {
  require('mapbox-gl/dist/mapbox-gl.css');
}
const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN || 'your_mapbox_token_here';

const OLA_KEY = 'aonWj7pDCUkctVy9uPs4Nk1ljGObWvu3r6LvMaGK';

// Decode Google-encoded polyline to [lng, lat] pairs
function decodePolyline(encoded: string): [number, number][] {
  const coords: [number, number][] = [];
  let index = 0, lat = 0, lng = 0;
  while (index < encoded.length) {
    let b, shift = 0, result = 0;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += (result & 1) ? ~(result >> 1) : (result >> 1);
    shift = 0; result = 0;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lng += (result & 1) ? ~(result >> 1) : (result >> 1);
    coords.push([lng / 1e5, lat / 1e5]);
  }
  return coords;
}

function WebRouteMap({ routeResult }: { routeResult: RouteResponse }) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<any>(null);

  React.useEffect(() => {
    if (Platform.OS !== 'web' || !containerRef.current) return;
    const mapboxgl = require('mapbox-gl');
    mapboxgl.accessToken = MAPBOX_TOKEN;

    const startPoint = routeResult.route_segments[0]?.from;
    const endPoint = routeResult.route_segments[0]?.to;
    const center = startPoint ? [startPoint.lng, startPoint.lat] : [77.209, 28.6139];

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: center as [number, number],
      zoom: 10,
    });

    map.on('load', () => {
      // Draw polyline if exists
      if (routeResult.polyline) {
        const coords = decodePolyline(routeResult.polyline);
        map.addSource('route', {
          type: 'geojson',
          data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } },
        });
        map.addLayer({
          id: 'route-line', type: 'line', source: 'route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '#4A90D9', 'line-width': 4, 'line-opacity': 0.8 },
        });

        // Fit bounds to route
        if (coords.length > 0) {
          const lngs = coords.map(c => c[0]), lats = coords.map(c => c[1]);
          map.fitBounds([Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)], { padding: 40 });
        }
      }

      // Add waypoints
      routeResult.charger_waypoints.forEach((wp: ChargerWaypoint) => {
        new mapboxgl.Marker({ color: '#30D158' })
          .setLngLat([wp.charger.lng, wp.charger.lat])
          .addTo(map);
      });

      // Add start/end
      if (startPoint) new mapboxgl.Marker({ color: Colors.primary }).setLngLat([startPoint.lng, startPoint.lat]).addTo(map);
      if (endPoint) new mapboxgl.Marker({ color: '#f59e0b' }).setLngLat([endPoint.lng, endPoint.lat]).addTo(map);
    });

    mapRef.current = map;
    return () => map.remove();
  }, [routeResult]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}

// ── Background Map (ambient, no interaction) ──
function WebBgMap({ userCoords }: { userCoords: { lat: number; lng: number } | null }) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (Platform.OS !== 'web' || !containerRef.current) return;
    const mapboxgl = require('mapbox-gl');
    mapboxgl.accessToken = MAPBOX_TOKEN;

    const center: [number, number] = userCoords
      ? [userCoords.lng, userCoords.lat]
      : [77.209, 28.6139];

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center,
      zoom: 13,
      interactive: false,
      attributionControl: false,
    });

    return () => map.remove();
  }, [userCoords]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />;
}

function clampNumber(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function formatDuration(totalMinutes: number) {
  const safeMinutes = Math.max(Math.round(totalMinutes), 0);
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;

  if (!hours) {
    return `${minutes}m`;
  }

  if (!minutes) {
    return `${hours}h`;
  }

  return `${hours}h ${minutes}m`;
}

function formatClockTime(date: Date) {
  return date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function distributeMinutes(totalMinutes: number, weights: number[]) {
  if (weights.length === 0) {
    return [];
  }

  if (weights.length === 1) {
    return [Math.max(Math.round(totalMinutes), 1)];
  }

  const safeTotal = Math.max(Math.round(totalMinutes), weights.length);
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0) || weights.length;
  const rawAllocations = weights.map((weight) => (safeTotal * weight) / weightSum);
  const allocations = rawAllocations.map((value) => Math.max(1, Math.floor(value)));
  let remaining = safeTotal - allocations.reduce((sum, value) => sum + value, 0);

  const byLargestFraction = rawAllocations
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction);

  let pointer = 0;
  while (remaining > 0) {
    allocations[byLargestFraction[pointer % byLargestFraction.length].index] += 1;
    remaining -= 1;
    pointer += 1;
  }

  return allocations;
}

const ALL_CHARGERS_BROWSER = [...DELHI_DARBHANGA_CHARGERS, ...VIJAYAWADA_BHOPAL_CHARGERS];

function buildChargerWaypoints(legs: TripLeg[]): ChargerWaypoint[] {
  return legs
    .filter(l => l.type === 'charging' || l.type === 'meal')
    .map(l => {
      const chargerInfo = ALL_CHARGERS_BROWSER.find(c => c.name === l.stationName);
      return {
        charger: {
          id: l.id,
          name: l.stationName || 'Charger',
          lat: chargerInfo?.lat || 0,
          lng: chargerInfo?.lng || 0,
          kw_power: l.chargerSpeedKw || 50,
          connector_type: 'CCS2',
          available_stalls: 2,
          total_stalls: 4,
          rating: l.stationRating || 4.5,
          price_per_kwh: 15,
          status: 'available' as const
        },
        arrival_soc: l.batteryStart || 0,
        charge_to_soc: l.batteryEnd || 0,
        charge_time_minutes: l.durationMins || 30
      };
    });
}

function buildTripFromRoute(params: {
  origin: string;
  destination: string;
  batteryPct: number;
  vehicleRange: number;
  routeResult: RouteResponse;
}): TripData {
  const { origin, destination, batteryPct, vehicleRange, routeResult } = params;
  const chargingStops = routeResult.charger_waypoints;
  const totalDistance = Math.max(routeResult.total_distance_km, 1);
  const totalDriveMinutes = Math.max(routeResult.total_duration_minutes, 1);
  const totalChargingMinutes = chargingStops.reduce(
    (sum, stop) => sum + stop.charge_time_minutes,
    0
  );
  const driveDistances =
    chargingStops.length > 0
      ? (() => {
          const firstStop = chargingStops[0];
          const drainPerKm = 100 / Math.max(vehicleRange, 1);
          const estimatedFirstLegDistance =
            (batteryPct - firstStop.arrival_soc) / Math.max(drainPerKm, 0.01);
          const firstLegDistance = clampNumber(
            estimatedFirstLegDistance,
            totalDistance * 0.25,
            totalDistance * 0.75
          );
          const finalLegDistance = Math.max(totalDistance - firstLegDistance, totalDistance * 0.15);

          return [parseFloat(firstLegDistance.toFixed(1)), parseFloat(finalLegDistance.toFixed(1))];
        })()
      : [totalDistance];

  const driveDurations = distributeMinutes(totalDriveMinutes, driveDistances);
  const legs: TripLeg[] = [];
  let clock = new Date();
  let batteryCursor = batteryPct;

  driveDistances.forEach((distanceKm, index) => {
    const isFinalDrive = index === driveDistances.length - 1;
    const associatedStop = chargingStops[index];
    const driveDuration = driveDurations[index] ?? 1;
    const driveStartTime = formatClockTime(clock);
    clock = new Date(clock.getTime() + driveDuration * 60 * 1000);
    const driveEndTime = formatClockTime(clock);
    const batteryEnd = associatedStop
      ? associatedStop.arrival_soc
      : routeResult.estimated_arrival_soc;
    const targetLabel = associatedStop?.charger.name || destination;

    legs.push({
      id: `drive-${index + 1}`,
      type: 'drive',
      startTime: driveStartTime,
      endTime: driveEndTime,
      durationMins: driveDuration,
      title: isFinalDrive ? `Final drive to ${destination}` : `Drive to ${targetLabel}`,
      description: associatedStop
        ? `Battery is projected to reach ${batteryEnd}% at this charging stop.`
        : `Final approach to ${destination}. Estimated arrival battery is ${batteryEnd}%.`,
      distanceKm: Math.round(distanceKm),
      batteryStart: Math.max(Math.round(batteryCursor), 0),
      batteryEnd: Math.max(Math.round(batteryEnd), 0),
    });

    if (associatedStop) {
      const chargeStartTime = formatClockTime(clock);
      clock = new Date(clock.getTime() + associatedStop.charge_time_minutes * 60 * 1000);
      const chargeEndTime = formatClockTime(clock);

      legs.push({
        id: `charge-${index + 1}`,
        type: 'charging',
        startTime: chargeStartTime,
        endTime: chargeEndTime,
        durationMins: associatedStop.charge_time_minutes,
        title: `Recharge at ${associatedStop.charger.name}`,
        description: `Charge from ${associatedStop.arrival_soc}% to ${associatedStop.charge_to_soc}% before the next leg.`,
        stationName: associatedStop.charger.name,
        stationRating: parseFloat(associatedStop.charger.rating.toFixed(1)),
        chargerSpeedKw: associatedStop.charger.kw_power,
      });

      batteryCursor = associatedStop.charge_to_soc;
    } else {
      batteryCursor = batteryEnd;
    }
  });

  return {
    origin,
    destination,
    totalTime: formatDuration(totalDriveMinutes + totalChargingMinutes),
    totalChargingTime: totalChargingMinutes ? formatDuration(totalChargingMinutes) : 'No charging needed',
    legs,
  };
}

export default function TripScreen({ navigation: navProp }: any) {
  const navigation = useNavigation<any>();
  const preferences = usePreferenceStore();
  const [origin, setOrigin] = useState('My Location');
  const [destination, setDestination] = useState('Agra');
  const [batteryPct, setBatteryPct] = useState(85);
  const [vehicleRange, setVehicleRange] = useState(400);
  const [routeResult, setRouteResult] = useState<RouteResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAlert, setShowAlert] = useState(false);
  const [liveLocation, setLiveLocation] = useState<{lat: number, lng: number} | null>(null);
  const [engineLog, setEngineLog] = useState<string[]>([]);
  const [ecoPoints, setEcoPoints] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);

  const route = useRoute<any>();
  const { activeTrip, setActiveTrip, clearTrip } = useTripStore();

  React.useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      let location = await Location.getCurrentPositionAsync({});
      setLiveLocation({ lat: location.coords.latitude, lng: location.coords.longitude });
    })();
  }, []);

  // Pre-fill destination from Home screen search params
  React.useEffect(() => {
    if (route.params?.destination) {
      setDestination(route.params.destination);
    }
  }, [route.params?.destination]);

  // Fallback coordinates for common Indian cities
  const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
    'my location': { lat: 28.6139, lng: 77.2090 }, // Default to Delhi
    'delhi': { lat: 28.6139, lng: 77.2090 },
    'new delhi': { lat: 28.6139, lng: 77.2090 },
    'darbhanga': { lat: 26.1542, lng: 85.8918 },
    'darbaunga': { lat: 26.1542, lng: 85.8918 },
    'darbanga': { lat: 26.1542, lng: 85.8918 },
    'agra': { lat: 27.1767, lng: 78.0081 },
    'lucknow': { lat: 26.8467, lng: 80.9462 },
    'kanpur': { lat: 26.4499, lng: 80.3319 },
    'varanasi': { lat: 25.3176, lng: 82.9739 },
    'gorakhpur': { lat: 26.7606, lng: 83.3732 },
    'patna': { lat: 25.6093, lng: 85.1376 },
    'jaipur': { lat: 26.9124, lng: 75.7873 },
    'mumbai': { lat: 19.0760, lng: 72.8777 },
    'bengaluru': { lat: 12.9716, lng: 77.5946 },
    'hyderabad': { lat: 17.3850, lng: 78.4867 },
    'chennai': { lat: 13.0827, lng: 80.2707 },
    'kolkata': { lat: 22.5726, lng: 88.3639 },
    'pune': { lat: 18.5204, lng: 73.8567 },
    'ahmedabad': { lat: 23.0225, lng: 72.5714 },
    'noida': { lat: 28.5355, lng: 77.3910 },
    'gurugram': { lat: 28.4595, lng: 77.0266 },
    'chandigarh': { lat: 30.7333, lng: 76.7794 },
    'mathura': { lat: 27.4924, lng: 77.6737 },
    'ayodhya': { lat: 26.7922, lng: 82.1998 },
    'motihari': { lat: 26.6488, lng: 84.9158 },
    'vijayawada': { lat: 16.5062, lng: 80.6480 },
    'bhopal': { lat: 23.2599, lng: 77.4126 },
    'nagpur': { lat: 21.1458, lng: 79.0882 },
    'guntur': { lat: 16.3067, lng: 80.4365 },
    'betul': { lat: 21.9100, lng: 77.9000 },
    'hoshangabad': { lat: 22.7467, lng: 77.7332 },
    'indore': { lat: 22.7196, lng: 75.8577 },
    'muzaffarpur': { lat: 26.1209, lng: 85.3647 },
    'samastipur': { lat: 25.8631, lng: 85.7831 },
  };

  const geocodeLabel = async (label: string) => {
    if (label.toLowerCase() === 'my location') return liveLocation;
    
    // Check fallback first
    const fallback = CITY_COORDS[label.trim().toLowerCase()];
    
    try {
      const res = await fetch(`https://api.olamaps.io/places/v1/autocomplete?input=${encodeURIComponent(label)}&api_key=${OLA_KEY}`);
      const json = await res.json();
      const loc = json.predictions?.[0]?.geometry?.location;
      if (typeof loc?.lat === 'number' && typeof loc?.lng === 'number') {
        return loc as { lat: number; lng: number };
      }
    } catch (e) {
      console.warn('Geocoding failed for', label);
    }
    
    // Return fallback coords if API failed
    return fallback || null;
  };

  const planTrip = () => {
    if (!origin.trim() || !destination.trim()) return;

    try {
      console.log('[planTrip] Starting...', { origin, destination, batteryPct });

      setLoading(true);
      setShowAlert(false);
      setRouteResult(null);
      clearTrip();
      setEngineLog([]);
      setEcoPoints(0);

      // ── Step 1: Get coords from local city database ──
      const originKey = origin.trim().toLowerCase();
      const destKey = destination.trim().toLowerCase();
      const originCoords = CITY_COORDS[originKey];
      const destCoords = CITY_COORDS[destKey];

      console.log('[planTrip] Coords lookup:', { originKey, destKey, originCoords, destCoords });

      if (!originCoords || !destCoords) {
        setLoading(false);
        console.error('[planTrip] City not found!', { originKey, destKey, availableCities: Object.keys(CITY_COORDS) });
        return;
      }

      // ── Step 2: Haversine distance ──
      const R = 6371;
      const dLat = ((destCoords.lat - originCoords.lat) * Math.PI) / 180;
      const dLng = ((destCoords.lng - originCoords.lng) * Math.PI) / 180;
      const a = Math.sin(dLat / 2) ** 2 +
        Math.cos((originCoords.lat * Math.PI) / 180) *
        Math.cos((destCoords.lat * Math.PI) / 180) *
        Math.sin(dLng / 2) ** 2;
      const straightLine = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const totalDistanceKm = Math.round(straightLine * 1.35);

      console.log('[planTrip] Distance:', totalDistanceKm, 'km');

      // ── Step 3: Run Orchestration Engine ──
      const departure = new Date();
      departure.setHours(6, 0, 0, 0);

      const smartTrip = generateSmartItinerary({
        origin: origin.trim(),
        destination: destination.trim(),
        totalDistanceKm,
        vehicle: { ...NEXON_EV_MAX, startingSoc: batteryPct },
        departureTime: departure,
        preferences: preferences as any as UserChargingPreferences
      });

      console.log('[planTrip] Engine result:', smartTrip.legs.length, 'legs,', smartTrip.ecoPoints, 'eco pts');

      setEngineLog(smartTrip.engineLog);
      setEcoPoints(smartTrip.ecoPoints);
      setActiveTrip(smartTrip);

      // ── Step 4: Build RouteResponse for UI ──
      const totalDurationMins = smartTrip.legs    .reduce((sum: number, l: any) => sum + l.durationMins, 0);
      const lastLeg = smartTrip.legs[smartTrip.legs.length - 1];
      const arrivalSoc = lastLeg?.batteryEnd ?? batteryPct;

      setRouteResult({
        total_distance_km: totalDistanceKm,
        total_duration_minutes: totalDurationMins,
        needs_charging: smartTrip.legs.some(l => l.type === 'charging' || l.type === 'meal'),
        charger_waypoints: buildChargerWaypoints(smartTrip.legs),
        polyline: '',
        route_segments: [{
          from: originCoords,
          to: destCoords,
          distance_km: totalDistanceKm,
          battery_drain_pct: batteryPct - arrivalSoc,
        }],
        estimated_arrival_soc: Math.max(0, Math.round(arrivalSoc)),
      });

      console.log('[planTrip] ✅ Route set! Showing alert...');

      setShowAlert(true);
      setTimeout(() => setShowAlert(false), 6000);
      setLoading(false);

      // Auto-scroll to results after a brief delay for rendering
      setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: 600, animated: true });
      }, 300);
    } catch (err) {
      console.error('[planTrip] ❌ CRASH:', err);
      setLoading(false);
    }
  };

  // Swap origin and destination
  const swapLocations = () => {
    const temp = origin;
    setOrigin(destination);
    setDestination(temp);
  };

  // Recent destinations mock data
  const recentDestinations = [
    { id: '1', name: 'Starbucks - Highway 9', icon: 'local-cafe' as const, subtitle: '12 km • Visited 2 days ago' },
    { id: '2', name: 'Home', icon: 'home' as const, subtitle: 'Sector 62, Noida • Frequent' },
    { id: '3', name: 'Tata Power Supercharger', icon: 'ev-station' as const, subtitle: 'NH44, Sonipat • 45 km' },
    { id: '4', name: 'Office - Cyber Hub', icon: 'work' as const, subtitle: 'Gurugram • 28 km' },
    { id: '5', name: 'Taj Mahal', icon: 'photo-camera' as const, subtitle: 'Agra • 233 km' },
  ];

  // Saved routes / demo access cards
  const savedRoutes = [
    {
      id: 'delhi-darbhanga',
      title: 'Delhi → Darbhanga',
      subtitle: '1,050 km • 5 Stops • Full Charge',
      icon: 'rocket-launch' as const,
      color: '#f43f5e',
      onPress: () => {
        setOrigin('Delhi');
        setDestination('Darbhanga');
        setBatteryPct(100);
        setVehicleRange(300);
        // Auto-trigger after state update
        setTimeout(() => {
          const departure = new Date();
          departure.setHours(6, 0, 0, 0);
          const smartTrip = generateSmartItinerary({
            origin: 'Delhi', destination: 'Darbhanga', totalDistanceKm: 1050,
            vehicle: NEXON_EV_MAX, departureTime: departure,
            chargers: DELHI_DARBHANGA_CHARGERS,
            preferences: preferences as any as UserChargingPreferences
          });
          setEngineLog(smartTrip.engineLog);
          setEcoPoints(smartTrip.ecoPoints);
          setActiveTrip(smartTrip);
          setRouteResult({
            total_distance_km: 1050,
            total_duration_minutes: smartTrip.legs.reduce((s, l) => s + l.durationMins, 0),
            needs_charging: true,
            charger_waypoints: buildChargerWaypoints(smartTrip.legs),
            polyline: '',
            route_segments: [{ from: { lat: 28.6139, lng: 77.209 }, to: { lat: 26.1542, lng: 85.8918 }, distance_km: 1050, battery_drain_pct: 100 }],
            estimated_arrival_soc: smartTrip.legs[smartTrip.legs.length - 1]?.batteryEnd ?? 0,
          });
          setShowAlert(true);
          setTimeout(() => setShowAlert(false), 6000);
          scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        }, 100);
      },
    },
    {
      id: 'vijayawada-bhopal',
      title: 'Vijayawada → Bhopal',
      subtitle: '1,000 km • NH44 • Smart Itinerary',
      icon: 'flight-takeoff' as const,
      color: '#8b5cf6',
      onPress: () => {
        setOrigin('Vijayawada');
        setDestination('Bhopal');
        setBatteryPct(100);
        setVehicleRange(300);
        setTimeout(() => {
          const departure = new Date();
          departure.setHours(6, 0, 0, 0);
          const smartTrip = generateSmartItinerary({
            origin: 'Vijayawada', destination: 'Bhopal', totalDistanceKm: 1000,
            vehicle: NEXON_EV_MAX, departureTime: departure,
            chargers: VIJAYAWADA_BHOPAL_CHARGERS,
            preferences: preferences as any as UserChargingPreferences
          });
          setEngineLog(smartTrip.engineLog);
          setEcoPoints(smartTrip.ecoPoints);
          setActiveTrip(smartTrip);
          setRouteResult({
            total_distance_km: 1000,
            total_duration_minutes: smartTrip.legs.reduce((s, l) => s + l.durationMins, 0),
            needs_charging: true,
            charger_waypoints: buildChargerWaypoints(smartTrip.legs),
            polyline: '',
            route_segments: [{ from: { lat: 16.5062, lng: 80.648 }, to: { lat: 23.2599, lng: 77.4126 }, distance_km: 1000, battery_drain_pct: 100 }],
            estimated_arrival_soc: smartTrip.legs[smartTrip.legs.length - 1]?.batteryEnd ?? 0,
          });
          setShowAlert(true);
          setTimeout(() => setShowAlert(false), 6000);
          scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        }, 100);
      },
    },
    {
      id: 'charge-session',
      title: 'Live EV Charging',
      subtitle: 'OCPP Telemetry • Real-time',
      icon: 'bolt' as const,
      color: Colors.green500,
      onPress: () => navigation.navigate('ChargingSession'),
    },
    {
      id: 'saved-lucknow',
      title: 'Delhi → Lucknow',
      subtitle: '550 km • via Expressway',
      icon: 'bookmark' as const,
      color: '#f59e0b',
      onPress: () => { setDestination('Lucknow'); },
    },
  ];

  return (
    <View style={styles.container}>
      {/* ── Full-Screen Map Background ── */}
      {Platform.OS === 'web' ? (
        <WebBgMap userCoords={liveLocation} />
      ) : (
        <View style={styles.mapBgFallback} />
      )}

      {/* Dark gradient overlay */}
      <View style={styles.mapOverlayGradient} pointerEvents="none" />

      {/* ── Scrollable Content ── */}
      <ScrollView
        ref={scrollViewRef}
        style={StyleSheet.absoluteFillObject}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── When results are showing: compact route header + New Trip button ── */}
        {routeResult && (
          <View style={styles.heroCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: Colors.slate400, fontSize: 11, letterSpacing: 1, fontWeight: '600' }}>ROUTE</Text>
                <Text style={{ color: Colors.white, fontSize: 18, fontWeight: '700', marginTop: 2 }}>
                  {origin} → {destination}
                </Text>
              </View>
              <TouchableOpacity
                style={{
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.12)',
                }}
                onPress={() => {
                  setRouteResult(null);
                  clearTrip();
                  setEngineLog([]);
                  setEcoPoints(0);
                  setShowAlert(false);
                }}
              >
                <Text style={{ color: Colors.primary, fontSize: 13, fontWeight: '700' }}>✕ New Trip</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ── Hero Trip Planner Card (hidden when results show) ── */}
        {!routeResult && (
          <>
        <View style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <MaterialIcons name="route" size={22} color={Colors.primary} />
            <Text style={styles.heroTitle}>Plan Your Trip</Text>
          </View>

          {/* From / To with Swap */}
          <View style={styles.routeInputs}>
            <View style={styles.dotLine}>
              <View style={styles.greenDot} />
              <View style={styles.dottedLine} />
              <View style={styles.redDot} />
            </View>

            <View style={styles.inputsColumn}>
              <View style={styles.inputRow}>
                <Text style={styles.inputLabel}>FROM</Text>
                <TextInput
                  style={styles.input}
                  value={origin}
                  onChangeText={setOrigin}
                  placeholder="Origin city"
                  placeholderTextColor={Colors.slate400}
                />
              </View>
              <View style={styles.divider} />
              <View style={styles.inputRow}>
                <Text style={styles.inputLabel}>TO</Text>
                <TextInput
                  style={styles.input}
                  value={destination}
                  onChangeText={setDestination}
                  placeholder="Destination city"
                  placeholderTextColor={Colors.slate400}
                />
              </View>
            </View>

            {/* Swap Button */}
            <TouchableOpacity style={styles.swapBtn} onPress={swapLocations}>
              <MaterialIcons name="swap-vert" size={22} color={Colors.white} />
            </TouchableOpacity>
          </View>

          {/* Brighter Vehicle Stats */}
          <View style={styles.vehicleRow}>
            <View style={styles.vehicleStat}>
              <MaterialIcons name="battery-std" size={18} color={Colors.green500} />
              <Text style={styles.vehicleLabel}>Battery</Text>
              <Text style={styles.vehicleValue}>{batteryPct}%</Text>
            </View>
            <View style={styles.vehicleStat}>
              <MaterialIcons name="speed" size={18} color={Colors.primary} />
              <Text style={styles.vehicleLabel}>Range</Text>
              <Text style={styles.vehicleValue}>{vehicleRange} km</Text>
            </View>
          </View>

          {/* Plan Route Button with Glow */}
          <TouchableOpacity
            style={styles.planButton}
            onPress={planTrip}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <>
                <MaterialIcons name="navigation" size={20} color={Colors.white} />
                <Text style={styles.planButtonText}>Plan Route</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* ── Saved Routes & Quick Demos Carousel ── */}
        <View style={styles.carouselSection}>
          <Text style={styles.carouselTitle}>Saved Routes & Quick Demos</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carouselScroll}
          >
            {savedRoutes.map((route) => (
              <TouchableOpacity
                key={route.id}
                style={styles.carouselCard}
                onPress={route.onPress}
                activeOpacity={0.8}
              >
                <View style={[styles.carouselIcon, { backgroundColor: `${route.color}22` }]}>
                  <MaterialIcons name={route.icon} size={24} color={route.color} />
                </View>
                <Text style={styles.carouselCardTitle} numberOfLines={1}>{route.title}</Text>
                <Text style={styles.carouselCardSub} numberOfLines={1}>{route.subtitle}</Text>
                <View style={styles.carouselArrow}>
                  <MaterialIcons name="arrow-forward" size={14} color={Colors.slate400} />
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* ── Recent Destinations ── */}
        <View style={styles.recentSection}>
          <Text style={styles.recentTitle}>Recent Destinations</Text>
          {recentDestinations.map((place) => (
            <TouchableOpacity
              key={place.id}
              style={styles.recentRow}
              onPress={() => setDestination(place.name.split(' - ')[0])}
              activeOpacity={0.7}
            >
              <View style={styles.recentIcon}>
                <MaterialIcons name={place.icon} size={20} color={Colors.slate300} />
              </View>
              <View style={styles.recentTextCol}>
                <Text style={styles.recentName} numberOfLines={1}>{place.name}</Text>
                <Text style={styles.recentSub} numberOfLines={1}>{place.subtitle}</Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={Colors.slate600} />
            </TouchableOpacity>
          ))}
        </View>
          </>
        )}

        {/* ── Route Result (when computed) ── */}
        {routeResult && (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>Trip Summary</Text>

            <View style={styles.summaryStatsRow}>
              <View style={styles.summaryStatCard}>
                <Text style={styles.summaryStatLabel}>Distance</Text>
                <Text style={styles.summaryStatValue}>
                  {Math.round(routeResult.total_distance_km)} km
                </Text>
              </View>
              <View style={styles.summaryStatCard}>
                <Text style={styles.summaryStatLabel}>Drive Time</Text>
                <Text style={styles.summaryStatValue}>
                  {formatDuration(routeResult.total_duration_minutes)}
                </Text>
              </View>
              <View style={styles.summaryStatCard}>
                <Text style={styles.summaryStatLabel}>Arrival</Text>
                <Text style={styles.summaryStatValue}>
                  {routeResult.estimated_arrival_soc}%
                </Text>
              </View>
            </View>

            {routeResult.needs_charging && routeResult.charger_waypoints.length === 0 && (
              <View style={styles.inlineNotice}>
                <MaterialIcons name="info-outline" size={18} color={Colors.primary} />
                <Text style={styles.inlineNoticeText}>
                  Charging is recommended for this route, but a nearby charger could not be found automatically.
                </Text>
              </View>
            )}

            {/* Map preview */}
            <View style={styles.routeMapPreview}>
              {Platform.OS === 'web' ? (
                <View style={styles.routeMapImage}>
                  <WebRouteMap routeResult={routeResult} />
                </View>
              ) : (
                <Image
                  source={{
                    uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDdqWCCyXiGeDzjb6Xgkb87suDOJEW4cteiGVBHO3kjdgDhObUIR1-S7FL0Y7cxIw6UJXiI9JVANA-SCWrq5SnjkF5fN-znjvj21A6G3oF3HjER4jLBOqf66dmfeFonGwRqsSP2ztbn1Ys-V5G8MUNpkj3ty7potWykFmkrolyJuFVXQBxVDhBmvjSl02GDXGDuTQYkv0gyJ2x3SksosbdOQV0023eFFJDgFa9NmUdh-_m_ZxpApBW5E55UohmrfRhfIF1ljicv0CLK',
                  }}
                  style={styles.routeMapImage}
                  resizeMode="cover"
                />
              )}
              <View style={styles.routeOverlay}>
                <View style={styles.routeEndpoints}>
                  <View style={styles.routeEndpoint}>
                    <View style={styles.greenDotSmall} />
                    <Text style={styles.routeEndpointText}>{origin}</Text>
                  </View>
                  <MaterialIcons name="arrow-forward" size={16} color={Colors.slate400} />
                  <View style={styles.routeEndpoint}>
                    <View style={styles.redDotSmall} />
                    <Text style={styles.routeEndpointText}>{destination}</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Trip Overview Sticky Header */}
            {activeTrip && (
              <View style={styles.itineraryOverview}>
                <View style={styles.itineraryOverviewRow}>
                  <MaterialIcons name="schedule" size={18} color={Colors.white} />
                  <Text style={styles.itineraryOverviewText}>Total Time: <Text style={{fontWeight: '800'}}>{activeTrip.totalTime}</Text></Text>
                </View>
                <View style={styles.itineraryOverviewRow}>
                  <MaterialIcons name="ev-station" size={18} color={Colors.white} />
                  <Text style={styles.itineraryOverviewText}>Charging: <Text style={{fontWeight: '800'}}>{activeTrip.totalChargingTime}</Text></Text>
                </View>
              </View>
            )}

            {/* ── Eco Points Badge (if earned) ── */}
            {ecoPoints > 0 && (
              <View style={styles.ecoBadge}>
                <MaterialIcons name="eco" size={18} color={Colors.green500} />
                <Text style={styles.ecoBadgeText}>+{ecoPoints} Eco Points Earned 🏆</Text>
              </View>
            )}

            {/* Smart Itinerary Timeline */}
            {activeTrip && (
              <View style={styles.timelineContainer}>
                {activeTrip.legs.map((leg, index) => {
                  const isLast = index === activeTrip.legs.length - 1;
                  const isChargeOrMeal = leg.type === 'charging' || leg.type === 'meal';
                  
                  return (
                    <View key={leg.id} style={styles.timelineNode}>
                      <View style={styles.timelineGraphicCol}>
                        <View style={[styles.timelineDot, isChargeOrMeal && { backgroundColor: Colors.primary }]} />
                        {!isLast && <View style={[styles.timelineLine, isChargeOrMeal && { borderStyle: 'dotted', borderColor: Colors.primary, borderWidth: 1, backgroundColor: 'transparent', width: 2 }]} />}
                      </View>

                      <View style={[styles.timelineContent, isLast && { paddingBottom: 0 }]}>
                        <View style={styles.legTimeRow}>
                          <Text style={styles.legTime}>{leg.startTime} - {leg.endTime}</Text>
                          <View style={styles.durationBadge}>
                            <Text style={styles.durationText}>{leg.durationMins}m</Text>
                          </View>
                        </View>
                        
                        <TouchableOpacity 
                          style={[styles.legCard, isChargeOrMeal && styles.legCardHighlighted]}
                          onPress={() => {
                            if (leg.type === 'charging') {
                              navigation.navigate('ChargingSession');
                            } else if (leg.type === 'drive') {
                              alert(`Starting navigation for this leg: ${leg.title}`);
                            } else if (leg.type === 'meal') {
                              alert(`Enjoy your stop at ${leg.stationName || 'the rest stop'}!`);
                            }
                          }}
                        >
                          <View style={styles.legHeaderRow}>
                            <MaterialIcons 
                              name={
                                leg.type === 'drive' 
                                  ? (leg.title?.includes('Eco') ? 'eco' : 'directions-car')
                                  : leg.type === 'meal' 
                                    ? (leg.title?.includes('Breakfast') ? 'free-breakfast' 
                                      : leg.title?.includes('Lunch') ? 'restaurant' 
                                      : leg.title?.includes('Dinner') ? 'dinner-dining'
                                      : leg.title?.includes('Chai') ? 'local-cafe'
                                      : leg.title?.includes('Quick') ? 'ev-station'
                                      : 'restaurant')
                                    : 'ev-station'
                              } 
                              size={20} 
                              color={isChargeOrMeal ? Colors.primary : leg.title?.includes('Eco') ? Colors.green500 : Colors.slate600} 
                            />
                            <Text style={[
                              styles.legTitle, 
                              isChargeOrMeal && { color: Colors.primary },
                              leg.title?.includes('Eco') && { color: Colors.green500 },
                            ]}>{leg.title}</Text>
                          </View>
                          <Text style={styles.legDesc}>{leg.description}</Text>
                          
                          {leg.type === 'drive' && (
                            <View style={styles.legSubStats}>
                              <Text style={styles.legSubStatText}>{leg.distanceKm} km</Text>
                              <View style={styles.legSubStatDivider} />
                              <Text style={styles.legSubStatText}>Battery: {leg.batteryStart}% → {leg.batteryEnd}%</Text>
                            </View>
                          )}

                          {isChargeOrMeal && (
                            <View style={styles.stopDetailsContainer}>
                              {leg.stationName && (
                                <View style={styles.stopDetailRow}>
                                  <MaterialIcons name="ev-station" size={14} color={Colors.slate500} />
                                  <Text style={styles.stopDetailText} numberOfLines={1}>{leg.stationName}</Text>
                                  {leg.stationRating && (
                                    <View style={styles.ratingBadge}>
                                      <Text style={styles.ratingText}>{leg.stationRating} ⭐</Text>
                                    </View>
                                  )}
                                </View>
                              )}
                              {leg.chargerSpeedKw && (
                                <View style={styles.stopDetailRow}>
                                  <MaterialIcons name="speed" size={14} color={Colors.slate500} />
                                  <Text style={styles.stopDetailText}>Speed: <Text style={{fontWeight: '700'}}>{leg.chargerSpeedKw}kW</Text></Text>
                                </View>
                              )}
                              {leg.amenityName && (
                                <View style={styles.stopDetailRow}>
                                  <MaterialIcons name="local-cafe" size={14} color={Colors.slate500} />
                                  <Text style={styles.stopDetailText}>Near: <Text style={{color: Colors.white, fontWeight: '600'}}>{leg.amenityName}</Text></Text>
                                </View>
                              )}
                            </View>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}
        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Smart Route Planned Notification */}
      {showAlert && routeResult?.needs_charging && activeTrip && (
        <View style={styles.alertOverlay}>
          <View style={[styles.alertCard, { borderColor: 'rgba(48,209,88,0.3)' }]}>
            <View style={[styles.alertIcon, { backgroundColor: Colors.green500 }]}>
              <MaterialIcons name="check-circle" size={28} color={Colors.white} />
            </View>
            <View style={styles.alertContent}>
              <Text style={styles.alertTitle}>🧠 Smart Route Planned!</Text>
              <Text style={styles.alertText}>
                {activeTrip.legs.filter(l => l.type !== 'drive').length} intelligent stops synced with meals & charging.
                {ecoPoints > 0 ? ` +${ecoPoints} eco points on this trip!` : ''}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setShowAlert(false)}>
              <MaterialIcons name="close" size={20} color={Colors.white} />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.black,
  },
  mapBgFallback: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0a0a0f',
  },
  mapOverlayGradient: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0)',
    zIndex: 1,
  },
  scrollContent: {
    paddingTop: 56,
    paddingBottom: 40,
    zIndex: 2,
  },

  // ── Hero Trip Planner Card ──
  heroCard: {
    marginHorizontal: Spacing.lg,
    backgroundColor: 'rgba(28,28,30,0.92)',
    borderRadius: 24,
    padding: Spacing.xl,
    ...Shadows.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: Spacing.lg,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.white,
  },
  routeInputs: {
    flexDirection: 'row',
    marginBottom: Spacing.xl,
  },
  dotLine: {
    width: 24,
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 12,
  },
  greenDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.green500,
  },
  dottedLine: {
    flex: 1,
    width: 2,
    backgroundColor: Colors.slate700,
    marginVertical: 4,
  },
  redDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.red500,
  },
  inputsColumn: {
    flex: 1,
    marginLeft: 12,
  },
  inputRow: {
    paddingVertical: 8,
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.slate500,
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  input: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
    borderBottomWidth: 0,
    paddingVertical: 6,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  swapBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  vehicleRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: Spacing.xl,
  },
  vehicleStat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    padding: 12,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  vehicleLabel: {
    fontSize: 12,
    color: Colors.slate300,
    fontWeight: '600',
  },
  vehicleValue: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
    marginLeft: 'auto',
  },
  planButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    borderRadius: 16,
    ...Shadows.primaryGlow,
    marginTop: Spacing.sm,
  },
  planButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.white,
    letterSpacing: 0.5,
  },

  // ── Saved Routes Carousel ──
  carouselSection: {
    marginTop: Spacing.xl,
    paddingLeft: Spacing.lg,
  },
  carouselTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 14,
  },
  carouselScroll: {
    gap: 12,
    paddingRight: Spacing.lg,
  },
  carouselCard: {
    width: 170,
    backgroundColor: 'rgba(28,28,30,0.92)',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    ...Shadows.md,
  },
  carouselIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  carouselCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 4,
  },
  carouselCardSub: {
    fontSize: 11,
    fontWeight: '500',
    color: Colors.slate400,
    lineHeight: 15,
  },
  carouselArrow: {
    position: 'absolute',
    top: 16,
    right: 14,
  },

  // ── Recent Destinations ──
  recentSection: {
    marginTop: Spacing.xl,
    marginHorizontal: Spacing.lg,
  },
  recentTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 14,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(28,28,30,0.75)',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    gap: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  recentIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentTextCol: {
    flex: 1,
  },
  recentName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
  },
  recentSub: {
    fontSize: 11,
    fontWeight: '500',
    color: Colors.slate500,
    marginTop: 2,
  },

  // ── Route Result Card ──
  resultCard: {
    margin: Spacing.lg,
    marginTop: Spacing.xl,
    backgroundColor: 'rgba(28,28,30,0.92)',
    borderRadius: 24,
    padding: Spacing.xl,
    ...Shadows.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: Spacing.lg,
  },
  summaryStatsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: Spacing.lg,
  },
  summaryStatCard: {
    flex: 1,
    backgroundColor: Colors.black,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  summaryStatLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.slate500,
    marginBottom: 4,
  },
  summaryStatValue: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.white,
  },
  routeMapPreview: {
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    marginTop: 4,
    marginBottom: Spacing.lg,
  },
  routeMapImage: {
    width: '100%',
    height: 200,
    backgroundColor: '#1a1a2e',
  },
  routeOverlay: {
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  routeEndpoints: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  routeEndpoint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  greenDotSmall: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.green500,
  },
  redDotSmall: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.red500,
  },
  routeEndpointText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.white,
  },
  inlineNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: 'rgba(10,132,255,0.1)',
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(10,132,255,0.2)',
  },
  inlineNoticeText: {
    flex: 1,
    fontSize: 13,
    color: Colors.primary,
    lineHeight: 18,
  },

  // ── Trip Timeline ──
  itineraryOverview: {
    backgroundColor: 'rgba(10,132,255,0.1)',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(10,132,255,0.2)',
  },
  itineraryOverviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itineraryOverviewText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
  },
  timelineContainer: {
    marginTop: 8,
  },
  timelineNode: {
    flexDirection: 'row',
  },
  timelineGraphicCol: {
    width: 24,
    alignItems: 'center',
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.slate600,
    marginTop: 4,
  },
  timelineLine: {
    flex: 1,
    width: 2,
    backgroundColor: Colors.slate700,
    marginVertical: 2,
  },
  timelineContent: {
    flex: 1,
    paddingLeft: 12,
    paddingBottom: 16,
  },
  legTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  legTime: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.slate400,
  },
  durationBadge: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  durationText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.slate400,
  },
  legCard: {
    backgroundColor: Colors.black,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  legCardHighlighted: {
    backgroundColor: 'rgba(10,132,255,0.08)',
    borderColor: 'rgba(10,132,255,0.2)',
  },
  legHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  legTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
  legDesc: {
    fontSize: 12,
    color: Colors.slate400,
    lineHeight: 18,
  },
  legSubStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 10,
  },
  legSubStatText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.slate500,
  },
  legSubStatDivider: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.slate600,
  },
  stopDetailsContainer: {
    marginTop: 10,
    gap: 6,
  },
  stopDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stopDetailText: {
    flex: 1,
    fontSize: 12,
    color: Colors.slate400,
  },
  ratingBadge: {
    backgroundColor: 'rgba(245,158,11,0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  ratingText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#f59e0b',
  },

  // ── Alert Overlay ──
  alertOverlay: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    zIndex: 100,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,59,48,0.95)',
    borderRadius: 16,
    padding: 14,
    gap: 12,
    ...Shadows.lg,
  },
  alertIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
  alertText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 2,
  },

  // ── Engine Intelligence Log ──
  engineLogCard: {
    marginTop: Spacing.lg,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 16,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(48,209,88,0.2)',
  },
  engineLogHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    marginBottom: Spacing.md,
  },
  engineLogTitle: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.green500,
  },
  engineLogLine: {
    fontSize: 11,
    fontFamily: Platform.OS === 'web' ? 'monospace' : 'Courier',
    color: Colors.slate400,
    lineHeight: 18,
    marginBottom: 2,
  },
  ecoBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    marginTop: Spacing.md,
    backgroundColor: 'rgba(48,209,88,0.12)',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(48,209,88,0.25)',
  },
  ecoBadgeText: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.green500,
  },
});
