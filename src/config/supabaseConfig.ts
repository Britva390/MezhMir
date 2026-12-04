import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Настройки облачной базы данных Supabase.
 * После создания проекта на https://supabase.com вставьте Project URL и Publishable/Anon Key
 * (или передайте через переменные окружения VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).
 *
 * Пока поля пустые, сайт работает в безопасном локальном fallback-режиме.
 */
export const SUPABASE_CONFIG = {
  url: (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '',
  anonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '',
};

export function isSupabaseConfigured(): boolean {
  return Boolean(
    SUPABASE_CONFIG.url &&
      SUPABASE_CONFIG.anonKey &&
      SUPABASE_CONFIG.url.startsWith('http')
  );
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return cachedClient;
}
