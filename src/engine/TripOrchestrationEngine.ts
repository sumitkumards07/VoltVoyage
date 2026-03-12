// ═══════════════════════════════════════════════════════════════════════════
// TripOrchestrationEngine.ts
// ─────────────────────────────────────────────────────────────────────────
// The "brain" of ElectroGo. Simulates a real EV trip using a state-machine
// loop that advances km-by-km, draining battery, advancing the clock,
// and intelligently injecting charging/meal/eco waypoints.
//
// Implements 4 Senior-Engineer edge cases:
//   1. 30% Panic Buffer — triggers charger search at 30% projected SOC
//   2. Meal Heuristic — syncs stops with breakfast/lunch/dinner windows
//   3. Community Trust Override — skips broken chargers (low health_score)
//   4. Eco-Driving Gamification — awards points for regen braking segments
// ═══════════════════════════════════════════════════════════════════════════

import { getBreakActivity, generateSyncMessage, BreakActivity } from './MealHeuristicEngine';
import { TripData, TripLeg } from '../store/tripStore';

// ── Charging Preferences ─────────────────────────────────────────────────
export interface UserChargingPreferences {
  prioritizeHighSpeed: boolean;
  avoidBusyHubs: boolean;
  stationSocBoundary: number;
  destinationSocBoundary: number;
  preferredNetworks: string[];
  selectedPlugs: string[];
}

// ── Vehicle Profile ──────────────────────────────────────────────────────
export interface VehicleProfile {
  name: string;
  batteryCapacityKwh: number;       // 40.5 for Nexon EV Max
  practicalHighwayRangeKm: number;  // 300 km
  efficiencyKwhPerKm: number;       // 0.135
  startingSoc: number;              // 100
}

export const NEXON_EV_MAX: VehicleProfile = {
  name: 'Tata Nexon EV Max',
  batteryCapacityKwh: 40.5,
  practicalHighwayRangeKm: 300,
  efficiencyKwhPerKm: 0.135,
  startingSoc: 100,
};

// ── Charger Station (with community trust score) ─────────────────────────
export interface ChargingStation {
  id: string;
  name: string;
  km: number;                // Distance from origin along route
  kw_power: number;          // Charger speed (50kW, 30kW, etc.)
  connector: string;         // CCS2, Type2
  rating: number;            // 1-5 stars
  health_score: number;      // Community trust: 0-5, below 3 = unreliable
  amenity?: string;          // "Highway Dhaba", "Cafe Coffee Day", etc.
  city: string;              // Nearest city
  lat: number;
  lng: number;
}

