import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { env } from './env.js';

let firebaseApp: App | null = null;

export function hasServiceAccountCredentials(): boolean {
  return Boolean(
    env.FIREBASE_PROJECT_ID &&
      env.FIREBASE_PROJECT_ID !== 'your-firebase-project-id' &&
      env.FIREBASE_CLIENT_EMAIL &&
      !env.FIREBASE_CLIENT_EMAIL.includes('your-firebase-project-id') &&
      env.FIREBASE_PRIVATE_KEY &&
      !env.FIREBASE_PRIVATE_KEY.includes('YOUR_KEY')
  );
}

export function isFirebaseConfigured(): boolean {
  if (hasServiceAccountCredentials()) return true;
  return Boolean(
    env.NODE_ENV !== 'production' &&
      env.FIREBASE_PROJECT_ID &&
      env.FIREBASE_PROJECT_ID !== 'your-firebase-project-id'
  );
}

export function getFirebaseAdminApp(): App {
  if (firebaseApp) return firebaseApp;
  const existing = getApps()[0];
  if (existing) {
    firebaseApp = existing;
    return firebaseApp;
  }

  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase Admin credentials are not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY.'
    );
  }

  if (hasServiceAccountCredentials()) {
    firebaseApp = initializeApp({
      credential: cert({
        projectId: env.FIREBASE_PROJECT_ID,
        clientEmail: env.FIREBASE_CLIENT_EMAIL,
        privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
    });
  } else {
    // Non-production fallback: verifies JWT signature, issuer, audience, and expiry via Google public keys
    firebaseApp = initializeApp({
      projectId: env.FIREBASE_PROJECT_ID,
    });
  }

  return firebaseApp;
}

export async function verifyFirebaseIdToken(token: string): Promise<DecodedIdToken> {
  const app = getFirebaseAdminApp();
  return getAuth(app).verifyIdToken(token, hasServiceAccountCredentials());
}
