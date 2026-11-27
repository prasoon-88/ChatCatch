import { describe, expect, it } from 'vitest';
import { createRedactor, DEFAULT_REDACTION_RULES, MASK, maskSecret } from '../src/index.ts';

const redactor = createRedactor(DEFAULT_REDACTION_RULES);

// Fake secrets in real formats. None of these are live credentials.
const KEYS = {
  anthropic: 'sk-ant-api03-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789',
  openai: 'sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcd',
  google: 'AIzaSyA1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q',
  github: 'ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789',
  aws: 'AKIAIOSFODNN7EXAMPLE',
  jwt: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
  slack: 'xoxb-1234567890-0987654321-AbCdEfGhIjKl',
};

describe('maskSecret', () => {
  it('keeps the last 4 characters of long secrets and hides short ones completely', () => {
    expect(maskSecret('sk-proj-1234567890abcdef')).toBe(`${MASK}cdef`);
    expect(maskSecret('hunter2')).toBe(MASK);
  });
});

describe('redactor.headers', () => {
  it('masks credential headers and keeps the auth scheme', () => {
    const { value, count } = redactor.headers([
      { name: 'Authorization', value: 'Bearer eyJabc.def.ghijklmnopqrstu' },
      { name: 'x-api-key', value: KEYS.anthropic },
      { name: 'Accept', value: 'application/json' },
    ]);
    expect(value).toEqual([
      { name: 'Authorization', value: `Bearer ${MASK}rstu` },
      { name: 'x-api-key', value: `${MASK}6789` },
      { name: 'Accept', value: 'application/json' },
    ]);
    expect(count).toBe(2);
  });

  it('masks every cookie value but keeps names and Set-Cookie attributes', () => {
    const { value, count } = redactor.headers([
      { name: 'cookie', value: 'session=abcdef1234567890; theme=dark' },
      { name: 'Set-Cookie', value: 'session=abcdef1234567890; Path=/; HttpOnly; Secure' },
    ]);
    expect(value[0]?.value).toBe(`session=${MASK}7890; theme=${MASK}`);
    expect(value[1]?.value).toBe(`session=${MASK}7890; Path=/; HttpOnly; Secure`);
    expect(count).toBe(3);
  });

  it('masks known secret formats inside ordinary headers', () => {
    const { value } = redactor.headers([{ name: 'x-debug', value: `key=${KEYS.openai}` }]);
    expect(value[0]?.value).toBe(`key=${MASK}abcd`);
  });
});

describe('redactor.url', () => {
  it('masks sensitive query parameters and leaves the rest', () => {
    const { value, count } = redactor.url('https://maps.example.com/v1/geo?q=lisbon&key=abcdefghijklmnop1234&page=2#top');
    expect(value).toBe(`https://maps.example.com/v1/geo?q=lisbon&key=${encodeURIComponent(`${MASK}1234`)}&page=2#top`);
    expect(count).toBe(1);
  });

  it('masks secret formats anywhere in the URL', () => {
    expect(redactor.url(`https://example.com/hook/${KEYS.slack}`).value).toBe(`https://example.com/hook/${MASK}IjKl`);
  });
});

describe('redactor.text', () => {
  it.each(Object.entries(KEYS))('masks a %s key in free text', (_name, key) => {
    const { value, count } = redactor.text(`token is ${key} ok`);
    expect(value).not.toContain(key);
    expect(value).toContain(MASK);
    expect(count).toBe(1);
  });

  it('masks sensitive JSON fields, including escaped quotes', () => {
    const input = '{"user":"ana","password":"p@ss\\"word123","apiKey":"local-dev-key-123456","note":"password reset"}';
    const { value, count } = redactor.text(input);
    expect(value).toBe(`{"user":"ana","password":"${MASK}d123","apiKey":"${MASK}3456","note":"password reset"}`);
    expect(count).toBe(2);
    expect(() => JSON.parse(value)).not.toThrow();
  });

  it('masks sensitive form fields', () => {
    const { value } = redactor.text('username=ana&password=correct-horse-battery&remember=1');
    expect(value).toBe(`username=ana&password=${encodeURIComponent(`${MASK}tery`)}&remember=1`);
  });

  it('does not mask a value twice', () => {
    const once = redactor.text(`Bearer ${KEYS.openai}`);
    const twice = redactor.text(once.value);
    expect(twice.value).toBe(once.value);
    expect(twice.count).toBe(0);
  });
});

describe('redactor.body', () => {
  it('leaves binary bodies untouched', () => {
    const body = { mimeType: 'image/png', encoding: 'base64' as const, content: 'iVBORw0KGgo=' };
    expect(redactor.body(body)).toEqual({ value: body, count: 0 });
  });
});
