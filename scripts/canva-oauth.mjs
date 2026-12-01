/**
 * OAuth del servidor MCP de Canva (https://mcp.canva.com/mcp) para los scripts de CI.
 *
 * - `pnpm canva:auth` (scripts/canva-auth.mjs) registra un cliente, autoriza una vez en el
 *   navegador y guarda { client_id, refresh_token } cifrado en `content/canva-auth.enc.json`.
 * - En CI, `getCanvaAccessToken()` descifra con `CANVA_TOKEN_KEY` (secret de GitHub), pide un
 *   access token nuevo y guarda el refresh token rotado ANTES de usar el access token: si el
 *   paso posterior falla, el token nuevo ya está en disco para commitearlo.
 *
 * El repo es público: el archivo va cifrado con AES-256-GCM y la clave solo vive en el secret.
 * Canva invalida cada refresh token al usarlo, así que las versiones antiguas del historial no sirven.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CANVA_ISSUER = 'https://mcp.canva.com';
export const CANVA_RESOURCE = 'https://mcp.canva.com/mcp';
export const CANVA_TOKEN_ENDPOINT = `${CANVA_ISSUER}/token`;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CANVA_AUTH_FILE = join(root, 'content/canva-auth.enc.json');

function keyFromEnv(raw = process.env.CANVA_TOKEN_KEY) {
  const value = raw?.trim();
  if (!value) return null;
  const key = Buffer.from(value, 'base64');
  if (key.length !== 32) throw new Error('CANVA_TOKEN_KEY tiene que ser 32 bytes en base64.');
  return key;
}

export function generateKey() {
  return randomBytes(32).toString('base64');
}

export function encryptCredentials(credentials, rawKey) {
  const key = keyFromEnv(rawKey);
  if (!key) throw new Error('Falta CANVA_TOKEN_KEY para cifrar las credenciales de Canva.');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(credentials), 'utf8'), cipher.final()]);
  return {
    v: 1,
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
    updatedAt: new Date().toISOString(),
  };
}

export function decryptCredentials(payload, rawKey) {
  const key = keyFromEnv(rawKey);
  if (!key) throw new Error('Falta CANVA_TOKEN_KEY para descifrar las credenciales de Canva.');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(payload.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(payload.tag, 'base64'));
  const json = Buffer.concat([
    decipher.update(Buffer.from(payload.data, 'base64')),
    decipher.final(),
  ]).toString('utf8');
  const credentials = JSON.parse(json);
  if (!credentials?.client_id || !credentials?.refresh_token) {
    throw new Error('Las credenciales de Canva cifradas están incompletas.');
  }
  return credentials;
}

export function saveCredentials(credentials, rawKey) {
  writeFileSync(CANVA_AUTH_FILE, `${JSON.stringify(encryptCredentials(credentials, rawKey), null, 2)}\n`);
}

/** POST x-www-form-urlencoded al endpoint de tokens; lanza con el error OAuth si falla. */
export async function tokenRequest(params) {
  const response = await fetch(CANVA_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ resource: CANVA_RESOURCE, ...params }),
  });
  const text = await response.text();
  let body = {};
  try {
    body = JSON.parse(text);
  } catch {
    body = {};
  }
  if (!response.ok || !body.access_token) {
    const reason = body.error_description || body.error || text.slice(0, 300);
    throw new Error(`Canva OAuth respondió ${response.status}: ${reason}`);
  }
  return body;
}

/**
 * Access token para el MCP de Canva.
 * 1. Credenciales cifradas + CANVA_TOKEN_KEY → refresh (y guarda el refresh token rotado).
 * 2. Si no hay, CANVA_ACCESS_TOKEN tal cual (pruebas locales).
 */
export async function getCanvaAccessToken() {
  if (existsSync(CANVA_AUTH_FILE) && process.env.CANVA_TOKEN_KEY?.trim()) {
    const credentials = decryptCredentials(JSON.parse(readFileSync(CANVA_AUTH_FILE, 'utf8')));
    let token;
    try {
      token = await tokenRequest({
        grant_type: 'refresh_token',
        refresh_token: credentials.refresh_token,
        client_id: credentials.client_id,
      });
    } catch (error) {
      throw new Error(
        `${error.message}. Si el refresh token ya no vale, vuelve a autorizar con «pnpm canva:auth».`,
      );
    }
    if (token.refresh_token && token.refresh_token !== credentials.refresh_token) {
      saveCredentials({ ...credentials, refresh_token: token.refresh_token });
    }
    return token.access_token;
  }

  const direct = process.env.CANVA_ACCESS_TOKEN?.trim();
  if (direct) return direct;

  throw new Error(
    'Sin credenciales de Canva: falta content/canva-auth.enc.json o el secret CANVA_TOKEN_KEY. Ejecuta «pnpm canva:auth».',
  );
}
