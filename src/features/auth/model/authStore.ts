import type { User } from "@supabase/supabase-js";
import { create } from "zustand";
import { isSupabaseConfigured, supabase } from "@/shared/api";
import { pullAndMergeFromCloud, pushToCloud } from "./cloudSync";

export type SyncStatus = "idle" | "syncing" | "synced" | "error";

interface AuthState {
  user: User | null;
  initialized: boolean;
  loading: boolean;
  syncStatus: SyncStatus;
  error: string | null;

  initAuth: () => () => void;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  clearError: () => void;
}

/** Чьи данные уже загружены. До этого писать в облако нельзя: там может быть больше, чем здесь. */
let loadedUserId: string | null = null;

async function loadAccount(userId: string): Promise<void> {
  await pullAndMergeFromCloud(userId);
  loadedUserId = userId;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  initialized: false,
  loading: false,
  syncStatus: "idle",
  error: null,

  initAuth: () => {
    if (!isSupabaseConfigured || !supabase) {
      set({ initialized: true, user: null });
      return () => {};
    }

    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user ?? null;
      set({ user, initialized: true });
      if (user) {
        set({ syncStatus: "syncing" });
        loadAccount(user.id)
          .then(() => set({ syncStatus: "synced" }))
          .catch(() => set({ syncStatus: "error" }));
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      set({ user });
      if (user) {
        set({ syncStatus: "syncing" });
        loadAccount(user.id)
          .then(() => set({ syncStatus: "synced" }))
          .catch(() => set({ syncStatus: "error" }));
      } else {
        set({ syncStatus: "idle" });
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  },

  signIn: async (email, password) => {
    if (!supabase) return false;
    set({ loading: true, error: null });
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      set({ loading: false, error: "Неверный email или пароль" });
      return false;
    }
    set({ loading: false, error: null });
    return true;
  },

  signUp: async (email, password) => {
    if (!supabase) return false;
    set({ loading: true, error: null });
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) {
      set({ loading: false, error: error.message });
      return false;
    }
    if (!data.session) {
      set({
        loading: false,
        error: "Проверь почту и подтверди регистрацию",
      });
      return false;
    }
    set({ loading: false, error: null });
    return true;
  },

  signOut: async () => {
    if (!supabase) return;
    set({ loading: true });
    await supabase.auth.signOut();
    set({ user: null, loading: false, syncStatus: "idle", error: null });
  },

  syncNow: async () => {
    const user = get().user;
    if (!user || !supabase) return;
    set({ syncStatus: "syncing" });
    try {
      await (loadedUserId === user.id ? pushToCloud(user.id) : loadAccount(user.id));
      set({ syncStatus: "synced" });
    } catch {
      set({ syncStatus: "error" });
    }
  },

  clearError: () => set({ error: null }),
}));
