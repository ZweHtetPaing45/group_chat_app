import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Commons',
  slug: 'commons-group-chat',
  version: '1.0.0',
  scheme: 'commonschat',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  splash: { image: './assets/splash.png', resizeMode: 'contain', backgroundColor: '#142b30' },
  ios: {
    bundleIdentifier: 'com.zwehtetpaing.commonschat',
    supportsTablet: true,
  },
  android: {
    package: 'com.zwehtetpaing.commonschat',
    versionCode: 1,
    blockedPermissions: ['android.permission.RECORD_AUDIO','android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE','android.permission.SYSTEM_ALERT_WINDOW'],
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
    adaptiveIcon: { foregroundImage: './assets/adaptive.png', backgroundColor: '#142b30' },
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    ['expo-audio', { microphonePermission: false, recordAudioAndroid: false }],
    ['expo-notifications', { icon: './assets/notification.png', color: '#16786f', defaultChannel: 'commons' }],
  ],
  extra: process.env.EXPO_PUBLIC_EAS_PROJECT_ID
    ? { eas: { projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID } } : {},
};
export default config;
