export function notFound(req, res) { res.status(404).json({ error: 'Recurso no encontrado' }); }
export function errorHandler(err, req, res, next) {
  console.error(err);
  if (err.status === 429 || err.code === 'over_request_rate_limit' || err.code === 'over_email_send_rate_limit') {
    return res.status(429).json({ error: 'Supabase limitó temporalmente los registros. Espera unos minutos antes de volver a intentarlo o usa otro correo.' });
  }
  if (err.code === '23502') {
    return res.status(422).json({ error: 'El trigger de Supabase todavía no está guardando el teléfono. Ejecuta la actualización de handle_new_user en el SQL Editor.' });
  }
  const status = err.status || 500;
  const safeMessage = status >= 500 && process.env.NODE_ENV === 'production' ? 'Error interno del servidor' : (err.message || 'Error interno del servidor');
  res.status(status).json({ error: safeMessage });
}
