import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  '';

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
  SUPABASE_KEY &&
  !import.meta.env.VITEST
);

const USER_TOKEN_KEY = 'solarpro_sb_user_token';
const ADMIN_TOKEN_KEY = 'solarpro_sb_admin_token';

export function getSupabaseSessionToken(scope = 'auto') {
  if (typeof sessionStorage === 'undefined') return '';
  if (scope === 'admin') return sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
  if (scope === 'user') return sessionStorage.getItem(USER_TOKEN_KEY) || '';
  return sessionStorage.getItem(USER_TOKEN_KEY) || sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
}

export function setSupabaseSessionToken(token, scope = 'user') {
  if (typeof sessionStorage === 'undefined') return;
  if (scope === 'admin') {
    if (token) sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    sessionStorage.removeItem(USER_TOKEN_KEY);
  } else {
    if (token) sessionStorage.setItem(USER_TOKEN_KEY, token);
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  }
}

export function clearSupabaseSessionTokens() {
  if (typeof sessionStorage === 'undefined') return;
  sessionStorage.removeItem(USER_TOKEN_KEY);
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
}

function createScopedClient(scope) {
  if (!isSupabaseConfigured) return null;
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (url, options = {}) => {
        const headers = new Headers(options.headers || {});
        const token = getSupabaseSessionToken(scope);
        if (token) {
          headers.set('x-solarpro-session', token);
        }
        return fetch(url, { ...options, headers });
      },
    },
  });
}

export const supabaseUser = createScopedClient('user');
export const supabaseAdmin = createScopedClient('admin');
export const supabase = supabaseUser;
