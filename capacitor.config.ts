import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.rivaat.app',
  appName: 'Rivaat',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    allowNavigation: ['images.unsplash.com'],
  },
  android: {
    backgroundColor: '#1B1816',
    allowMixedContent: false,
  },
};

export default config;
