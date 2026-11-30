import { api } from './api.js';

const $ = (selector) => document.querySelector(selector);
const money = (value) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(Number(value) || 0);
const session = () => JSON.parse(localStorage.getItem('teknova_session') || 'null');
let currentProduct = null;
let currentVariant = null;

function toast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 3000); }
function closeDetail() { $('#productDetailModal').classList.remove('open'); }
function stars(value) { return '★'.repeat(Number(value) || 0) + '☆'.repeat(5 - (Number(value) || 0)); }

async function renderReviews(productId) {
  const reviews = await api.reviews(productId);
  const list = reviews.length ? reviews.map((review) => `<article class="review-card"><div><strong>${stars(review.calificacion)}</strong><small>${new Date(review.fecha_creacion).toLocaleDateString('es-MX')}</small></div><p>${review.comentario}</p></article>`).join('') : '<div class="review-empty">Este producto aún no tiene reseñas.</div>';
  $('#reviewsList').innerHTML = list;
}

function renderVariantOptions(product, detail) {
  const specifications = new Map((detail?.variantes || []).map((variant) => [variant.id_variante_producto, variant.especificaciones || {}]));
  const variants = product.variants || [];
  $('#detailVariants').innerHTML = variants.map((variant, index) => `<button class="variant-option ${index === 0 ? 'active' : ''}" data-variant-id="${variant.id_variante_producto}"><strong>${variant.nombre_variante || 'Variante'}</strong><small>${money(variant.precio)} · ${variant.stock ?? 0} disponibles</small></button>`).join('');
  const updateVariant = (id) => { currentVariant = variants.find((variant) => variant.id_variante_producto === id) || variants[0]; document.querySelectorAll('.variant-option').forEach((button) => button.classList.toggle('active', button.dataset.variantId === currentVariant?.id_variante_producto)); $('#detailPrice').textContent = money(currentVariant?.precio); $('#detailStock').textContent = `${currentVariant?.stock ?? 0} disponibles`; const variantSpecs = specifications.get(currentVariant?.id_variante_producto) || {}; const specs = Object.keys(variantSpecs).length ? variantSpecs : (product.specs || {}); $('#detailSpecs').innerHTML = Object.entries(specs).filter(([key]) => key.toLowerCase() !== 'imagen').map(([key, value]) => `<span><b>${key}</b>${value}</span>`).join('') || '<span>No hay especificaciones técnicas registradas.</span>'; const image = currentVariant?.imagen || product.image || 'https://images.unsplash.com/photo-1468495244123-6c6c332eeece?w=1000'; const imageElement = $('#detailProductImage'); if (imageElement) { imageElement.src = image; imageElement.alt = `${product.nombre} · ${currentVariant?.nombre_variante || 'Producto'}`; } };
  document.querySelectorAll('.variant-option').forEach((button) => button.onclick = () => updateVariant(button.dataset.variantId));
  updateVariant(variants[0]?.id_variante_producto);
}

async function openDetail(productId) {
  $('#productDetailModal').classList.add('open'); $('#detailContent').innerHTML = '<div class="loading">Cargando detalle...</div>';
  try {
    const product = await api.product(productId); currentProduct = product; const detail = await api.productDetail(productId).catch(() => null);
    const initialImage = product.variants?.[0]?.imagen || product.image || 'https://images.unsplash.com/photo-1468495244123-6c6c332eeece?w=1000';
    $('#detailContent').innerHTML = `<div class="detail-layout"><div class="detail-image"><img id="detailProductImage" src="${initialImage}" alt="${product.nombre}" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1468495244123-6c6c332eeece?w=1000';"></div><div class="detail-info"><small>${product.marca || ''} · ${product.modelo || ''}</small><h1>${product.nombre}</h1><p>${product.descripcion || 'Producto tecnológico de alta calidad.'}</p><strong id="detailPrice" class="detail-price"></strong><span id="detailStock" class="detail-stock"></span><h3>Elige una variante</h3><div id="detailVariants" class="variant-list"></div><div id="detailSpecs" class="detail-specs"></div><button id="detailAdd" class="primary-btn">Agregar variante al carrito</button></div></div><section class="reviews-section"><h2>Reseñas del producto</h2><div id="reviewsList" class="reviews-list"></div><form id="reviewForm" class="review-form"><h3>Escribe una reseña</h3><div class="review-stars"><label>Calificación <select name="calificacion" required><option value="5">5 estrellas</option><option value="4">4 estrellas</option><option value="3">3 estrellas</option><option value="2">2 estrellas</option><option value="1">1 estrella</option></select></label></div><textarea name="comentario" placeholder="Comparte tu opinión" required></textarea><button class="primary-btn" type="submit">Publicar reseña</button></form></section>`;
    renderVariantOptions(product, detail); await renderReviews(productId);
    $('#detailAdd').onclick = async () => { if (!currentVariant?.id_variante_producto) return toast('Este producto no tiene variantes disponibles'); try { await api.addToCart(currentVariant.id_variante_producto); await window.renderCart?.(); toast('Variante agregada al carrito'); } catch (error) { toast(error.message); } };
    $('#reviewForm').onsubmit = async (event) => { event.preventDefault(); if (!session()?.session?.access_token) { closeDetail(); document.querySelector('[data-auth-tab="login"]').click(); $('#authModal').classList.add('open'); return; } const body = Object.fromEntries(new FormData(event.target)); try { await api.addReview(productId, body); event.target.reset(); toast('Reseña publicada'); await renderReviews(productId); } catch (error) { toast(error.message); } };
  } catch (error) { $('#detailContent').innerHTML = `<div class="review-empty">${error.message}</div>`; }
}

document.addEventListener('click', async (event) => { const card = event.target.closest('.product-card'); if (!card || event.target.closest('.add-btn')) return; const button = card.querySelector('.add-btn'); if (!button?.dataset.variant) return; const product = window.__teknovaProducts?.find((item) => item.variants?.some((variant) => variant.id_variante_producto === button.dataset.variant)); if (product) return openDetail(product.id_producto); const products = await api.products(); const fallback = products.find((item) => item.variants?.some((variant) => variant.id_variante_producto === button.dataset.variant)); if (fallback) openDetail(fallback.id_producto); });
document.addEventListener('click', (event) => { if (event.target.matches('#closeProductDetail') || event.target.matches('#productDetailModal')) closeDetail(); });
window.addEventListener('products-loaded', (event) => { window.__teknovaProducts = event.detail; });
