import { FirebaseError } from 'firebase/app';
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import { ApiRequestError } from './apiClient';
import { auth } from './firebase';
import type { LoginPayload, SignupPayload, UserPublic } from '../types/auth';

// Login is Firebase (Google or email/password). The War Room backend checks the Firebase ID token that
// apiClient sends and keeps each user's data in Supabase.

const DEMO_KEY = 'clashforge_demo';
// shortcut: Firebase has no username field, so it lives in this browser only; move it to Supabase if it must sync.
const usernameKey = (uid: string) => `clashforge_username_${uid}`;

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'No account uses that email.',
  'auth/email-already-in-use': 'An account with that email already exists. Sign in instead.',
  'auth/weak-password': 'Password is too weak.',
  'auth/invalid-email': 'That email address is not valid.',
  'auth/popup-closed-by-user': 'Google sign-in was closed before it finished.',
  'auth/popup-blocked': 'The browser blocked the Google window. Allow pop-ups for this site.',
  'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
  'auth/network-request-failed': 'Cannot reach Google. Check the internet connection.',
  'auth/expired-action-code': 'This reset link has expired. Ask for a new one.',
  'auth/invalid-action-code': 'This reset link is not valid. Ask for a new one.',
};

function firebaseAuth(): Auth {
  if (!auth) {
    throw new ApiRequestError(
      'AUTH_NOT_CONFIGURED',
      'Login is not set up: add the VITE_FIREBASE_* values to frontend/.env.local.',
    );
  }
  return auth;
}

async function run<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof FirebaseError) throw new ApiRequestError(err.code, MESSAGES[err.code] ?? err.message);
    throw err;
  }
}

export const DEMO_USER: UserPublic = {
  user_id: 'local',
  full_name: 'Demo Chief',
  username: 'demo',
  email: '',
  account_type: 'demo',
  is_demo: true,
  created_at: new Date(0).toISOString(),
};

export function toUserPublic(u: User): UserPublic {
  const emailName = u.email?.split('@')[0];
  return {
    user_id: u.uid,
    full_name: u.displayName || emailName || 'Chief',
    username: localStorage.getItem(usernameKey(u.uid)) || emailName || u.uid.slice(0, 8),
    email: u.email ?? '',
    account_type: u.providerData.some((p) => p.providerId === 'google.com') ? 'google' : 'registered',
    is_demo: false,
    created_at: new Date(u.metadata.creationTime ?? Date.now()).toISOString(),
  };
}

export function isDemoSession(): boolean {
  return sessionStorage.getItem(DEMO_KEY) === '1';
}

export function setDemoSession(on: boolean): void {
  if (on) sessionStorage.setItem(DEMO_KEY, '1');
  else sessionStorage.removeItem(DEMO_KEY);
}

export const loginEnabled = auth !== null;

export function signupUser(payload: SignupPayload): Promise<UserPublic> {
  return run(async () => {
    const { user } = await createUserWithEmailAndPassword(firebaseAuth(), payload.email, payload.password);
    await updateProfile(user, { displayName: payload.full_name });
    localStorage.setItem(usernameKey(user.uid), payload.username);
    return toUserPublic(user);
  });
}

export function loginUser(payload: LoginPayload): Promise<UserPublic> {
  return run(async () => {
    const a = firebaseAuth();
    await setPersistence(a, payload.remember_me ? browserLocalPersistence : browserSessionPersistence);
    const { user } = await signInWithEmailAndPassword(a, payload.email, payload.password);
    return toUserPublic(user);
  });
}

export function googleLoginUser(): Promise<UserPublic> {
  return run(async () => toUserPublic((await signInWithPopup(firebaseAuth(), new GoogleAuthProvider())).user));
}

export function forgotPassword(email: string): Promise<{ message: string }> {
  return run(async () => {
    await sendPasswordResetEmail(firebaseAuth(), email);
    return { message: 'If an account uses that email, a reset link is on its way. Check your inbox and spam.' };
  });
}

export function resetPassword(token: string, new_password: string): Promise<{ message: string }> {
  return run(async () => {
    await confirmPasswordReset(firebaseAuth(), token, new_password);
    return { message: 'Password changed. You can sign in now.' };
  });
}

export async function logoutUser(): Promise<void> {
  setDemoSession(false);
  if (auth) await signOut(auth);
}
