import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface ChargingPreferences {
  prioritizeHighSpeed: boolean;
  avoidBusyHubs: boolean;
  stationSocBoundary: number;
  destinationSocBoundary: number;
  preferredNetworks: string[];
  selectedPlugs: string[];
}

interface PreferenceStore extends ChargingPreferences {
  setPrioritizeHighSpeed: (val: boolean) => void;
  setAvoidBusyHubs: (val: boolean) => void;
  setStationSocBoundary: (val: number) => void;
  setDestinationSocBoundary: (val: number) => void;
  togglePreferredNetwork: (network: string) => void;
  togglePlug: (plug: string) => void;
}

export const usePreferenceStore = create<PreferenceStore>()(
  persist(
    (set) => ({
      prioritizeHighSpeed: true,
      avoidBusyHubs: false,
      stationSocBoundary: 15,
      destinationSocBoundary: 20,
      preferredNetworks: ['Tata Power', 'Zeon', 'Jio-bp'],
      selectedPlugs: ['CCS2', 'Type 2', '15A Wall Socket'],

      setPrioritizeHighSpeed: (val) => set({ prioritizeHighSpeed: val }),
      setAvoidBusyHubs: (val) => set({ avoidBusyHubs: val }),
      setStationSocBoundary: (val) => set({ stationSocBoundary: val }),
      setDestinationSocBoundary: (val) => set({ destinationSocBoundary: val }),
      
      togglePreferredNetwork: (network) => set((state) => ({
        preferredNetworks: state.preferredNetworks.includes(network)
          ? state.preferredNetworks.filter((n) => n !== network)
          : [...state.preferredNetworks, network],
      })),

      togglePlug: (plug) => set((state) => ({
        selectedPlugs: state.selectedPlugs.includes(plug)
          ? state.selectedPlugs.filter((p) => p !== plug)
          : [...state.selectedPlugs, plug],
      })),
    }),
    {
      name: 'charging-preferences',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
