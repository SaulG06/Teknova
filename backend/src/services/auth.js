import { supabase, supabaseAuth } from '../config/supabase.js';

export async function getProfile(userId) {
  if (!supabase) return null;
  const { data, error } = await supabase.from('usuario').select('id_usuario,nombre_completo,email,telefono,rol,fecha_creacion').eq('id_usuario', userId).single();
  if (error) throw error;
  return { id: data.id_usuario, ...data };
}

async function ensureProfile(authUser, profileData = {}) {
  try {
    const profile = await getProfile(authUser.id);
    if (profileData.telefono && profile.telefono !== profileData.telefono) {
      const { error } = await supabase.from('usuario').update({ telefono: profileData.telefono }).eq('id_usuario', authUser.id);
      if (error) throw error;
      return getProfile(authUser.id);
    }
    return profile;
  } catch (error) {
    if (error.code !== 'PGRST116') throw error;
    const { error: upsertError } = await supabase.from('usuario').upsert({
      id_usuario: authUser.id,
      nombre_completo: profileData.nombre_completo || authUser.user_metadata?.nombre_completo || authUser.email?.split('@')[0] || 'Cliente',
      email: authUser.email,
      telefono: profileData.telefono || authUser.user_metadata?.telefono || '',
      rol: 'cliente'
    }, { onConflict: 'id_usuario' });
    if (upsertError) throw upsertError;
    return getProfile(authUser.id);
  }
}

export async function signUp({ nombre_completo, email, telefono, password }) {
  if (!supabase) throw new Error('Supabase no está configurado en el backend');
  const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { nombre_completo, telefono } });
  if (error) {
    const duplicate = error.code === 'email_exists' || error.code === 'user_already_exists' || error.message?.toLowerCase().includes('already registered');
    if (!duplicate) throw error;
    const { data: loginData, error: loginError } = await supabaseAuth.auth.signInWithPassword({ email, password });
    if (!loginError) return { user: await ensureProfile(loginData.user, { nombre_completo, telefono }), session: loginData.session };

    const { data: users, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (listError) throw listError;
    const existingUser = users.users.find((user) => user.email?.toLowerCase() === email.toLowerCase());
    if (!existingUser) throw error;
    let existingProfile = null;
    try { existingProfile = await getProfile(existingUser.id); } catch (profileError) { if (profileError.code !== 'PGRST116') throw profileError; }
    if (existingProfile) throw loginError;

    const { data: repaired, error: repairError } = await supabase.auth.admin.updateUserById(existingUser.id, {
      password,
      email_confirm: true,
      user_metadata: { nombre_completo, telefono }
    });
    if (repairError) throw repairError;
    const profile = await ensureProfile(repaired.user, { nombre_completo, telefono });
    const { data: repairedSession, error: repairedLoginError } = await supabaseAuth.auth.signInWithPassword({ email, password });
    if (repairedLoginError) throw repairedLoginError;
    return { user: profile, session: repairedSession.session };
  }
  const profile = await ensureProfile(data.user, { nombre_completo, telefono });
  const { data: loginData, error: loginError } = await supabaseAuth.auth.signInWithPassword({ email, password });
  if (loginError) throw loginError;
  return { user: profile, session: loginData.session };
}

export async function signIn({ email, password }) {
  const { data, error } = await supabaseAuth.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { user: await ensureProfile(data.user), session: data.session };
}

export async function authenticateToken(token) {
  if (!supabaseAuth || !token) return null;
  const { data, error } = await supabaseAuth.auth.getUser(token);
  if (error || !data.user) return null;
  return await ensureProfile(data.user);
}
