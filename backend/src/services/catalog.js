import { supabase } from '../config/supabase.js';
import { demo } from '../data/demo.js';
import { getProductDetail } from './productDetail.js';

function normalizeProduct(product) {
  if (!product) return product;
  const variants = product.variants || product.variante_producto || [];
  return {
    ...product,
    categoria: product.categoria || null,
    variants: variants.map((variant) => ({
      ...variant,
      stock: variant.stock ?? variant.inventario?.stock ?? variant.inventario?.[0]?.stock ?? 0
    }))
  };
}

async function enrichProductImages(products) {
  return Promise.all(products.map(async (product) => {
    const detail = await getProductDetail(product.id_producto).catch(() => null);
    const detailByVariant = new Map((detail?.variantes || []).map((variant) => [variant.id_variante_producto, variant]));
    const variants = (product.variants || []).map((variant) => ({
      ...variant,
      imagen: variant.imagen || detailByVariant.get(variant.id_variante_producto)?.imagen || detailByVariant.get(variant.id_variante_producto)?.especificaciones?.imagen || ''
    }));
    return {
      ...product,
      variants,
      image: product.image || variants.find((variant) => variant.imagen)?.imagen || ''
    };
  }));
}

export async function listProducts({ search = '', category = '', sort = 'popular' } = {}) {
  if (supabase) {
    let query = supabase.from('producto').select('*, categoria(*), variante_producto(*, inventario(*))').eq('estado', 'activo');
    if (search) query = query.or(`nombre.ilike.%${search}%,marca.ilike.%${search}%,modelo.ilike.%${search}%`);
    if (category) query = query.eq('id_categoria', category);
    const { data, error } = await query;
    if (error) throw error;
    return enrichProductImages((data || []).map(normalizeProduct));
  }
  let result = demo.products.filter(p => (!search || `${p.nombre} ${p.marca} ${p.modelo}`.toLowerCase().includes(search.toLowerCase())) && (!category || p.id_categoria === category));
  if (sort === 'price-asc') result = result.toSorted((a, b) => a.variants[0].precio - b.variants[0].precio);
  if (sort === 'price-desc') result = result.toSorted((a, b) => b.variants[0].precio - a.variants[0].precio);
  return enrichProductImages(result.map(normalizeProduct));
}

export async function getProduct(id) {
  if (supabase) {
    const { data, error } = await supabase.from('producto').select('*, categoria(*), variante_producto(*, inventario(*))').eq('id_producto', id).single();
    if (error) throw error;
    const [normalized] = await enrichProductImages([normalizeProduct(data)]);
    return normalized;
  }
  const product = demo.products.find(p => p.id_producto === id);
  if (!product) return null;
  const [normalized] = await enrichProductImages([normalizeProduct(product)]);
  return normalized;
}
