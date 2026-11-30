import brand from '../brand.json';

// Everything about the app's name lives in brand.json, so renaming is one change.
export const APP = brand;

// Where the database lives. These two values come from your Supabase project
// (Project Settings > API). They are safe to share: the database's own rules
// (in supabase/setup.sql) decide who can see what.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';

export const isDatabaseConfigured =
  /^https?:\/\//.test(SUPABASE_URL) && SUPABASE_KEY.length > 20 && !SUPABASE_KEY.includes('paste');
