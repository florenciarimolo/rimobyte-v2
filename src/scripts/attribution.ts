/**
 * De dónde llega cada visita y qué contactos genera.
 *
 * - Primera visita de la sesión: guarda en sessionStorage la fuente (UTM o dominio de
 *   referencia) y la página de entrada. Solo sale del navegador si la persona envía el
 *   formulario: viaja con el mensaje para que el email diga «vino de Instagram / Google».
 * - Eventos de Vercel Web Analytics (sin cookies) para WhatsApp, email y formulario.
 *   Requieren activar Web Analytics en Vercel; los eventos propios dependen del plan.
 */
import { track } from '@vercel/analytics';

const STORAGE_KEY = 'rb_first_touch';
const MAX_LENGTH = 100;

export interface FirstTouch {
  /** `instagram / social / bio`, `google.com` o `directo`. */
  source: string;
  /** Ruta de la primera página vista en la sesión. */
  landing: string;
}

function sourceFromLocation(): string {
  const params = new URLSearchParams(window.location.search);
  const utm = ['utm_source', 'utm_medium', 'utm_campaign']
    .map((key) => params.get(key)?.trim())
    .filter(Boolean);
  if (utm.length) return utm.join(' / ');

  try {
    const referrer = document.referrer ? new URL(document.referrer) : null;
    if (referrer && referrer.hostname !== window.location.hostname) {
      return referrer.hostname.replace(/^www\./, '');
    }
  } catch {
    /* referrer inválido */
  }
  return 'directo';
}

export function recordFirstTouch(): void {
  try {
    if (sessionStorage.getItem(STORAGE_KEY)) return;
    const touch: FirstTouch = {
      source: sourceFromLocation().slice(0, MAX_LENGTH),
      landing: window.location.pathname.slice(0, MAX_LENGTH),
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(touch));
  } catch {
    /* modo privado o storage bloqueado */
  }
}

export function readFirstTouch(): FirstTouch | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirstTouch>;
    if (typeof parsed.source !== 'string' || typeof parsed.landing !== 'string') return null;
    return { source: parsed.source, landing: parsed.landing };
  } catch {
    return null;
  }
}

/** Evento de conversión con la página actual y la fuente de la sesión. */
export function trackConversion(name: 'whatsapp' | 'email' | 'formulario' | 'llamada'): void {
  const touch = readFirstTouch();
  try {
    track(name, {
      pagina: window.location.pathname,
      fuente: touch?.source ?? 'desconocida',
    });
  } catch {
    /* analítica no disponible */
  }
}

/** Clics en WhatsApp, email y reserva de llamada en cualquier página (delegación). */
export function initConversionTracking(): void {
  document.addEventListener('click', (event) => {
    const link = (event.target as Element | null)?.closest?.('a[href]');
    if (!(link instanceof HTMLAnchorElement)) return;
    const href = link.href;
    if (href.startsWith('https://wa.me/34')) trackConversion('whatsapp');
    else if (href.startsWith('mailto:')) trackConversion('email');
    else if (link.dataset.bookingLink !== undefined) trackConversion('llamada');
  });
}
