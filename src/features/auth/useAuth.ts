import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';
import type { AppRole } from '@/types/database';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

export interface AuthProfile {
  id: string;
  full_name: string;
  role: AppRole;
  active: boolean;
}

interface AuthState {
  status: AuthStatus;
  session: Session | null;
  profile: AuthProfile | null;
  authMessageKey: string | null;
  initialized: boolean;
  initAuth: () => () => void;
  signIn: (email: string, password: string) => Promise<{ errorKey?: string; errorMessage?: string }>;
  signOut: () => Promise<void>;
  clearAuthMessage: () => void;
}

async function fetchProfile(userId: string): Promise<AuthProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, role, active')
    .eq('id', userId)
    .single();

  if (error || !data) {
    return null;
  }

  return data;
}

export const useAuth = create<AuthState>((set, get) => {
  const applySession = async (session: Session | null) => {
    if (!session?.user) {
      set({
        status: 'signedOut',
        session: null,
        profile: null,
      });
      return;
    }

    const profile = await fetchProfile(session.user.id);

    if (!profile) {
      await supabase.auth.signOut();
      queryClient.clear();
      set({
        status: 'signedOut',
        session: null,
        profile: null,
        authMessageKey: 'auth.profileNotFound',
      });
      return;
    }

    if (!profile.active) {
      await supabase.auth.signOut();
      queryClient.clear();
      set({
        status: 'signedOut',
        session: null,
        profile: null,
        authMessageKey: 'auth.accountInactive',
      });
      return;
    }

    set({
      status: 'signedIn',
      session,
      profile,
      authMessageKey: null,
    });
  };

  return {
    status: 'loading',
    session: null,
    profile: null,
    authMessageKey: null,
    initialized: false,

    initAuth: () => {
      if (get().initialized) {
        return () => {};
      }
      set({ initialized: true, status: 'loading' });

      let active = true;

      supabase.auth
        .getSession()
        .then(({ data }) => {
          if (!active) return;
          return applySession(data.session);
        })
        .catch(() => {
          if (!active) return;
          set({ status: 'signedOut', session: null, profile: null });
        });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        void applySession(session);
      });

      return () => {
        active = false;
        subscription.unsubscribe();
        set({ initialized: false });
      };
    },

    signIn: async (email: string, password: string) => {
      set({ authMessageKey: null });
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return { errorMessage: error.message };
      }

      if (!data.session?.user) {
        return { errorKey: 'auth.invalidCredentials' };
      }

      const profile = await fetchProfile(data.session.user.id);
      if (!profile) {
        await supabase.auth.signOut();
        queryClient.clear();
        set({
          status: 'signedOut',
          session: null,
          profile: null,
          authMessageKey: 'auth.profileNotFound',
        });
        return { errorKey: 'auth.profileNotFound' };
      }

      if (!profile.active) {
        await supabase.auth.signOut();
        queryClient.clear();
        set({
          status: 'signedOut',
          session: null,
          profile: null,
          authMessageKey: 'auth.accountInactive',
        });
        return { errorKey: 'auth.accountInactive' };
      }

      set({
        status: 'signedIn',
        session: data.session,
        profile,
        authMessageKey: null,
      });

      return {};
    },

    signOut: async () => {
      try {
        await supabase.auth.signOut();
      } finally {
        queryClient.clear();
        set({
          status: 'signedOut',
          session: null,
          profile: null,
          authMessageKey: null,
        });
      }
    },

    clearAuthMessage: () => set({ authMessageKey: null }),
  };
});
