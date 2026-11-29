import 'dotenv/config';
import { supabase } from '../src/config/supabase.js';

const email = process.env.ADMIN_EMAIL || 'admin@teknova.mx';
const password = process.env.ADMIN_PASSWORD;
const nombre_completo = process.env.ADMIN_NAME || 'Administrador Teknova';

if (!supabase) throw new Error('Configura SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY antes de crear el administrador.');
if (!password || password.length < 6) throw new Error('Define ADMIN_PASSWORD con al menos 6 caracteres.');

const { data: created, error: createError } = await supabase.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { nombre_completo } });
let user = created?.user;

if (createError?.status === 422 || createError?.message?.toLowerCase().includes('already')) {
  const { data: users, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) throw listError;
  user = users.users.find((candidate) => candidate.email?.toLowerCase() === email.toLowerCase());
  if (!user) throw createError;
  const { data: updated, error: updateError } = await supabase.auth.admin.updateUserById(user.id, { password, email_confirm: true, user_metadata: { nombre_completo } });
  if (updateError) throw updateError;
  user = updated.user;
} else if (createError) {
  throw createError;
}

const { error: profileError } = await supabase.from('usuario').upsert({ id_usuario: user.id, nombre_completo, email, rol: 'administrador' }, { onConflict: 'id_usuario' });
if (profileError) throw profileError;
console.log(`Administrador listo: ${email}`);
