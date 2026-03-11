import { Router } from 'express';

const router = Router();

// GET /api/v1/community/feed
// Fetches the social feed of EV users
router.get('/feed', (req, res) => {
  // In a real app, this would do a spatial query in PostGIS to get posts near the user's location
  res.json({
    success: true,
    data: [
      {
        id: 'p_101',
        author: { name: 'Rahul Sharma', vehicle: 'Tata Nexon EV Max', avatar: 'https://api.dicebear.com/7.x/avataaars/png?seed=Rahul' },
        content: 'Just finished a 600 km road trip from Delhi to Jaipur! The energy optimization tool saved me about 15% battery. ⚡️',
        tag: 'Road Trip',
        likes: 128,
        comments: 24,
        attachedStationId: null, // Just a normal post
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000)
      },
      {
        id: 'p_102',
        author: { name: 'ChargePro', vehicle: 'MG ZS EV', avatar: 'https://api.dicebear.com/7.x/avataaars/png?seed=Charger' },
        content: 'New Tata Power superchargers finally online at Cyber Hub! 8 stalls available. Speed looks solid at 250kW DC. 🔌',
        tag: 'New Station',
        likes: 56,
        comments: 12,
        attachedStationId: 'st_cyberhub_01', // This triggers the "📍 Route Here" button in the app
        stationName: 'Statiq DC Fast - Cyber Hub',
        createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000)
      }
    ]
  });
});

export default router;
