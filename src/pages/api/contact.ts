import type { APIRoute } from 'astro';
import { sendMail } from '../../lib/mailer.mjs';
import { verifyRecaptchaToken } from '../../lib/recaptcha';

export const prerender = false;

const recaptchaSecret = import.meta.env.RECAPTCHA_SECRET_KEY?.trim();
const recaptchaSiteKey = import.meta.env.RECAPTCHA_SITE_KEY?.trim();

const mailEnv = {
  SMTP_HOST: import.meta.env.SMTP_HOST,
  SMTP_PORT: import.meta.env.SMTP_PORT,
  SMTP_USER: import.meta.env.SMTP_USER,
  SMTP_PASS: import.meta.env.SMTP_PASS,
  MAIL_FROM: import.meta.env.MAIL_FROM,
};

const JSON_HEADERS = { 'Content-Type': 'application/json' } as const;

const LIMITS = {
  nombre: 120,
  email: 254,
  negocio: 120,
  servicio: 120,
  mensaje: 4000,
  /** slug corto de página de origen */
  origin: 80,
  /** atribución de la sesión (src/scripts/attribution.ts) */
  fuente: 120,
  entrada: 120,
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function asTrimmedString(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  return trimmed;
}

/** Campo opcional que no debe bloquear el envío: si no vale, se descarta. */
function optionalString(value: unknown, maxLength: number): string {
  return asTrimmedString(value, maxLength) ?? '';
}

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), { status, headers: JSON_HEADERS });
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();

    const nombre = asTrimmedString(body.nombre, LIMITS.nombre);
    const email = asTrimmedString(body.email, LIMITS.email);
    const negocio = asTrimmedString(body.negocio, LIMITS.negocio);
    const servicio = asTrimmedString(body.servicio, LIMITS.servicio);
    const mensajeRaw = body.mensaje;
    const mensaje =
      mensajeRaw == null || mensajeRaw === ''
        ? ''
        : asTrimmedString(mensajeRaw, LIMITS.mensaje);

    const originRaw = body.origin;
    const originTrimmed =
      originRaw == null || originRaw === ''
        ? ''
        : asTrimmedString(originRaw, LIMITS.origin);

    const fuente = optionalString(body.fuente, LIMITS.fuente);
    const entrada = optionalString(body.entrada, LIMITS.entrada);

    if (!nombre || !email || !negocio || !servicio) {
      return jsonError('Faltan campos obligatorios o son inválidos', 400);
    }

    if (!EMAIL_RE.test(email)) {
      return jsonError('Email no válido', 400);
    }

    if (mensajeRaw != null && mensajeRaw !== '' && mensaje === null) {
      return jsonError('El mensaje es demasiado largo', 400);
    }

    if (originRaw != null && originRaw !== '' && originTrimmed === null) {
      return jsonError('El campo de origen no es válido', 400);
    }

    if (recaptchaSecret) {
      if (!recaptchaSiteKey) {
        console.error('RECAPTCHA_SECRET_KEY definida sin RECAPTCHA_SITE_KEY');
        return jsonError('Error de configuración del servidor', 503);
      }
      const verification = await verifyRecaptchaToken(
        typeof body.recaptchaToken === 'string' ? body.recaptchaToken : null,
        recaptchaSecret,
      );
      if (!verification.ok) {
        return jsonError('No se pudo verificar la protección anti-spam. Inténtalo de nuevo.', 400);
      }
    }

    const safe = {
      nombre: escapeHtml(nombre),
      email: escapeHtml(email),
      negocio: escapeHtml(negocio),
      servicio: escapeHtml(servicio),
      mensaje: mensaje ? escapeHtml(mensaje) : '',
      origin: originTrimmed ? escapeHtml(originTrimmed) : '',
      fuente: escapeHtml(fuente),
      entrada: escapeHtml(entrada),
    };

    const originLabel = safe.origin ? ` [${safe.origin}]` : '';

    // sendMail lanza si el servidor SMTP rechaza el envío: el catch responde con error
    // y el visitante no ve «Mensaje enviado» si el email no ha salido.
    await sendMail(
      {
        to: 'info@rimobyte.com',
        replyTo: email,
        subject: `Nuevo contacto${originLabel}: ${nombre} — ${servicio}`,
        html: `
          <h2 style="font-family:sans-serif">Nuevo mensaje de contacto</h2>
          ${safe.origin ? `<p><strong>Origen:</strong> ${safe.origin}</p>` : ''}
          ${safe.fuente ? `<p><strong>Llegó desde:</strong> ${safe.fuente}${safe.entrada ? ` (entró por ${safe.entrada})` : ''}</p>` : ''}
          <p><strong>Nombre:</strong> ${safe.nombre}</p>
          <p><strong>Email:</strong> <a href="mailto:${safe.email}">${safe.email}</a></p>
          <p><strong>Tipo de negocio:</strong> ${safe.negocio}</p>
          <p><strong>Qué necesita:</strong> ${safe.servicio}</p>
          ${safe.mensaje ? `<p><strong>Mensaje:</strong> ${safe.mensaje}</p>` : ''}
        `,
      },
      mailEnv,
    );

    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: JSON_HEADERS });
  } catch (error) {
    console.error('Error SMTP:', error);
    return jsonError('Error al enviar el mensaje', 500);
  }
};
