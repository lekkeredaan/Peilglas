/* ══════════════════════════════════════════════════════════════
   PEILGLAS — database-laag voor de serverfuncties
   Praat via REST met Firebase Realtime Database.

   - games/<code>           de avond: spelers, mikspellen, drankjes (leesbaar voor wie de code kent)
   - photos/<code>/<id>     verkleinde foto's voor de aftermovie
   - index/<sleutel>        lijst van uitgegeven codes en dagtellers; <sleutel> wordt berekend
                            met PG_SERVER_SECRET, dat alleen de server kent.

   PG_MEMORY=1 (alleen lokaal testen): alles in het geheugen, geen Firebase nodig.
   ══════════════════════════════════════════════════════════════ */
const crypto = require('crypto');

const DB_URL = (process.env.FIREBASE_DB_URL || 'https://peilglas-default-rtdb.europe-west1.firebasedatabase.app').replace(/\/+$/, '');
const MEMORY = process.env.PG_MEMORY === '1';
const mem = global.__pgMem || (global.__pgMem = {});

function serverSecret() {
  const s = process.env.PG_SERVER_SECRET || (MEMORY ? 'alleen-voor-lokaal-testen' : '');
  if (!s) throw new Error('PG_SERVER_SECRET ontbreekt');
  return s;
}
const hmac = text => crypto.createHmac('sha256', serverSecret()).update(text).digest('hex');
const sha256 = text => crypto.createHash('sha256').update(text).digest('hex');
const indexPath = () => `index/${hmac('index')}`;
// Een speler bewijst wie hij is met zijn geheime token; zijn openbare id is daarvan afgeleid.
const pidOf = token => sha256('speler:' + token).slice(0, 12);

// ── Geheugen-variant ──
function memWalk(path, create) {
  const keys = path.split('/').filter(Boolean);
  let node = mem;
  for (let i = 0; i < keys.length - 1; i++) {
    if (node[keys[i]] == null || typeof node[keys[i]] !== 'object') {
      if (!create) return [null, null];
      node[keys[i]] = {};
    }
    node = node[keys[i]];
  }
  return [node, keys[keys.length - 1]];
}
function memSet(path, val) {
  const [node, key] = memWalk(path, true);
  if (val === null || val === undefined) delete node[key];
  else node[key] = JSON.parse(JSON.stringify(val));
}
function memGet(path) {
  const [node, key] = memWalk(path, false);
  const v = node ? node[key] : null;
  return v === undefined ? null : JSON.parse(JSON.stringify(v ?? null));
}

// ── Inloggen als server ──
// Met FIREBASE_SERVICE_ACCOUNT (JSON of base64) logt de server in bij Google en schrijft met een tijdelijk bewijs.
// Zonder die variabele werkt alles zoals eerst (anoniem). Pas als de sleutel draait gaat de database voor spelers op slot.
function readServiceAccount() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) return null;
  let sa = null;
  try { sa = JSON.parse(raw); } catch (e) { try { sa = JSON.parse(Buffer.from(raw, 'base64').toString('utf8')); } catch (e2) { return null; } }
  if (!sa || !sa.client_email || !sa.private_key) return null;
  return { client_email: sa.client_email, private_key: String(sa.private_key).replace(/\\n/g, '\n') };
}
const b64url = x => Buffer.from(x).toString('base64url');
let tokenCache = { value: '', until: 0 };
async function authHeaders() {
  const sa = MEMORY ? null : readServiceAccount();
  if (!sa) return {};
  if (Date.now() > tokenCache.until) {
    const now = Math.floor(Date.now() / 1000);
    const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 600 }));
    const sig = crypto.createSign('RSA-SHA256').update(`${head}.${claim}`).sign(sa.private_key);
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${b64url(sig)}` }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error(`Inloggen bij Google mislukt (${r.status})`);
    tokenCache = { value: j.access_token, until: Date.now() + 50 * 60e3 };
  }
  return { Authorization: 'Bearer ' + tokenCache.value };
}

// ── REST ──
async function rest(method, path, body) {
  const r = await fetch(`${DB_URL}/${path}.json`, {
    method,
    headers: { ...(await authHeaders()), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Database ${method} mislukt (${r.status})`);
  return r.json();
}

async function get(path) { return MEMORY ? memGet(path) : rest('GET', path); }
async function put(path, val) { if (MEMORY) { memSet(path, val); return; } await rest('PUT', path, val); }
async function del(path) { if (MEMORY) { memSet(path, null); return; } await rest('DELETE', path); }
// Meerdere plekken tegelijk bijwerken; sleutels mogen paden zijn ("players/abc/name").
async function patch(path, updates) {
  if (MEMORY) { for (const [k, v] of Object.entries(updates)) memSet(`${path}/${k}`, v); return; }
  await rest('PATCH', path, updates);
}

module.exports = { get, put, del, patch, indexPath, pidOf, MEMORY, memGet };
