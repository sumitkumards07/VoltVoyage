// ═══════════════════════════════════════════════════════════
// 🗂️  MOCK DATA — "Zero-API" Hackathon Golden Path
// ═══════════════════════════════════════════════════════════
// Route: Amaravati (AP Capital) → Hyderabad
// Distance: ~275 km via NH65
// All data is hardcoded for a flawless live demo.
// ═══════════════════════════════════════════════════════════

// ── Types ──────────────────────────────────────────────────

export interface MockCharger {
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
  status: 'available' | 'busy' | 'offline';
  amenities: string[];
  distanceFromRouteStart_km: number; // how far along the route
  reviews: MockReview[];
}

export interface MockReview {
  user: string;
  rating: number;
  comment: string;
  date: string;
}

export interface MockTrip {
  origin: { name: string; lat: number; lng: number };
  destination: { name: string; lat: number; lng: number };
  totalDistanceKm: number;
  estimatedDriveMinutes: number;
  polylineCoords: [number, number][]; // [lng, lat] pairs for Mapbox
  chargingStations: MockCharger[];
}

// ── Amaravati → Hyderabad Route Polyline ───────────────────
// ~60 coordinate pairs tracing NH65 through Guntur, Kurnool,
// Mahbubnagar, and into Hyderabad. Perfectly smooth on the map.

const ROUTE_POLYLINE: [number, number][] = [
  // Amaravati / Vijayawada start region
  [80.5150, 16.5150],  // Amaravati
  [80.5210, 16.5280],
  [80.5350, 16.5400],
  [80.5480, 16.5520],
  [80.5600, 16.5650],
  [80.5720, 16.5800],
  [80.5880, 16.5950],
  // Heading northwest toward Guntur
  [80.5500, 16.6200],
  [80.5100, 16.6500],
  [80.4700, 16.6800],
  [80.4350, 16.7050],
  [80.4000, 16.7300],
  // Past Guntur, heading toward Narasaraopet
  [80.3600, 16.7500],
  [80.3100, 16.7700],
  [80.2600, 16.7850],
  [80.2000, 16.8000],
  [80.1400, 16.8100],
  [80.0800, 16.8200],
  // Markapur / Prakasam region
  [80.0200, 16.8300],
  [79.9600, 16.8400],
  [79.9000, 16.8500],
  [79.8400, 16.8600],
  [79.7800, 16.8700],
  // Approaching Kurnool district
  [79.7200, 16.8800],
  [79.6500, 16.8900],
  [79.5800, 16.9000],
  [79.5100, 16.9200],
  [79.4400, 16.9400],
  [79.3700, 16.9600],
  // Kurnool area — charging station zone
  [79.3000, 16.9800],
  [79.2300, 17.0000],
  [79.1600, 17.0200],
  [79.0900, 17.0500],
  // Past Kurnool heading to Mahbubnagar
  [79.0200, 17.0800],
  [78.9600, 17.1100],
  [78.9000, 17.1400],
  [78.8400, 17.1700],
  [78.7800, 17.2000],
  [78.7200, 17.2300],
  // Mahbubnagar region
  [78.6600, 17.2600],
  [78.6000, 17.2900],
  [78.5500, 17.3200],
  [78.5000, 17.3500],
  // Approaching Hyderabad outer ring
  [78.4600, 17.3800],
  [78.4300, 17.4000],
  [78.4100, 17.4200],
  [78.3900, 17.4350],
  [78.3750, 17.4450],
  [78.3600, 17.4550],
  [78.3500, 17.4620],
  [78.3400, 17.4680],
  // Hyderabad city entry
  [78.3350, 17.4720],
  [78.3300, 17.4760],
  [78.3250, 17.4800],
  [78.4860, 17.3850],  // Hyderabad central — HITEC City area
];

// ── Charging Stations ──────────────────────────────────────
// 4 realistic stations. Stations 1 & 2 are near the ~100km mark.
// Stations 3 & 4 are near the ~180-200km mark so the app "chooses".

