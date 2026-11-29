import { firestore } from '../config/firestore.js';
import { firestoreCollections } from '../config/firestoreCollections.js';
import { demo } from '../data/demo.js';

function normalizeCart(userId, cart = {}) {
  const productos = Array.isArray(cart.productos) ? cart.productos : [];
  return {
    id_usuario: userId,
    productos: productos.filter((item) => item && item.id_producto && item.id_variante_producto).map((item) => ({
      id_producto: String(item.id_producto),
      id_variante_producto: String(item.id_variante_producto),
      cantidad: Math.max(1, Number(item.cantidad) || 1),
      fecha_agregado: item.fecha_agregado || new Date().toISOString()
    }))
  };
}

export async function getCart(userId) {
  if (firestore) { const snap = await firestore.collection(firestoreCollections.cart).doc(userId).get(); return normalizeCart(userId, snap.exists ? snap.data() : {}); }
  return normalizeCart(userId, demo.carts.get(userId));
}
export async function saveCart(userId, cart) {
  const normalizedCart = normalizeCart(userId, cart);
  if (firestore) await firestore.collection(firestoreCollections.cart).doc(userId).set(normalizedCart);
  else demo.carts.set(userId, normalizedCart);
  return normalizedCart;
}
