import { randomUUID } from 'node:crypto';
import { supabase } from '../config/supabase.js';
import { firestore } from '../config/firestore.js';
import { firestoreCollections } from '../config/firestoreCollections.js';
import { getCart, saveCart } from './cart.js';
import { getProduct } from './catalog.js';

const addressFields = ['calle', 'numero', 'colonia', 'ciudad', 'estado', 'codigo_postal'];

export async function listAddresses(userId) {
  const { data, error } = await supabase.from('direccion').select('*').eq('id_usuario', userId).order('es_principal', { ascending: false }).order('fecha_creacion', { ascending: false });
  if (error) throw error;
  const { data: usedAddresses, error: usedError } = await supabase.from('pedido').select('id_direccion').eq('id_usuario', userId).not('id_direccion', 'is', null);
  if (usedError) throw usedError;
  const usedIds = new Set((usedAddresses || []).map((order) => order.id_direccion));
  return (data || []).map((address) => ({ ...address, usada_en_pedido: usedIds.has(address.id_direccion) }));
}

export async function createAddress(userId, input) {
  input = input || {};
  if (addressFields.some((field) => !String(input[field] || '').trim())) throw Object.assign(new Error('Calle, número, colonia, ciudad, estado y código postal son requeridos'), { status: 400 });
  const address = {
    id_usuario: userId,
    calle: String(input.calle).trim(),
    numero: String(input.numero).trim(),
    colonia: String(input.colonia).trim(),
    ciudad: String(input.ciudad).trim(),
    estado: String(input.estado).trim(),
    codigo_postal: String(input.codigo_postal).trim(),
    pais: String(input.pais || 'México').trim(),
    es_principal: Boolean(input.es_principal)
  };
  const { data, error } = await supabase.from('direccion').insert(address).select('*').single();
  if (error) throw error;
  return data;
}

export async function updateAddress(userId, addressId, input) {
  input = input || {};
  if (addressFields.some((field) => !String(input[field] || '').trim())) throw Object.assign(new Error('Calle, número, colonia, ciudad, estado y código postal son requeridos'), { status: 400 });
  const address = {
    calle: String(input.calle).trim(),
    numero: String(input.numero).trim(),
    colonia: String(input.colonia).trim(),
    ciudad: String(input.ciudad).trim(),
    estado: String(input.estado).trim(),
    codigo_postal: String(input.codigo_postal).trim(),
    pais: String(input.pais || 'México').trim(),
    es_principal: Boolean(input.es_principal)
  };
  if (address.es_principal) await supabase.from('direccion').update({ es_principal: false }).eq('id_usuario', userId).neq('id_direccion', addressId);
  const { data, error } = await supabase.from('direccion').update(address).eq('id_direccion', addressId).eq('id_usuario', userId).select('*').single();
  if (error) throw error;
  return data;
}

export async function deleteAddress(userId, addressId) {
  const { count, error: usageError } = await supabase.from('pedido').select('id_pedido', { count: 'exact', head: true }).eq('id_direccion', addressId).eq('id_usuario', userId);
  if (usageError) throw usageError;
  if (count > 0) throw Object.assign(new Error('No puedes borrar una dirección que ya fue usada en un pedido'), { status: 409 });
  const { data, error } = await supabase.from('direccion').delete().eq('id_direccion', addressId).eq('id_usuario', userId).select('id_direccion').single();
  if (error) throw error;
  return { id_direccion: data.id_direccion, deleted: true };
}

export async function listOrders(userId) {
  const { data, error } = await supabase.from('pedido').select('*, direccion(*), detalle_pedido(*, variante_producto(*, producto(*)))').eq('id_usuario', userId).order('fecha_creacion', { ascending: false });
  if (error) throw error;
  const orders = data || [];
  const productIds = [...new Set(orders.flatMap((order) => (order.detalle_pedido || []).map((line) => line.variante_producto?.id_producto || line.variante_producto?.producto?.id_producto).filter(Boolean)))];
  const products = new Map(await Promise.all(productIds.map(async (id) => [id, await getProduct(id)])));
  return orders.map((order) => ({
    ...order,
    detalle_pedido: (order.detalle_pedido || []).map((line) => {
      const productId = line.variante_producto?.id_producto || line.variante_producto?.producto?.id_producto;
      const product = products.get(productId);
      const variant = product?.variants?.find((item) => item.id_variante_producto === line.id_variante_producto);
      return { ...line, imagen: variant?.imagen || product?.image || '', nombre_producto: product?.nombre || line.variante_producto?.producto?.nombre || 'Producto' };
    })
  }));
}

export async function checkout(userId, { id_direccion, metodo_pago = 'simulado_tarjeta' }) {
  const { data: address, error: addressError } = await supabase.from('direccion').select('*').eq('id_direccion', id_direccion).eq('id_usuario', userId).single();
  if (addressError || !address) throw Object.assign(new Error('Selecciona una dirección válida'), { status: 400 });

  const cart = await getCart(userId);
  if (!cart.productos?.length) throw Object.assign(new Error('El carrito está vacío'), { status: 400 });

  const lines = [];
  let total = 0;
  for (const item of cart.productos) {
    const product = await getProduct(item.id_producto);
    const variant = product?.variants?.find((candidate) => candidate.id_variante_producto === item.id_variante_producto);
    if (!variant || variant.stock < item.cantidad) throw Object.assign(new Error(`Inventario insuficiente para ${product?.nombre || 'producto'}`), { status: 409 });
    const subtotal = Number(variant.precio) * item.cantidad;
    total += subtotal;
    lines.push({ id_variante_producto: variant.id_variante_producto, cantidad: item.cantidad, precio_unitario: variant.precio, subtotal, product });
  }

  const { data: order, error: orderError } = await supabase.from('pedido').insert({ id_usuario: userId, id_direccion, total, estado: 'confirmado' }).select('*').single();
  if (orderError) throw orderError;
  const detailRows = lines.map((line) => ({ id_pedido: order.id_pedido, id_variante_producto: line.id_variante_producto, cantidad: line.cantidad, precio_unitario: line.precio_unitario, subtotal: line.subtotal }));
  const { error: detailError } = await supabase.from('detalle_pedido').insert(detailRows);
  if (detailError) throw detailError;

  for (const line of lines) {
    const { data: inventory } = await supabase.from('inventario').select('stock').eq('id_variante_producto', line.id_variante_producto).single();
    const { error: inventoryError } = await supabase.from('inventario').update({ stock: Math.max(0, inventory.stock - line.cantidad), fecha_actualizacion: new Date().toISOString() }).eq('id_variante_producto', line.id_variante_producto);
    if (inventoryError) throw inventoryError;
  }

  const notification = {
    id: randomUUID(),
    id_usuario: userId,
    titulo: 'Pedido realizado',
    mensaje: 'Tu pedido fue registrado correctamente.',
    tipo: 'pedido',
    visto: false,
    fecha_creacion: new Date().toISOString(),
    pedido: { id_pedido: order.id_pedido, estado_pedido: order.estado }
  };
  await saveCart(userId, { id_usuario: userId, productos: [] });
  if (firestore) {
    try { await firestore.collection(firestoreCollections.notification).doc(notification.id).set(notification); }
    catch (notificationError) { console.error('No se pudo guardar la notificación del pedido:', notificationError.message); }
  }
  return { ...order, metodo_pago, productos: detailRows, notification };
}