const CHARGING_STATIONS: MockCharger[] = [
  {
    id: 'cs-001',
    name: 'Tata Power EZ Charge - Highway Plaza',
    lat: 16.8200,
    lng: 80.0800,
    kw_power: 60,
    connector_type: 'CCS2',
    available_stalls: 3,
    total_stalls: 4,
    rating: 4.5,
    price_per_kwh: 14,
    status: 'available',
    amenities: ['Restroom', 'Café', 'WiFi', 'Parking'],
    distanceFromRouteStart_km: 95,
    reviews: [
      {
        user: 'Arjun M.',
        rating: 5,
        comment: 'Fastest charger on NH65! My Nexon charged 20-80% in 40 mins. Clean restrooms too.',
        date: '2026-02-28',
      },
      {
        user: 'Priya S.',
        rating: 4,
        comment: 'Good speed, the café chai is decent. Gets crowded on weekends.',
        date: '2026-03-01',
      },
      {
        user: 'Rahul K.',
        rating: 5,
        comment: 'Reliable and well-maintained. Highway Plaza has good food options nearby.',
        date: '2026-03-05',
      },
    ],
  },
  {
    id: 'cs-002',
    name: 'EESL ChargeGrid - Narasaraopet Junction',
    lat: 16.7700,
    lng: 80.3100,
    kw_power: 30,
    connector_type: 'Type 2',
    available_stalls: 2,
    total_stalls: 3,
    rating: 3.8,
    price_per_kwh: 12,
    status: 'available',
    amenities: ['Restroom', 'Parking'],
    distanceFromRouteStart_km: 110,
    reviews: [
      {
        user: 'Venkat R.',
        rating: 4,
        comment: 'Decent backup option. Slower than Tata Power but always available.',
        date: '2026-02-20',
      },
      {
        user: 'Sneha P.',
        rating: 3,
        comment: 'Works fine, but no food nearby. Bring your own snacks!',
        date: '2026-03-02',
      },
    ],
  },
  {
    id: 'cs-003',
    name: 'Ather Grid Fast Charge - Kurnool Bypass',
    lat: 17.0200,
    lng: 79.1600,
    kw_power: 50,
    connector_type: 'CCS2',
    available_stalls: 2,
    total_stalls: 3,
    rating: 4.7,
    price_per_kwh: 15,
    status: 'available',
    amenities: ['Restroom', 'Restaurant', 'WiFi', 'Kids Play Area'],
    distanceFromRouteStart_km: 185,
    reviews: [
      {
        user: 'Aditya G.',
        rating: 5,
        comment: 'Best station on this stretch! The restaurant serves amazing biryani while you charge.',
        date: '2026-03-06',
      },
      {
        user: 'Meera L.',
        rating: 5,
        comment: 'Super reliable. Kids play area was a lifesaver on our family road trip.',
        date: '2026-03-08',
      },
      {
        user: 'Kiran D.',
        rating: 4,
        comment: 'Fast charging but slightly pricey. Worth it for the amenities though.',
        date: '2026-03-09',
      },
    ],
  },
  {
    id: 'cs-004',
    name: 'Statiq PowerStation - Mahbubnagar Hub',
    lat: 17.1400,
    lng: 78.9000,
    kw_power: 45,
    connector_type: 'CCS2',
    available_stalls: 4,
    total_stalls: 6,
    rating: 4.3,
    price_per_kwh: 13,
    status: 'available',
    amenities: ['Restroom', 'Café', 'Parking', 'EV Accessories Shop'],
    distanceFromRouteStart_km: 200,
    reviews: [
      {
        user: 'Deepak J.',
        rating: 4,
        comment: 'Plenty of stalls, never had to wait. The EV accessories shop is a nice touch.',
        date: '2026-03-03',
      },
      {
        user: 'Ananya S.',
        rating: 5,
        comment: 'Perfect pit stop before Hyderabad. Charged from 25% to 80% in under 45 mins.',
        date: '2026-03-07',
      },
    ],
  },
];

// ── Complete Mock Trip Object ──────────────────────────────

export const MOCK_TRIP: MockTrip = {
  origin: {
    name: 'Amaravati',
    lat: 16.5150,
    lng: 80.5150,
  },
  destination: {
    name: 'Hyderabad',
    lat: 17.3850,
    lng: 78.4860,
  },
  totalDistanceKm: 275,
  estimatedDriveMinutes: 240, // ~4 hours at highway speed
  polylineCoords: ROUTE_POLYLINE,
  chargingStations: CHARGING_STATIONS,
};

// ── Helper: Find nearest station to a distance along route ─

export function findNearestStation(
  currentDistanceKm: number
): MockCharger | null {
  // Find stations that are ahead of the current position (within 50km)
  const upcoming = MOCK_TRIP.chargingStations.filter(
    (s) => s.distanceFromRouteStart_km >= currentDistanceKm &&
           s.distanceFromRouteStart_km <= currentDistanceKm + 50
  );

  if (upcoming.length === 0) {
    // Fallback: find the closest station overall
    const sorted = [...MOCK_TRIP.chargingStations].sort(
      (a, b) =>
        Math.abs(a.distanceFromRouteStart_km - currentDistanceKm) -
        Math.abs(b.distanceFromRouteStart_km - currentDistanceKm)
    );
    return sorted[0] || null;
  }

  // Return the highest-rated upcoming station (smart choice)
  return upcoming.sort((a, b) => b.rating - a.rating)[0];
}

// ── Helper: Get coordinate index for a given distance ──────

export function getCoordIndexForDistance(distanceTravelledKm: number): number {
  const totalCoords = MOCK_TRIP.polylineCoords.length;
  const fraction = Math.min(distanceTravelledKm / MOCK_TRIP.totalDistanceKm, 1);
  return Math.min(Math.floor(fraction * (totalCoords - 1)), totalCoords - 1);
}
