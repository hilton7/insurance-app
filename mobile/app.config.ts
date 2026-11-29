import type { ExpoConfig } from 'expo/config';
import brand from './brand.json';

// The app's name, icon text and IDs all come from brand.json.
// To rename the app, change brand.json and nothing else.

const config: ExpoConfig = {
  name: brand.name,
  slug: brand.slug,
  scheme: brand.scheme,
  version: '0.1.0',
  orientation: 'default',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: true,
    bundleIdentifier: brand.appId,
  },
  android: {
    package: brand.appId,
    adaptiveIcon: {
      backgroundColor: '#1F47C9',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    // "single" builds a normal website (one page that handles every link),
    // which can be hosted anywhere, including GitHub Pages.
    output: 'single',
    favicon: './assets/favicon.png',
    name: brand.name,
    shortName: brand.name,
    themeColor: '#1F47C9',
    backgroundColor: '#F3F6FC',
  },
  experiments: {
    // When the website is hosted in a sub-folder (for example GitHub Pages at
    // /insurance-app), the build sets EXPO_BASE_URL to that folder.
    baseUrl: process.env.EXPO_BASE_URL || undefined,
  },
  plugins: ['expo-router'],
};

export default config;
