-- Modelo relacional derivado de modelo_relacional.xml.
create extension if not exists "pgcrypto";

create table if not exists usuario (
  id_usuario uuid primary key references auth.users(id) on delete cascade,
  nombre_completo text not null,
  email text not null unique,
  telefono text,
  rol text not null default 'cliente' check (rol in ('cliente','administrador')),
  fecha_creacion timestamptz not null default now()
);
create table if not exists direccion (
  id_direccion uuid primary key default gen_random_uuid(), id_usuario uuid not null references usuario(id_usuario) on delete cascade,
  calle text not null, numero text not null, colonia text not null, ciudad text not null, estado text not null, codigo_postal text not null, pais text not null default 'México', es_principal boolean not null default false, fecha_creacion timestamptz not null default now()
);
create table if not exists categoria (
  id_categoria uuid primary key default gen_random_uuid(), nombre text not null unique, descripcion text, fecha_creacion timestamptz not null default now()
);
create table if not exists producto (
  id_producto uuid primary key default gen_random_uuid(), id_categoria uuid references categoria(id_categoria) on delete restrict,
  nombre text not null, descripcion text, marca text, modelo text, estado text not null default 'activo' check (estado in ('activo','inactivo')), fecha_creacion timestamptz not null default now(), fecha_actualizacion timestamptz not null default now()
);
create table if not exists variante_producto (
  id_variante_producto uuid primary key default gen_random_uuid(), id_producto uuid not null references producto(id_producto) on delete cascade,
  sku text not null unique, nombre_variante text not null, precio numeric(12,2) not null check (precio >= 0), estado text not null default 'activo' check (estado in ('activo','inactivo'))
);
create table if not exists inventario (
  id_inventario uuid primary key default gen_random_uuid(), id_variante_producto uuid not null unique references variante_producto(id_variante_producto) on delete cascade, stock integer not null default 0 check (stock >= 0), fecha_actualizacion timestamptz not null default now()
);
create table if not exists pedido (
  id_pedido uuid primary key default gen_random_uuid(), id_usuario uuid not null references usuario(id_usuario), id_direccion uuid references direccion(id_direccion), total numeric(12,2) not null check (total >= 0), estado text not null default 'pendiente', fecha_creacion timestamptz not null default now()
);
create table if not exists detalle_pedido (
  id_detalle_pedido uuid primary key default gen_random_uuid(), id_pedido uuid not null references pedido(id_pedido) on delete cascade, id_variante_producto uuid not null references variante_producto(id_variante_producto), cantidad integer not null check (cantidad > 0), precio_unitario numeric(12,2) not null, subtotal numeric(12,2) not null
);

alter table usuario enable row level security; alter table direccion enable row level security; alter table pedido enable row level security; alter table detalle_pedido enable row level security;
create policy "usuario propio" on usuario for select using (auth.uid() = id_usuario);
create policy "direcciones propias" on direccion for all using (auth.uid() = id_usuario) with check (auth.uid() = id_usuario);
create policy "pedidos propios" on pedido for select using (auth.uid() = id_usuario);
create policy "detalles de pedidos propios" on detalle_pedido for select using (exists (select 1 from pedido p where p.id_pedido = detalle_pedido.id_pedido and p.id_usuario = auth.uid()));
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$ begin insert into public.usuario (id_usuario, nombre_completo, email, telefono) values (new.id, coalesce(new.raw_user_meta_data->>'nombre_completo','Cliente'), new.email, new.raw_user_meta_data->>'telefono'); return new; end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
