import { supabase } from '../config/supabase.js';
import { firestore } from '../config/firestore.js';
import { firestoreCollections } from '../config/firestoreCollections.js';
import { getProduct } from './catalog.js';

function adminError(message, status = 400) { return Object.assign(new Error(message), { status }); }

export async function recordAdminActivity({ id_usuario, accion, descripcion, entidad = '', id_entidad = '' }) {
  if (!firestore) return null;
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const activity = { id_actividad: id, id_usuario, accion, descripcion, entidad, id_entidad, fecha_creacion: new Date().toISOString() };
  await firestore.collection(firestoreCollections.activityHistory).doc(id).set(activity);
  return activity;
}

export async function adminSummary() {
  const [{ data: products, error: productsError }, { data: orders, error: ordersError }, { data: inventory, error: inventoryError }] = await Promise.all([
    supabase.from('producto').select('id_producto', { count: 'exact' }),
    supabase.from('pedido').select('total,estado'),
    supabase.from('inventario').select('stock').lte('stock', 8)
  ]);
  if (productsError || ordersError || inventoryError) throw productsError || ordersError || inventoryError;
  return {
    products: products?.length || 0,
    orders: orders?.length || 0,
    sales: (orders || []).reduce((sum, order) => sum + Number(order.total || 0), 0),
    lowStock: inventory?.length || 0,
    pending: (orders || []).filter((order) => order.estado === 'pendiente').length
  };
}

export async function adminProducts() {
  const { data, error } = await supabase.from('producto').select('*, categoria(*), variante_producto(*, inventario(*))').order('fecha_creacion', { ascending: false });
  if (error) throw error;
  return (data || []).map((product) => ({ ...product, variants: (product.variante_producto || []).map((variant) => ({ ...variant, stock: variant.inventario?.[0]?.stock ?? variant.inventario?.stock ?? 0 })) }));
}

export async function adminCategories() {
  const { data, error } = await supabase.from('categoria').select('id_categoria,nombre,descripcion').order('nombre');
  if (error) throw error;
  return data || [];
}

export async function createAdminProduct(input) {
  if (!input.nombre || !input.id_categoria) throw adminError('Nombre y categoría son requeridos');
  const { data, error } = await supabase.from('producto').insert({ nombre: input.nombre, id_categoria: input.id_categoria, descripcion: input.descripcion || '', marca: input.marca || '', modelo: input.modelo || '', estado: input.estado || 'activo' }).select('*').single();
  if (error) throw error;
  return data;
}

export async function createAdminVariant(productId, input) {
  if (!input.nombre_variante || !input.sku || input.precio === undefined) throw adminError('Nombre de variante, SKU y precio son requeridos');
  const { data: variant, error } = await supabase.from('variante_producto').insert({ id_producto: productId, nombre_variante: input.nombre_variante, sku: input.sku, precio: Number(input.precio), estado: input.estado || 'activo' }).select('*').single();
  if (error) throw error;
  const { error: inventoryError } = await supabase.from('inventario').insert({ id_variante_producto: variant.id_variante_producto, stock: Math.max(0, Number(input.stock || 0)) });
  if (inventoryError) throw inventoryError;
  return variant;
}

export async function updateAdminProduct(productId, input) {
  const allowed = ['nombre', 'descripcion', 'marca', 'modelo', 'id_categoria', 'estado'];
  const values = Object.fromEntries(allowed.filter((key) => input[key] !== undefined).map((key) => [key, input[key]]));
  if (!Object.keys(values).length) throw adminError('No hay campos para actualizar');
  values.fecha_actualizacion = new Date().toISOString();
  const { data, error } = await supabase.from('producto').update(values).eq('id_producto', productId).select('*').single();
  if (error) throw error;
  return data;
}

export async function deleteAdminProduct(productId) {
  const { error } = await supabase.from('producto').delete().eq('id_producto', productId);
  if (error) { if (error.code === '23503') throw adminError('No se puede eliminar: el producto tiene variantes o pedidos relacionados', 409); throw error; }
  return { ok: true };
}

export async function updateAdminVariant(variantId, input) {
  const allowed = ['sku', 'nombre_variante', 'precio', 'estado'];
  const values = Object.fromEntries(allowed.filter((key) => input[key] !== undefined).map((key) => [key, input[key]]));
  if (values.precio !== undefined && Number(values.precio) < 0) throw adminError('El precio no puede ser negativo');
  const { data, error } = await supabase.from('variante_producto').update(values).eq('id_variante_producto', variantId).select('*').single();
  if (error) throw error;
  if (input.stock !== undefined) {
    const { error: inventoryError } = await supabase.from('inventario').update({ stock: Math.max(0, Number(input.stock)), fecha_actualizacion: new Date().toISOString() }).eq('id_variante_producto', variantId);
    if (inventoryError) throw inventoryError;
  }
  return data;
}

