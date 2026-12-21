import crypto from 'crypto';

export const TEMP_PASSWORD_ALPHABET =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
export const DEFAULT_TEMP_PASSWORD_LENGTH = 16;

/**
 * Generate a cryptographically random temporary password with no ambiguous characters.
 * Uses rejection sampling on crypto.randomBytes to avoid modulo bias.
 */
export function generateTempPassword(length = DEFAULT_TEMP_PASSWORD_LENGTH) {
  if (!Number.isInteger(length) || length < 14) {
    throw new RangeError('Temporary password length must be an integer >= 14.');
  }

  const alphabetLen = TEMP_PASSWORD_ALPHABET.length;
  const maxValidByte = Math.floor(256 / alphabetLen) * alphabetLen;
  let result = '';

  while (result.length < length) {
    const bytes = crypto.randomBytes(length - result.length + 8);
    for (let i = 0; i < bytes.length && result.length < length; i++) {
      if (bytes[i] < maxValidByte) {
        result += TEMP_PASSWORD_ALPHABET[bytes[i] % alphabetLen];
      }
    }
  }

  return result;
}
