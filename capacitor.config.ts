import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.iteraprocess.certiprep',
  appName: 'CertiPrep',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#0F172A',
  },
};

export default config;
