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
 * GET /api/chargers
 * Query params: lat, lng, radius_km (default 15)
 */
router.get('/', (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  const radiusKm = parseFloat(req.query.radius_km) || 15;

  if (isNaN(lat) || isNaN(lng)) {
    return res.status(400).json({ error: 'lat and lng are required query parameters' });
  }

  const results = mockChargers
    .map((charger) => {
      const dist = haversineDistance(lat, lng, charger.lat, charger.lng);
      return { ...charger, distance_km: Math.round(dist * 10) / 10 };
    })
    .filter((c) => c.distance_km <= radiusKm)
    .sort((a, b) => a.distance_km - b.distance_km);

  res.json(results);
});

/**
 * GET /api/chargers/:id
 */
router.get('/:id', (req, res) => {
  const charger = mockChargers.find((c) => c.id === req.params.id);
  if (!charger) {
    return res.status(404).json({ error: 'Charger not found' });
  }
  res.json(charger);
});

module.exports = router;
