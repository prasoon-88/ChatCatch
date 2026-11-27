/** What the redactor masks. Users will be able to edit these rules (settings, milestone 3). */
export interface RedactionRules {
  /** Header names whose values are always masked (case-insensitive). */
  headerNames: readonly string[];
  /** Query parameter names whose values are masked. */
  queryParams: readonly string[];
  /** JSON or form field names whose values are masked in text bodies. */
  fieldNames: readonly string[];
  /** Secret formats masked wherever they appear: URLs, headers and text bodies. */
  patterns: readonly { name: string; regex: RegExp }[];
}

export const DEFAULT_REDACTION_RULES: RedactionRules = {
  headerNames: [
    'authorization',
    'proxy-authorization',
    'cookie',
    'set-cookie',
    'x-api-key',
    'api-key',
    'x-auth-token',
    'x-access-token',
    'x-goog-api-key',
    'x-csrf-token',
    'x-xsrf-token',
  ],
  queryParams: ['api_key', 'apikey', 'key', 'token', 'access_token', 'auth', 'signature', 'sig', 'password', 'secret'],
  fieldNames: [
    'password',
    'passwd',
    'secret',
    'client_secret',
    'clientSecret',
    'api_key',
    'apiKey',
    'access_token',
    'accessToken',
    'refresh_token',
    'refreshToken',
    'id_token',
    'authorization',
  ],
  patterns: [
    { name: 'Anthropic key', regex: /\bsk-ant-[A-Za-z0-9_-]{16,}/g },
    { name: 'OpenAI key', regex: /\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,}/g },
    { name: 'Google API key', regex: /\bAIza[0-9A-Za-z_-]{35}\b/g },
    { name: 'GitHub token', regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{22,}\b/g },
    { name: 'Slack token', regex: /\bxox[abposr]-[A-Za-z0-9-]{10,}/g },
    { name: 'Stripe key', regex: /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g },
    { name: 'AWS access key', regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
    { name: 'JSON Web Token', regex: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g },
    { name: 'Bearer token', regex: /\b(Bearer|Basic)\s+([A-Za-z0-9._~+/=-]{8,})/g },
  ],
};
