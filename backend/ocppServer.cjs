// ═══════════════════════════════════════════════════════════
// ⚡  FAKE OCPP 1.6J WEBSOCKET SERVER
// ═══════════════════════════════════════════════════════════
// Simulates a physical EV charging station speaking OCPP.
// When it receives RemoteStartTransaction, it streams
// MeterValues every 2 seconds just like a real charger.
//
// Run:  node ocppServer.cjs
// Then: connect via your hosted WebSocket URL on port 3002
// ═══════════════════════════════════════════════════════════

const express = require('express');
const { WebSocketServer } = require('ws');
const http = require('http');

const PORT = 3002;
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// ── Health endpoint ────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', protocol: 'OCPP 1.6J (Simulated)', uptime: process.uptime() });
});

// ── OCPP Simulation State ──────────────────────────────────

let chargingInterval = null;
let sessionState = {
  isCharging: false,
  soc: 20,              // Start at 20% (realistic scenario)
  energyDeliveredKwh: 0,
  currentPowerKw: 0,
  transactionId: null,
  startTime: null,
  meterReadings: 0,
};

function resetSession() {
  sessionState = {
    isCharging: false,
    soc: 20,
    energyDeliveredKwh: 0,
    currentPowerKw: 0,
    transactionId: null,
    startTime: null,
    meterReadings: 0,
  };
}

// ── WebSocket Connection Handler ───────────────────────────

wss.on('connection', (ws) => {
  console.log('🔌 Client connected — Charger Station Online');

  // Send initial status
  ws.send(JSON.stringify({
    type: 'StatusNotification',
    payload: {
      connectorId: 1,
      status: 'Available',
      timestamp: new Date().toISOString(),
      chargerModel: 'VoltVoyage Turbo 50kW',
      firmwareVersion: '1.6.3-demo',
    },
  }));

  ws.on('message', (raw) => {
    let message;
    try {
      message = JSON.parse(raw.toString());
    } catch {
      ws.send(JSON.stringify({ type: 'Error', message: 'Invalid JSON' }));
      return;
    }

    console.log('📩 Received:', message.action);

    // ── Handle: RemoteStartTransaction ──────────────────
    if (message.action === 'RemoteStartTransaction') {
      if (sessionState.isCharging) {
        ws.send(JSON.stringify({
          type: 'StartTransactionResponse',
          payload: { status: 'Rejected', reason: 'Already charging' },
        }));
        return;
      }

      // Accept the transaction
      const transactionId = 'txn_' + Date.now();
      resetSession();
      sessionState.isCharging = true;
      sessionState.transactionId = transactionId;
      sessionState.startTime = new Date();
      sessionState.soc = 20; // Always start at 20% for demo

      ws.send(JSON.stringify({
        type: 'StartTransactionResponse',
        payload: {
          status: 'Accepted',
          transactionId,
          paymentId: message.paymentId || 'pay_unknown',
          timestamp: sessionState.startTime.toISOString(),
        },
      }));

      console.log(`⚡ Charging started — Transaction: ${transactionId}`);

      // ── Stream MeterValues every 2 seconds ────────────
      chargingInterval = setInterval(() => {
        if (!sessionState.isCharging) {
          clearInterval(chargingInterval);
          return;
        }

        sessionState.meterReadings++;

        // Increment SOC by 1% per tick (2 seconds)
        sessionState.soc = Math.min(sessionState.soc + 1, 100);

        // Increment energy delivered by 0.5 kWh per tick
        sessionState.energyDeliveredKwh =
          parseFloat((sessionState.energyDeliveredKwh + 0.5).toFixed(1));

        // Simulate realistic power fluctuation: 48kW - 52kW
        sessionState.currentPowerKw =
          parseFloat((48 + Math.random() * 4).toFixed(1));

        // Calculate cost so far (₹15 per kWh)
        const costSoFar = parseFloat((sessionState.energyDeliveredKwh * 15).toFixed(2));

        // Calculate estimated time remaining
        const remainingSoc = 100 - sessionState.soc;
        const etaMinutes = remainingSoc * 2; // ~2 seconds per 1%

        const meterPayload = {
          type: 'MeterValues',
          payload: {
            transactionId: sessionState.transactionId,
            connectorId: 1,
            timestamp: new Date().toISOString(),
            meterReading: sessionState.meterReadings,
            values: {
              soc: sessionState.soc,
              energy_delivered_kwh: sessionState.energyDeliveredKwh,
              current_power_kw: sessionState.currentPowerKw,
              voltage_v: parseFloat((380 + Math.random() * 20).toFixed(1)),
              current_a: parseFloat((sessionState.currentPowerKw * 1000 / 400).toFixed(1)),
              temperature_c: parseFloat((35 + Math.random() * 5).toFixed(1)),
            },
            billing: {
              rate_per_kwh: 15,
              cost_so_far: costSoFar,
              currency: 'INR',
            },
            eta_minutes: etaMinutes,
          },
        };

        ws.send(JSON.stringify(meterPayload));

        // Auto-stop at 100%
        if (sessionState.soc >= 100) {
          console.log('🔋 Battery full — auto-stopping');
          stopTransaction(ws);
        }

      }, 2000);
    }

    // ── Handle: RemoteStopTransaction ───────────────────
    if (message.action === 'RemoteStopTransaction') {
      if (!sessionState.isCharging) {
        ws.send(JSON.stringify({
          type: 'StopTransactionResponse',
          payload: { status: 'Rejected', reason: 'No active session' },
        }));
        return;
      }
      stopTransaction(ws);
    }
  });

  ws.on('close', () => {
    console.log('🔌 Client disconnected');
    if (chargingInterval) {
      clearInterval(chargingInterval);
      chargingInterval = null;
    }
    resetSession();
  });
});

