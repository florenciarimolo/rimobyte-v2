/**
 * Envío de email por SMTP (buzón de Hostinger del dominio).
 *
 * Lo usan el formulario (`src/pages/api/contact.ts`) y los scripts de `scripts/`.
 * Es `.mjs` para que Node lo importe sin compilar.
 *
 * Env:
 *   SMTP_USER  buzón con el que se inicia sesión (p. ej. no-reply@rimobyte.com)
 *   SMTP_PASS  contraseña de ese buzón
 *   SMTP_HOST  (opcional) por defecto smtp.hostinger.com
 *   SMTP_PORT  (opcional) por defecto 465 (SSL)
 *   MAIL_FROM  (opcional) por defecto "RimoByte <SMTP_USER>". Hostinger solo deja
 *              enviar desde el buzón autenticado o un alias suyo.
 */
import nodemailer from 'nodemailer';

/**
 * @typedef {Record<string, string | undefined>} MailEnv
 * @typedef {{
 *   to: string;
 *   subject: string;
 *   html: string;
 *   replyTo?: string;
 *   attachments?: { filename: string; content: string | Buffer }[];
 * }} MailMessage
 */

/** @param {MailEnv} env */
export function mailConfigured(env = process.env) {
  return Boolean(env.SMTP_USER?.trim() && env.SMTP_PASS?.trim());
}

/**
 * Envía un email. Lanza si falta configuración o el servidor lo rechaza.
 *
 * @param {MailMessage} message
 * @param {MailEnv} [env]
 * @returns {Promise<{ messageId: string }>}
 */
export async function sendMail(message, env = process.env) {
  const user = env.SMTP_USER?.trim();
  const pass = env.SMTP_PASS?.trim();
  if (!user || !pass) throw new Error('Faltan SMTP_USER o SMTP_PASS');

  const port = Number(env.SMTP_PORT?.trim() || 465);
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST?.trim() || 'smtp.hostinger.com',
    port,
    secure: port === 465,
    auth: { user, pass },
    // En una función serverless no queremos que el visitante espere minutos
    // si el servidor SMTP no responde.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  try {
    const info = await transport.sendMail({
      from: env.MAIL_FROM?.trim() || `RimoByte <${user}>`,
      ...message,
    });
    return { messageId: info.messageId };
  } finally {
    transport.close();
  }
}
