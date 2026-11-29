-- Ejecutar una vez en el SQL Editor de Supabase.
-- El trigger crea el perfil relacional con los datos del registro.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.usuario
    (id_usuario, nombre_completo, email, telefono, rol)
  values
    (
      new.id,
      coalesce(new.raw_user_meta_data->>'nombre_completo', 'Cliente'),
      new.email,
      coalesce(new.raw_user_meta_data->>'telefono', ''),
      'cliente'
    );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();
