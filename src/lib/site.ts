/** URLs públicas de perfil para JSON-LD `sameAs` (opcional). */
export function publicProfileUrls(): string[] {
  const raw = [
    import.meta.env.PUBLIC_INSTAGRAM_URL,
    import.meta.env.PUBLIC_LINKEDIN_URL,
    import.meta.env.PUBLIC_GBP_URL,
  ];
  return raw.filter((u): u is string => typeof u === 'string' && u.trim().length > 0).map((u) => u.trim());
}

/** WhatsApp con mensaje predefinido: el cliente no empieza en blanco y se sabe que viene de la web. */
export const WHATSAPP_URL = `https://wa.me/34684713743?text=${encodeURIComponent(
  'Hola Flor, vengo de rimobyte.com y quiero hablar de mi web.',
)}`;

/** Enlace de reserva (Cal.com, Calendly…) para la llamada gratuita de 30 min. Vacío = sin botón. */
export const BOOKING_URL = import.meta.env.PUBLIC_BOOKING_URL?.trim() ?? '';
