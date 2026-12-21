import { createVerify } from 'node:crypto';

const CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts = null;
let certsExpiresAt = 0;

function base64UrlDecode(str) {
  const s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
  return Buffer.from(s + pad, 'base64');
}

async function getGooglePublicCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < certsExpiresAt) {
    return cachedCerts;
  }
  const res = await fetch(CERTS_URL, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public keys (HTTP ${res.status})`);
  }
  const certs = await res.json();
  const cc = String(res.headers.get('cache-control') || '');
  const m = cc.match(/max-age=(\d+)/i);
  const ttlSec = m ? Math.max(60, Math.min(21600, Number(m[1]))) : 3600;
  cachedCerts = certs;
  certsExpiresAt = now + ttlSec * 1000;
  return certs;
}

export function getFirebasePublicConfig() {
  const apiKey = (process.env.FIREBASE_API_KEY || '').trim();
  const projectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  const authDomain = (process.env.FIREBASE_AUTH_DOMAIN || (projectId ? `${projectId}.firebaseapp.com` : '')).trim();
  const appId = (process.env.FIREBASE_APP_ID || '').trim();
  const enabled = Boolean(apiKey && projectId);
  return {
    enabled,
    config: enabled
      ? { apiKey, authDomain, projectId, ...(appId ? { appId } : {}) }
      : null,
  };
}

/**
 * Cryptographically verifies a Firebase Auth ID token (RS256 JWT) using Google's
 * official x509 certificates — zero external npm dependencies.
 */
export async function verifyFirebaseIdToken(idToken) {
  const { enabled, config } = getFirebasePublicConfig();
  if (!enabled || !config?.projectId) {
    throw Object.assign(new Error('Firebase Auth is not configured on the server (set FIREBASE_API_KEY and FIREBASE_PROJECT_ID).'), { status: 503 });
  }

  const raw = String(idToken || '').trim();
  const parts = raw.split('.');
  if (parts.length !== 3) {
    throw Object.assign(new Error('Invalid Firebase ID token format.'), { status: 401 });
  }

  let header, payload;
  try {
    header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8'));
    payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Malformed Firebase ID token.'), { status: 401 });
  }

  if (header?.alg !== 'RS256' || !header?.kid) {
    throw Object.assign(new Error('Unsupported Firebase token algorithm.'), { status: 401 });
  }

  let certs = await getGooglePublicCerts(false);
  let cert = certs[header.kid];
  if (!cert) {
    certs = await getGooglePublicCerts(true);
    cert = certs[header.kid];
  }
  if (!cert) {
    throw Object.assign(new Error('Unknown Firebase signing key.'), { status: 401 });
  }

  const verifier = createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  const sig = base64UrlDecode(parts[2]);
  if (!verifier.verify(cert, sig)) {
    throw Object.assign(new Error('Firebase ID token signature verification failed.'), { status: 401 });
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const projectId = config.projectId;
  const expectedIss = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== projectId) {
    throw Object.assign(new Error('Firebase token audience mismatch.'), { status: 401 });
  }
  if (payload.iss !== expectedIss) {
    throw Object.assign(new Error('Firebase token issuer mismatch.'), { status: 401 });
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 30) {
    throw Object.assign(new Error('Firebase session expired. Please sign in again.'), { status: 401 });
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw Object.assign(new Error('Firebase token issued in the future.'), { status: 401 });
  }
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw Object.assign(new Error('Firebase token missing subject.'), { status: 401 });
  }

  return {
    firebase_uid: payload.sub,
    email: payload.email ? String(payload.email).trim().toLowerCase() : null,
    email_verified: Boolean(payload.email_verified),
    phone: payload.phone_number ? String(payload.phone_number).trim() : null,
    name: payload.name ? String(payload.name).trim() : '',
    picture: payload.picture ? String(payload.picture).trim() : null,
    provider: String(payload.firebase?.sign_in_provider || 'firebase'),
  };
}
