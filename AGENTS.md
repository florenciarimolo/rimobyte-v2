# RimoByte v2 — Guía para agentes

Sitio de **Flor Rímolo** (rimobyte.com): Astro 6 + Tailwind 4 + React islands (FAQ, formulario de contacto).

## Jerarquía de fuentes

1. [`docs/DESIGN.md`](docs/DESIGN.md) — diseño visual, tokens, componentes
2. Código en `src/` — implementación actual
3. [`.agents/skills/`](.agents/skills/) — checklists técnicos (SEO, a11y, rendimiento, API)

No contradigas `DESIGN.md` sin motivo explícito del usuario.

## Comandos

```bash
pnpm dev              # servidor de desarrollo (Astro)
pnpm build            # prebuild (favicons, imágenes, OG PNG) + build de producción
pnpm check            # TypeScript + comprobación Astro
pnpm preview          # sirve el build local
pnpm lint:classes     # lint de clases Tailwind
pnpm images:favicons  # PNG + ICO desde public/favicon.svg
pnpm images:og        # carteles OG estáticos (páginas con retrato por defecto)
pnpm images:projects  # variantes WebP del portfolio
pnpm images:blog      # variantes WebP del blog
pnpm seo:report       # informe SEO semanal (GSC + PSI → docs/reports/ + email)
pnpm instagram:daily  # aviso del post de Instagram del día (enlace Canva + caption)
```

Detalle de cuándo y cómo ejecutar cada script: [`docs/SCRIPTS.md`](docs/SCRIPTS.md).

## Stack

- **Astro 6** + `@astrojs/vercel` (API `/api/contact` con `prerender = false`)
- **Tailwind 4** vía `@tailwindcss/vite` (tokens en `src/styles/global.css`, sin `tailwind.config.js`)
- **React 19** solo en islands interactivos
- **TypeScript** estricto
- **pnpm** — Node `>=22.12.0`
- `site`: `https://rimobyte.com` en `astro.config.mjs`
- Rutas HTML con **barra final** en canonical y enlaces internos (`/contacto/`). Astro usa `trailingSlash: 'ignore'`; el middleware en [`src/middleware.ts`](src/middleware.ts) redirige con 301 las variantes sin barra.
- Redirects legacy SEO en `astro.config.mjs` (`legacySitemapRedirects` en [`src/data/sitemapRedirects.ts`](src/data/sitemapRedirects.ts)).

## Convenciones

- **Fuentes:** Inter Variable + Space Mono vía npm (`@fontsource/*`) y **Clash Grotesk** autohospedada en `public/assets/fonts/clash-grotesk/*.woff2` (latin básico). Sin CDN de Fontshare ni Google Fonts en producción.

### Assets estáticos (`public/`)

Todo el media va bajo `public/assets/` (no usar `public/img/`):

| Ruta | Contenido |
|------|-----------|
| `assets/brand/` | Imágenes de marca y retratos (ej. `flor-rimobyte.webp`) |
| `assets/projects/` | Capturas de portfolio; variantes en `generated/` vía `pnpm images:projects` |
| `assets/blog/` | Portadas de posts; fuente JPG/PNG o WebP; variantes en `generated/` vía `pnpm images:blog` |
| `assets/og/` | PNG Open Graph pre-generadas (`pnpm images:og`, gitignored en repo) |
| `assets/fonts/clash-grotesk/` | WOFF2 Clash Grotesk (400–700), licencia Fontshare |

`favicon.svg` se versiona en la raíz de `public/`; el resto de favicons PNG/ICO los genera `pnpm images:favicons` (salidas gitignored). `robots.txt` permanece en la raíz de `public/`.

### Tailwind 4 (`@theme` en `global.css`)

Los tokens `--color-*` y `--font-*` generan utilidades automáticas. **No uses** sintaxis arbitraria en `class`:

| Evitar | Usar |
|--------|------|
| `text-(--color-text-secondary)` | `text-text-secondary` |
| `text-(--color-text-muted)` | `text-text-muted` |
| `text-(--color-blue)` | `text-blue` |
| `bg-(--color-bg-base)` | `bg-bg-base` |
| `border-(--color-border-default)` | `border-border-default` |
| `font-(--font-display)` | `font-display` |

En estilos inline de React (`style={{ color: 'var(--color-blue)' }}`) sí usa `var()`.

