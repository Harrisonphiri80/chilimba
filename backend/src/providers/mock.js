import { config } from '../config.js';
import { HttpError } from '../middleware/error.js';

// Test provider: no real money. Use it until a real gateway is connected.
export const mockProvider = {
  name: 'mock',
  /** Creates a payment at the provider. Returns where the user should pay. */
  async createPayment({ paymentId }) {
    return { providerRef: `mock_${paymentId}`, checkoutUrl: null };
  },
  /** Reads and verifies a webhook request. Returns { paymentId }. */
  parseWebhook(req) {
    if (req.get('x-webhook-secret') !== config.webhookSecret) throw new HttpError(401, 'Bad webhook secret');
    const paymentId = Number(req.body?.paymentId);
    if (!Number.isInteger(paymentId)) throw new HttpError(400, 'paymentId is required');
    return { paymentId };
  },
};
