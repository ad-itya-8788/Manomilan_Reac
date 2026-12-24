import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Aaryans Manomil', slug: 'aaryans-manomil', version: '1.0.0',
  scheme: 'manomil', orientation: 'portrait', userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  ios: { supportsTablet: true, bundleIdentifier: 'com.aaryans.manomil', config: { usesNonExemptEncryption: false } },
  android: { package: 'com.aaryans.manomil', edgeToEdgeEnabled: true, permissions: [], blockedPermissions: ['android.permission.RECORD_AUDIO'] },
  plugins: ['expo-router', 'expo-secure-store', ['expo-splash-screen', { image: './assets/logo.png', imageWidth: 200, backgroundColor: '#fff8f0' }], ['expo-image-picker', { photosPermission: 'Choose photographs for your matrimonial profile.', cameraPermission: false, microphonePermission: false }]],
  experiments: { typedRoutes: false },
};
export default config;
