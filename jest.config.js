/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.js'],
  testTimeout: 30000, // 30 segundos por test (llamadas de red a InsForge)
  verbose: true,
}
