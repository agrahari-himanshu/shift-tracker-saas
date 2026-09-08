/** Response shape of `POST /companies/:id/invites` (TDD §6.4). Plain interface, not a
 * class-transformer DTO — the controller returns a plain object literal, not a
 * `plainToInstance`-serialized class. */
export interface InviteResponseDto {
  id: string;
  invitedEmail: string;
  role: 'OWNER' | 'MANAGER';
  expiresAt: string;
}
