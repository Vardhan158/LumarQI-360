import mongoose from 'mongoose';
import { app } from './app.js';
import { config } from './config.js';

try {
  await mongoose.connect(config.MONGO_URI, { autoIndex: false });
  console.log('MongoDB connected');

  const server = app.listen(config.PORT, () => {
    console.log(`Server started on port ${config.PORT}`);
  });

  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.once(signal, () => {
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10000).unref();
    });
  }
} catch (error) {
  console.error('Failed to start server:', error);
  process.exit(1);
}
