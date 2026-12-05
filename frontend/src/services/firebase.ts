import { initializeApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

// Firebase web app "ClashForge Web" (frontend/.env.local). Unset = no login; the site runs as the laptop's local user.
const env = import.meta.env;

export const auth: Auth | null =
  env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID
    ? getAuth(
        initializeApp({
          apiKey: env.VITE_FIREBASE_API_KEY,
          authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
          projectId: env.VITE_FIREBASE_PROJECT_ID,
          appId: env.VITE_FIREBASE_APP_ID,
        }),
      )
    : null;
