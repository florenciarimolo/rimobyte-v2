#!/usr/bin/env node
/**
 * Autoriza una vez el acceso a Canva para el workflow de Instagram.
 *
 *   pnpm canva:auth            # abre el navegador, guarda el token cifrado y el secret en GitHub
 *   pnpm canva:auth -- --no-gh # no toca GitHub: imprime la clave para que la pongas tú
 *
 * 1. Registra un cliente OAuth en el servidor MCP de Canva (registro dinámico, sin app propia).
 * 2. Abre el navegador para que autorices con tu cuenta (PKCE, callback en 127.0.0.1).
 * 3. Cifra { client_id, refresh_token } en content/canva-auth.enc.json.
 * 4. Guarda la clave en el secret CANVA_TOKEN_KEY con `gh secret set` (por stdin).
 *
 * Después: commitea content/canva-auth.enc.json. El workflow rota el token en cada uso.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { CANVA_AUTH_FILE, CANVA_ISSUER, CANVA_RESOURCE, generateKey, saveCredentials, tokenRequest } from './canva-oauth.mjs';

const PORT = 53682;
const REDIRECT_URI = `http://127.0.0.1:${PORT}/callback`;
const DEFAULT_SCOPES = [
  'profile:read',
  'design:meta:read',
  'design:content:read',
  'design:content:write',
  'asset:read',
  'asset:write',
  'brandkit:read',
  'brandtemplate:meta:read',
  'brandtemplate:content:read',
  'folder:read',
].join(' ');

const args = process.argv.slice(2).filter((a) => a !== '--');
const useGh = !args.includes('--no-gh');
const scopes = process.env.CANVA_SCOPES?.trim() || DEFAULT_SCOPES;

const base64url = (buffer) => buffer.toString('base64url');

async function registerClient() {
  const response = await fetch(`${CANVA_ISSUER}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_name: 'RimoByte · aviso diario de Instagram',
      redirect_uris: [REDIRECT_URI],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      scope: scopes,
    }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.client_id) {
    throw new Error(`Canva no registró el cliente (${response.status}): ${JSON.stringify(body).slice(0, 300)}`);
  }
  return body.client_id;
}

function waitForCode(expectedState) {
  return new Promise((resolve, reject) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', REDIRECT_URI);
      if (url.pathname !== '/callback') {
        res.writeHead(404).end();
        return;
      }
      const error = url.searchParams.get('error');
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const ok = !error && code && state === expectedState;
      res.writeHead(ok ? 200 : 400, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        ok
          ? '<p style="font-family:sans-serif">Canva autorizado. Ya puedes cerrar esta pestaña y volver a la terminal.</p>'
          : '<p style="font-family:sans-serif">No se pudo autorizar. Vuelve a la terminal.</p>',
      );
      server.close();
      if (ok) resolve(code);
      else reject(new Error(error ? `Canva devolvió: ${error}` : 'Respuesta de Canva sin código o con state distinto.'));
    });
    server.on('error', reject);
    server.listen(PORT, '127.0.0.1');
    setTimeout(() => {
      server.close();
      reject(new Error('Sin respuesta de Canva en 5 minutos.'));
    }, 5 * 60 * 1000).unref();
  });
}

function setGhSecret(value) {
  return new Promise((resolve, reject) => {
    const child = spawn('gh', ['secret', 'set', 'CANVA_TOKEN_KEY'], { stdio: ['pipe', 'inherit', 'inherit'] });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`gh secret set salió con ${code}`))));
    child.stdin.end(value);
  });
}

async function main() {
  const key = process.env.CANVA_TOKEN_KEY?.trim() || generateKey();
  const clientId = await registerClient();

  const verifier = base64url(randomBytes(32));
  const challenge = base64url(createHash('sha256').update(verifier).digest());
  const state = base64url(randomBytes(16));

  const authorizeUrl = new URL(`${CANVA_ISSUER}/authorize`);
  authorizeUrl.search = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    scope: scopes,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    resource: CANVA_RESOURCE,
  }).toString();

  const codePromise = waitForCode(state);
  console.log('Abre este enlace para autorizar Canva (se abre solo en macOS):\n');
  console.log(`${authorizeUrl}\n`);
  if (process.platform === 'darwin') spawnSync('open', [authorizeUrl.toString()]);

  const code = await codePromise;
  const token = await tokenRequest({
    grant_type: 'authorization_code',
    code,
    redirect_uri: REDIRECT_URI,
    client_id: clientId,
    code_verifier: verifier,
  });
  if (!token.refresh_token) {
    throw new Error('Canva no devolvió refresh token: el workflow no podría renovar el acceso.');
  }

  saveCredentials({ client_id: clientId, refresh_token: token.refresh_token }, key);
  console.log(`Credenciales cifradas en ${CANVA_AUTH_FILE}`);

  if (useGh) {
    await setGhSecret(key);
    console.log('Secret CANVA_TOKEN_KEY guardado en GitHub.');
  } else {
    console.log('\nGuarda esta clave como secret CANVA_TOKEN_KEY en GitHub (no la compartas):\n');
    console.log(key);
  }
  console.log('\nÚltimo paso: commitea y sube content/canva-auth.enc.json.');
}

main().catch((error) => {
  console.error(`\nError: ${error.message}`);
  process.exit(1);
});
