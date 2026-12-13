import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { create } from 'zustand';
import { isFirebaseClientConfigured } from '@/config/env';
import { getFirebaseClientAuth, googleProvider } from '@/config/firebase';

interface AuthState {
  user: User | null;
  initialized: boolean;
  loading: boolean;
  error: string | null;
  initListener: () => () => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  initialized: false,
  loading: false,
  error: null,
  initListener: () => {
    const auth = getFirebaseClientAuth();
    if (!auth) {
      set({ user: null, initialized: true });
      return () => {};
    }
    return onAuthStateChanged(auth, (firebaseUser) => {
      set({ user: firebaseUser, initialized: true });
    });
  },
  loginWithEmail: async (email, password) => {
    const auth = getFirebaseClientAuth();
    if (!auth || !isFirebaseClientConfigured()) {
      set({ error: 'Firebase client config is missing in .env' });
      return;
    }
    set({ loading: true, error: null });
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Sign-in failed' });
    } finally {
      set({ loading: false });
    }
  },
  registerWithEmail: async (email, password, displayName) => {
    const auth = getFirebaseClientAuth();
    if (!auth || !isFirebaseClientConfigured()) {
      set({ error: 'Firebase client config is missing in .env' });
      return;
    }
    set({ loading: true, error: null });
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (displayName.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() });
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Registration failed' });
    } finally {
      set({ loading: false });
    }
  },
  loginWithGoogle: async () => {
    const auth = getFirebaseClientAuth();
    if (!auth || !isFirebaseClientConfigured()) {
      set({ error: 'Firebase client config is missing in .env' });
      return;
    }
    set({ loading: true, error: null });
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Google sign-in failed' });
    } finally {
      set({ loading: false });
    }
  },
  logout: async () => {
    const auth = getFirebaseClientAuth();
    if (!auth) return;
    await signOut(auth);
    set({ user: null });
  },
  getIdToken: async () => {
    const currentUser = get().user;
    if (!currentUser) return null;
    return currentUser.getIdToken();
  },
  clearError: () => set({ error: null }),
}));
