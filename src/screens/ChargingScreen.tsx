import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Linking,
  Platform,
  TextInput,
  ScrollView,
  FlatList,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { Colors, Shadows, BorderRadius, Spacing } from '../theme';
import { apiService, Charger } from '../services/api';

if (Platform.OS === 'web') {
  require('mapbox-gl/dist/mapbox-gl.css');
}

const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN || 'your_mapbox_token_here';

let MapboxNative: any = null;
if (Platform.OS !== 'web') {
  MapboxNative = require('@rnmapbox/maps').default;
  MapboxNative.setAccessToken(MAPBOX_TOKEN);
}

function toGeoJSON(chargers: Charger[]) {
  return {
    type: 'FeatureCollection' as const,
    features: chargers.map(c => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [c.lng, c.lat] },
      properties: {
        id: c.id, name: c.name, kw_power: c.kw_power,
        connector_type: c.connector_type, status: c.status,
      },
    })),
  };
}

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

// ── Web Full-Screen Map ──
function WebMap({ chargers, userCoords, onPress, routeCoords, carPosition }: {
  chargers: Charger[];
  userCoords: { lat: number; lng: number } | null;
  onPress: (c: Charger) => void;
  routeCoords: [number, number][] | null;
  carPosition: [number, number] | null;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const geoJSON = useMemo(() => toGeoJSON(chargers), [chargers]);
  const center: [number, number] = userCoords ? [userCoords.lng, userCoords.lat] : [77.209, 28.6139];

  useEffect(() => {
    if (Platform.OS !== 'web' || !containerRef.current) return;
    const mapboxgl = require('mapbox-gl');
    mapboxgl.accessToken = MAPBOX_TOKEN;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center,
      zoom: 13,
    });

    map.on('load', () => {
      map.addSource('chargers', { type: 'geojson', data: geoJSON });

      map.addLayer({
        id: 'charger-circles',
        type: 'circle',
        source: 'chargers',
        paint: {
          'circle-radius': ['case', ['>=', ['get', 'kw_power'], 50], 10, 7],
          'circle-color': ['case', ['>=', ['get', 'kw_power'], 50], '#30D158', '#FFA500'],
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#FFFFFF',
          'circle-opacity': 0.92,
        },
      });

      map.addLayer({
        id: 'charger-bolts',
        type: 'symbol',
        source: 'chargers',
        layout: { 'text-field': '⚡', 'text-size': 11, 'text-allow-overlap': true },
      });

      map.on('click', 'charger-circles', (e: any) => {
        if (e.features?.length > 0) {
          const matched = chargers.find(c => c.id === e.features[0].properties.id);
          if (matched) onPress(matched);
        }
      });
      map.on('mouseenter', 'charger-circles', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'charger-circles', () => { map.getCanvas().style.cursor = ''; });

      if (userCoords) {
        new mapboxgl.Marker({ color: Colors.primary })
          .setLngLat([userCoords.lng, userCoords.lat])
          .addTo(map);
      }
      setReady(true);
    });

    mapRef.current = map;
    return () => map.remove();
  }, []);

  useEffect(() => {
    if (!mapRef.current || !ready) return;
    const src = mapRef.current.getSource('chargers');
    if (src) src.setData(geoJSON);
    if (chargers.length > 0)
      mapRef.current.flyTo({ center: [chargers[0].lng, chargers[0].lat], zoom: 13, speed: 1.5 });
  }, [chargers, ready]);

  // Draw route on map
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    
    if (map.getLayer('route-line')) map.removeLayer('route-line');
    if (map.getSource('route')) map.removeSource('route');
    
    if (routeCoords && routeCoords.length > 1) {
      map.addSource('route', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: routeCoords },
        },
      });
      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#4A90D9', 'line-width': 6, 'line-opacity': 0.85 },
      });
      // Fit map to route bounds
      const lngs = routeCoords.map(c => c[0]);
      const lats = routeCoords.map(c => c[1]);
      map.fitBounds(
        [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)],
        { padding: 80 }
      );
    }
  }, [routeCoords, ready]);

  // ── Animated Car Marker ──
  const carMarkerRef = useRef<any>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    if (carPosition) {
      if (!carMarkerRef.current) {
        const mapboxgl = require('mapbox-gl');
        // Create a custom car marker element
        const el = document.createElement('div');
        el.style.width = '36px';
        el.style.height = '36px';
        el.style.borderRadius = '50%';
        el.style.backgroundColor = '#0A84FF';
        el.style.border = '3px solid #FFFFFF';
        el.style.boxShadow = '0 0 16px rgba(10,132,255,0.6)';
        el.style.display = 'flex';
        el.style.alignItems = 'center';
        el.style.justifyContent = 'center';
        el.innerHTML = '<span style="font-size:16px">🚗</span>';
        el.style.transition = 'transform 0.3s ease';

        carMarkerRef.current = new mapboxgl.Marker({ element: el })
          .setLngLat(carPosition)
          .addTo(map);
      } else {
        carMarkerRef.current.setLngLat(carPosition);
      }

      // Camera follows car
      map.easeTo({
        center: carPosition,
        zoom: 16,
        bearing: 0,
        pitch: 45,
        duration: 280,
      });
    } else {
      // Remove marker if no car position
      if (carMarkerRef.current) {
        carMarkerRef.current.remove();
        carMarkerRef.current = null;
      }
    }
  }, [carPosition, ready]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}

