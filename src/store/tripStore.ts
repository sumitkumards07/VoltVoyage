import { create } from 'zustand';

export interface TripLeg {
  id: string;
  type: 'drive' | 'charging' | 'meal';
  startTime: string;
  endTime: string;
  durationMins: number;
  title: string;
  description: string;
  
  // Driving stats
  distanceKm?: number;
  batteryStart?: number;
  batteryEnd?: number;
  
  // Stop stats
  stationName?: string;
  stationRating?: number;
  amenityName?: string;
  chargerSpeedKw?: number;
}

export interface TripData {
  origin: string;
  destination: string;
  totalTime: string;
  totalChargingTime: string;
  legs: TripLeg[];
}

interface TripStore {
  activeTrip: TripData | null;
  setActiveTrip: (trip: TripData) => void;
  clearTrip: () => void;
}

export const useTripStore = create<TripStore>((set) => ({
  activeTrip: null,
  setActiveTrip: (trip) => set({ activeTrip: trip }),
  clearTrip: () => set({ activeTrip: null }),
}));
