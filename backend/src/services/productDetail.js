import { firestore } from '../config/firestore.js';
import { firestoreCollections } from '../config/firestoreCollections.js';

function normalizeProductDetail(detail) {
  if (!detail?.id_producto || !Array.isArray(detail.variantes)) {
    throw new Error('El detalle requiere id_producto y un arreglo de variantes');
  }

  const toSpecifications = (value) => {
    if (!value) return {};
    if (typeof value === 'string') {
      try { value = JSON.parse(value); } catch { return {}; }
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [String(key), String(item ?? '')]));
  };

  return {
    id_producto: detail.id_producto,
    variantes: detail.variantes.filter(Boolean).map((variant) => ({
      id_variante_producto: variant.id_variante_producto,
      especificaciones: toSpecifications(variant.especificaciones),
      imagen: String(variant.imagen || toSpecifications(variant.especificaciones).imagen || '')
    })),
    fecha_actualizacion: detail.fecha_actualizacion || new Date().toISOString()
  };
}

export async function getProductDetail(productId) {
  if (!firestore) return null;
  const snapshot = await firestore.collection(firestoreCollections.productDetail).doc(productId).get();
  return snapshot.exists ? normalizeProductDetail(snapshot.data()) : null;
}

export async function saveProductDetail(detail) {
  const normalized = normalizeProductDetail(detail);
  if (firestore) {
    await firestore.collection(firestoreCollections.productDetail).doc(normalized.id_producto).set(normalized);
  }
  return normalized;
}