// ── Pre-defined charger database along Delhi → Darbhanga corridor ────────
// This is the "Golden Path" — real-world charger positions along NH roads
export const DELHI_DARBHANGA_CHARGERS: ChargingStation[] = [
  {
    id: 'ch-mathura', name: 'Statiq EV Hub - Mathura',
    km: 180, kw_power: 50, connector: 'CCS2', rating: 4.3, health_score: 4.5,
    amenity: 'Café Coffee Day', city: 'Mathura',
    lat: 27.4924, lng: 77.6737,
  },
  {
    id: 'ch-agra', name: 'Tata Power Supercharger - Agra',
    km: 230, kw_power: 50, connector: 'CCS2', rating: 4.6, health_score: 4.8,
    amenity: 'McDonald\'s Drive-In', city: 'Agra',
    lat: 27.1767, lng: 78.0081,
  },
  {
    id: 'ch-etawah', name: 'EESL Fast Charger - Etawah',
    km: 350, kw_power: 30, connector: 'CCS2', rating: 3.8, health_score: 4.0,
    amenity: 'Highway Dhaba (Shiv Bhojnalaya)', city: 'Etawah',
    lat: 26.7856, lng: 79.0159,
  },
  {
    id: 'ch-kanpur', name: 'Zeon Rapid Charger - Kanpur',
    km: 440, kw_power: 50, connector: 'CCS2', rating: 4.2, health_score: 4.3,
    amenity: 'Haldiram\'s Express', city: 'Kanpur',
    lat: 26.4499, lng: 80.3319,
  },
  {
    id: 'ch-lucknow', name: 'Statiq HyperCharger - Lucknow',
    km: 530, kw_power: 60, connector: 'CCS2', rating: 4.7, health_score: 4.9,
    amenity: 'Barbeque Nation (Highway)', city: 'Lucknow',
    lat: 26.8467, lng: 80.9462,
  },
  {
    id: 'ch-ayodhya', name: 'ChargeZone Point - Ayodhya',
    km: 650, kw_power: 50, connector: 'CCS2', rating: 4.1, health_score: 4.4,
    amenity: 'Ram Sewa Dhaba', city: 'Ayodhya',
    lat: 26.7922, lng: 82.1998,
  },
  // ── THE BROKEN CHARGER (Community Override showcase) ──
  {
    id: 'ch-gorakhpur-broken', name: 'GreenCharge Point - Gorakhpur',
    km: 780, kw_power: 50, connector: 'CCS2', rating: 2.8, health_score: 2.1,
    amenity: 'None', city: 'Gorakhpur',
    lat: 26.7606, lng: 83.3732,
  },
  // ── THE RELIABLE REPLACEMENT (15km further) ──
  {
    id: 'ch-gorakhpur-reliable', name: 'Zeon Verified Station - Gorakhpur',
    km: 795, kw_power: 50, connector: 'CCS2', rating: 4.5, health_score: 4.7,
    amenity: 'Gorakhpur Food Court', city: 'Gorakhpur',
    lat: 26.7606, lng: 83.4200,
  },
  {
    id: 'ch-motihari', name: 'Statiq 50kW - Motihari',
    km: 920, kw_power: 50, connector: 'CCS2', rating: 4.0, health_score: 4.2,
    amenity: 'Motihari Vaishno Dhaba', city: 'Motihari',
    lat: 26.6488, lng: 84.9158,
  },
  {
    id: 'ch-muzaffarpur', name: 'Tata Power EV - Muzaffarpur',
    km: 1020, kw_power: 50, connector: 'CCS2', rating: 4.1, health_score: 4.3,
    amenity: 'Muzaffarpur Litchi Garden Café', city: 'Muzaffarpur',
    lat: 26.1209, lng: 85.3647,
  },
  {
    id: 'ch-samastipur', name: 'ChargeZone Fast - Samastipur',
    km: 1100, kw_power: 50, connector: 'CCS2', rating: 3.9, health_score: 4.0,
    amenity: 'NH Dhaba Samastipur', city: 'Samastipur',
    lat: 25.8631, lng: 85.7831,
  },
];

// ── Pre-defined charger database along Vijayawada → Bhopal corridor ──────
// ~1000 km via NH44 (Vijayawada → Hyderabad → Nagpur → Bhopal)
export const VIJAYAWADA_BHOPAL_CHARGERS: ChargingStation[] = [
  {
    id: 'vb-guntur', name: 'Tata Power EV - Guntur',
    km: 40, kw_power: 50, connector: 'CCS2', rating: 4.2, health_score: 4.4,
    amenity: 'Café Coffee Day', city: 'Guntur',
    lat: 16.3067, lng: 80.4365,
  },
  {
    id: 'vb-hyderabad', name: 'Statiq HyperCharger - Hyderabad',
    km: 275, kw_power: 60, connector: 'CCS2', rating: 4.8, health_score: 4.9,
    amenity: 'Paradise Biryani Drive-In', city: 'Hyderabad',
    lat: 17.3850, lng: 78.4867,
  },
  {
    id: 'vb-zaheerabad', name: 'ChargeZone Fast - Zaheerabad',
    km: 390, kw_power: 50, connector: 'CCS2', rating: 4.0, health_score: 4.2,
    amenity: 'Highway Dhaba', city: 'Zaheerabad',
    lat: 17.6815, lng: 77.6015,
  },
  {
    id: 'vb-nirmal', name: 'EESL Fast Charger - Nirmal',
    km: 500, kw_power: 30, connector: 'CCS2', rating: 3.7, health_score: 4.0,
    amenity: 'Nirmal Highway Dhaba', city: 'Nirmal',
    lat: 19.0933, lng: 78.3444,
  },
  // ── BROKEN CHARGER (Community Override showcase) ──
  {
    id: 'vb-adilabad-broken', name: 'GreenCharge - Adilabad',
    km: 560, kw_power: 50, connector: 'CCS2', rating: 2.5, health_score: 1.8,
    amenity: 'None', city: 'Adilabad',
    lat: 19.6640, lng: 78.5320,
  },
  {
    id: 'vb-nagpur', name: 'Tata Power Supercharger - Nagpur',
    km: 660, kw_power: 60, connector: 'CCS2', rating: 4.7, health_score: 4.8,
    amenity: 'Haldiram\'s Express', city: 'Nagpur',
    lat: 21.1458, lng: 79.0882,
  },
  {
    id: 'vb-betul', name: 'Zeon Rapid Charger - Betul',
    km: 810, kw_power: 50, connector: 'CCS2', rating: 4.1, health_score: 4.3,
    amenity: 'Betul Veg Bhojnalaya', city: 'Betul',
    lat: 21.9100, lng: 77.9000,
  },
  {
    id: 'vb-hoshangabad', name: 'Statiq 50kW - Hoshangabad',
    km: 920, kw_power: 50, connector: 'CCS2', rating: 4.3, health_score: 4.5,
    amenity: 'Narmada View Café', city: 'Hoshangabad',
    lat: 22.7467, lng: 77.7332,
  },
];

