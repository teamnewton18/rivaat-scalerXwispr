import type { Garment, LiveSettlementEvent, TrialOrder, UserProfile, UserRole } from '../types';

const UNSAFE_CONTROL_AND_BIDI_RE = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const ALLOWED_ROLES: ReadonlySet<UserRole> = new Set(['customer', 'shopkeeper', 'delivery']);
const ALLOWED_CATEGORIES: ReadonlySet<Garment['category']> = new Set([
  'Sarees',
  'Kurtas & Ethnic',
  'Suits & Blazers',
  'Shirts & Casuals',
  'Dresses',
  'Kids Wear',
]);

export const ALLOWED_UPLOAD_IMAGE_TYPES: ReadonlySet<string> = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);
export const MAX_UPLOAD_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

const TRUSTED_IMAGE_HOST_SUFFIXES = ['images.unsplash.com'];
const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const HASH_PREFIX = 'rv2$';

/**
 * Strips control characters and Unicode bidi-override characters to prevent UI spoofing.
 */
export function stripUnsafeText(value: unknown, maxLength = 240): string {
  if (typeof value !== 'string') return '';
  return value.replace(UNSAFE_CONTROL_AND_BIDI_RE, '').trim().slice(0, maxLength);
}

/**
 * Validates and normalizes CSS hex swatch values before passing into inline styles.
 */
export function sanitizeCssHexColor(value: unknown, fallback = '#B45309'): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

/**
 * Normalizes a tel: href safely so arbitrary schemes or parameters cannot be injected.
 */
export function sanitizePhoneTelHref(rawPhone?: string): string {
  if (!rawPhone) return '#call-unavailable';
  const cleaned = rawPhone.replace(/[^\d+]/g, '');
  const normalized = cleaned.startsWith('+')
    ? `+${cleaned.slice(1).replace(/\+/g, '')}`
    : cleaned.replace(/\+/g, '');
  const digitsOnly = normalized.replace(/\D/g, '');
  if (digitsOnly.length < 7 || digitsOnly.length > 15) return '#call-unavailable';
  return `tel:${normalized}`;
}

function isTrustedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (TRUSTED_IMAGE_HOST_SUFFIXES.includes(lower)) return true;
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return lower === window.location.hostname.toLowerCase();
  }
  return false;
}

/**
 * Allows only trusted HTTPS image hosts (Unsplash CDN / own origin), safe relative ./ paths,
 * or same-origin blob: object URLs when explicitly permitted. Blocks http:, javascript:, data:HTML, SVG URLs, etc.
 */
export function sanitizeImageUrl(
  url?: string | null,
  options?: { allowBlob?: boolean; allowRelative?: boolean }
): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed || UNSAFE_CONTROL_AND_BIDI_RE.test(trimmed)) return undefined;

  if (options?.allowBlob && trimmed.startsWith('blob:')) {
    try {
      const parsedBlob = new URL(trimmed);
      if (parsedBlob.protocol !== 'blob:') return undefined;
      if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
        const inner = new URL(trimmed.slice('blob:'.length));
        if (inner.origin !== window.location.origin) return undefined;
      }
      return trimmed;
    } catch {
      return undefined;
    }
  }

  if (options?.allowRelative && trimmed.startsWith('./') && !trimmed.includes('..')) {
    return /^(\.\/[a-zA-Z0-9_./-]+)$/.test(trimmed) ? trimmed : undefined;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return undefined;
    if (!isTrustedHostname(parsed.hostname)) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

/**
 * Parses JSON safely and strips __proto__ / constructor / prototype keys to block prototype pollution.
 */
export function safeJsonParse<T>(
  raw: string | null | undefined,
  validator?: (value: unknown) => value is T
): T | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(raw, (key, value) => {
      if (FORBIDDEN_JSON_KEYS.has(key)) return undefined;
      return value;
    });
    if (validator && !validator(parsed)) return null;
    return parsed as T;
  } catch {
    return null;
  }
}

/**
 * Strips sensitive fields like password before saving active session profile to localStorage.
 */
export function stripSensitiveUserFields(user: UserProfile): UserProfile {
  const { password: _omitted, ...safeProfile } = user;
  return safeProfile;
}

export function isValidUserProfile(value: unknown): value is UserProfile {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const u = value as Record<string, unknown>;
  if (typeof u.id !== 'string' || !u.id.trim() || u.id.length > 80) return false;
  if (typeof u.name !== 'string' || !u.name.trim() || u.name.length > 120) return false;
  if (typeof u.role !== 'string' || !ALLOWED_ROLES.has(u.role as UserRole)) return false;
  if (u.avatar !== undefined && !sanitizeImageUrl(String(u.avatar), { allowRelative: true })) {
    return false;
  }
  return true;
}

