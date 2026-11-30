import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { SUPABASE_KEY, SUPABASE_URL, isDatabaseConfigured } from '../config';

// One connection to the database for the whole app. The login is remembered
// on the phone (or in the browser) so people stay logged in.
export const supabase = createClient(
  isDatabaseConfigured ? SUPABASE_URL : 'http://localhost:54321',
  isDatabaseConfigured ? SUPABASE_KEY : 'not-configured',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

// On phones, keep the login fresh only while the app is open.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