// ── Main Screen ──
export default function ChargingScreen() {
  const [chargers, setChargers] = useState<Charger[]>([]);
  const [loading, setLoading] = useState(true);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        let lat = 28.6139, lng = 77.209;
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({});
          lat = loc.coords.latitude;
          lng = loc.coords.longitude;
        }
        setUserCoords({ lat, lng });
        const data = await apiService.getChargers(lat, lng, 50); // Increased radius to 50
        setChargers(data);
      } catch (e) {
        console.warn('Error:', e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const getDistance = (c: Charger) => {
    if (!userCoords) return 999;
    const R = 6371;
    const dLat = ((c.lat - userCoords.lat) * Math.PI) / 180;
    const dLng = ((c.lng - userCoords.lng) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos((userCoords.lat * Math.PI) / 180) *
      Math.cos((c.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const [search, setSearch] = useState('');

  const filteredChargers = useMemo(() => {
    if (!search) return chargers;
    return chargers.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));
  }, [chargers, search]);

  const nearest = useMemo(() => {
    if (filteredChargers.length === 0) return null;
    return [...filteredChargers]
      .map(c => ({ ...c, distance_km: getDistance(c) }))
      .sort((a, b) => a.distance_km - b.distance_km)[0];
  }, [filteredChargers, userCoords]);

  const [routeCoords, setRouteCoords] = useState<[number, number][] | null>(null);
  const [routeInfo, setRouteInfo] = useState<{ distance: string; duration: string } | null>(null);
  const [navigating, setNavigating] = useState(false);
  const [navSteps, setNavSteps] = useState<any[]>([]);
  const [showDirections, setShowDirections] = useState(false);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [carPosition, setCarPosition] = useState<[number, number] | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const simIntervalRef = useRef<any>(null);
  const simIndexRef = useRef(0);
  const stepDistancesRef = useRef<number[]>([]);

  // Map Ola/Google maneuver strings to MaterialIcons names
  const getManeuverIcon = (maneuver: string): string => {
    const m = (maneuver || '').toLowerCase();
    if (m.includes('turn-left') || m.includes('left')) return 'turn-left';
    if (m.includes('turn-right') || m.includes('right')) return 'turn-right';
    if (m.includes('uturn') || m.includes('u-turn')) return 'u-turn-left';
    if (m.includes('roundabout')) return 'rotate-left';
    if (m.includes('merge')) return 'merge-type';
    if (m.includes('ramp') || m.includes('exit')) return 'ramp-right';
    if (m.includes('fork')) return 'fork-right';
    if (m.includes('arrive') || m.includes('destination')) return 'flag';
    if (m.includes('depart') || m.includes('start')) return 'trip-origin';
    return 'straight';
  };

  const stripHtml = (html: string) => html.replace(/<[^>]*>/g, '');

  // ── Begin driving simulation with given coords & steps ──
  const beginSimulation = (coords: [number, number][], steps: any[]) => {
    if (simIntervalRef.current) clearInterval(simIntervalRef.current);

    simIndexRef.current = 0;
    setIsSimulating(true);
    setCarPosition(coords[0]);
    setActiveStepIndex(0);
    setShowDirections(false); // hide step list during sim

    // Pre-compute cumulative distances for step matching
    const cumDists: number[] = [0];
    for (let i = 1; i < coords.length; i++) {
      const [lng1, lat1] = coords[i - 1];
      const [lng2, lat2] = coords[i];
      const d = Math.sqrt(Math.pow(lng2 - lng1, 2) + Math.pow(lat2 - lat1, 2));
      cumDists.push(cumDists[i - 1] + d);
    }
    const totalDist = cumDists[cumDists.length - 1];

    // Move car every 300ms — skip coords for speed
    const skipFactor = Math.max(1, Math.floor(coords.length / 120));

    simIntervalRef.current = setInterval(() => {
      simIndexRef.current += skipFactor;

      if (simIndexRef.current >= coords.length) {
        simIndexRef.current = coords.length - 1;
        setCarPosition(coords[coords.length - 1]);
        setActiveStepIndex(steps.length - 1);
        clearInterval(simIntervalRef.current);
        simIntervalRef.current = null;
        setIsSimulating(false);
        return;
      }

      setCarPosition(coords[simIndexRef.current]);

      // Update active step based on progress %
      if (steps.length > 0) {
        const progress = cumDists[simIndexRef.current] / totalDist;
        const stepIdx = Math.min(
          Math.floor(progress * steps.length),
          steps.length - 1
        );
        setActiveStepIndex(stepIdx);
      }
    }, 300);
  };

  const startNavigation = async (c: Charger) => {
    if (!userCoords) return;
    setNavigating(true);
    setNavSteps([]);
    setCarPosition(null);

    let finalCoords: [number, number][] | null = null;
    let finalSteps: any[] = [];

    // ── PRIMARY: Mapbox Directions API ──
    try {
      const mbRes = await fetch(
        `https://api.mapbox.com/directions/v5/mapbox/driving/` +
        `${userCoords.lng},${userCoords.lat};${c.lng},${c.lat}` +
        `?geometries=geojson&overview=full&steps=true&access_token=${MAPBOX_TOKEN}`
      );
      const mbJson = await mbRes.json();
      const mbRoute = mbJson.routes?.[0];

      if (mbRoute && mbRoute.geometry?.coordinates?.length > 1) {
        finalCoords = mbRoute.geometry.coordinates;
        const distKm = (mbRoute.distance / 1000).toFixed(1);
        const durMin = Math.round(mbRoute.duration / 60);
        setRouteInfo({ distance: `${distKm} km`, duration: `${durMin} min` });

        const mbSteps = mbRoute.legs?.[0]?.steps || [];
        finalSteps = mbSteps.map((step: any, idx: number) => ({
          id: String(idx),
          instruction: step.maneuver?.instruction || `Step ${idx + 1}`,
          distance: step.distance >= 1000
            ? `${(step.distance / 1000).toFixed(1)} km`
            : `${Math.round(step.distance)} m`,
          duration: step.duration ? `${Math.ceil(step.duration / 60)} min` : '',
          maneuver: step.maneuver?.type
            ? `${step.maneuver.type}${step.maneuver.modifier ? `-${step.maneuver.modifier}` : ''}`
            : (idx === 0 ? 'depart' : idx === mbSteps.length - 1 ? 'arrive' : 'straight'),
        }));
      }
    } catch (e) {
      console.warn('Mapbox Directions failed:', e);
    }

    // ── FALLBACK: Ola Maps ──
    if (!finalCoords) {
      try {
        const olaKey = 'aonWj7pDCUkctVy9uPs4Nk1ljGObWvu3r6LvMaGK';
        const res = await fetch(
          `https://api.olamaps.io/routing/v1/directions?origin=${userCoords.lat},${userCoords.lng}&destination=${c.lat},${c.lng}&steps=true&api_key=${olaKey}`
        );
        const json = await res.json();
        const route = json.routes?.[0];
        if (route) {
          finalCoords = decodePolyline(route.overview_polyline);
          const leg = route.legs?.[0];
          const distKm = leg ? (leg.distance / 1000).toFixed(1) : '?';
          const durMin = leg ? Math.round(leg.duration / 60) : '?';
          setRouteInfo({ distance: `${distKm} km`, duration: `${durMin} min` });

          const steps = leg?.steps || [];
          finalSteps = steps.map((step: any, idx: number) => ({
            id: String(idx),
            instruction: stripHtml(step.html_instructions || step.instruction || `Step ${idx + 1}`),
            distance: step.distance ? (step.distance >= 1000 ? `${(step.distance / 1000).toFixed(1)} km` : `${Math.round(step.distance)} m`) : '',
            duration: step.duration ? `${Math.ceil(step.duration / 60)} min` : '',
            maneuver: step.maneuver || (idx === 0 ? 'depart' : idx === steps.length - 1 ? 'arrive' : 'straight'),
          }));
        }
      } catch (e2) {
        console.warn('Ola Directions also failed:', e2);
      }
    }

    // ── LAST RESORT: straight-line ──
    if (!finalCoords) {
      finalCoords = [
        [userCoords.lng, userCoords.lat],
        [c.lng, c.lat],
      ];
      const R = 6371;
      const dLat = ((c.lat - userCoords.lat) * Math.PI) / 180;
      const dLng = ((c.lng - userCoords.lng) * Math.PI) / 180;
      const a = Math.sin(dLat / 2) ** 2 +
        Math.cos((userCoords.lat * Math.PI) / 180) *
        Math.cos((c.lat * Math.PI) / 180) *
        Math.sin(dLng / 2) ** 2;
      const dist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const durMin = Math.round((dist / 40) * 60);
      setRouteInfo({ distance: `~${dist.toFixed(1)} km`, duration: `~${durMin} min` });
      finalSteps = [
        { id: '0', instruction: 'Head towards the charging station', distance: `${dist.toFixed(1)} km`, duration: `${durMin} min`, maneuver: 'depart' },
        { id: '1', instruction: `Arrive at ${c.name}`, distance: '', duration: '', maneuver: 'arrive' },
      ];
    }

    // Set route + steps, then auto-start the simulation
    setRouteCoords(finalCoords);
    setNavSteps(finalSteps);
    setActiveStepIndex(0);
    setNavigating(false);

    // Small delay to let route render on map first, then start driving
    setTimeout(() => {
      beginSimulation(finalCoords!, finalSteps);
    }, 1500);
  };

  // Cleanup simulation on unmount
  useEffect(() => {
    return () => {
      if (simIntervalRef.current) clearInterval(simIntervalRef.current);
    };
  }, []);

  const clearRoute = () => {
    setRouteCoords(null);
    setRouteInfo(null);
    setNavSteps([]);
    setShowDirections(false);
    setActiveStepIndex(0);
    setCarPosition(null);
    setIsSimulating(false);
    if (simIntervalRef.current) {
      clearInterval(simIntervalRef.current);
      simIntervalRef.current = null;
    }
  };

  const [selectedCharger, setSelectedCharger] = useState<(Charger & { distance_km: number }) | null>(null);

  // Auto-select nearest on load
  useEffect(() => {
    if (nearest && !selectedCharger) {
      setSelectedCharger(nearest);
    }
  }, [nearest]);

  const displayCharger = selectedCharger || nearest;

  return (
    <View style={styles.container}>
      {/* Full-screen Map - Wait for userCoords to avoid Delhi jump */}
      {userCoords ? (
        Platform.OS === 'web' ? (
          <WebMap
            chargers={filteredChargers}
            userCoords={userCoords}
            routeCoords={routeCoords}
            carPosition={carPosition}
            onPress={(c) => {
              const dist = getDistance(c);
              setSelectedCharger({ ...c, distance_km: dist });
              clearRoute();
            }}
          />
        ) : (
          MapboxNative && (
            <MapboxNative.MapView style={StyleSheet.absoluteFillObject} styleURL={MapboxNative.StyleURL.Dark}>
              <MapboxNative.Camera
                zoomLevel={13}
                centerCoordinate={[userCoords.lng, userCoords.lat]}
              />
              <MapboxNative.ShapeSource
                id="stations"
                shape={toGeoJSON(filteredChargers)}
                onPress={(e: any) => {
                  if (e.features?.length > 0) {
                    const matched = filteredChargers.find(c => c.id === e.features[0].properties.id);
                    if (matched) {
                      const dist = getDistance(matched);
                      setSelectedCharger({ ...matched, distance_km: dist });
                    }
                  }
                }}
              >
                <MapboxNative.CircleLayer
                  id="stationCircles"
                  style={{
                    circleRadius: ['case', ['>=', ['get', 'kw_power'], 50], 10, 7],
                    circleColor: ['case', ['>=', ['get', 'kw_power'], 50], '#30D158', '#FFA500'],
                    circleStrokeWidth: 2.5,
                    circleStrokeColor: '#FFFFFF',
                    circleOpacity: 0.92,
                  }}
                />
              </MapboxNative.ShapeSource>
            </MapboxNative.MapView>
          )
        )
      ) : (
        <View style={styles.mapPlaceholder}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Initializing Map...</Text>
        </View>
      )}

      {/* Floating Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <MaterialIcons name="search" size={20} color={Colors.slate400} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search charging stations..."
            placeholderTextColor={Colors.slate400}
            value={search}
            onChangeText={setSearch}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <MaterialIcons name="close" size={20} color={Colors.slate400} />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity 
            onPress={async () => {
              setLoading(true);
              const loc = await Location.getCurrentPositionAsync({});
              setUserCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude });
              const data = await apiService.getChargers(loc.coords.latitude, loc.coords.longitude, 50);
              setChargers(data);
              setLoading(false);
            }}
            style={styles.searchLocateBtn}
          >
            <MaterialIcons name="my-location" size={20} color={Colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Loading Overlay */}
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Finding chargers near you...</Text>
        </View>
      )}

      {/* Legend */}
      <View style={styles.legend}>
        <View style={[styles.legendDot, { backgroundColor: '#30D158' }]} />
        <Text style={styles.legendLabel}>Fast ≥50kW</Text>
        <View style={[styles.legendDot, { backgroundColor: '#FFA500' }]} />
        <Text style={styles.legendLabel}>Standard</Text>
      </View>

      {/* Popup Card — Nearest Charger */}
      {displayCharger && !loading && (
        <View style={styles.popupCard}>
          <View style={styles.popupHandle} />

          <View style={styles.popupContent}>
            {/* Icon */}
            <View style={styles.popupIcon}>
              <MaterialIcons name="ev-station" size={28} color={Colors.primary} />
              {displayCharger.kw_power >= 50 && (
                <View style={styles.fastTag}>
                  <Text style={styles.fastTagText}>FAST</Text>
                </View>
              )}
            </View>

            {/* Info */}
            <View style={styles.popupInfo}>
              <View style={styles.popupHeaderRow}>
                <Text style={styles.popupName} numberOfLines={1}>{displayCharger.name}</Text>
                <View style={styles.statusBadge}>
                  <View style={[styles.statusDot, { backgroundColor: Colors.green500 }]} />
                  <Text style={styles.statusText}>Available</Text>
                </View>
              </View>

              <View style={styles.popupDistRow}>
                <MaterialIcons name="place" size={14} color={Colors.green500} />
                <Text style={styles.popupDistText}>
                  {displayCharger.distance_km < 1
                    ? `${(displayCharger.distance_km * 1000).toFixed(0)} m away`
                    : `${displayCharger.distance_km.toFixed(1)} km away`}
                </Text>
                <Text style={styles.popupDot}>•</Text>
                <Text style={styles.popupPower}>{displayCharger.kw_power} kW</Text>
              </View>

              <View style={styles.popupChipsRow}>
                <View style={styles.popupChip}>
                  <MaterialIcons name="settings-input-component" size={12} color={Colors.slate500} />
                  <Text style={styles.popupChipText}>{displayCharger.connector_type}</Text>
                </View>
                <View style={styles.popupChip}>
                  <MaterialIcons name="star" size={12} color="#f59e0b" />
                  <Text style={styles.popupChipText}>{displayCharger.rating.toFixed(1)}</Text>
                </View>
                <View style={styles.popupChip}>
                  <MaterialIcons name="local-parking" size={12} color={Colors.green500} />
                  <Text style={styles.popupChipText}>
                    {displayCharger.available_stalls}/{displayCharger.total_stalls}
                  </Text>
                </View>
                <Text style={styles.popupPrice}>₹{displayCharger.price_per_kwh}/kWh</Text>
              </View>
            </View>

            {/* Direction Button */}
            <TouchableOpacity
              style={[styles.directionBtn, navigating && { opacity: 0.6 }]}
              onPress={() => startNavigation(displayCharger)}
              disabled={navigating}
            >
              {navigating ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : (
                <>
                  <MaterialIcons name="directions" size={28} color={Colors.white} />
                  <Text style={styles.directionBtnText}>Go</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Route Info Bar */}
          {routeInfo && (
            <View style={styles.routeInfoBar}>
              <MaterialIcons name="navigation" size={16} color={Colors.primary} />
              <Text style={styles.routeInfoText}>
                {routeInfo.distance}  •  {routeInfo.duration}
              </Text>
              {isSimulating && (
                <View style={styles.startNavBtn}>
                  <MaterialIcons name="fiber-manual-record" size={8} color={Colors.white} />
                  <Text style={styles.startNavBtnText}>Live</Text>
                </View>
              )}
              <TouchableOpacity onPress={clearRoute} style={styles.routeCloseBtn}>
                <MaterialIcons name="close" size={16} color={Colors.slate500} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* ── Live Navigation Banner (shows during simulation) ──── */}
      {isSimulating && navSteps.length > 0 && (
        <View style={styles.liveNavBanner}>
          <View style={styles.liveNavIconBox}>
            <MaterialIcons
              name={getManeuverIcon(navSteps[activeStepIndex]?.maneuver) as any}
              size={32}
              color={Colors.white}
            />
          </View>
          <View style={styles.liveNavContent}>
            <Text style={styles.liveNavDistance}>
              {navSteps[activeStepIndex]?.distance || ''}
            </Text>
            <Text style={styles.liveNavInstruction} numberOfLines={2}>
              {navSteps[activeStepIndex]?.instruction}
            </Text>
          </View>
          {activeStepIndex < navSteps.length - 1 && (
            <View style={styles.liveNavNext}>
              <Text style={styles.liveNavNextLabel}>Then</Text>
              <MaterialIcons
                name={getManeuverIcon(navSteps[activeStepIndex + 1]?.maneuver) as any}
                size={18}
                color={Colors.slate400}
              />
            </View>
          )}
        </View>
      )}

      {/* Full step list (toggle) */}
      {showDirections && navSteps.length > 0 && routeInfo && !isSimulating && (
        <View style={styles.directionsPanel}>
          {/* Top Nav Banner — shows next maneuver like Google Maps */}
          <View style={styles.navBanner}>
            <View style={styles.navBannerIcon}>
              <MaterialIcons
                name={getManeuverIcon(navSteps[activeStepIndex]?.maneuver) as any}
                size={32}
                color={Colors.white}
              />
            </View>
            <View style={styles.navBannerText}>
              <Text style={styles.navBannerDistance}>
                {navSteps[activeStepIndex]?.distance || 'Start'}
              </Text>
              <Text style={styles.navBannerInstruction} numberOfLines={2}>
                {navSteps[activeStepIndex]?.instruction}
              </Text>
            </View>
            <View style={styles.navBannerMeta}>
              <Text style={styles.navEta}>{routeInfo.duration}</Text>
              <Text style={styles.navDistTotal}>{routeInfo.distance}</Text>
            </View>
          </View>

          {/* Step List */}
          <ScrollView
            style={styles.stepsScroll}
            showsVerticalScrollIndicator={false}
          >
            {navSteps.map((step: any, idx: number) => (
              <TouchableOpacity
                key={step.id}
                style={[
                  styles.stepRow,
                  idx === activeStepIndex && styles.stepRowActive,
                ]}
                onPress={() => setActiveStepIndex(idx)}
              >
                <View style={[
                  styles.stepIconCircle,
                  idx === activeStepIndex && styles.stepIconCircleActive,
                ]}>
                  <MaterialIcons
                    name={getManeuverIcon(step.maneuver) as any}
                    size={20}
                    color={idx === activeStepIndex ? Colors.white : Colors.slate400}
                  />
                </View>
                <View style={styles.stepContent}>
                  <Text style={[
                    styles.stepInstruction,
                    idx === activeStepIndex && styles.stepInstructionActive,
                  ]} numberOfLines={2}>
                    {step.instruction}
                  </Text>
                  {step.distance ? (
                    <Text style={styles.stepMeta}>
                      {step.distance}{step.duration ? ` • ${step.duration}` : ''}
                    </Text>
                  ) : null}
                </View>
                {/* Timeline connector */}
                {idx < navSteps.length - 1 && (
                  <View style={styles.stepConnector} />
                )}
              </TouchableOpacity>
            ))}
            <View style={{ height: 20 }} />
          </ScrollView>

          {/* Bottom: Close directions */}
          <TouchableOpacity style={styles.closeDirectionsBtn} onPress={clearRoute}>
            <MaterialIcons name="close" size={18} color={Colors.white} />
            <Text style={styles.closeDirectionsText}>End Navigation</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* No chargers */}
      {!loading && filteredChargers.length === 0 && (
        <View style={styles.emptyOverlay}>
          <MaterialIcons name="error-outline" size={40} color={Colors.white} />
          <Text style={styles.emptyText}>No chargers found nearby</Text>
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
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    zIndex: 50,
  },
  loadingText: {
    fontSize: 15,
    color: Colors.white,
    fontWeight: '500',
  },
  legend: {
    position: 'absolute',
    top: 102,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    zIndex: 10,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  legendLabel: {
    fontSize: 11,
    color: '#ccc',
    fontWeight: '600',
    marginRight: 6,
  },
  locationFab: {
    position: 'absolute',
    top: 56,
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.slate900,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.lg,
    zIndex: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  popupCard: {
    position: 'absolute',
    bottom: 100,
    left: 16,
    right: 16,
    backgroundColor: Colors.slate900,
    borderRadius: 24,
    paddingTop: 12,
    paddingHorizontal: 16,
    paddingBottom: 20,
    ...Shadows.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    zIndex: 20,
  },
  popupHandle: {
    width: 32,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.slate700,
    alignSelf: 'center',
    marginBottom: 12,
  },
  popupContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  popupIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: Colors.slate800,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  fastTag: {
    position: 'absolute',
    bottom: -4,
    backgroundColor: '#30D158',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  fastTagText: {
    fontSize: 7,
    fontWeight: '800',
    color: '#fff',
  },
  popupInfo: {
    flex: 1,
  },
  popupName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.white,
  },
  popupDistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  popupDistText: {
    fontSize: 12,
    color: Colors.green500,
    fontWeight: '600',
  },
  popupDot: {
    fontSize: 12,
    color: Colors.slate500,
  },
  popupPower: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  popupChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  popupChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.black,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  popupChipText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.slate400,
  },
  popupPrice: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    marginLeft: 'auto',
  },
  directionBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    width: 60,
    height: 60,
    borderRadius: 18,
    ...Shadows.primaryGlow,
    gap: 1,
  },
  directionBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.white,
  },
  emptyOverlay: {
    position: 'absolute',
    top: '40%',
    alignSelf: 'center',
    alignItems: 'center',
    gap: 8,
    zIndex: 30,
  },
  emptyText: {
    fontSize: 16,
    color: Colors.white,
    fontWeight: '600',
  },
  searchContainer: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    zIndex: 15,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderRadius: BorderRadius.xl,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: Colors.white,
    fontSize: 14,
  },
  popupHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(48, 209, 88, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    color: Colors.green500,
    fontWeight: '700',
  },
  mapPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
    gap: 12,
  },
  searchLocateBtn: {
    padding: 4,
    marginLeft: 4,
  },
  routeInfoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(10, 132, 255, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 10,
    gap: 8,
  },
  routeInfoText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  routeCloseBtn: {
    padding: 4,
  },
  startNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.green500,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    marginRight: 4,
  },
  startNavBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.white,
  },
  routeStepsToggle: {
    padding: 4,
  },

  // ── Live Navigation Banner ─────────────────────────
  liveNavBanner: {
    position: 'absolute',
    bottom: 100,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(10,132,255,0.95)',
    borderRadius: 20,
    padding: 14,
    gap: 14,
    zIndex: 30,
    ...Shadows.lg,
  },
  liveNavIconBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveNavContent: {
    flex: 1,
  },
  liveNavDistance: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.white,
  },
  liveNavInstruction: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  liveNavNext: {
    alignItems: 'center',
    gap: 2,
  },
  liveNavNextLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.5)',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // ── Google Maps-Style Directions Panel ─────────────
  directionsPanel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    maxHeight: '55%',
    backgroundColor: Colors.backgroundCore,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    zIndex: 25,
    ...Shadows.lg,
  },
  navBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    gap: 14,
  },
  navBannerIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBannerText: {
    flex: 1,
  },
  navBannerDistance: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.white,
  },
  navBannerInstruction: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  navBannerMeta: {
    alignItems: 'flex-end',
  },
  navEta: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.white,
  },
  navDistTotal: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.7)',
    marginTop: 2,
  },
  stepsScroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 14,
    marginBottom: 4,
    gap: 14,
    position: 'relative',
  },
  stepRowActive: {
    backgroundColor: 'rgba(10,132,255,0.1)',
  },
  stepIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.backgroundGrouped,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  stepIconCircleActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  stepContent: {
    flex: 1,
    paddingTop: 2,
  },
  stepInstruction: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.slate400,
    lineHeight: 20,
  },
  stepInstructionActive: {
    color: Colors.white,
    fontWeight: '700',
  },
  stepMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.slate500,
    marginTop: 4,
  },
  stepConnector: {
    position: 'absolute',
    left: 27,
    bottom: -4,
    width: 2,
    height: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  closeDirectionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.red500,
    marginHorizontal: 16,
    marginBottom: Platform.OS === 'ios' ? 34 : 16,
    marginTop: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  closeDirectionsText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.white,
  },
});
