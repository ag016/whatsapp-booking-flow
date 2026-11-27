const app = require('./app');
const config = require('./config');

const server = app.listen(config.port, () => {
  console.log(`\n  WhatsApp Booking Flow`);
  console.log(`  Running on port ${config.port}`);
  console.log(`  Dashboard: http://localhost:${config.port}/dashboard/`);
  console.log(`  Webhook:   http://localhost:${config.port}/webhook`);

  if (config.adminTokenGenerated) {
    console.log('\n  ADMIN_TOKEN was not set, so one was generated for this process.');
    console.log(`  Dashboard token: ${config.adminToken}`);
    console.log('  Set ADMIN_TOKEN in .env to keep a stable value.\n');
  } else {
    console.log('  Dashboard access requires the ADMIN_TOKEN from your .env\n');
  }

  const scheduler = require('./services/scheduler');
  scheduler.startScheduler();
});

function shutdown(signal) {
  console.log(`\n${signal} received, closing server.`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
