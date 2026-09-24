import { decryptMfaSecret, encryptMfaSecret, parseMfaEncryptionKey } from './mfa-encryption.util';

describe('mfa-encryption.util (TDD §6.8 — secretEncrypted must be genuinely encrypted)', () => {
  const key = parseMfaEncryptionKey('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef');

  it('round-trips a TOTP secret through encrypt/decrypt', () => {
    const secret = 'JBSWY3DPEHPK3PXP';
    const encrypted = encryptMfaSecret(secret, key);
    expect(encrypted).not.toContain(secret); // genuinely encrypted, not just encoded
    expect(decryptMfaSecret(encrypted, key)).toBe(secret);
  });

  it('produces a different ciphertext each time (random IV per encryption)', () => {
    const secret = 'JBSWY3DPEHPK3PXP';
    const a = encryptMfaSecret(secret, key);
    const b = encryptMfaSecret(secret, key);
    expect(a).not.toBe(b);
  });

  it('rejects a key that does not decode to 32 bytes', () => {
    expect(() => parseMfaEncryptionKey('deadbeef')).toThrow();
  });

  it('fails to decrypt with the wrong key (auth tag mismatch)', () => {
    const otherKey = parseMfaEncryptionKey('fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210'.slice(0, 64));
    const encrypted = encryptMfaSecret('JBSWY3DPEHPK3PXP', key);
    expect(() => decryptMfaSecret(encrypted, otherKey)).toThrow();
  });
});
