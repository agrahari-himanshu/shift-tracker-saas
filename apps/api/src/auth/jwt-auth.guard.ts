import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/** Verifies the access token's signature + expiry and attaches `req.user` (TDD §6). */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
