/**
 * Secret redaction applied at ingest, before any text reaches the screen.
 * Regexes cannot catch everything; anything from a secret-looking file is hidden entirely.
 */
const RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '[private-key]'],
  [/\bsk-ant-[A-Za-z0-9_-]{20,}/g, '[key]'],
  [/\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}/g, '[key]'],
  [/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, '[key]'],
  [/\bgh[pousr]_[A-Za-z0-9]{36,}\b/g, '[key]'],
  [/\bgithub_pat_[A-Za-z0-9_]{40,}/g, '[key]'],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/g, '[key]'],
  [/\b[sr]k_(?:live|test)_[A-Za-z0-9]{16,}/g, '[key]'],
  [/\bAIza[0-9A-Za-z_-]{35}/g, '[key]'],
  [/\bnpm_[A-Za-z0-9]{36}/g, '[key]'],
  [/\bglpat-[A-Za-z0-9_-]{20,}/g, '[key]'],
  [/\bhf_[A-Za-z0-9]{30,}/g, '[key]'],
  [/\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/g, '[key]'],
  [/(hooks\.slack\.com\/services\/)[A-Za-z0-9/]+/g, '$1[redacted]'],
  [/\b(AccountKey|SharedAccessKey)=[^;\s"']+/gi, '$1=[redacted]'],
  [/(\b(?:mysql|mysqldump|mariadb)\b[^\n]*?\s-p)(?=[^\s-])\S{4,}/g, '$1[redacted]'],
  [/(["'][\w.-]{0,40}(?:password|passwd|secret|token|api[_-]?key|credential)[\w.-]{0,40}["']\s*[:=]\s*["'])[^"'\n]{4,}/gi, '$1[redacted]'],
  [/\beyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]+/g, '[jwt]'],
  [/\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]{16,}/gi, '$1 [token]'],
  [/(:\/\/)[^/\s:@]+:[^/\s@]+@/g, '$1[cred]@'],
  [/\b([\w.-]{0,40}(?:password|passwd|secret|token|api[_-]?key|credential)[\w.-]{0,40}\s*[:=]\s*["']?)[^\s"']{6,}/gi, '$1[redacted]'],
  [/^(\s*(?:export\s+)?[A-Z][A-Z0-9_]{2,40}\s*=\s*["']?)[^\s"']{4,}/gm, '$1[redacted]'],
  [/^[A-Za-z0-9+/=]{40,}$/gm, '[redacted:blob]'],
  [/\b([\w+-])[\w.+-]{0,63}@([\w-]{1,63}\.[\w.-]{0,190}[A-Za-z])/g, '$1***@$2'],
  [/[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s"']+/gi, '~'],
  [/\/(?:home|Users)\/[^/\s"']+/g, '~'],
];

/** Longest text ever redacted in one go; anything beyond is cut first so regexes stay fast. */
export const REDACT_LIMIT = 8_000;

export function redact(text: string): string {
  try {
    const capped = text.length > REDACT_LIMIT ? text.slice(0, REDACT_LIMIT) : text;
    return RULES.reduce((acc, [re, repl]) => acc.replace(re, repl), capped);
  } catch {
    return '[redacted: error]';
  }
}

/**
 * Redact text of any length (up to `max` characters): it is processed in
 * line-aligned chunks so every part is checked, not just the start.
 */
export function redactLong(text: string, max: number): string {
  const capped = text.length > max ? text.slice(0, max) : text;
  const parts: string[] = [];
  for (let i = 0; i < capped.length; ) {
    const end = cutPoint(capped, i, Math.min(capped.length, i + REDACT_LIMIT));
    parts.push(redact(capped.slice(i, end)));
    i = end;
  }
  const body = recheckSeams(parts);
  return text.length > max ? `${body}\n… [truncated ${text.length - max} more characters]` : body;
}

/** Text on each side of a seam that is redacted again as one piece. */
const SEAM_WINDOW = 256;

/**
 * A keyword and its value (or a token) can land on two sides of a chunk seam, where neither chunk
 * alone matches. Redacting a window across every seam again catches them; redaction is idempotent,
 * so text already masked stays as it is. Seams are handled last to first so positions stay valid.
 */
function recheckSeams(parts: readonly string[]): string {
  let out = parts.join('');
  const seams: number[] = [];
  let at = 0;
  for (const part of parts.slice(0, -1)) seams.push((at += part.length));
  for (const seam of seams.reverse()) {
    const from = Math.max(0, seam - SEAM_WINDOW);
    const to = Math.min(out.length, seam + SEAM_WINDOW);
    out = out.slice(0, from) + redact(out.slice(from, to)) + out.slice(to);
  }
  return out;
}

/** How far back from the size limit to look for a place to cut that is not inside a token. */
const TOKEN_BACKOFF = 1_024;
const TOKEN_CHAR = /[A-Za-z0-9_\-.+/=]/;

/**
 * Where to end a chunk: after the last newline if there is one, else just after the last character
 * that cannot be part of a token, so a key is never cut in two. A keyword and its value may still be
 * split at a space; the seam re-check catches those.
 */
function cutPoint(text: string, start: number, end: number): number {
  if (end >= text.length) return text.length;
  const newline = text.lastIndexOf('\n', end - 1);
  if (newline > start) return newline + 1;
  for (let i = end - 1; i > Math.max(start, end - TOKEN_BACKOFF); i--) if (!TOKEN_CHAR.test(text[i]!)) return i + 1;
  return end;
}

const SECRET_FILES: readonly RegExp[] = [
  /^\.env(\..*)?$/i,
  /^id_(rsa|dsa|ecdsa|ed25519)/i,
  /\.(pem|key|p12|pfx|keystore)$/i,
  /^credentials/i,
  /^\.(npmrc|netrc|pypirc|pgpass)$/i,
  /^secrets?\./i,
];

export function isSecretPath(path: string): boolean {
  const name = path.split(/[\\/]/).pop() ?? '';
  return SECRET_FILES.some((re) => re.test(name));
}
