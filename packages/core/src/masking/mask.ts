/** The character used for masked values. */
export const MASK = '••••';

/** Masks a secret, keeping its last 4 characters when it is long enough to stay unguessable. */
export function maskSecret(secret: string): string {
  return secret.length > 12 ? `${MASK}${secret.slice(-4)}` : MASK;
}
