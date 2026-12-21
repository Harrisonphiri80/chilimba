import { config } from '../config.js';
import { mockProvider } from './mock.js';
import { yoomoneyProvider } from './yoomoney.js';

export const provider = config.paymentProvider === 'yoomoney' ? yoomoneyProvider : mockProvider;
