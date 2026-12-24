const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { env } = require('./src/config/env');
const { testConnection } = require('./src/config/db');
const authRoutes = require('./src/routes/authRoutes');
const fileRoutes = require('./src/routes/fileRoutes');
const dashboardRoutes = require('./src/routes/dashboardRoutes');
const { notFound, errorHandler } = require('./src/middleware/errorHandler');

const app = express();

app.use(helmet());
app.use(cors({ origin: env.corsOrigin, credentials: true }));
app.use(morgan('dev'));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', async (req, res) => {
  try {
    await testConnection();
    return res.json({ status: 'ok', database: 'connected', encryption: 'AES-256-GCM' });
  } catch (err) {
    return res.status(503).json({ status: 'degraded', database: 'disconnected', error: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(notFound);
app.use(errorHandler);

app.listen(env.port, async () => {
  console.log(`🚀 CryptoVault API running on http://localhost:${env.port}`);
  try {
    await testConnection();
    console.log(`✅ Connected to MySQL database '${env.db.database}' at ${env.db.host}:${env.db.port}`);
  } catch (err) {
    console.error(`⚠️  MySQL connection check failed: ${err.message}`);
    console.error('   Run "npm run db:init" after verifying backend/.env.');
  }
});