// ── Stop & Generate Receipt ────────────────────────────────

function stopTransaction(ws) {
  if (chargingInterval) {
    clearInterval(chargingInterval);
    chargingInterval = null;
  }

  const endTime = new Date();
  const durationMs = endTime - sessionState.startTime;
  const durationMinutes = Math.round(durationMs / 60000);
  const totalCost = parseFloat((sessionState.energyDeliveredKwh * 15).toFixed(2));

  // Platform fee & taxes for realistic receipt
  const platformFee = 5.00;
  const gst = parseFloat((totalCost * 0.18).toFixed(2));
  const grandTotal = parseFloat((totalCost + platformFee + gst).toFixed(2));

  const receipt = {
    type: 'TransactionSummary',
    payload: {
      transactionId: sessionState.transactionId,
      status: 'Completed',
      startTime: sessionState.startTime.toISOString(),
      endTime: endTime.toISOString(),
      durationMinutes,
      energySummary: {
        start_soc: 20,
        end_soc: sessionState.soc,
        total_energy_kwh: sessionState.energyDeliveredKwh,
        avg_power_kw: 50,
        peak_power_kw: 52,
      },
      billing: {
        energy_cost: totalCost,
        rate_per_kwh: 15,
        platform_fee: platformFee,
        gst: gst,
        grand_total: grandTotal,
        currency: 'INR',
        payment_status: 'Paid',
      },
      chargerVendor: 'ElectroGo',
      chargerModel: 'ElectroGo Turbo 50kW',
      chargePointSerialNumber: 'TSLA-SC-9002',
      location: 'Ather Grid Fast Charge - Kurnool Bypass',
    },
  };

  ws.send(JSON.stringify(receipt));
  console.log(`✅ Transaction complete — ₹${grandTotal}`);

  sessionState.isCharging = false;
}

// ── Start Server ───────────────────────────────────────────

server.listen(PORT, () => {
  console.log(`\n═══════════════════════════════════════════`);
  console.log(`⚡ OCPP 1.6J Charging Station Simulator`);
  console.log(`   HTTP:      port ${PORT}`);
  console.log(`   WebSocket: port ${PORT}`);
  console.log(`   Health:    /health`);
  console.log(`═══════════════════════════════════════════\n`);
});
