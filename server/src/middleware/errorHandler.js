const logger = require('../utils/logger');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode ?? 500;
  if (statusCode >= 500) {
    logger.error(err);
  }
  res.status(statusCode).json({
    error: {
      message: err.message ?? 'Internal server error',
    },
  });
}

module.exports = errorHandler;
