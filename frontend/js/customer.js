import { api } from './api.js';

const $ = (selector) => document.querySelector(selector);
const money = (value) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(Number(value) || 0);
const session = () => JSON.parse(localStorage.getItem('teknova_session') || 'null');
let currentTab = 'orders';

function toast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 3000); }
function closeCart() { $('#cartDrawer').classList.remove('open'); $('#overlay').classList.remove('open'); }

function openCustomer(tab = 'orders') {
  if (!session()?.session?.access_token) { document.querySelector('[data-auth-tab="login"]').click(); $('#authModal').classList.add('open'); return; }
  currentTab = tab;
  $('#storeView').classList.add('hidden'); $('#adminView').classList.add('hidden'); $('footer').classList.add('hidden'); $('#customerView').classList.remove('hidden');
  document.querySelectorAll('[data-customer-tab]').forEach((button) => button.classList.toggle('active', button.dataset.customerTab === tab));
  renderCustomer();
}

function closeCustomer() { $('#customerView').classList.add('hidden'); $('#storeView').classList.remove('hidden'); $('footer').classList.remove('hidden'); }
function refreshAdminButton() { const button = $('#adminButton'); const isAdmin = session()?.user?.rol === 'administrador'; button.classList.toggle('hidden', !isAdmin); }

async function renderOrders() {
  $('.customer-tabs').classList.remove('hidden');
  $('#customerTitle').textContent = 'Mis pedidos';
  const orders = await api.myOrders();
  const statusLabel = (status) => { const value = String(status || 'pendiente').replaceAll('_', ' ').toLowerCase(); return value.charAt(0).toUpperCase() + value.slice(1); };
  $('#customerPanel').innerHTML = orders.length ? orders.map((order) => `<details class="customer-order"><summary class="order-summary"><div class="order-summary-main"><span class="order-kicker">PEDIDO</span><strong>#${order.id_pedido.slice(0, 8)}</strong><small>${new Date(order.fecha_creacion).toLocaleString('es-MX')}</small></div><div class="order-summary-status"><span class="status active-status">${statusLabel(order.estado)}</span><span class="order-summary-toggle">Ver productos <span>↓</span></span></div><div class="order-summary-total"><small>Total</small><b>${money(order.total)}</b></div></summary><div class="order-body"><div class="order-address"><span>ENTREGA</span><strong>${order.direccion ? `${order.direccion.calle} ${order.direccion.numero}, ${order.direccion.colonia}, ${order.direccion.ciudad}` : 'Sin dirección'}</strong></div><div class="order-products"><div class="order-products-head"><span>Producto</span><span>Cantidad</span><span>Precio</span><span>Subtotal</span></div>${(order.detalle_pedido || []).length ? (order.detalle_pedido || []).map((line) => `<article class="order-product"><img src="${line.imagen || 'https://images.unsplash.com/photo-1468495244123-6c6c332eeece?w=300'}" alt="${line.nombre_producto || line.variante_producto?.producto?.nombre || 'Producto'}" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1468495244123-6c6c332eeece?w=300';"><div><strong>${line.nombre_producto || line.variante_producto?.producto?.nombre || 'Producto'}</strong><small>${line.variante_producto?.nombre_variante || 'Variante'}</small></div><span>${line.cantidad}</span><span>${money(line.precio_unitario)}</span><b>${money(line.subtotal)}</b></article>`).join('') : '<p class="customer-empty">No hay productos registrados en este pedido.</p>'}</div></div></details>`).join('') : '<div class="customer-empty">Todavía no tienes pedidos.</div>';
}

async function renderAddresses() {
  $('.customer-tabs').classList.remove('hidden');
  $('#customerTitle').textContent = 'Mis direcciones';
  const addresses = await api.addresses();
  const formMarkup = (address = null) => `<form id="addressForm" class="address-form"><h2>${address ? 'Modificar dirección' : 'Agregar dirección'}</h2><div class="address-fields"><label>Calle<input name="calle" value="${address?.calle || ''}" placeholder="Ej. Avenida Reforma" required></label><label>Número<input name="numero" value="${address?.numero || ''}" placeholder="Ej. 123" required></label><label>Colonia<input name="colonia" value="${address?.colonia || ''}" placeholder="Ej. Centro" required></label><label>Ciudad<input name="ciudad" value="${address?.ciudad || ''}" placeholder="Ej. Ciudad de México" required></label><label>Estado<input name="estado" value="${address?.estado || ''}" placeholder="Ej. CDMX" required></label><label>Código postal<input name="codigo_postal" value="${address?.codigo_postal || ''}" placeholder="Ej. 06000" required></label><label>País<input name="pais" value="${address?.pais || 'México'}" placeholder="País"></label><label class="address-checkbox"><input type="checkbox" name="es_principal" ${address?.es_principal ? 'checked' : ''}> Usar como dirección principal</label></div><div class="address-form-actions"><button class="primary-btn" type="submit">${address ? 'Guardar cambios' : 'Guardar dirección'}</button>${address ? '<button class="secondary-btn" type="button" id="cancelAddressEdit">Cancelar</button>' : ''}</div></form>`;
  const addressMarkup = addresses.length ? addresses.map((address) => `<article class="address-card"><div><strong>${address.es_principal ? 'Principal · ' : ''}${address.calle} ${address.numero}</strong><span>${address.colonia}, ${address.ciudad}, ${address.estado}, C.P. ${address.codigo_postal}</span><small>${address.pais}</small></div><div class="address-actions"><button class="icon-action" data-edit-address="${address.id_direccion}" title="Modificar dirección" aria-label="Modificar dirección">✎</button><button class="icon-action" data-delete-address="${address.id_direccion}" title="${address.usada_en_pedido ? 'No se puede borrar: fue usada en un pedido' : 'Borrar dirección'}" aria-label="${address.usada_en_pedido ? 'Dirección usada en un pedido' : 'Borrar dirección'}" ${address.usada_en_pedido ? 'disabled' : ''}>🗑</button></div></article>`).join('') : '<div class="customer-empty">No tienes direcciones guardadas.</div>';
  $('#customerPanel').innerHTML = formMarkup() + `<div class="address-list">${addressMarkup}</div>`;
  const bindForm = (address = null) => { $('#addressForm').onsubmit = async (event) => { event.preventDefault(); const body = Object.fromEntries(new FormData(event.target)); body.es_principal = event.target.es_principal.checked; try { if (address) await api.updateAddress(address.id_direccion, body); else await api.addAddress(body); toast(address ? 'Dirección actualizada' : 'Dirección guardada'); await renderAddresses(); } catch (error) { toast(error.message); } }; if (address) $('#cancelAddressEdit').onclick = () => renderAddresses(); };
  bindForm();
  document.querySelectorAll('[data-edit-address]').forEach((button) => button.onclick = () => { const address = addresses.find((item) => item.id_direccion === button.dataset.editAddress); $('#addressForm').outerHTML = formMarkup(address); bindForm(address); $('#addressForm').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  document.querySelectorAll('[data-delete-address]:not([disabled])').forEach((button) => button.onclick = async () => { if (!await window.confirmDialog?.('Eliminar dirección', 'La dirección se eliminará permanentemente y esta acción no se puede deshacer.')) return; try { await api.deleteAddress(button.dataset.deleteAddress); toast('Dirección eliminada'); await renderAddresses(); } catch (error) { toast(error.message); } });
}

async function renderCheckout() {
  $('.customer-tabs').classList.add('hidden');
  $('#customerTitle').textContent = 'Confirmar compra';
  const [addresses, cart] = await Promise.all([api.addresses(), api.cart()]);
  if (!cart.productos?.length) { closeCustomer(); window.showStore?.(); return; }
  let total = 0;
  const lines = [];
  for (const item of cart.productos) { const product = await api.product(item.id_producto); const variant = product.variants?.find((candidate) => candidate.id_variante_producto === item.id_variante_producto); const subtotal = Number(variant?.precio || 0) * item.cantidad; total += subtotal; lines.push({ item, product, variant, subtotal }); }
  $('#customerPanel').innerHTML = `<div class="checkout-layout"><div><h2>Resumen del pedido</h2><div class="checkout-lines">${lines.map(({ item, product, variant, subtotal }) => `<article class="checkout-line"><div><strong>${product.nombre}</strong><small>${variant?.nombre_variante || 'Variante'} · ${item.cantidad} × ${money(variant?.precio || 0)}</small></div><b>${money(subtotal)}</b><button class="remove-checkout-item" data-remove-checkout="${item.id_variante_producto}" aria-label="Quitar producto">×</button></article>`).join('')}</div><h2>Selecciona una dirección</h2><div class="checkout-addresses">${addresses.length ? addresses.map((address, index) => `<label class="address-option"><input type="radio" name="checkoutAddress" value="${address.id_direccion}" ${index === 0 || address.es_principal ? 'checked' : ''}><span><strong>${address.calle} ${address.numero}</strong><small>${address.colonia}, ${address.ciudad}, ${address.estado}, C.P. ${address.codigo_postal}</small></span></label>`).join('') : '<div class="customer-empty">Agrega una dirección antes de comprar.</div>'}</div><button class="secondary-btn" id="addAddressFromCheckout">+ Agregar nueva dirección</button><form id="checkoutAddressForm" class="address-form hidden"><h2>Nueva dirección</h2><div class="address-fields"><label>Calle<input name="calle" placeholder="Ej. Avenida Reforma" required></label><label>Número<input name="numero" placeholder="Ej. 123" required></label><label>Colonia<input name="colonia" placeholder="Ej. Centro" required></label><label>Ciudad<input name="ciudad" placeholder="Ej. Ciudad de México" required></label><label>Estado<input name="estado" placeholder="Ej. CDMX" required></label><label>Código postal<input name="codigo_postal" placeholder="Ej. 06000" required></label><label>País<input name="pais" value="México" placeholder="País"></label><label class="address-checkbox"><input type="checkbox" name="es_principal"> Usar como dirección principal</label></div><button class="primary-btn" type="submit">Guardar y continuar</button></form></div><div class="checkout-summary"><p class="eyebrow">RESUMEN</p><h2>Total a pagar</h2><strong class="checkout-total">${money(total)}</strong><small>Pago simulado académico</small><button class="primary-btn" id="buyButton" ${addresses.length ? '' : 'disabled'}>Comprar</button></div></div>`;
  document.querySelectorAll('[data-remove-checkout]').forEach((button) => button.onclick = async () => { try { await api.removeFromCart(button.dataset.removeCheckout); await window.renderCart?.(); await renderCheckout(); } catch (error) { toast(error.message); } });
  $('#addAddressFromCheckout').onclick = () => $('#checkoutAddressForm').classList.toggle('hidden');
  $('#checkoutAddressForm').onsubmit = async (event) => { event.preventDefault(); const body = Object.fromEntries(new FormData(event.target)); body.es_principal = event.target.es_principal.checked; const button = event.target.querySelector('button[type="submit"]'); button.disabled = true; try { await api.addAddress(body); toast('Dirección guardada'); await renderCheckout(); } catch (error) { button.disabled = false; toast(error.message); } };
  $('#buyButton').onclick = async () => { const id_direccion = document.querySelector('input[name="checkoutAddress"]:checked')?.value; if (!id_direccion) return toast('Selecciona una dirección'); const button = $('#buyButton'); button.disabled = true; button.textContent = 'Procesando...'; try { await api.placeOrder({ id_direccion, metodo_pago: 'simulado_tarjeta' }); await window.renderCart?.(); toast('Pedido realizado correctamente'); openCustomer('orders'); } catch (error) { button.disabled = false; button.textContent = 'Comprar'; toast(error.message); } };
}

async function renderCustomer() { try { if (currentTab === 'addresses') await renderAddresses(); else if (currentTab === 'checkout') await renderCheckout(); else await renderOrders(); } catch (error) { $('#customerPanel').innerHTML = `<div class="customer-empty">${error.message}</div>`; } }

document.querySelectorAll('[data-customer-tab]').forEach((button) => button.addEventListener('click', () => openCustomer(button.dataset.customerTab)));
$('#ordersButton').onclick = () => { $('#accountMenu').classList.add('hidden'); openCustomer('orders'); };
$('#addressesButton').onclick = () => { $('#accountMenu').classList.add('hidden'); openCustomer('addresses'); };
$('#adminButton').onclick = () => { $('#accountMenu').classList.add('hidden'); window.showAdmin?.(); };
$('#customerBack').onclick = closeCustomer;
const goToCatalog = (event) => { event.preventDefault(); window.showStore?.(); setTimeout(() => $('#catalogo')?.scrollIntoView({ behavior: 'smooth' }), 0); };
$('#catalogLink').onclick = goToCatalog;
$('#topBrand').onclick = goToCatalog;
$('#cartButton').onclick = async () => { await window.renderCart?.(); $('#cartDrawer').classList.add('open'); $('#overlay').classList.add('open'); };
$('#checkoutButton').onclick = () => { closeCart(); openCustomer('checkout'); };
window.addEventListener('session-changed', refreshAdminButton);
$('#logoutButton').addEventListener('click', () => setTimeout(refreshAdminButton, 0));
refreshAdminButton();
