const express = require('express');
const router = express.Router();

/**
 * Mock EV telemetry data
 * Simulates a vehicle's battery draining over time
 */
let telemetryState = {
  soc: 85,            // State of Charge (%)
  range_km: 386,       // Estimated range in km
  efficiency_wh_per_km: 156,
  is_charging: false,
  speed_kmh: 0,
  odometer_km: 24567,
  last_updated: Date.now(),
};

/**
 * GET /api/telemetry
 * Returns current vehicle state. Each call simulates ~1 km of driving.
 */
router.get('/', (req, res) => {
  // Simulate battery drain (1km per request)
  if (!telemetryState.is_charging && telemetryState.soc > 0) {
    const drain = 100 / 400; // 0.25% per km for a 400km range EV
    telemetryState.soc = Math.max(0, Math.round((telemetryState.soc - drain) * 100) / 100);
    telemetryState.range_km = Math.round(telemetryState.soc * 4.54); // 400km at 100%
    telemetryState.odometer_km += 1;
    telemetryState.speed_kmh = 60 + Math.random() * 40; // 60-100 km/h
    telemetryState.last_updated = Date.now();
  }

  res.json(telemetryState);
});

/**
 * POST /api/telemetry/reset
 * Resets telemetry to full battery for demo purposes
 */
router.post('/reset', (req, res) => {
  const { soc, range_km } = req.body || {};
  telemetryState = {
    soc: soc || 85,
    range_km: range_km || 386,
    efficiency_wh_per_km: 156,
    is_charging: false,
    speed_kmh: 0,
    odometer_km: telemetryState.odometer_km,
    last_updated: Date.now(),
  };
  res.json({ message: 'Telemetry reset', state: telemetryState });
});

module.exports = router;
