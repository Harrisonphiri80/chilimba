export const config = {
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL || 'postgres://chilimba:chilimba@localhost:5432/chilimba',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  webhookSecret: process.env.WEBHOOK_SECRET || 'mock-secret',
  paymentProvider: process.env.PAYMENT_PROVIDER || 'mock',
};
