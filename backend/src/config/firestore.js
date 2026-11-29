import admin from 'firebase-admin';
import { env } from './env.js';

let firestore = null;
const hasPemKey = env.firebasePrivateKey
  && env.firebasePrivateKey.includes('-----BEGIN PRIVATE KEY-----')
  && env.firebasePrivateKey.includes('-----END PRIVATE KEY-----')
  && !env.firebasePrivateKey.includes('YOUR_KEY')
  && env.firebasePrivateKey.length > 200;

if (env.firebaseProjectId && env.firebaseClientEmail && hasPemKey) {
  try {
    admin.initializeApp({ credential: admin.credential.cert({ projectId: env.firebaseProjectId, clientEmail: env.firebaseClientEmail, privateKey: env.firebasePrivateKey }) });
    firestore = admin.firestore();
  } catch (error) {
    console.warn(`Firebase Admin deshabilitado: ${error.message}`);
  }
} else if (env.firebaseProjectId || env.firebaseClientEmail || env.firebasePrivateKey) {
  console.warn('Firebase Admin deshabilitado: FIREBASE_PRIVATE_KEY no parece una clave PEM válida. Se usará el modo demo.');
}
export { firestore };
