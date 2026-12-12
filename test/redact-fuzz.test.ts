import { describe, expect, it } from 'vitest';
import { REDACT_LIMIT, redact, redactLong } from '../src/core/redact';

/** Deterministic pseudo-random numbers, so a failure always reproduces. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const SECRETS: readonly string[] = [
  'sk-ant-api03-Q7xZp2Lr9vKd4Tm8Wn1Bc6Hy3Jf5Gs0Ae',
  'sk-proj-Ab12Cd34Ef56Gh78Ij90Kl12Mn34Op56',
  'ghp_Ab12Cd34Ef56Gh78Ij90Kl12Mn34Op56Qr78St',
  'github_pat_11ABCDEFG0123456789_abcdefghijklmnopqrstuvwxyz0123',
  'xoxb-1234567890-abcdefghijklmnop',
  'glpat-Ab12Cd34Ef56Gh78Ij90',
  'hf_Ab12Cd34Ef56Gh78Ij90Kl12Mn34Op56Qr',
  'SG.Ab12Cd34Ef56Gh78Ij90Kl.Mn34Op56Qr78St90Uv12Wx34Yz56Ab78Cd90Ef',
  'AKIAQ7XZP2LR9VKD4TM8',
  'npm_Ab12Cd34Ef56Gh78Ij90Kl12Mn34Op56Qr78',
];

const FILLERS = [' ', ',', '"', ':', '{', '}', 'a', 'Z', '0', '\t', ';', '(', ')'];

function noise(next: () => number, length: number): string {
  let out = '';
  while (out.length < length) out += next() < 0.7 ? 'lorem ipsum dolor ' : FILLERS[Math.floor(next() * FILLERS.length)]!;
  return out.slice(0, length);
}

/** True if a 12-character piece of the secret's random part is still in the text. */
function leaks(text: string, secret: string): boolean {
  const body = secret.slice(Math.min(8, secret.length - 12));
  for (let i = 0; i + 12 <= body.length; i++) if (text.includes(body.slice(i, i + 12))) return true;
  return false;
}

describe('redaction never lets a secret through', () => {
  it('catches each secret at any offset in long single-line text, including across chunk seams', () => {
    const next = rng(42);
    for (const secret of SECRETS) {
      for (let trial = 0; trial < 40; trial++) {
        const at = trial < 10 ? REDACT_LIMIT * (1 + (trial % 3)) - Math.floor(secret.length / 2) - 1 + trial : Math.floor(next() * 50_000);
        const text = `${noise(next, at)} ${secret} ${noise(next, 2_000)}`;
        const out = redactLong(text, 100_000);
        expect(leaks(out, secret), `${secret.slice(0, 10)}… at ${at}`).toBe(false);
      }
    }
  });

  it('is idempotent', () => {
    const next = rng(7);
    for (let i = 0; i < 50; i++) {
      const text = `${noise(next, 300)} ${SECRETS[i % SECRETS.length]} password=hunter2hunter2 ${noise(next, 300)}`;
      const once = redact(text);
      expect(redact(once)).toBe(once);
    }
  });
});

describe('redaction rules for common config shapes', () => {
  it.each([
    ['{"apiKey": "Ab12Cd34Ef56Gh78"}', 'Ab12Cd34Ef56Gh78'],
    ['{"password":"correct-horse-battery"}', 'correct-horse-battery'],
    ["{'client_secret': 'Zx98Yw76Vu54Ts32'}", 'Zx98Yw76Vu54Ts32'],
    ['DefaultEndpointsProtocol=https;AccountName=acme;AccountKey=Q7xZp2Lr9vKd4Tm8Wn1Bc6Hy3Jf5==;', 'Q7xZp2Lr9vKd4Tm8'],
    ['url: https://hooks.slack.com/services/T0000000/B0000000/Ab12Cd34Ef56Gh78Ij90Kl12', 'Ab12Cd34Ef56Gh78Ij90'],
    ['mysql -u root -pS3cr3tPassw0rd mydb', 'S3cr3tPassw0rd'],
  ])('masks the secret in %s', (text, secret) => {
    expect(redact(text)).not.toContain(secret);
  });
});

describe('redaction leaves ordinary commands alone', () => {
  it.each(['find . -name "*.ts" -print', 'mkdir -p src/web', 'grep -perl foo', 'ls -la ~/projects'])('keeps %s', (cmd) => {
    expect(redact(cmd)).toBe(cmd);
  });
});

describe('keyword and value split across a chunk seam', () => {
  const secret = 'Zq8vLm3Nw7Rk2Xp9Tb5Hy1Jc4Df6Gs0A';
  it.each([
    ['Authorization: Bearer ', ''],
    ['password = ', ''],
    ['API_KEY : ', ''],
    ['"password":"abc,', '"'],
  ])('never leaks %s<secret> wherever the seam falls', (before, after) => {
    for (let pad = REDACT_LIMIT - 80; pad < REDACT_LIMIT + 10; pad++) {
      const text = `${'word,'.repeat(Math.ceil(pad / 5)).slice(0, pad)}${before}${secret}${after} tail`;
      expect(redactLong(text, 100_000), `pad ${pad}`).not.toContain(secret.slice(4, 20));
    }
  });
});
