import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type UserCredential,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing. Click Sign In again and select your Google account (if popups are restricted in an embedded frame, open the app in its own browser tab).';
    case 'auth/cancelled-popup-request':
      return 'A sign-in popup is already open. Please finish or close that window and try again.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return `This domain (${window.location.hostname}) is not authorized in Firebase Authentication settings.`;
    case 'auth/network-request-failed':
      return 'Network error while contacting Google Sign-In. Check your internet connection and retry.';
    default:
      return error instanceof Error
        ? error.message
        : 'Unable to complete Google sign-in. Please try again.';
  }
}

let activeSignInPromise: Promise<UserCredential> | null = null;

export async function signInWithGoogle(): Promise<UserCredential> {
  if (activeSignInPromise) {
    return activeSignInPromise;
  }
  activeSignInPromise = signInWithPopup(auth, googleAuthProvider).finally(() => {
    activeSignInPromise = null;
  });
  return activeSignInPromise;
}

export const logOut = () => signOut(auth);

export async function authFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required. Please sign in first.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
