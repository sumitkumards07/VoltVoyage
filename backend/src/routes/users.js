import { Router } from 'express';

const router = Router();

// GET /api/v1/users/leaderboard
// Fetches the gamified community efficiency rankings (powered by PostGIS/Materialized View in real app)
router.get('/leaderboard', (req, res) => {
  // In a real app, this queries the `weekly_leaderboard` materialized view:
  // SELECT * FROM weekly_leaderboard LIMIT 50;
  
  res.json({
    success: true,
    data: {
      contest: {
        id: 'c_weekend_warrior',
        title: 'Weekend Eco-Warrior',
        prize: '500 km Free Supercharging',
        endsAt: new Date(Date.now() + 48 * 60 * 60 * 1000)
      },
      rankings: [
        { rank: 1, name: 'EcoRider', vehicle: 'Tata Nexon EV', kwhSaved: 598, isCurrentUser: false },
        { rank: 2, name: 'Sarah M.', vehicle: 'Hyundai Ioniq 5', kwhSaved: 541, isCurrentUser: false },
        { rank: 14, name: 'Rahul Sharma', vehicle: 'Tata Nexon EV Max', kwhSaved: 142, isCurrentUser: true }
      ]
    }
  });
});

// GET /api/v1/users/garage/:userId
// Fetches the user's connected vehicles
router.get('/garage/:userId', (req, res) => {
  res.json({
    success: true,
    data: {
      vehicles: [
        {
          id: 'v_123',
          make: 'Tata',
          model: 'Nexon EV Max',
          batteryCapacityKWh: 40.5,
          currentSocPercent: 68,
          estimatedRangeKm: 215,
          plugType: 'CCS2',
          isConnected: true
        }
      ]
    }
  });
});

export default router;
