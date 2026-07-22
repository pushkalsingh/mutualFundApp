const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const routes = require('./routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  // credentials: true + an explicit (non-wildcard) origin is required for
  // the browser to send/receive the httpOnly auth cookie cross-origin (the
  // Angular dev server on :4200 proxies /api to Express on :3000 in normal
  // dev use, but direct calls — curl, a future split-origin deploy — still
  // need this to carry the session cookie).
  app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:4200', credentials: true }));
  app.use(express.json());
  app.use(cookieParser());

  app.use('/api', routes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