**Ver todos los avisos:** extensión [Tailwind CSS IntelliSense](https://marketplace.visualstudio.com/items?itemName=bradlc.vscode-tailwindcss) en Cursor (subraya clases mejorables). **CI/local:** `pnpm lint:classes`.

- Componentes de sección en `src/components/sections/` (`.astro` por defecto)
- UI reutilizable en `src/components/ui/`
- React solo cuando hace falta interactividad (`FAQ`, `ContactForm`)
- Islands React: `client:load` (FAQ, ContactForm); no usar `client:visible` hasta resolver hidratación React 19 en dev
- Datos estáticos o fetch en frontmatter de `.astro`, no en cliente salvo formularios
- Copia y UI en **español**
- No commitear `.env`

## Variables de entorno

| Variable | Uso |
|----------|-----|
| `SMTP_USER` / `SMTP_PASS` | Buzón de Hostinger que envía los emails (`src/lib/mailer.mjs`): formulario `/api/contact` y scripts (`seo:report`, avisos de blog e Instagram) |
| `SMTP_HOST` / `SMTP_PORT` / `MAIL_FROM` | (Opcionales) Por defecto `smtp.hostinger.com`, `465` y `RimoByte <SMTP_USER>` |
| `RECAPTCHA_SITE_KEY` | Clave pública reCAPTCHA v3 (formulario de contacto) |
| `RECAPTCHA_SECRET_KEY` | Verificación servidor en `/api/contact` |
| `GOOGLE_PLACES_API_KEY` | Reseñas en la home + **aggregateRating** JSON-LD en `/` y `/sobre-mi/` (`src/lib/google-reviews.ts`) |
| `GOOGLE_PLACES_PLACE_ID` | Place ID del negocio para Places Details |
| `PUBLIC_INSTAGRAM_URL` | (Opcional) Perfil Instagram para `sameAs` en JSON-LD Person/LocalBusiness |
| `PUBLIC_LINKEDIN_URL` | (Opcional) LinkedIn para `sameAs` |
| `PUBLIC_GBP_URL` | (Opcional) Google Business Profile para `sameAs` |
| `PUBLIC_BOOKING_URL` | (Opcional) Reserva de la llamada gratuita (Cal.com, Calendly…). Sin valor, no sale el botón |

### Informe SEO semanal (`pnpm seo:report`) — no van en Vercel

Estas variables son para CI (GitHub Actions) y pruebas locales. **No** configurarlas en el proyecto Vercel.

| Variable | Uso |
|----------|-----|
| `GOOGLE_APPLICATION_CREDENTIALS` | Ruta local al JSON de la cuenta de servicio GSC |
| `GSC_SERVICE_ACCOUNT_JSON` | (CI) Contenido completo del JSON de la cuenta de servicio |
| `GSC_SITE_URL` | Propiedad GSC, p. ej. `sc-domain:rimobyte.com` |
| `PSI_API_KEY` | API key de PageSpeed Insights |
| `SEO_REPORT_TO` | Destinatario del informe SEO semanal y avisos de PR de blog (GitHub Actions) |
| `BLOG_NOTIFY_TO` | (Opcional) Email solo para avisos de blog; si falta, usa `SEO_REPORT_TO` |
| `INSTAGRAM_NOTIFY_TO` | (Opcional) Email del aviso diario de Instagram; si falta, usa `SEO_REPORT_TO` |
| `CANVA_TOKEN_KEY` | Clave que descifra `content/canva-auth.enc.json` (refresh token de Canva). Se crea con `pnpm canva:auth` |

Secrets equivalentes en GitHub → Settings → Secrets and variables → Actions. Detalle: [`docs/SCRIPTS.md`](docs/SCRIPTS.md).

## Cuándo leer cada skill

| Tarea | Skill |
|-------|--------|
| Páginas, layouts, islands, build Astro | [`.agents/skills/astro/SKILL.md`](.agents/skills/astro/SKILL.md) |
| Meta tags, sitemap, structured data | [`.agents/skills/seo/SKILL.md`](.agents/skills/seo/SKILL.md) |
| Formularios, teclado, ARIA, WCAG | [`.agents/skills/accessibility/SKILL.md`](.agents/skills/accessibility/SKILL.md) |
| Estilos Tailwind, responsive | [`.agents/skills/tailwind-css-patterns/SKILL.md`](.agents/skills/tailwind-css-patterns/SKILL.md) |
| Islands React, hidratación, rendimiento | [`.agents/skills/react-best-practices/SKILL.md`](.agents/skills/react-best-practices/SKILL.md) |
| API routes, validación, seguridad | [`.agents/skills/nodejs-backend-patterns/SKILL.md`](.agents/skills/nodejs-backend-patterns/SKILL.md) |
| Deploy / Vercel | [`.agents/skills/deploy-to-vercel/SKILL.md`](.agents/skills/deploy-to-vercel/SKILL.md) |
| Refactor de APIs de componentes React | [`.agents/skills/composition-patterns/SKILL.md`](.agents/skills/composition-patterns/SKILL.md) |

Skills versionados en [`skills-lock.json`](skills-lock.json).

## Reglas Cursor

Ver [`.cursor/rules/`](.cursor/rules/) para reglas activas por tipo de archivo.