export async function deleteAdminVariant(variantId) {
  const { error } = await supabase.from('variante_producto').delete().eq('id_variante_producto', variantId);
  if (error) { if (error.code === '23503') throw adminError('No se puede eliminar: la variante tiene inventario o pedidos relacionados', 409); throw error; }
  return { ok: true };
}

export async function adminOrders() {
  const { data, error } = await supabase.from('pedido').select('*, usuario(id_usuario,nombre_completo,email), direccion(*), detalle_pedido(*, variante_producto(*, producto(*)))').order('fecha_creacion', { ascending: false });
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

export async function adminUsers() {
  const { data: authData, error: authError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (authError) throw authError;
  const { data: profiles, error: profileError } = await supabase.from('usuario').select('id_usuario,nombre_completo,email,telefono,rol,fecha_creacion').order('fecha_creacion', { ascending: false });
  if (profileError) throw profileError;
  const known = new Set((profiles || []).map((profile) => profile.id_usuario));
  for (const user of authData.users) {
    if (!known.has(user.id)) await supabase.from('usuario').upsert({ id_usuario: user.id, nombre_completo: user.user_metadata?.nombre_completo || user.email?.split('@')[0] || 'Cliente', email: user.email, telefono: user.user_metadata?.telefono || '', rol: 'cliente' }, { onConflict: 'id_usuario' });
  }
  const { data, error } = await supabase.from('usuario').select('id_usuario,nombre_completo,email,telefono,rol,fecha_creacion').neq('rol', 'administrador').order('fecha_creacion', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createAdminUser(input) {
  if (!input.nombre_completo || !input.email || !input.telefono || !input.password || input.password.length < 6) throw adminError('Nombre, correo, teléfono y contraseña de mínimo 6 caracteres son requeridos');
  const { data, error } = await supabase.auth.admin.createUser({ email: input.email.trim().toLowerCase(), password: input.password, email_confirm: true, user_metadata: { nombre_completo: input.nombre_completo, telefono: input.telefono } });
  if (error) { if (error.code === 'email_exists') throw adminError('Ya existe un usuario con ese correo', 409); throw error; }
  const { data: profile, error: profileError } = await supabase.from('usuario').upsert({ id_usuario: data.user.id, nombre_completo: input.nombre_completo, email: data.user.email, telefono: input.telefono, rol: 'cliente' }, { onConflict: 'id_usuario' }).select('id_usuario,nombre_completo,email,telefono,rol,fecha_creacion').single();
  if (profileError) { await supabase.auth.admin.deleteUser(data.user.id); throw profileError; }
  return profile;
}

export async function updateAdminUser(userId, input) {
  const values = Object.fromEntries(['nombre_completo', 'telefono'].filter((key) => input[key] !== undefined).map((key) => [key, String(input[key]).trim()]));
  if (!values.nombre_completo || !values.telefono) throw adminError('Nombre y teléfono son requeridos');
  const { data: authData, error: authError } = await supabase.auth.admin.updateUserById(userId, { user_metadata: { nombre_completo: values.nombre_completo, telefono: values.telefono } });
  if (authError) throw authError;
  const { data, error } = await supabase.from('usuario').update(values).eq('id_usuario', userId).neq('rol', 'administrador').select('id_usuario,nombre_completo,email,telefono,rol,fecha_creacion').single();
  if (error) throw error;
  return data || authData.user;
}

export async function deleteAdminUser(userId) {
  const { data: profile } = await supabase.from('usuario').select('rol').eq('id_usuario', userId).single();
  if (profile?.rol === 'administrador') throw adminError('No se puede eliminar una cuenta de administrador', 403);
  const { error } = await supabase.auth.admin.deleteUser(userId);
  if (error) throw error;
  return { ok: true };
}

export async function adminActivities() {
  if (!firestore) return [];
  const snapshot = await firestore.collection(firestoreCollections.activityHistory).get();
  return snapshot.docs.map((doc) => ({ id_actividad: doc.id, ...doc.data() })).sort((a, b) => new Date(b.fecha_creacion || 0) - new Date(a.fecha_creacion || 0));
}
