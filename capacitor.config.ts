import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.sulphur.sicwo',
  appName: 'SICWO',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#16110d',
    },
    Keyboard: {
      resize: 'native',
    },
  },
};

export default config;
