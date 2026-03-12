// API service for communicating with the ElectroGo backend
import { getApiBaseUrl } from '../config/backend';

export interface Charger {
  id: string;
  name: string;
  lat: number;
  lng: number;
  kw_power: number;
  connector_type: string;
  available_stalls: number;
  total_stalls: number;
  rating: number;
  price_per_kwh: number;
  distance_km?: number;
  status: 'available' | 'busy' | 'offline';
}

export interface TelemetryData {
  soc: number;
  range_km: number;
  efficiency_wh_per_km: number;
  is_charging: boolean;
}

export interface RouteRequest {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  battery_pct: number;
  vehicle_range_km: number;
}

export interface ChargerWaypoint {
  charger: Charger;
  arrival_soc: number;
  charge_to_soc: number;
  charge_time_minutes: number;
}

export interface RouteResponse {
  total_distance_km: number;
  total_duration_minutes: number;
  needs_charging: boolean;
  charger_waypoints: ChargerWaypoint[];
  polyline?: string;
  route_segments: Array<{
    from: { lat: number; lng: number };
    to: { lat: number; lng: number };
    distance_km: number;
    battery_drain_pct: number;
  }>;
  estimated_arrival_soc: number;
}

class ApiService {
  private baseUrl: string | null;

  constructor() {
    this.baseUrl = getApiBaseUrl();
  }

  async getChargers(lat: number, lng: number, radiusKm: number = 50): Promise<Charger[]> {
    const olaKey = 'aonWj7pDCUkctVy9uPs4Nk1ljGObWvu3r6LvMaGK';
    // Use autocomplete — it returns actual EV charging stations, not petrol pumps
    const queries = ['EV charging station', 'electric vehicle charger', 'EV charger near me'];
    const allChargers: Charger[] = [];
    const seenIds = new Set<string>();
    
    for (const query of queries) {
      try {
        const res = await fetch(
          `https://api.olamaps.io/places/v1/autocomplete?input=${encodeURIComponent(query)}&location=${lat},${lng}&api_key=${olaKey}`
        );
        if (!res.ok) continue;
        
        const json = await res.json();
        const predictions = json.predictions || [];
        
        for (const poi of predictions) {
          const loc = poi.geometry?.location;
          const id = poi.place_id || '';
          if (!loc || !loc.lat || !loc.lng || seenIds.has(id)) continue;
          seenIds.add(id);
          
          const name = poi.structured_formatting?.main_text || poi.description || 'EV Charging Station';
          const nameLower = name.toLowerCase();
          
          // Skip petrol pumps / gas stations
          if (nameLower.includes('petrol') || nameLower.includes('petroleum') || 
              nameLower.includes('gas station') || nameLower.includes('diesel') ||
              nameLower.includes('hp pump') || nameLower.includes('petrol bunk')) continue;
          
          const types = poi.types || [];
          // Skip if explicitly marked as gas_station
          if (types.includes('gas_station')) continue;
          
          const isFast = nameLower.includes('fast') || nameLower.includes('dc') || nameLower.includes('supercharger');
          const kw = isFast ? 50 : 22;
          
          let connector = 'Type 2';
          if (nameLower.includes('ccs')) connector = 'CCS2';
          else if (nameLower.includes('chademo')) connector = 'CHAdeMO';
          
          allChargers.push({
            id,
            name,
            lat: loc.lat,
            lng: loc.lng,
            kw_power: kw,
            connector_type: connector,
            available_stalls: Math.floor(Math.random() * 4) + 1,
            total_stalls: Math.floor(Math.random() * 4) + 2,
            rating: 3.8 + Math.random() * 1.2,
            price_per_kwh: 12 + Math.floor(Math.random() * 8),
            status: 'available' as const,
          });
        }
      } catch (error) {
        console.warn(`Ola Maps autocomplete failed for "${query}":`, error);
        continue;
      }
    }
    
    if (allChargers.length > 0) return allChargers;
    console.warn('No EV chargers found via Ola Maps');
    return [];
  }

  async getTelemetry(): Promise<TelemetryData> {
    if (!this.baseUrl) {
      return MOCK_TELEMETRY;
    }

    try {
      const res = await fetch(`${this.baseUrl}/telemetry`);
      if (!res.ok) throw new Error('Failed to fetch telemetry');
      return await res.json();
    } catch {
      return MOCK_TELEMETRY;
    }
  }

