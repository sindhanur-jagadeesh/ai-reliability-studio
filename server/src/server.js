const { env } = require('./config/env');
const { connectDB } = require('./config/db');
const { recoverStaleRuns } = require('./engine/runner');
const app = require('./app');

async function start() {
  await connectDB(env.MONGODB_URI);
  const recovered = await recoverStaleRuns();
  if (recovered > 0) {
    // eslint-disable-next-line no-console
    console.log(`Recovered ${recovered} stale run(s) on boot.`);
  }

  app.listen(env.PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`AI Reliability Studio server listening on port ${env.PORT} (${env.NODE_ENV})`);
  });
}

start().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start server:', err);
  process.exit(1);
});
