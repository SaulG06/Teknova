import 'dotenv/config';

const demoMode = process.env.DEMO_MODE !== 'false';

if (!demoMode) {
  const requiredProductionVariables = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY'];
  const missing = requiredProductionVariables.filter((name) => !process.env[name] || process.env[name].includes('YOUR_') || process.env[name].includes('your-'));
  if (missing.length) throw new Error(`Faltan variables de entorno para producción: ${missing.join(', ')}`);
}

export const env = {
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  nodeEnv: process.env.NODE_ENV || (demoMode ? 'development' : 'production'),
  demoMode,
  corsOrigin: process.env.CORS_ORIGIN || '',
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY,
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID,
  firebaseClientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  firebasePrivateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
};
