export interface HomeTestimonial {
  quote: string;
  quoteHighlight?: string;
  author: string;
  meta: string;
  initial: string;
}

/**
 * Las citas son literales. Si se acorta una reseña, el corte se marca con «[…]».
 * Sin fechas relativas («hace 11 meses»): se quedan viejas porque el texto es estático.
 * Lucía y Juan Carlos: texto de su reseña en Google (Lucía, sin los emojis del final).
 */
export const featuredTestimonial: HomeTestimonial = {
  quote: 'Me hizo mi página web de uñas, gracias a eso he captado muchísimas clientas y tengo toda la agenda llena.',
  quoteHighlight: 'toda la agenda llena.',
  author: 'Lucía Martínez',
  meta: 'Lucía Nails Art · lucianailsart.com',
  initial: 'L',
};

export const testimonialCards: HomeTestimonial[] = [
  {
    quote:
      'Su atención al detalle y a las necesidades del cliente y del proyecto ha sido excelente. […] Ella se ha convertido en la programadora oficial de nuestro proyecto.',
    author: 'Fura Aria',
    meta: 'Reseña en Google',
    initial: 'F',
  },
  {
    quote:
      'Excelente optimización y desarrollo de los recursos, con un trato personal inmejorable. Llegué a Rimobyte por recomendación, y sin duda paso su testigo a quien busque un técnico de confianza.',
    author: 'María José Cos',
    meta: 'Reseña en Google',
    initial: 'M',
  },
  {
    quote:
      'Trabajar con Flor, es de las mejores decisiones que he podido hacer, ya no solo por lo profesional y perfeccionista que es… si no, por su forma de ser! Resolvió todas mis dudas y siempre estuvo ahí para hacer cualquier videollamada y ayudarme con muchísima amabilidad!',
    author: 'Juan Carlos García',
    meta: 'Reseña en Google',
    initial: 'J',
  },
];
