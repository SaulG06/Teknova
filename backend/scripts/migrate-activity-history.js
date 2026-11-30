import { firestore } from '../src/config/firestore.js';

const oldCollection = 'historial_activadad';
const newCollection = 'historial_actividad';

if (!firestore) throw new Error('Firebase Admin no está configurado. Revisa FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL y FIREBASE_PRIVATE_KEY.');

const snapshot = await firestore.collection(oldCollection).get();
let migrated = 0;

for (let index = 0; index < snapshot.docs.length; index += 400) {
  const batch = firestore.batch();
  const chunk = snapshot.docs.slice(index, index + 400);
  chunk.forEach((document) => batch.set(firestore.collection(newCollection).doc(document.id), document.data(), { merge: true }));
  await batch.commit();
  migrated += chunk.length;
}

if (process.env.DELETE_OLD === 'true') {
  for (let index = 0; index < snapshot.docs.length; index += 400) {
    const batch = firestore.batch();
    const chunk = snapshot.docs.slice(index, index + 400);
    chunk.forEach((document) => batch.delete(firestore.collection(oldCollection).doc(document.id)));
    await batch.commit();
  }
  console.log(`Migrados y eliminados ${migrated} documentos: ${oldCollection} -> ${newCollection}`);
} else {
  console.log(`Copiados ${migrated} documentos a ${newCollection}. La colección antigua se conserva; usa DELETE_OLD=true cuando verifiques la migración.`);
}
