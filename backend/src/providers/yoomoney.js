import { HttpError } from '../middleware/error.js';

// STUB: connect YooMoney / YooKassa here later.
// 1) createPayment: call the gateway API, return { providerRef, checkoutUrl } (the page where the user pays).
// 2) parseWebhook: verify the notification signature / source as described in the gateway documentation,
//    then return { paymentId } (your own payment id, sent to the gateway as metadata or order id).
// Nothing else in the app has to change: routes only use the provider interface.
export const yoomoneyProvider = {
  name: 'yoomoney',
  async createPayment() {
    throw new HttpError(501, 'YooMoney provider is not implemented yet');
  },
  parseWebhook() {
    throw new HttpError(501, 'YooMoney provider is not implemented yet');
  },
};
