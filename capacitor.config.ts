import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'cl.orex.mobile',
  appName: 'OREX Mobile',
  webDir: 'www',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    // Peticiones HTTP nativas: el backend OREX no expone CORS para el WebView y TEST usa HTTP local
    CapacitorHttp: {
      enabled: true,
    },
  },
};

export default config;
