import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { ExtractJwt, Strategy } from 'passport-jwt';

export interface AccessTokenPayload {
  sub: string;
  companyId?: string;
  role?: 'OWNER' | 'MANAGER';
  isPlatformAdmin?: boolean;
  iat: number;
  exp: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_ACCESS_SECRET', 'dev-access-secret-change-me'),
    });
  }

  // Runs once the signature+expiry are verified; return value becomes req.user (TDD §6).
  async validate(payload: AccessTokenPayload) {
    return {
      userId: payload.sub,
      companyId: payload.companyId,
      role: payload.role,
      isPlatformAdmin: payload.isPlatformAdmin ?? false,
    };
  }
}
