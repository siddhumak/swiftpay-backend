/**
 * Configuration mapping for environment variables
 * This file provides a structured way to access configuration values
 */
export const configuration = () => ({
  // JWT Configuration
  jwt: {
    secret: process.env.JWT_SECRET || 'default-secret',
    accessTokenExpiration: process.env.JWT_ACCESS_TOKEN_EXPIRATION_TIME || '15m',
    refreshTokenExpiration: process.env.JWT_REFRESH_TOKEN_EXPIRATION_TIME || '7d',
  },

  // Database Configuration (ClickHouse)
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '8123', 10),
    username: process.env.DB_USERNAME || 'default',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'trish_db',
  },

  // Server Configuration
  server: {
    port: parseInt(process.env.PORT || '3000', 10),
  },
});

