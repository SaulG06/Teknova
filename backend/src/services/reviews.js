import { randomUUID } from 'node:crypto';
import { firestore } from '../config/firestore.js';
import { firestoreCollections } from '../config/firestoreCollections.js';

export async function listReviews(productId) {
  if (!firestore) return [];
  const snapshot = await firestore.collection(firestoreCollections.review).where('id_producto', '==', productId).get();
  return snapshot.docs.map((doc) => ({ id_resena: doc.id, ...doc.data() })).sort((a, b) => new Date(b.fecha_creacion) - new Date(a.fecha_creacion));
}

export async function createReview(productId, userId, input) {
  if (!firestore) throw new Error('Firestore no está configurado');
  const calificacion = Number(input.calificacion);
  const comentario = String(input.comentario || '').trim();
  if (!Number.isInteger(calificacion) || calificacion < 1 || calificacion > 5 || !comentario) throw Object.assign(new Error('La calificación debe ser de 1 a 5 y el comentario es obligatorio'), { status: 400 });
  const review = {
    id_producto: productId,
    id_usuario: userId,
    calificacion,
    comentario,
    imagen: Array.isArray(input.imagen) ? input.imagen : [],
    fecha_creacion: new Date().toISOString(),
    estado: 'Publicado'
  };
  const reference = firestore.collection(firestoreCollections.review).doc(randomUUID());
  await reference.set(review);
  return { id_resena: reference.id, ...review };
}
