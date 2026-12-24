import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDb(uriOverride) {
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connect(uriOverride || env.mongoUri);
}
