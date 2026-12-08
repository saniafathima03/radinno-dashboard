import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { COMPANY_ID } from '@/lib/companyConfig';
import { getFirebaseErrorMessage } from '@/lib/authErrors';
import { auth, db } from '@/lib/firebase';
import type { UserProfile } from '@/types/domain';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  profileError: string | null;
  isAuthorizedUser: boolean;
  isAdmin: boolean;
  isDisabled: boolean;
  signOut: () => Promise<void>;
  retryProfileListener: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [listenerNonce, setListenerNonce] = useState(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthLoading(false);
      if (!user) {
        setProfile(null);
        setProfileLoading(false);
        setProfileError(null);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!firebaseUser) return;

    setProfileLoading(true);
    setProfileError(null);

    const userRef = doc(db, 'users', firebaseUser.uid);
    const unsubscribe = onSnapshot(
      userRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setProfile(null);
        } else {
          const data = snapshot.data();
          setProfile({
            uid: snapshot.id,
            name: typeof data.name === 'string' ? data.name : firebaseUser.displayName ?? '',
            username: typeof data.username === 'string' ? data.username : '',
            contact:
              typeof data.contact === 'string'
                ? data.contact
                : typeof data.email === 'string'
                  ? data.email
                  : firebaseUser.email ?? '',
            email: typeof data.email === 'string' ? data.email : firebaseUser.email ?? '',
            companyId: typeof data.companyId === 'string' && data.companyId ? data.companyId : COMPANY_ID,
            role: data.role === 'admin' ? 'admin' : 'user',
            status: data.status === 'disabled' ? 'disabled' : 'active',
            createdAt: data.createdAt,
          });
        }
        setProfileLoading(false);
      },
      (error) => {
        setProfileError(getFirebaseErrorMessage(error, 'Failed to load user profile.'));
        setProfileLoading(false);
      }
    );

    return unsubscribe;
  }, [firebaseUser, listenerNonce]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  const retryProfileListener = useCallback(() => {
    setListenerNonce((n) => n + 1);
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const isDisabled = profile?.status === 'disabled';
    const isAdmin = Boolean(
      firebaseUser && profile?.role === 'admin' && profile?.status === 'active'
    );
    const isAuthorizedUser = Boolean(
      firebaseUser && profile && profile.status === 'active'
    );

    return {
      firebaseUser,
      profile,
      loading: authLoading || profileLoading,
      profileError,
      isAuthorizedUser,
      isAdmin,
      isDisabled,
      signOut,
      retryProfileListener,
    };
  }, [authLoading, firebaseUser, profile, profileError, profileLoading, retryProfileListener, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
