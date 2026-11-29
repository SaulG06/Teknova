export const demo = {
  users: new Map(),
  categories: [
    { id_categoria: 'cat-1', nombre: 'Smartphones', descripcion: 'Tecnología móvil' },
    { id_categoria: 'cat-2', nombre: 'Laptops', descripcion: 'Computadoras portátiles' },
    { id_categoria: 'cat-3', nombre: 'Audio', descripcion: 'Audífonos y bocinas' },
    { id_categoria: 'cat-4', nombre: 'Gaming', descripcion: 'Videojuegos y periféricos' }
  ],
  products: [
    { id_producto: 'prod-1', id_categoria: 'cat-1', nombre: 'Pixel Nova Pro', descripcion: 'Smartphone de alto rendimiento con cámara avanzada.', marca: 'Nova', modelo: 'NP-2026', estado: 'activo', rating: 4.8, image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800', variants: [{ id_variante_producto: 'var-1', sku: 'NOVA-NP-BLK', nombre_variante: '256 GB · Negro', precio: 14999, estado: 'activo', stock: 12 }], specs: { pantalla: '6.7 pulgadas OLED', ram: '12 GB', almacenamiento: '256 GB', camara: '50 MP' } },
    { id_producto: 'prod-2', id_categoria: 'cat-2', nombre: 'AeroBook X14', descripcion: 'Laptop ligera para trabajo creativo y productividad.', marca: 'Teknova', modelo: 'AB-X14', estado: 'activo', rating: 4.7, image: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=800', variants: [{ id_variante_producto: 'var-2', sku: 'AERO-X14-SLV', nombre_variante: '16 GB · Plata', precio: 22499, estado: 'activo', stock: 7 }], specs: { pantalla: '14 pulgadas 2.8K', procesador: 'Intel Core Ultra 7', ram: '16 GB', almacenamiento: '1 TB SSD' } },
    { id_producto: 'prod-3', id_categoria: 'cat-3', nombre: 'Pulse Max ANC', descripcion: 'Audífonos inalámbricos con cancelación de ruido.', marca: 'Pulse', modelo: 'PM-ANC', estado: 'activo', rating: 4.9, image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800', variants: [{ id_variante_producto: 'var-3', sku: 'PULSE-MAX-BLK', nombre_variante: 'Negro', precio: 3299, estado: 'activo', stock: 25 }], specs: { bateria: '40 horas', conectividad: 'Bluetooth 5.4', cancelacion: 'Activa híbrida' } },
    { id_producto: 'prod-4', id_categoria: 'cat-4', nombre: 'Vector Mechanical 75', descripcion: 'Teclado mecánico compacto para gaming.', marca: 'Vector', modelo: 'VM-75', estado: 'activo', rating: 4.6, image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800', variants: [{ id_variante_producto: 'var-4', sku: 'VECTOR-75-RGB', nombre_variante: 'RGB · Switch red', precio: 1899, estado: 'activo', stock: 18 }], specs: { formato: '75%', switches: 'Mecánicos red', iluminacion: 'RGB por tecla' } }
  ],
  carts: new Map(), orders: [], reviews: [], notifications: [], activities: []
};