// ── Default charger list (all corridors combined) ──
const ALL_CHARGERS: ChargingStation[] = [
  ...DELHI_DARBHANGA_CHARGERS,
  ...VIJAYAWADA_BHOPAL_CHARGERS,
];

// ── Core Constants ───────────────────────────────────────────────────────
// ── Default Constraints (Fallback) ───────────────────────────────────────
const DEFAULT_PANIC_BUFFER_PCT = 30;      // Trigger charger search at this SOC
const DEFAULT_MIN_ARRIVAL_SOC = 20;       // Never arrive below this
const THERMAL_THROTTLE = 0.90;    // 10% charger efficiency loss at high SoC
const AVG_HIGHWAY_SPEED_KMPH = 80;
const ECO_THRESHOLD_KM = 50;     // Final stretch eco-driving segment

// ── Helper: format time ──────────────────────────────────────────────────
function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function formatDuration(totalMins: number): string {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (!h) return `${m}m`;
  if (!m) return `${h}h`;
  return `${h}h ${m}m`;
}

// ═══════════════════════════════════════════════════════════════════════════
// calculateRequiredChargeTime()
// ─────────────────────────────────────────────────────────────────────────
// Charge-to-Target math: calculates exactly how many minutes the car
// needs to sit on a charger to safely reach the NEXT waypoint.
// ═══════════════════════════════════════════════════════════════════════════
function calculateRequiredChargeTime(params: {
  currentSoc: number;
  distanceToNextStopKm: number;
  vehicle: VehicleProfile;
  chargerKw: number;
  minArrivalSoc: number;
}): { targetDepartureSoc: number; chargeDurationMins: number; kwhRequired: number } {
  const { currentSoc, distanceToNextStopKm, vehicle, chargerKw, minArrivalSoc } = params;

  // Energy required to drive to next stop + user-defined safety buffer
  const kwhToNext = distanceToNextStopKm * vehicle.efficiencyKwhPerKm;
  const kwhWithBuffer = kwhToNext * (1 + minArrivalSoc / 100);
  const socRequired = (kwhWithBuffer / vehicle.batteryCapacityKwh) * 100;
  const targetSoc = Math.min(Math.ceil(currentSoc + socRequired), 100); // charge to FULL — maximize range, minimize stops

  // kWh to add
  const kwhToAdd = ((targetSoc - currentSoc) / 100) * vehicle.batteryCapacityKwh;

  // Time on charger (accounting for thermal throttling)
  const effectiveKw = chargerKw * THERMAL_THROTTLE;
  const chargeHours = kwhToAdd / effectiveKw;
  const chargeMins = Math.max(Math.ceil(chargeHours * 60), 10);

  return { targetDepartureSoc: targetSoc, chargeDurationMins: chargeMins, kwhRequired: kwhToAdd };
}

