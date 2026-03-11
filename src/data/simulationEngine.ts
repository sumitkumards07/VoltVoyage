// ═══════════════════════════════════════════════════════════
// 🚗  TELEMETRY SIMULATION ENGINE — "Zero-API" Hackathon
// ═══════════════════════════════════════════════════════════
// Drives the fast-forward trip simulation with an interval
// ticker. No external APIs. Pure math + callbacks.
// ═══════════════════════════════════════════════════════════

import { MOCK_TRIP, findNearestStation, getCoordIndexForDistance, MockCharger } from './mockData';

// ── Types ──────────────────────────────────────────────────

export type SimulationStatus =
  | 'idle'
  | 'running'
  | 'paused'
  | 'rerouting'   // Battery hit threshold, waiting for user
  | 'charging'    // At a charging station
  | 'completed';

export interface SimulationState {
  status: SimulationStatus;
  batteryPct: number;
  distanceRemainingKm: number;
  distanceTravelledKm: number;
  speedKmh: number;
  elapsedSeconds: number;
  currentCoordIndex: number;
  currentCoord: [number, number];
  rerouteStation: MockCharger | null;
  chargingStation: MockCharger | null;
  hasRerouted: boolean; // Track if reroute already happened
}

export interface SimulationConfig {
  startBattery: number;      // Default: 100
  tickIntervalMs: number;    // Default: 500ms
  distancePerTick: number;   // km per tick (default: 3 — fast-forward)
  batteryDrainPerKm: number; // % per km (default: 0.3)
  batteryThreshold: number;  // Trigger reroute at this % (default: 30)
  onTick: (state: SimulationState) => void;
  onRerouteAlert: (state: SimulationState) => void;
  onComplete: (state: SimulationState) => void;
}

// ── Default Config ─────────────────────────────────────────

const DEFAULT_CONFIG: Partial<SimulationConfig> = {
  startBattery: 100,
  tickIntervalMs: 500,
  distancePerTick: 3,
  batteryDrainPerKm: 0.3,
  batteryThreshold: 30,
};

// ── Simulation Engine Class ────────────────────────────────

export class SimulationEngine {
  private config: SimulationConfig;
  private state: SimulationState;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private tickCount = 0;

  constructor(config: SimulationConfig) {
    this.config = { ...DEFAULT_CONFIG, ...config } as SimulationConfig;
    this.state = this.getInitialState();
  }

  // ── Initial State ──────────────────────────────────────

  private getInitialState(): SimulationState {
    return {
      status: 'idle',
      batteryPct: this.config.startBattery,
      distanceRemainingKm: MOCK_TRIP.totalDistanceKm,
      distanceTravelledKm: 0,
      speedKmh: 0,
      elapsedSeconds: 0,
      currentCoordIndex: 0,
      currentCoord: MOCK_TRIP.polylineCoords[0],
      rerouteStation: null,
      chargingStation: null,
      hasRerouted: false,
    };
  }

  // ── Public API ─────────────────────────────────────────

  start(): void {
    if (this.state.status === 'running') return;

    this.state.status = 'running';
    this.state.speedKmh = 80 + Math.random() * 20; // 80-100 kmh

    this.intervalId = setInterval(() => {
      this.tick();
    }, this.config.tickIntervalMs);
  }

  pause(): void {
    this.state.status = 'paused';
    this.clearInterval();
  }

  /**
   * User accepted the reroute suggestion.
   * Simulate a "charging stop" — bump battery to 80%,
   * then resume driving.
   */
  acceptReroute(): void {
    if (this.state.status !== 'rerouting') return;

    this.state.status = 'charging';
    this.state.chargingStation = this.state.rerouteStation;
    this.state.hasRerouted = true;

    // Simulate charging: battery goes to 80% over 3 seconds (6 ticks)
    const chargingInterval = setInterval(() => {
      this.state.batteryPct = Math.min(this.state.batteryPct + 8, 80);
      this.state.elapsedSeconds += 1;
      this.config.onTick({ ...this.state });

      if (this.state.batteryPct >= 80) {
        clearInterval(chargingInterval);
        this.state.status = 'running';
        this.state.rerouteStation = null;
        this.state.chargingStation = null;
        this.start(); // Resume driving
      }
    }, this.config.tickIntervalMs);
  }

  stop(): void {
    this.clearInterval();
    this.state = this.getInitialState();
  }

  getState(): SimulationState {
    return { ...this.state };
  }

  // ── Core Tick Logic ────────────────────────────────────

  private tick(): void {
    this.tickCount++;

    // Advance distance
    const distanceThisTick = this.config.distancePerTick;
    this.state.distanceTravelledKm += distanceThisTick;
    this.state.distanceRemainingKm = Math.max(
      MOCK_TRIP.totalDistanceKm - this.state.distanceTravelledKm,
      0
    );

    // Drain battery
    const drain = distanceThisTick * this.config.batteryDrainPerKm;
    this.state.batteryPct = Math.max(
      parseFloat((this.state.batteryPct - drain).toFixed(1)),
      0
    );

    // Update position along route
    this.state.currentCoordIndex = getCoordIndexForDistance(
      this.state.distanceTravelledKm
    );
    this.state.currentCoord =
      MOCK_TRIP.polylineCoords[this.state.currentCoordIndex] ||
      MOCK_TRIP.polylineCoords[MOCK_TRIP.polylineCoords.length - 1];

    // Simulate slight speed variation
    this.state.speedKmh = 75 + Math.random() * 30; // 75-105 kmh

    // Elapsed time (each tick = tickInterval in real time,
    // but represents ~2 minutes of simulated driving)
    this.state.elapsedSeconds += 2 * 60; // 2 simulated minutes per tick

    // ── THE HACKATHON MAGIC MOMENT ──────────────────────
    // When battery hits the threshold AND we haven't rerouted yet,
    // pause the simulation and trigger the dramatic reroute alert.
    if (
      this.state.batteryPct <= this.config.batteryThreshold &&
      !this.state.hasRerouted
    ) {
      this.state.status = 'rerouting';
      this.state.rerouteStation = findNearestStation(
        this.state.distanceTravelledKm
      );
      this.clearInterval();
      this.config.onRerouteAlert({ ...this.state });
      return;
    }

    // ── Trip Complete ────────────────────────────────────
    if (this.state.distanceRemainingKm <= 0) {
      this.state.status = 'completed';
      this.state.distanceRemainingKm = 0;
      this.state.speedKmh = 0;
      this.clearInterval();
      this.config.onComplete({ ...this.state });
      return;
    }

    // Emit state
    this.config.onTick({ ...this.state });
  }

  // ── Cleanup ────────────────────────────────────────────

  private clearInterval(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}
