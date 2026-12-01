# Scripts del proyecto

Referencia de los comandos definidos en [`package.json`](../package.json): qué hace cada uno, cuándo ejecutarlo y qué archivos genera o modifica.

Los scripts Node personalizados viven en [`scripts/`](../scripts/).

## Índice

- [Desarrollo y build](#desarrollo-y-build)
- [Lint de clases Tailwind](#lint-de-clases-tailwind)
- [Imágenes del portfolio](#imágenes-del-portfolio)
- [Imágenes del blog](#imágenes-del-blog)
- [Favicons](#favicons)
- [Open Graph estáticas](#open-graph-estáticas)
- [Calendario editorial y borradores (PR)](#calendario-editorial-y-borradores-pr)
- [Informe SEO semanal](#informe-seo-semanal)
- [Resumen rápido](#resumen-rápido)

---

## Desarrollo y build

| Comando | Cuándo | Qué hace |
|---------|--------|----------|
| `pnpm dev` | Trabajo diario en el sitio | Servidor local con recarga (por defecto `http://localhost:4321`). |
| `pnpm build` | Antes de deploy o para validar producción | Ejecuta `prebuild` (favicons, imágenes proyecto/blog, OG PNG) y genera el sitio en `dist/`. |
| `pnpm preview` | Tras `pnpm build` | Sirve `dist/` como en producción. |
| `pnpm check` | Antes de un PR o tras cambios de tipos | `astro check`: errores TypeScript y de componentes `.astro`. |
| `pnpm astro` | Casos puntuales de CLI | Acceso directo al binario de Astro (p. ej. `pnpm astro add …`). |

El hook **`prebuild`** de `pnpm build` ejecuta en orden: `pnpm images:favicons` → `images:projects` → `images:blog` → `images:og`. Para iterar rápido solo en Astro puedes usar `pnpm astro build` (sin regenerar assets); en CI y antes de deploy usa `pnpm build`.

No hace falta volver a ejecutar `dev` o `build` solo porque hayas regenerado imágenes: basta con commitear los `.webp` nuevos. Sí conviene `pnpm check` si tocaste código además de assets.

---

## Lint de clases Tailwind

**Comando:** `pnpm lint:classes`  
**Script:** [`scripts/lint-tailwind-classes.mjs`](../scripts/lint-tailwind-classes.mjs)

### Cuándo ejecutarlo

- Antes de abrir un pull request.
- Al editar clases en archivos `.astro` o `.tsx`.
- Si el editor (Tailwind CSS IntelliSense) marca clases como `text-(--color-text-secondary)` en lugar de utilidades del tema.

### Qué hace

- Recorre `src/**/*.astro` y `src/**/*.tsx`.
- Falla (código de salida `1`) si encuentra clases con sintaxis arbitraria de token: `text-(--…`, `bg-(--…`, `border-(--…`, `font-(--…`.
- Espera utilidades generadas desde `@theme` en `src/styles/global.css`, por ejemplo `text-text-secondary`, `bg-bg-base`, `font-display`.

**No modifica archivos** — solo lista infracciones.

Convención completa en [`AGENTS.md`](../AGENTS.md) (sección Tailwind) y [`docs/DESIGN.md`](DESIGN.md).

---

## Imágenes del portfolio

**Comando:** `pnpm images:projects`  
**Script:** [`scripts/generate-project-images.mjs`](../scripts/generate-project-images.mjs)  
**Dependencia:** [sharp](https://sharp.pixelplumbing.com/)

### Cuándo ejecutarlo

- Después de añadir o sustituir una captura en `public/assets/projects/{nombre}.webp`.
- Al dar de alta un **proyecto nuevo**: el `{nombre}` debe estar en la lista `bases` del script **y** en [`src/data/projectImages.ts`](../src/data/projectImages.ts) (`projectImageBaseBySlug`).

### Entrada y salida

**Entrada:** `public/assets/projects/{nombre}.webp` (una imagen maestra por proyecto).

**Salida** en `public/assets/projects/generated/`:

| Archivo | Uso en el sitio |
|---------|-----------------|
| `{nombre}-w400.webp` | Srcset en tarjetas (viewport pequeño) |
| `{nombre}-w800.webp` | Srcset en tarjetas (viewport grande) |

Parámetros: WebP calidad 82, redimensionado sin ampliar por encima del original (`withoutEnlargement: true`).

### Después del script

1. Commitear el `.webp` maestro si cambió.
2. Commitear los archivos nuevos o actualizados en `generated/`.
3. El sitio resuelve rutas vía `projectImages.ts` y los componentes de portfolio/home.

---

## Imágenes del blog

**Comando:** `pnpm images:blog`  
**Script:** [`scripts/generate-blog-images.mjs`](../scripts/generate-blog-images.mjs)  
**Dependencia:** sharp

### Cuándo ejecutarlo

- Al crear un post con portada: coloca la imagen fuente en `public/assets/blog/` con el **mismo slug** que el archivo en `src/content/blog/` (p. ej. `cuanto-cuesta-una-pagina-web.jpg`).
- Al cambiar la portada de un post ya publicado.

### Comandos

```bash
# Procesa todas las fuentes en public/assets/blog/
pnpm images:blog

# Solo un post
pnpm images:blog -- --slug=cuanto-cuesta-una-pagina-web
```

### Entrada

- `public/assets/blog/{slug}.jpg`, `.jpeg` o `.png` (recomendado para fotos nuevas).
- También acepta `{slug}.webp` como fuente (no borra el original en ese caso). El script lee el archivo en memoria antes de escribir el maestro `{slug}.webp`, para poder sobrescribir WebP→WebP sin conflicto en sharp.

### Salida (por slug)

| Archivo | Uso |
|---------|-----|
| `public/assets/blog/{slug}.webp` | Campo `coverImage` en el frontmatter del post |
| `generated/{slug}-card-w400.webp` | Card del índice de blog (recorte 16:10) |
| `generated/{slug}-card-w800.webp` | Card del índice (mayor densidad) |
| `generated/{slug}-hero-w1600.webp` | Fondo del hero del artículo |
| `generated/{slug}-og.webp` | Imagen Open Graph 1200×630 |

El script aplica la rotación EXIF. Si la fuente era JPG o PNG, **elimina el original** tras generar los WebP.

### Después del script

1. En el Markdown del post, asegurar:
   ```yaml
   coverImage: "/assets/blog/{slug}.webp"
   ```
2. Commitear `{slug}.webp` y todo `public/assets/blog/generated/` de ese slug.
3. Rutas tipadas en [`src/data/blogImages.ts`](../src/data/blogImages.ts) (`blogCoverPath`, `blogCardSrcset`, `blogHeroPath`, `blogOgPath`).

---

## Favicons

**Comando:** `pnpm images:favicons`  
**Script:** [`scripts/generate-favicons.mjs`](../scripts/generate-favicons.mjs)  
**Dependencias:** [sharp](https://sharp.pixelplumbing.com/), [png-to-ico](https://www.npmjs.com/package/png-to-ico)

### Cuándo ejecutarlo

- Parte del `prebuild` en cada `pnpm build`.
- Manualmente si cambias [`public/favicon.svg`](../public/favicon.svg).

### Salida en `public/` (gitignored salvo `favicon.svg`)

`favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `android-chrome-192x192.png`, `android-chrome-512x512.png`. Referenciados desde [`src/layouts/Base.astro`](../src/layouts/Base.astro) y [`public/site.webmanifest`](../public/site.webmanifest).

---

## Open Graph estáticas

**Comando:** `pnpm images:og`  
**Script:** [`scripts/generate-og-images.ts`](../scripts/generate-og-images.ts) (ejecutar con `tsx`)  
**Dependencias:** sharp, satori (vía [`src/lib/og/generate.ts`](../src/lib/og/generate.ts))

### Cuándo ejecutarlo

- Parte del `prebuild` en cada `pnpm build`.
- Manualmente tras cambiar título/description SEO de páginas que usan la imagen OG por defecto (no posts ni fichas de proyecto, que llevan `.webp` propios).

### Salida

PNG 1200×630 en `public/assets/og/{basename}.png` (lista en el propio script). El basename coincide con [`pathnameToOgBasename`](../src/lib/og/url.ts). Rutas indexables del blog y proyectos **no** generan PNG aquí (usan capturas/portadas).

La ruta dinámica [`src/pages/og.png.ts`](../src/pages/og.png.ts) sigue disponible como respaldo en desarrollo.

---

## Calendario editorial y borradores (PR)

Calendario en [`content/blog-calendar.json`](../content/blog-calendar.json). Scripts en [`scripts/draft-next-blog-post.mjs`](../scripts/draft-next-blog-post.mjs) y [`scripts/mark-blog-published.mjs`](../scripts/mark-blog-published.mjs).

### Cuándo usarlos

- **Automático:** GitHub Actions [`blog-draft-pr.yml`](../.github/workflows/blog-draft-pr.yml) — **cada día** hacia las 06:41 UTC comprueba si hay un post con `scheduledDate` ≤ hoy. Si ya existe un PR abierto para ese slug, envía **recordatorio por email** (máx. uno al día) en lugar de duplicar el borrador. Si el post cubre el mismo tema que otro artículo, o no nombra un tema distinto, lo marca `skipped`, avisa una vez y sigue con el siguiente pendiente.
- **Manual:** `pnpm blog:draft` (misma lógica; requiere `gh` para crear el PR).
- **Tras merge del PR:** `pnpm blog:mark-published -- --slug=nombre-del-post` en `main`.

### Comandos

| Comando | Qué hace |
|---------|----------|
| `pnpm blog:draft` | Siguiente post pendiente cuya fecha ya llegó → rama + commit + PR |
| `pnpm blog:draft -- --force` | Adelanta el siguiente post aunque no haya llegado su fecha |
| `pnpm blog:draft -- --slug=…` | Borrador de un slug concreto del calendario |
| `pnpm blog:draft -- --no-pr` | Solo rama y commit local (sin push) |
| `pnpm blog:mark-published -- --slug=…` | Marca el post como `published` en el calendario |
| `pnpm editorial:check` | Falla si el diff duplica un tema, mueve fechas del calendario o reescribe un snippet hacia el tema de otro post |

### Flujo

1. El borrador incluye `.md`, portada (copiada de `coverSourceSlug`), entrada en `blogMeta.ts` y variantes WebP.
2. Revisas el PR (tono, precios, enlaces).
3. Merge → Vercel despliega.
4. Ejecutas `blog:mark-published` y commiteas el calendario actualizado.

Para añadir posts futuros, edita `content/blog-calendar.json` (campos `intro`, `sections`, `closing`, SEO y `visual`).

### Aviso por email + preview Vercel

Cuando se **abre** un PR cuya rama empieza por `blog/`, el workflow [`blog-pr-preview-notify.yml`](../.github/workflows/blog-pr-preview-notify.yml):

1. Espera a que Vercel termine el deployment de preview (hasta 10 min).
2. Te envía un email por el **SMTP de Hostinger** (mismo sistema que el informe SEO semanal).

El email incluye:

- Título del artículo y fecha programada
- **URL directa al artículo** en el preview (`{preview}/blog/{slug}/`)
- Enlace al PR en GitHub

**Secrets en GitHub** (Settings → Secrets → Actions):

| Secret | Uso |
|--------|-----|
| `SMTP_USER` / `SMTP_PASS` | Buzón de Hostinger que envía (los mismos que el SEO semanal) |
| `SEO_REPORT_TO` | Destinatario (p. ej. tu Gmail) |
| `BLOG_NOTIFY_TO` | (Opcional) Si quieres otro email solo para blog |

Para **reenviar** el aviso de un PR ya abierto: Actions → *Blog PR preview notify* → Run workflow → número de PR (p. ej. `1`).

---

## Aviso diario de Instagram

**Comando:** `pnpm instagram:daily`  
**Script:** [`scripts/instagram-daily.mjs`](../scripts/instagram-daily.mjs)  
**Workflow:** [`.github/workflows/instagram-daily.yml`](../.github/workflows/instagram-daily.yml)  
**Calendario:** [`content/instagram-queue.json`](../content/instagram-queue.json)

Cada día hacia las 05:17 UTC (07:17 en España con horario de verano; GitHub puede retrasarlo un poco) mira si hoy toca publicar (lunes, miércoles o viernes). Si el diseño ya tiene enlace de Canva, envía ese enlace y el caption. Si no lo tiene, lo crea y después envía el email. Los días sin publicación no escriben.

| Comando | Efecto |
|---------|--------|
| `pnpm instagram:daily` | Hoy, en hora de España |
| `pnpm instagram:daily -- --dry-run` | Imprime enlace y caption, no envía |
| `pnpm instagram:daily -- --date=2026-09-30` | Fuerza una fecha del calendario |
| `pnpm instagram:daily -- --force` | Reenvía aunque ese día ya se haya avisado |

El email usa `SMTP_USER`/`SMTP_PASS` e `INSTAGRAM_NOTIFY_TO` (si no está, `SEO_REPORT_TO`). Crear un diseño nuevo usa el acceso a Canva (abajo). Los posts que ya traen `canvaUrl` no lo necesitan.

#### Acceso a Canva (refresh token)

Una sola vez, en tu ordenador:

```bash
pnpm canva:auth
```

Abre el navegador para autorizar con tu cuenta de Canva y luego:

1. Guarda `{ client_id, refresh_token }` cifrado (AES-256-GCM) en `content/canva-auth.enc.json`.
2. Guarda la clave en el secret `CANVA_TOKEN_KEY` con `gh secret set`. Con `-- --no-gh` la imprime para que la pongas tú.
3. Commitea y sube `content/canva-auth.enc.json`.

Cada vez que el workflow crea un diseño, pide un access token nuevo. Canva rota el refresh token, y el workflow guarda el nuevo cifrado y lo commitea junto con la cola. El paso de guardar corre siempre, aunque falle algo después. Si el token deja de valer (porque revocas el acceso o pasa mucho tiempo sin usarse), el workflow muestra un aviso en GitHub y hay que repetir `pnpm canva:auth`.

El repo es público: el archivo solo es útil con la clave del secret, y los refresh tokens antiguos del historial ya no sirven.

Para alargar el calendario, añade un objeto en `posts` con `date`, `slot`, `title`, `caption` y `brief`. Deja `canvaUrl` vacío si el workflow debe crear el diseño ese día.

## Informe SEO semanal

**Comando:** `pnpm seo:report`  
**Script:** [`scripts/seo-weekly-report.mjs`](../scripts/seo-weekly-report.mjs)  
**Workflow:** [`.github/workflows/seo-weekly.yml`](../.github/workflows/seo-weekly.yml)  
**Salida:** [`docs/reports/seo-YYYY-MM-DD.md`](reports/) + email por SMTP (Hostinger)

### Objetivo

Detectar oportunidades de **captación de clientes** (visibilidad comercial, CTR en money pages, picos de GSC, rendimiento en páginas de conversión) y proponer acciones concretas en archivos del repo.

### Cuándo ejecutarlo

- Automático: lunes ~06:23 UTC (GitHub Actions; minuto suelto para que GitHub no lo retrase horas).
- Manual: tras configurar secrets, o en local para probar.

### Flags

| Comando | Efecto |
|---------|--------|
| `pnpm seo:report` | Escribe informe, envía email |
| `pnpm seo:report -- --dry-run` | Solo imprime Markdown en stdout |
| `pnpm seo:report -- --no-email` | Escribe archivo, no envía email |
| `pnpm seo:report -- --email-only` | Envía el informe ya escrito (CI: tras el commit) |
| `pnpm seo:report -- --no-commit` | No-op local (el commit lo hace el workflow en CI) |

### Variables de entorno / secrets

| Variable | Local | GitHub Actions secret |
|----------|-------|------------------------|
| Credenciales GSC | `GOOGLE_APPLICATION_CREDENTIALS` (ruta al JSON) | `GSC_SERVICE_ACCOUNT_JSON` (contenido JSON) |
| Propiedad | `GSC_SITE_URL` | `GSC_SITE_URL` |
| PageSpeed | `PSI_API_KEY` | `PSI_API_KEY` |
| Email (SMTP Hostinger) | `SMTP_USER`, `SMTP_PASS` | `SMTP_USER`, `SMTP_PASS` |
| Destinatario | `SEO_REPORT_TO` (default: `florenciarimolo.dev@gmail.com`) | `SEO_REPORT_TO` |

**No** configurar estas variables en Vercel: el informe no corre en el sitio desplegado.

### Flujo CI

1. Escribe el JSON de GSC en `/tmp/gsc.json`.
2. Ejecuta `node scripts/seo-weekly-report.mjs --no-email` (GSC + PSI dinámico → `docs/reports/`).
3. Commit y push de `docs/reports/` a `main`.
4. Ejecuta `node scripts/seo-weekly-report.mjs --email-only` (enlace GitHub ya válido).

### Pausa de snippets (28 días)

Si `title`, `description` o `ctaLink` de una URL se mergeó hace menos de 28 días, el informe baja esa recomendación a **Observación** y no pide otro rewrite. La automatización solo debe ejecutar prioridad Alta y Media. Así Search Console tiene tiempo de recrawlear antes de volver a tocar el mismo snippet. Las recomendaciones de otra URL, un post nuevo o rendimiento siguen accionables.

### Filtros contra el ruido

Con pocas impresiones, casi cualquier variación parece un cambio. El informe solo propone acciones cuando hay algo que hacer:

- **Picos de impresiones:** solo cuentan en páginas en posición ≤ 20. En blog y proyectos se listan, pero no generan recomendación.
- **Blog con tráfico:** solo genera recomendación si el `ctaLink` del post no lleva a una página de servicio. Nunca pide reescribir el title ni la description por tener impresiones.
- **Oportunidades:** consultas comerciales en posición 4–15 con ≥ 10 impresiones en 28 días.
- **Una recomendación por URL o consulta:** la de mayor prioridad.
- **«Rankea»:** cada consulta muestra la URL que de verdad le da Search Console, no la que supone el calendario del blog.

### Cursor Automation (fase 2)

Cuando el primer informe esté en `main`, puedes crear una automation en Cursor (cron martes ~10:00 UTC o manual) con instrucciones como:

1. Lee el archivo más reciente `docs/reports/seo-YYYY-MM-DD.md` (ordenar por fecha en el nombre).
2. Ejecuta solo recomendaciones **Alta** y **Media**. Ignora la sección **En observación**: snippet tocado hace menos de 28 días, consulta ya cubierta (la tabla lo marca como «cubierta por …»), «Top 3» de una consulta cubierta, o consulta demasiado genérica. En esos casos no se crea un post.
3. En `content/blog-calendar.json` no cambies `status`, `scheduledDate` ni `publishedDate` de entradas que ya existen. Un post nuevo solo si el informe no dice «ya cubierto», con fecha posterior a la última fecha del calendario. La PR tiene que pasar `pnpm editorial:check`.
4. Edita metadatos/copy en español (title ≤ 60 caracteres, description ≤ 155, tono RimoByte, CTA hacia contacto/presupuesto donde aplique).
5. Abre un PR `seo-automation/YYYY-MM-DD` con label `seo-automation` — **nunca merges automático**.

Archivos habituales a tocar: `src/data/wordpressLanding.ts`, `src/data/staticPageSeo.ts`, `src/data/sectors.ts`, `src/content/blog/*.md`, `content/blog-calendar.json`.

---

## Resumen rápido

| Necesitas… | Ejecuta |
|------------|---------|
| Desarrollar el sitio | `pnpm dev` |
| Validar tipos y Astro | `pnpm check` |
| Revisar clases Tailwind vs tokens del tema | `pnpm lint:classes` |
| Nueva o cambiada captura de proyecto | `pnpm images:projects` |
| Nueva o cambiada portada de blog | `pnpm images:blog` (opcional `--slug=…`) |
| Borrador automático del siguiente post (PR) | `pnpm blog:draft` |
| Marcar post publicado en calendario | `pnpm blog:mark-published -- --slug=…` |
| Informe SEO semanal (GSC + PSI + email) | `pnpm seo:report` |
| Aviso diario de Instagram (enlace Canva + caption) | `pnpm instagram:daily` |
| Regenerar favicons desde `favicon.svg` | `pnpm images:favicons` |
| Regenerar carteles OG (páginas con retrato por defecto) | `pnpm images:og` |
| Probar build de producción completo | `pnpm build` → `pnpm preview` |

## Assets relacionados

| Carpeta | Script | Documentación de diseño |
|---------|--------|-------------------------|
| `public/assets/projects/` | `images:projects` | [`AGENTS.md`](../AGENTS.md) |
| `public/assets/blog/` | `images:blog` | [`AGENTS.md`](../AGENTS.md) |
| `public/assets/og/` | `images:og` | [`src/lib/og/url.ts`](../src/lib/og/url.ts) |
| `public/assets/fonts/clash-grotesk/` | — (woff2 versionados en repo; licencia Fontshare) | [`docs/DESIGN.md`](DESIGN.md), [`src/styles/global.css`](../src/styles/global.css) |
| Raíz `public/` (favicons PNG/ICO) | `images:favicons` | Este doc |
| `public/assets/brand/` | — (manual) | [`docs/DESIGN.md`](DESIGN.md) |
