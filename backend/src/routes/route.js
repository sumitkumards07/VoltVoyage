const express = require('express');
const mockChargers = require('../data/mockChargers');

const router = express.Router();

/**
 * Haversine distance between two points in km
 */
function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Find the closest charger to a given coordinate, preferring fast chargers
 */
function findClosestCharger(lat, lng, minKw = 50) {
  let best = null;
  let bestDist = Infinity;

  for (const charger of mockChargers) {
    if (charger.available_stalls === 0) continue;
    if (charger.kw_power < minKw) continue;

    const dist = haversineDistance(lat, lng, charger.lat, charger.lng);
    if (dist < bestDist) {
      bestDist = dist;
      best = { ...charger, distance_km: Math.round(dist * 10) / 10 };
    }
  }

  return best;
}

/**
 * POST /api/route
 * Body: { origin: {lat, lng}, destination: {lat, lng}, battery_pct, vehicle_range_km }
 *
 * Core Algorithm:
 * 1. Calculate total route distance (Haversine × road factor)
 * 2. Calculate battery drain based on vehicle range
 * 3. If arrival SOC < 30%, find waypoint where SOC hits 35%
 * 4. Search for nearest fast charger within 15km of that waypoint
 * 5. Calculate charging time and return updated route
 */
router.post('/', (req, res) => {
  const { origin, destination, battery_pct, vehicle_range_km } = req.body;

  if (!origin || !destination || battery_pct === undefined || !vehicle_range_km) {
    return res.status(400).json({
      error: 'Required: origin {lat,lng}, destination {lat,lng}, battery_pct, vehicle_range_km',
    });
  }

  // 1. Calculate distance (Haversine × 1.3 road factor)
  const straightLine = haversineDistance(
    origin.lat, origin.lng,
    destination.lat, destination.lng
  );
  const totalDistance = Math.round(straightLine * 1.3); // road factor

  // 2. Calculate battery drain
  const drainPerKm = 100 / vehicle_range_km;
  const totalDrain = totalDistance * drainPerKm;
  const arrivalSoc = battery_pct - totalDrain;

  const needsCharging = arrivalSoc < 30;
  const chargerWaypoints = [];
  let totalChargingTime = 0;

  if (needsCharging) {
    // 3. Find where SOC hits 35% (giving 5% buffer before panic zone)
    const safeDistance = (battery_pct - 35) / drainPerKm;
    const fraction = safeDistance / totalDistance;

    // Interpolate coordinates
    const waypointLat = origin.lat + fraction * (destination.lat - origin.lat);
    const waypointLng = origin.lng + fraction * (destination.lng - origin.lng);

    // 4. Find nearest fast charger (>= 50kW) to that waypoint
    const charger = findClosestCharger(waypointLat, waypointLng, 50);

    if (charger) {
      // 5. Calculate charging time
      // Charge from 35% to 80% (optimal fast charging range)
      const chargeAmount = 80 - 35; // 45%
      const batteryCapacity = vehicle_range_km * drainPerKm; // Wh capacity approximation
      const kwhToCharge = (chargeAmount / 100) * (batteryCapacity * 0.156); // ~15.6 kWh per 100%
      const chargeTimeMinutes = Math.round((kwhToCharge / charger.kw_power) * 60);

      totalChargingTime = chargeTimeMinutes;

      chargerWaypoints.push({
        charger,
        arrival_soc: 35,
        charge_to_soc: 80,
        charge_time_minutes: Math.max(chargeTimeMinutes, 15), // min 15 min
      });
    }
  }

  // Calculate time
  const driveDuration = Math.round((totalDistance / 80) * 60); // ~80 km/h average
  const totalDuration = driveDuration + totalChargingTime;

  // Build route segments
  const segments = [];

  if (chargerWaypoints.length > 0) {
    const wp = chargerWaypoints[0];
    const dist1 = haversineDistance(
      origin.lat, origin.lng,
      wp.charger.lat, wp.charger.lng
    ) * 1.3;
    const dist2 = haversineDistance(
      wp.charger.lat, wp.charger.lng,
      destination.lat, destination.lng
    ) * 1.3;

    segments.push({
      from: origin,
      to: { lat: wp.charger.lat, lng: wp.charger.lng },
      distance_km: Math.round(dist1),
      battery_drain_pct: Math.round(dist1 * drainPerKm),
    });
    segments.push({
      from: { lat: wp.charger.lat, lng: wp.charger.lng },
      to: destination,
      distance_km: Math.round(dist2),
      battery_drain_pct: Math.round(dist2 * drainPerKm),
    });
  } else {
    segments.push({
      from: origin,
      to: destination,
      distance_km: totalDistance,
      battery_drain_pct: Math.round(totalDrain),
    });
  }

  // Final arrival SOC (after charging if applicable)
  let finalSoc = battery_pct - totalDrain;
  if (chargerWaypoints.length > 0) {
    // Battery at charger: 35%, charge to 80%, then drain for remaining distance
    const seg2Drain = segments[1].battery_drain_pct;
    finalSoc = 80 - seg2Drain;
  }

  res.json({
    total_distance_km: totalDistance,
    total_duration_minutes: totalDuration,
    drive_duration_minutes: driveDuration,
    charging_duration_minutes: totalChargingTime,
    needs_charging: needsCharging,
    charger_waypoints: chargerWaypoints,
    route_segments: segments,
    estimated_arrival_soc: Math.max(0, Math.round(finalSoc)),
  });
});

module.exports = router;
