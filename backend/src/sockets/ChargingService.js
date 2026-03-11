import { WebSocketServer } from 'ws';

/**
 * VoltVoyage charging simulation service using WebSockets.
 * Mocks an OCPP 1.6J or similar hardware connection.
 */

// A mock Razorpay charge generator
export const initiateRazorpayCharge = async (userId, amount) => {
  console.log(`[PAYMENT] Initiating fake Razorpay charge of ₹${amount} for User ${userId}`);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 1500));
  
  return {
    success: true,
    transactionId: `rzp_test_${Math.random().toString(36).substr(2, 9)}`,
    amount,
    currency: 'INR',
    message: 'Payment verified and captured',
  };
};

export const initWebSocketServer = (server) => {
  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws) => {
    console.log('[WEBSOCKET] New client connected for charging session');
    let chargingInterval = null;

    ws.on('message', async (message) => {
      try {
        const data = JSON.parse(message);
        console.log('[WEBSOCKET] Received message:', data);

        // 1. START CHARGING REQUEST
        if (data.type === 'START_CHARGE') {
          const { userId, amount, targetSoc } = data.payload;
          
          ws.send(JSON.stringify({ type: 'PAYMENT_PENDING', message: 'Verifying payment...' }));
          
          // Trigger mock Razorpay payment
          const paymentResult = await initiateRazorpayCharge(userId, amount);
          
          if (!paymentResult.success) {
            ws.send(JSON.stringify({ type: 'ERROR', message: 'Payment failed' }));
            return;
          }

          ws.send(JSON.stringify({ type: 'PAYMENT_SUCCESS', receipt: paymentResult }));
          ws.send(JSON.stringify({ type: 'CHARGE_STARTED', message: 'Initiating power delivery' }));

          // Start simulating charger telemetry (MeterValues)
          let currentSoc = 15; // Start at 15% battery
          let energyDeliveredKwh = 0;
          let powerKw = 45; // Simulated 50kW fast charger

          chargingInterval = setInterval(() => {
            currentSoc += 2; // Jump 2% every interval for demo speed
            energyDeliveredKwh += 0.8;
            powerKw = currentSoc > 80 ? 25 : 48; // Throttle power after 80% SOC

            ws.send(JSON.stringify({
              type: 'METER_VALUES',
              payload: {
                soc: Math.min(currentSoc, targetSoc || 100),
                energyDeliveredKwh: parseFloat(energyDeliveredKwh.toFixed(2)),
                powerKw: powerKw,
                estimatedTimeRemainingMin: Math.ceil(((targetSoc || 100) - currentSoc) * 0.5),
              }
            }));

            // Stop condition
            if (currentSoc >= (targetSoc || 100)) {
              clearInterval(chargingInterval);
              ws.send(JSON.stringify({ 
                type: 'CHARGE_COMPLETED', 
                payload: { totalEnergyKwh: parseFloat(energyDeliveredKwh.toFixed(2)) } 
              }));
            }
          }, 2000); // Send update every 2 seconds
        }

        // 2. STOP CHARGING REQUEST
        if (data.type === 'STOP_CHARGE') {
          if (chargingInterval) clearInterval(chargingInterval);
          ws.send(JSON.stringify({ type: 'CHARGE_STOPPED', message: 'User terminated session early' }));
        }

      } catch (error) {
        console.error('WebSocket Error:', error);
      }
    });

    ws.on('close', () => {
      console.log('[WEBSOCKET] Client disconnected');
      if (chargingInterval) clearInterval(chargingInterval);
    });
  });
};