export function isValidGarment(value: unknown): value is Garment {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const g = value as Record<string, unknown>;
  if (typeof g.id !== 'string' || !g.id.trim() || g.id.length > 80) return false;
  if (typeof g.shopId !== 'string' || !g.shopId.trim() || g.shopId.length > 80) return false;
  if (typeof g.shopName !== 'string' || !g.shopName.trim()) return false;
  if (typeof g.shopArea !== 'string') return false;
  if (typeof g.title !== 'string' || !g.title.trim() || g.title.length > 180) return false;
  if (typeof g.category !== 'string' || !ALLOWED_CATEGORIES.has(g.category as Garment['category'])) {
    return false;
  }
  if (typeof g.price !== 'number' || !Number.isFinite(g.price) || g.price < 0 || g.price > 1000000) {
    return false;
  }
  if (
    typeof g.originalPrice !== 'number' ||
    !Number.isFinite(g.originalPrice) ||
    g.originalPrice < 0 ||
    g.originalPrice > 2000000
  ) {
    return false;
  }
  if (!Array.isArray(g.images) || g.images.length === 0) return false;
  const hasValidImg = g.images.every(
    (img) => typeof img === 'string' && Boolean(sanitizeImageUrl(img, { allowBlob: true, allowRelative: true }))
  );
  if (!hasValidImg) return false;
  if (!Array.isArray(g.colors) || !Array.isArray(g.sizes)) return false;
  if (!g.fabricDetails || typeof g.fabricDetails !== 'object') return false;
  return true;
}

export function isValidSettlementEvent(value: unknown): value is LiveSettlementEvent {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const ev = value as Record<string, unknown>;
  return (
    typeof ev.orderId === 'string' &&
    typeof ev.customerName === 'string' &&
    typeof ev.totalAmount === 'number' &&
    Number.isFinite(ev.totalAmount) &&
    Array.isArray(ev.shopBreakdowns)
  );
}

export function isValidTrialOrder(value: unknown): value is TrialOrder {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const o = value as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    typeof o.customerName === 'string' &&
    Array.isArray(o.items) &&
    typeof o.status === 'string'
  );
}

export function isValidSalesDeltaMap(
  value: unknown
): value is Record<string, { unitsDelta: number; revenueDelta: number }> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.values(value).every((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
    const e = entry as Record<string, unknown>;
    return (
      typeof e.unitsDelta === 'number' &&
      Number.isFinite(e.unitsDelta) &&
      e.unitsDelta >= 0 &&
      typeof e.revenueDelta === 'number' &&
      Number.isFinite(e.revenueDelta) &&
      e.revenueDelta >= 0
    );
  });
}

/**
 * Validates uploaded garment image files: blocks SVGs/scripts and oversized payloads.
 */
export function validateGarmentUploadFile(file: File): string | null {
  if (!file) return 'No file selected.';
  if (!ALLOWED_UPLOAD_IMAGE_TYPES.has(file.type)) {
    return 'Unsupported file format. Upload a JPEG, PNG, WebP, or AVIF photo (SVG/scripts blocked).';
  }
  if (file.size <= 0 || file.size > MAX_UPLOAD_IMAGE_BYTES) {
    return 'Image file must be under 10 MB.';
  }
  return null;
}

/**
 * Deterministic salted multi-lane 256-bit key-stretched hash so passwords are never stored in plaintext in localStorage.
 */
export function hashCredentialSync(secret: string, salt: string): string {
  const material = `rivaat-cred-v2:${salt}:${secret}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;
  let h5 = 0x27d4eb2f;
  let h6 = 0x165667b1;
  let h7 = 0xd6e8feb8;
  let h8 = 0xa0761d64;

  for (let round = 0; round < 1024; round += 1) {
    h1 ^= round * 0x45d9f3b;
    h2 ^= (round << 5) | (round >>> 27);
    for (let i = 0; i < material.length; i += 1) {
      const code = material.charCodeAt(i);
      h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
      h2 = Math.imul(h2 + h1 + code, 0x85ebca6b) >>> 0;
      h3 = Math.imul(h3 ^ ((h2 >>> 13) + code), 0xc2b2ae35) >>> 0;
      h4 = Math.imul(h4 + (h3 ^ round), 0x27d4eb2f) >>> 0;
      h5 = Math.imul(h5 ^ ((h4 << 7) | (h4 >>> 25)), 0x165667b1) >>> 0;
      h6 = Math.imul(h6 + (h5 ^ code), 0x9e3779b1) >>> 0;
      h7 = Math.imul(h7 ^ ((h6 >>> 11) + i), 0x7feb352d) >>> 0;
      h8 = Math.imul(h8 + h7 + (h1 >>> 9), 0x846ca68b) >>> 0;
    }
  }

  const hex = [h1, h2, h3, h4, h5, h6, h7, h8]
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
  return `${HASH_PREFIX}${hex}`;
}

export function isHashedCredential(value?: string): boolean {
  return typeof value === 'string' && value.startsWith(HASH_PREFIX);
}

/**
 * Verifies a user-supplied secret against either a salted hash (rv2$...) or legacy demo value in constant time.
 */
export function verifyCredentialSync(inputSecret: string, storedSecret: string | undefined, salt: string): boolean {
  if (!storedSecret) return false;
  const expected = isHashedCredential(storedSecret)
    ? storedSecret
    : storedSecret;
  const candidate = isHashedCredential(storedSecret)
    ? hashCredentialSync(inputSecret, salt)
    : inputSecret;

  if (expected.length !== candidate.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ candidate.charCodeAt(i);
  }
  return diff === 0;
}
