import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { supabase } from './supabaseClient';
import firebase from 'firebase/compat/app';

interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  provider?: string;
}

interface AuthContextType {
  user: User | null;
  logout: () => Promise<void>;
  loading: boolean;
  syncProfile: (userData: { uid: string, email: string | null, displayName: string | null }, username?: string) => Promise<void>;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// FIX: Persist user to localStorage so tab switches never lose session
const USER_STORAGE_KEY = 'twsai_user_cache';

const saveUserToStorage = (user: User | null) => {
  try {
    if (user) localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_STORAGE_KEY);
  } catch (e) {}
};

const loadUserFromStorage = (): User | null => {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // FIX: Initialize from localStorage immediately — no blank flash on tab return
  const [user, setUserState] = useState<User | null>(loadUserFromStorage());
  const [loading, setLoading] = useState(true);
  const authChecked = useRef(false);
  // FIX: Track if user intentionally logged out (don't restore cache after logout)
  const intentionalLogout = useRef(false);

  const setUser = (u: User | null) => {
    setUserState(u);
    saveUserToStorage(u);
  };

  const syncProfile = async (userData: { uid: string, email: string | null, displayName: string | null }, username?: string) => {
    try {
      const { data } = await supabase.from('profiles').select('*').eq('firebase_uid', userData.uid).maybeSingle();
      if (!data) {
        await supabase.from('profiles').insert([{
          firebase_uid: userData.uid,
          email: userData.email,
          display_name: username || userData.displayName || 'Student',
          created_at: new Date().toISOString(),
          level: 1,
          current_xp: 0,
          next_level_xp: 500
        }]);
      }
    } catch (e) {
      console.warn('Profile sync delay', e);
    }
  };

  useEffect(() => {
    let mounted = true;

    // Safety timeout — if Supabase doesn't respond in 4s, use cached user
    const safetyTimer = setTimeout(() => {
      if (mounted && loading) {
        console.warn('Auth check timed out — using cached session');
        setLoading(false);
      }
    }, 4000);

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;

      // FIX: Ignore SIGNED_OUT events caused by tab visibility changes
      // Only process SIGNED_OUT if user intentionally logged out
      if (event === 'SIGNED_OUT' && !intentionalLogout.current) {
        // Tab was suspended — Supabase fired a false SIGNED_OUT
        // Keep existing user state, don't clear it
        setLoading(false);
        clearTimeout(safetyTimer);
        return;
      }

      if (session?.user) {
        const userData: User = {
          uid: session.user.id,
          email: session.user.email || null,
          displayName: session.user.user_metadata?.display_name || session.user.user_metadata?.full_name || 'Student',
          photoURL: null,
          provider: 'supabase'
        };
        setUser(userData);
        // Don't await — don't block UI for profile sync
        syncProfile(userData).catch(() => {});
      } else if (event === 'SIGNED_OUT' && intentionalLogout.current) {
        // Real logout — clear everything
        setUser(null);
      }

      setLoading(false);
      clearTimeout(safetyTimer);
      authChecked.current = true;
    });

    // FIX: On tab return, silently revalidate session without clearing user
    const handleVisibility = async () => {
      if (!document.hidden && user) {
        // Silently refresh session in background — don't touch UI state
        supabase.auth.getSession().then(({ data: { session } }) => {
          if (session?.user && mounted) {
            // Session still valid — optionally refresh user data
            const userData: User = {
              uid: session.user.id,
              email: session.user.email || null,
              displayName: session.user.user_metadata?.display_name || session.user.user_metadata?.full_name || 'Student',
              photoURL: null,
              provider: 'supabase'
            };
            setUser(userData);
          }
          // If no session but we have cached user, keep them logged in
          // They'll get kicked out on next API call if truly expired
        }).catch(() => {});
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      mounted = false;
      subscription.unsubscribe();
      clearTimeout(safetyTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const logout = async () => {
    try {
      intentionalLogout.current = true;
      setLoading(true);
      saveUserToStorage(null);
      await supabase.auth.signOut();
      if (firebase.apps.length > 0) {
        try { await firebase.auth().signOut(); } catch (e) {}
      }
      localStorage.clear();
      sessionStorage.clear();
      setUserState(null);
      window.location.href = window.location.origin;
    } catch (error) {
      console.error('Logout error', error);
      window.location.reload();
    }
  };

  return (
    <AuthContext.Provider value={{ user, logout, loading, syncProfile, setUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
