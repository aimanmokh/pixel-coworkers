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
    let end = Math.min(capped.length, i + REDACT_LIMIT);
    if (end < capped.length) {
      const newline = capped.lastIndexOf('\n', end - 1);
      if (newline > i) end = newline + 1;
    }
    parts.push(redact(capped.slice(i, end)));
    i = end;
  }
  const body = parts.join('');
  return text.length > max ? `${body}\n… [truncated ${text.length - max} more characters]` : body;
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
