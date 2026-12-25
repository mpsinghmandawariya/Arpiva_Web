import mongoose from 'mongoose';
import { env } from './env.js';

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let hooksRegistered = false;

export async function connectDb(uriOverride) {
  mongoose.set('strictQuery', true);

  if (!hooksRegistered) {
    hooksRegistered = true;
    mongoose.connection.on('error', (err) => {
      console.error('MongoDB connection error:', err?.message || err);
    });
  }

  if (mongoose.connection.readyState === 1) return;

  await mongoose.connect(uriOverride || env.mongoUri, {
    maxPoolSize: env.mongoMaxPoolSize,
    minPoolSize: env.mongoMinPoolSize,
    maxIdleTimeMS: env.mongoMaxIdleTimeMs,
    serverSelectionTimeoutMS: env.mongoServerSelectionTimeoutMs,
    socketTimeoutMS: env.mongoSocketTimeoutMs,
    waitQueueTimeoutMS: env.mongoWaitQueueTimeoutMs,
  });
}

export async function getDatabaseHealth() {
  const stateCode = mongoose.connection.readyState;
  const stateLabel = READY_STATES[stateCode] ?? 'unknown';
  let pingOk = false;
  let pingMs = null;

  if (stateCode === 1 && mongoose.connection.db) {
    const started = performance.now();
    try {
      const res = await mongoose.connection.db.admin().ping();
      pingOk = res?.ok === 1;
      pingMs = Math.round((performance.now() - started) * 100) / 100;
    } catch {
      pingOk = false;
    }
  }

  const healthy = stateCode === 1 && pingOk;
  return {
    status: healthy ? 'up' : 'down',
    readyState: stateLabel,
    pingMs,
    databaseName: mongoose.connection.name || null,
    pool: {
      minPoolSize: env.mongoMinPoolSize,
      maxPoolSize: env.mongoMaxPoolSize,
      maxIdleTimeMs: env.mongoMaxIdleTimeMs,
      serverSelectionTimeoutMs: env.mongoServerSelectionTimeoutMs,
    },
  };
}
