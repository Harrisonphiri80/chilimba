import { createApp } from './app.js';
import { config } from './config.js';

createApp().listen(config.port, () => {
  console.log(`Chilimba API listening on port ${config.port} (payments: ${config.paymentProvider})`);
});
