import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, setPersistence, browserSessionPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

// Check whether Firebase credentials have been supplied in .env
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  firebaseConfig.apiKey !== 'your_api_key_here'
);

let app = null;
let auth = null;
let db = null;
let storage = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    auth = getAuth(app);
    try {
      setPersistence(auth, browserSessionPersistence).catch(() => {});
    } catch {}
    db = getFirestore(app);
    try {
      if (firebaseConfig.storageBucket) {
        storage = getStorage(app);
      }
    } catch {
      // Storage is optional; the app works completely free without it
    }
  } catch (error) {
    console.error('Failed to initialize Firebase:', error);
  }
} else {
  console.info(
    'ℹ️ Firebase is not fully configured yet. Add your VITE_FIREBASE_* credentials in .env to connect live Firebase.'
  );
}

export { app, auth, db, storage };
export default app;
