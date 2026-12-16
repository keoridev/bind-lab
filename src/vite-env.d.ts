/// <reference types="vite/client" />


interface ImportMetaEnv {
  /** URL проекта Supabase, например https://xyz.supabase.co */
  readonly VITE_SUPABASE_URL?: string;
  /** Публичный anon-ключ Supabase */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