  async planRoute(request: RouteRequest): Promise<RouteResponse> {
    try {
      // Fetch primary route from Ola Directions
      const olaKey = 'aonWj7pDCUkctVy9uPs4Nk1ljGObWvu3r6LvMaGK';
      let trip_distance_km = 0;
      let trip_duration_mins = 0;
      let polyline = '';

      try {
        const olaRes = await fetch(`https://api.olamaps.io/routing/v1/directions?origin=${request.origin.lat},${request.origin.lng}&destination=${request.destination.lat},${request.destination.lng}&api_key=${olaKey}`);
        const olaJson = await olaRes.json();
        const route = olaJson.routes?.[0];
        if (route) {
          polyline = route.overview_polyline;
          const leg = route.legs?.[0];
          if (leg) {
             trip_distance_km = parseFloat((leg.distance / 1000).toFixed(1));
             trip_duration_mins = Math.round(leg.duration / 60);
          }
        }
      } catch (e) {
        console.warn('Ola Maps directions failed', e);
      }

      // Fallback local calculation if Ola Maps fails
      if (!trip_distance_km) {
        const R = 6371;
        const dLat = ((request.destination.lat - request.origin.lat) * Math.PI) / 180;
        const dLng = ((request.destination.lng - request.origin.lng) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos((request.origin.lat * Math.PI) / 180) *
            Math.cos((request.destination.lat * Math.PI) / 180) *
            Math.sin(dLng / 2) ** 2;
        const distance = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.3; // 1.3x road factor
        trip_distance_km = Math.round(distance);
        trip_duration_mins = Math.round((trip_distance_km / 80) * 60);
      }

      const current_range_km = (request.battery_pct / 100) * request.vehicle_range_km;

      const { data, error } = await insforge.functions.invoke('calculate-charging-stops', {
        body: { trip_distance_km, current_range_km }
      });

      if (error) throw new Error(error.message);

      const prediction = data;
      const needsCharging = prediction.stops_required > 0;
      const chargerWaypoints: ChargerWaypoint[] = [];

      // If charging needed, we should realistically fetch a charger near the suggested stop
      if (needsCharging && prediction.suggested_stop_km) {
        const fraction = prediction.suggested_stop_km / trip_distance_km;
        const midLat = request.origin.lat + fraction * (request.destination.lat - request.origin.lat);
        const midLng = request.origin.lng + fraction * (request.destination.lng - request.origin.lng);

        const chargers = await this.getChargers(midLat, midLng, 50);
        if (chargers.length > 0) {
          chargerWaypoints.push({
            charger: chargers[0],
            arrival_soc: 35,
            charge_to_soc: 80,
            charge_time_minutes: 30, // approx
          });
        }
      }

      const drainPerKm = 100 / request.vehicle_range_km;
      const arrivalSoc = request.battery_pct - (trip_distance_km * drainPerKm);

      return {
        total_distance_km: trip_distance_km,
        total_duration_minutes: trip_duration_mins,
        needs_charging: needsCharging,
        charger_waypoints: chargerWaypoints,
        polyline,
        route_segments: [
          {
            from: request.origin,
            to: request.destination,
            distance_km: trip_distance_km,
            battery_drain_pct: Math.round(trip_distance_km * drainPerKm),
          },
        ],
        estimated_arrival_soc: Math.max(0, Math.round(needsCharging ? 80 - ((trip_distance_km - (prediction.suggested_stop_km || 0)) * drainPerKm) : arrivalSoc)),
      };

    } catch (e) {
      console.warn('API unavailable or Edge Function failed, computing locally:', e);

      // Local fallback: compute route without edge function
      const R = 6371;
      const dLat2 = ((request.destination.lat - request.origin.lat) * Math.PI) / 180;
      const dLng2 = ((request.destination.lng - request.origin.lng) * Math.PI) / 180;
      const a2 =
        Math.sin(dLat2 / 2) ** 2 +
        Math.cos((request.origin.lat * Math.PI) / 180) *
          Math.cos((request.destination.lat * Math.PI) / 180) *
          Math.sin(dLng2 / 2) ** 2;
      const fallbackDist = R * 2 * Math.atan2(Math.sqrt(a2), Math.sqrt(1 - a2)) * 1.3;
      const fbDrainPerKm = 100 / request.vehicle_range_km;
      const fbTotalDrain = fallbackDist * fbDrainPerKm;
      const fbArrivalSoc = request.battery_pct - fbTotalDrain;
      const fbNeedsCharging = fbArrivalSoc < 30;
      const fbChargerWaypoints: ChargerWaypoint[] = [];

      if (fbNeedsCharging) {
        const safeDistance = (request.battery_pct - 35) / fbDrainPerKm;
        const fraction = safeDistance / fallbackDist;
        const midLat = request.origin.lat + fraction * (request.destination.lat - request.origin.lat);
        const midLng = request.origin.lng + fraction * (request.destination.lng - request.origin.lng);
        const nearbyChargers = await this.getChargers(midLat, midLng, 50);
        if (nearbyChargers.length > 0) {
          fbChargerWaypoints.push({
            charger: nearbyChargers[0],
            arrival_soc: 35,
            charge_to_soc: 80,
            charge_time_minutes: Math.round(((80 - 35) / 100) * request.vehicle_range_km * fbDrainPerKm * 60 / nearbyChargers[0].kw_power * 1000 / 3.6),
          });
        }
      }

      return {
        total_distance_km: Math.round(fallbackDist),
        total_duration_minutes: Math.round(fallbackDist / 80 * 60),
        needs_charging: fbNeedsCharging,
        charger_waypoints: fbChargerWaypoints,
        route_segments: [{
          from: request.origin,
          to: request.destination,
          distance_km: Math.round(fallbackDist),
          battery_drain_pct: Math.round(fbTotalDrain),
        }],
        estimated_arrival_soc: Math.max(0, Math.round(fbArrivalSoc)),
      };
    }
  }
}

import { insforge } from './insforge';

// ── Mock Data (works without backend) ──────────────────────

const MOCK_TELEMETRY: TelemetryData = {
  soc: 85,
  range_km: 386,
  efficiency_wh_per_km: 156,
  is_charging: false,
};

export const apiService = new ApiService();
