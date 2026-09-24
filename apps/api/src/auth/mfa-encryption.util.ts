import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * TDD §6.8 / FDD §7.1 — `UserMfa.secretEncrypted` must be genuinely encrypted at rest, not just
 * base32-encoded (a TOTP secret is a long-lived credential equivalent to a password). AES-256-GCM
 * with a 32-byte key sourced from the `MFA_ENCRYPTION_KEY` env var (hex-encoded, 64 chars) — an
 * app-level symmetric key, distinct from every JWT signing secret in this codebase (those sign
 * tokens; this encrypts a stored secret).
 *
 * Ciphertext shape on disk: `<ivHex>:<authTagHex>:<ciphertextHex>` — a fresh random IV per
 * encryption (GCM requires a unique IV per key; reusing one leaks the key).
 */
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH_BYTES = 12; // 96-bit IV is GCM's recommended default
const KEY_LENGTH_BYTES = 32; // AES-256

export function parseMfaEncryptionKey(hexKey: string): Buffer {
  const key = Buffer.from(hexKey, 'hex');
  if (key.length !== KEY_LENGTH_BYTES) {
    throw new Error(
      `MFA_ENCRYPTION_KEY must decode to ${KEY_LENGTH_BYTES} bytes (${KEY_LENGTH_BYTES * 2} hex chars); got ${key.length} bytes.`,
    );
  }
  return key;
}

export function encryptMfaSecret(plainSecret: string, key: Buffer): string {
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plainSecret, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [iv.toString('hex'), authTag.toString('hex'), ciphertext.toString('hex')].join(':');
}

export function decryptMfaSecret(payload: string, key: Buffer): string {
  const [ivHex, authTagHex, ciphertextHex] = payload.split(':');
  if (!ivHex || !authTagHex || !ciphertextHex) {
    throw new Error('Malformed MFA secret ciphertext payload.');
  }
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  const plaintext = Buffer.concat([decipher.update(Buffer.from(ciphertextHex, 'hex')), decipher.final()]);
  return plaintext.toString('utf8');
}
