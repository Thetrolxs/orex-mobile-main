// El worker thread de esbuild (transformSync de jest-preset-angular) choca con zone.js en las suites
// '@jest-environment node' y con la caché fría falla con 'Unknown worker message type message'.
process.env.ESBUILD_WORKER_THREADS = '0';

/** @type {import('jest').Config} */
const config = {
  preset: 'jest-preset-angular',
  setupFilesAfterEnv: ['<rootDir>/setup-jest.ts'],
  // Solo *.spec.ts: environment.test.ts es configuración del ambiente TEST, no una prueba
  testMatch: ['<rootDir>/src/**/*.spec.ts'],
  testPathIgnorePatterns: ['<rootDir>/node_modules/', '<rootDir>/www/', '<rootDir>/dist/', '<rootDir>/cypress/'],
  moduleNameMapper: {
    '^src/(.*)$': '<rootDir>/src/$1',
  },
  transformIgnorePatterns: ['node_modules/(?!(.*\\.mjs$|@ionic|@stencil|ionicons))'],
  coverageDirectory: '<rootDir>/coverage',
};

module.exports = config;
