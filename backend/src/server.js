import { createApp } from './app.js';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';

async function bootstrap() {
  await connectDb();
  const app = createApp();
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`ARPIVA MERN backend listening on http://localhost:${env.port}${env.apiPrefix}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start ARPIVA backend:', err);
  process.exit(1);
});
