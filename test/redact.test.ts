import { describe, expect, it } from 'vitest';
import { isSecretPath, redact, redactLong } from '../src/core/redact';

describe('redact', () => {
  it.each([
    ['sk-ant-api03-abcdefghijklmnopqrstuvwxyz012345', 'sk-ant'],
    ['AKIAABCDEFGHIJKLMNOP', 'AKIA'],
    ['ghp_abcdefghijklmnopqrstuvwxyz0123456789', 'ghp_'],
    ['xoxb-1234567890-abcdefghij', 'xoxb'],
    ['AIzaSyA1234567890abcdefghijklmnopqrstuv', 'AIza'],
    ['eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N', 'eyJ'],
  ])('masks known token %s', (secret, prefix) => {
    const out = redact(`token is ${secret} ok`);
    expect(out).not.toContain(secret);
    expect(out.startsWith('token is ')).toBe(true);
    expect(out).not.toContain(secret.slice(prefix.length, prefix.length + 8));
  });

  it('masks only the value of key=value secrets', () => {
    expect(redact('DB_PASSWORD=hunter2hunter2')).toBe('DB_PASSWORD=[redacted]');
    expect(redact('api_key: "abcdef123456"')).toContain('[redacted]');
  });

  it('masks url credentials and bearer tokens', () => {
    expect(redact('postgres://admin:s3cretpass@db:5432')).toBe('postgres://[cred]@db:5432');
    expect(redact('Authorization: Bearer abcdefghijklmnop1234')).toContain('Bearer [token]');
  });

  it('masks the local part of emails', () => {
    expect(redact('mail me at someone.real@example.com')).toBe('mail me at s***@example.com');
  });

  it('collapses home directories', () => {
    expect(redact('C:\\Users\\Someone\\proj\\a.ts')).toBe('~\\proj\\a.ts');
    expect(redact('/home/someone/proj')).toBe('~/proj');
  });

  it('masks private key blocks', () => {
    const pem = '-----BEGIN RSA PRIVATE KEY-----\nMIIEow\n-----END RSA PRIVATE KEY-----';
    expect(redact(pem)).toBe('[private-key]');
  });

  it('leaves ordinary code alone', () => {
    const code = 'const total = items.reduce((a, b) => a + b, 0);';
    expect(redact(code)).toBe(code);
  });
});

describe('redactLong', () => {
  it('redacts secrets anywhere in long text, not just the first chunk', () => {
    const filler = 'ok line\n'.repeat(3000);
    const out = redactLong(`${filler}token=supersecretvalue123\n${filler}`, 100_000);
    expect(out).not.toContain('supersecretvalue123');
    expect(out.length).toBeGreaterThan(40_000);
  });

  it('caps the length and says so', () => {
    const out = redactLong('a line\n'.repeat(10_000), 1000);
    expect(out.length).toBeLessThan(1100);
    expect(out).toMatch(/truncated/);
  });
});

describe('isSecretPath', () => {
  it.each(['.env', 'app/.env.local', 'C:/x/id_rsa', 'certs/server.pem', 'credentials.json', '.npmrc'])(
    'flags %s',
    (p) => expect(isSecretPath(p)).toBe(true),
  );
  it.each(['src/env.ts', 'README.md', 'environment.md'])('allows %s', (p) => expect(isSecretPath(p)).toBe(false));
});