// ═══════════════════════════════════════════════════════════════════════════
// generateSmartItinerary()
// ─────────────────────────────────────────────────────────────────────────
// THE MAIN STATE MACHINE. Simulates the car moving km-by-km, draining
// battery, advancing the clock, and injecting intelligent waypoints.
// ═══════════════════════════════════════════════════════════════════════════
export function generateSmartItinerary(params: {
  origin: string;
  destination: string;
  totalDistanceKm: number;
  vehicle: VehicleProfile;
  departureTime: Date;
  chargers?: ChargingStation[];
  preferences?: UserChargingPreferences;
}): TripData & { engineLog: string[]; ecoPoints: number } {
  const { origin, destination, totalDistanceKm, vehicle, departureTime, chargers, preferences } = params;
  
  // Dynamic settings from user preferences
  const stationBuffer = preferences?.stationSocBoundary ?? DEFAULT_MIN_ARRIVAL_SOC;
  const destinationBuffer = preferences?.destinationSocBoundary ?? DEFAULT_MIN_ARRIVAL_SOC;
  const panicBuffer = stationBuffer + 10; // Trigger search 10% above the arrival limit

  const ROUTE_CHARGERS = chargers || ALL_CHARGERS;

  const legs: TripLeg[] = [];
  const engineLog: string[] = [];

  let kmTravelled = 0;
  let currentSoc = vehicle.startingSoc;
  let clock = new Date(departureTime.getTime());
  let legIndex = 0;
  let totalChargingMins = 0;
  let ecoPoints = 0;
  let usedChargerIds = new Set<string>();
  let usedMealTypes = new Set<string>(); // Track used meals — each type appears only ONCE

  engineLog.push(`[ENGINE] Starting trip: ${origin} → ${destination} | ${totalDistanceKm} km`);
  engineLog.push(`[ENGINE] Vehicle: ${vehicle.name} | Battery: ${vehicle.batteryCapacityKwh} kWh | Range: ${vehicle.practicalHighwayRangeKm} km`);
  engineLog.push(`[ENGINE] Departure: ${formatTime(clock)} | SOC: ${currentSoc}%`);

  // ── Drain rate: % per km ──
  const drainPerKm = 100 / vehicle.practicalHighwayRangeKm;

  while (kmTravelled < totalDistanceKm) {
    // ── Step 1: Find the best next charging stop ──
    // Only consider chargers AHEAD of current position
    const eligibleChargers = ROUTE_CHARGERS.filter(
      (c) => c.km > kmTravelled && !usedChargerIds.has(c.id)
    );

    // ── Check: Can we reach the destination without stopping? ──
    const remainingKm = totalDistanceKm - kmTravelled;
    const projectedArrivalSoc = currentSoc - remainingKm * drainPerKm;

    if (projectedArrivalSoc >= destinationBuffer && remainingKm <= ECO_THRESHOLD_KM + 100) {
      // ── ECO DRIVING SEGMENT (Final Stretch) ──
      const ecoStartKm = Math.max(0, remainingKm - ECO_THRESHOLD_KM);
      const normalDriveKm = remainingKm - ECO_THRESHOLD_KM;

      if (normalDriveKm > 5) {
        const driveMins = Math.round((normalDriveKm / AVG_HIGHWAY_SPEED_KMPH) * 60);
        const driveStartTime = formatTime(clock);
        clock = new Date(clock.getTime() + driveMins * 60000);
        const driveEndTime = formatTime(clock);
        const socAfter = currentSoc - normalDriveKm * drainPerKm;

        legs.push({
          id: `drive-${++legIndex}`,
          type: 'drive',
          startTime: driveStartTime,
          endTime: driveEndTime,
          durationMins: driveMins,
          title: `Drive towards ${destination}`,
          description: `Cruising on the highway. Battery draining normally.`,
          distanceKm: Math.round(normalDriveKm),
          batteryStart: Math.round(currentSoc),
          batteryEnd: Math.round(socAfter),
        });
        currentSoc = socAfter;
        kmTravelled += normalDriveKm;
      }

      // ── Eco stretch ──
      const ecoKm = Math.min(ECO_THRESHOLD_KM, totalDistanceKm - kmTravelled);
      const ecoDriveTime = Math.round((ecoKm / 60) * 60); // Slower 60 kmph eco driving
      const ecoStartTime = formatTime(clock);
      clock = new Date(clock.getTime() + ecoDriveTime * 60000);
      const ecoEndTime = formatTime(clock);
      // Eco mode uses 15% less energy via regen braking
      const ecoDrain = ecoKm * drainPerKm * 0.85;
      const kwhSaved = ecoKm * vehicle.efficiencyKwhPerKm * 0.15;
      ecoPoints += 15;

      legs.push({
        id: `drive-eco-${++legIndex}`,
        type: 'drive',
        startTime: ecoStartTime,
        endTime: ecoEndTime,
        durationMins: ecoDriveTime,
        title: `🌿 Eco Drive to ${destination}`,
        description: `Eco-driving mode activated! Regenerative braking recovered ${kwhSaved.toFixed(1)} kWh. Earned 15 points for Eco-Driving! 🏆`,
        distanceKm: Math.round(ecoKm),
        batteryStart: Math.round(currentSoc),
        batteryEnd: Math.max(Math.round(currentSoc - ecoDrain), 0),
      });

      engineLog.push(`[ECO] Final ${ecoKm} km in eco mode. Saved ${kwhSaved.toFixed(1)} kWh. +15 eco points.`);
      kmTravelled = totalDistanceKm;
      currentSoc = Math.max(currentSoc - ecoDrain, 0);
      break;
    }

    // ── Can we make it to the destination safely without any more stops? ──
    if (projectedArrivalSoc >= destinationBuffer) {
      const driveMins = Math.round((remainingKm / AVG_HIGHWAY_SPEED_KMPH) * 60);
      const driveStartTime = formatTime(clock);
      clock = new Date(clock.getTime() + driveMins * 60000);

      legs.push({
        id: `drive-final-${++legIndex}`,
        type: 'drive',
        startTime: driveStartTime,
        endTime: formatTime(clock),
        durationMins: driveMins,
        title: `Final drive to ${destination}`,
        description: `Arriving with ${Math.round(projectedArrivalSoc)}% battery. No more charging needed!`,
        distanceKm: Math.round(remainingKm),
        batteryStart: Math.round(currentSoc),
        batteryEnd: Math.round(projectedArrivalSoc),
      });

      kmTravelled = totalDistanceKm;
      currentSoc = projectedArrivalSoc;
      engineLog.push(`[ENGINE] Final leg: ${Math.round(remainingKm)} km → arrival SOC ${Math.round(projectedArrivalSoc)}%`);
      break;
    }

    // ── Find the best charger to stop at ──
    // Project SOC at each eligible charger, pick the last one we can safely reach (SOC > PANIC_BUFFER)
    let bestCharger: ChargingStation | null = null;

    for (const charger of eligibleChargers) {
      const distToCharger = charger.km - kmTravelled;
      const socAtCharger = currentSoc - distToCharger * drainPerKm;

      if (socAtCharger < stationBuffer) break; // Can't reach this one

      // ── COMMUNITY TRUST CHECK ──
      if (charger.health_score < 3.0) {
        engineLog.push(`[COMMUNITY] ⚠️ Skipping ${charger.name} — health_score ${charger.health_score} (community reports: broken/unreliable)`);
        continue;
      }

      if (socAtCharger >= panicBuffer - 5) {
        bestCharger = charger;
      }
    }

    if (!bestCharger) {
      // Emergency: grab the very next reachable charger regardless
      bestCharger = eligibleChargers.find((c) => {
        const dist = c.km - kmTravelled;
        return currentSoc - dist * drainPerKm >= 10 && c.health_score >= 3.0;
      }) || null;
    }

    if (!bestCharger) {
      // No chargers reachable — drive remaining and arrive low
      engineLog.push(`[ENGINE] WARNING: No reachable chargers. Driving remaining ${Math.round(remainingKm)} km.`);
      const driveMins = Math.round((remainingKm / AVG_HIGHWAY_SPEED_KMPH) * 60);
      const driveStartTime = formatTime(clock);
      clock = new Date(clock.getTime() + driveMins * 60000);

      legs.push({
        id: `drive-emergency-${++legIndex}`,
        type: 'drive',
        startTime: driveStartTime,
        endTime: formatTime(clock),
        durationMins: driveMins,
        title: `Drive to ${destination}`,
        description: `⚠️ Low battery warning. Estimated arrival SOC: ${Math.max(Math.round(projectedArrivalSoc), 0)}%`,
        distanceKm: Math.round(remainingKm),
        batteryStart: Math.round(currentSoc),
        batteryEnd: Math.max(Math.round(projectedArrivalSoc), 0),
      });
      kmTravelled = totalDistanceKm;
      break;
    }

    // ── Drive to the selected charger ──
    const driveDistKm = bestCharger.km - kmTravelled;
    const driveMins = Math.round((driveDistKm / AVG_HIGHWAY_SPEED_KMPH) * 60);
    const driveStartTime = formatTime(clock);
    clock = new Date(clock.getTime() + driveMins * 60000);
    const driveEndTime = formatTime(clock);
    const socAtArrival = currentSoc - driveDistKm * drainPerKm;

    legs.push({
      id: `drive-${++legIndex}`,
      type: 'drive',
      startTime: driveStartTime,
      endTime: driveEndTime,
      durationMins: driveMins,
      title: `Drive to ${bestCharger.city}`,
      description: `${Math.round(driveDistKm)} km on the highway. Battery will reach ${Math.round(socAtArrival)}% at arrival.`,
      distanceKm: Math.round(driveDistKm),
      batteryStart: Math.round(currentSoc),
      batteryEnd: Math.round(socAtArrival),
    });

    currentSoc = socAtArrival;
    kmTravelled = bestCharger.km;

    // ── Calculate charging needs ──
    const nextChargers = ROUTE_CHARGERS.filter(
      (c) => c.km > bestCharger!.km && !usedChargerIds.has(c.id) && c.health_score >= 3.0
    );

    const distToNextChargerOrDest = (() => {
      if (nextChargers.length > 0) return nextChargers[0].km - bestCharger!.km;
      return totalDistanceKm - bestCharger!.km;
    })();

    const chargeCalc = calculateRequiredChargeTime({
      currentSoc,
      distanceToNextStopKm: distToNextChargerOrDest,
      vehicle,
      chargerKw: bestCharger.kw_power,
      minArrivalSoc: nextChargers.length > 0 ? stationBuffer : destinationBuffer,
    });

    // ── Meal Heuristic: What activity fits this time of day? ──
    const mealActivity = getBreakActivity(clock);
    
    // ── Dedup: each meal type appears only ONCE per trip ──
    const isMealUsed = usedMealTypes.has(mealActivity.activityType);
    const effectiveActivity = isMealUsed
      ? { activityType: 'Quick Charge', suggestedDurationMins: 15, poiSearchTag: 'ev charging', icon: 'ev-station' }
      : mealActivity;
    
    if (!isMealUsed) usedMealTypes.add(mealActivity.activityType);

    const syncResult = generateSyncMessage(
      chargeCalc.chargeDurationMins,
      effectiveActivity.suggestedDurationMins,
      effectiveActivity.activityType,
      distToNextChargerOrDest < totalDistanceKm - bestCharger.km ? 'next stop' : destination
    );

    // Actual stop duration = max(charge time, break time)
    const actualStopMins = Math.max(chargeCalc.chargeDurationMins, effectiveActivity.suggestedDurationMins);
    totalChargingMins += actualStopMins;

    const chargeStartTime = formatTime(clock);
    clock = new Date(clock.getTime() + actualStopMins * 60000);
    const chargeEndTime = formatTime(clock);

    engineLog.push(`[STOP] ${bestCharger.name} @ ${bestCharger.city}`);
    engineLog.push(`  → Arrived: ${Math.round(socAtArrival)}% | Charging to: ${chargeCalc.targetDepartureSoc}%`);
    engineLog.push(`  → Charge time: ${chargeCalc.chargeDurationMins}m | ${effectiveActivity.activityType}: ${effectiveActivity.suggestedDurationMins}m`);
    engineLog.push(`  → Sync: ${syncResult.status} — ${syncResult.message}`);
    if (isMealUsed) engineLog.push(`  → [DEDUP] ${mealActivity.activityType} already served — Quick Charge only`);

    // ── Create the stop leg (combined charge + meal) ──
    legs.push({
      id: `stop-${++legIndex}`,
      type: effectiveActivity.suggestedDurationMins >= 30 ? 'meal' : 'charging',
      startTime: chargeStartTime,
      endTime: chargeEndTime,
      durationMins: actualStopMins,
      title: `${effectiveActivity.activityType} & Charge at ${bestCharger.city}`,
      description: syncResult.message,
      stationName: bestCharger.name,
      stationRating: parseFloat(bestCharger.rating.toFixed(1)),
      chargerSpeedKw: bestCharger.kw_power,
      amenityName: bestCharger.amenity !== 'None' ? bestCharger.amenity : undefined,
    });

    currentSoc = chargeCalc.targetDepartureSoc;
    usedChargerIds.add(bestCharger.id);
  }

  // ── Calculate totals ──
  const totalDriveMins = legs
    .filter((l) => l.type === 'drive')
    .reduce((sum, l) => sum + l.durationMins, 0);

  return {
    origin,
    destination,
    totalTime: formatDuration(totalDriveMins + totalChargingMins),
    totalChargingTime: totalChargingMins > 0 ? formatDuration(totalChargingMins) : 'No charging needed',
    legs,
    engineLog,
    ecoPoints,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// Pre-built Demo: Delhi → Darbhanga
// ═══════════════════════════════════════════════════════════════════════════
export function generateDelhiDarbhangaDemo(departureHour: number = 6): TripData & { engineLog: string[]; ecoPoints: number } {
  const departure = new Date();
  departure.setHours(departureHour, 0, 0, 0);

  return generateSmartItinerary({
    origin: 'Delhi',
    destination: 'Darbhanga',
    totalDistanceKm: 1050,
    vehicle: NEXON_EV_MAX,
    departureTime: departure,
  });
}
