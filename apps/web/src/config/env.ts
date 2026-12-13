export const webEnv = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1',
  socketUrl: import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000',
  tldrawLicenseKey: import.meta.env.VITE_TLDRAW_LICENSE_KEY || '',
  firebase: {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  },
};

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    webEnv.firebase.apiKey &&
      webEnv.firebase.authDomain &&
      webEnv.firebase.projectId &&
      webEnv.firebase.appId
  );
}
