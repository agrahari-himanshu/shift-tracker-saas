import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

/**
 * TDD §14 (observability module) — `POST /client-errors`, the first-party logging-proxy for
 * frontend errors (resolves `FRONTEND_TECHNICAL_DESIGN.md` §10's "Sentry vs. logging-proxy"
 * open item, 2026-09-24). Unauthenticated by design — errors can happen pre-login — so every
 * field here is client-supplied, untrusted, log-only context: `userId`/`companyId` are never
 * used for scoping, authorization, or queries, only attached to the structured log entry for
 * correlation (TDD §14.2's field contract).
 */
export class ClientErrorReportDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty({ description: 'The error message as observed by the frontend (e.g. Error#message).' })
  message!: string;

  @IsOptional()
  @IsString()
  @ApiProperty({ required: false, description: 'The error stack trace, if available.' })
  stack?: string;

  @IsNotEmpty()
  @IsString()
  @ApiProperty({ description: 'The URL the frontend was on when the error occurred.' })
  url!: string;

  @IsNotEmpty()
  @IsString()
  @ApiProperty({ description: "The browser's navigator.userAgent string." })
  userAgent!: string;

  @IsNotEmpty()
  @IsIn(['web-admin', 'web-platform', 'web-kiosk'])
  @ApiProperty({ enum: ['web-admin', 'web-platform', 'web-kiosk'], description: 'Which frontend app reported this error.' })
  appName!: string;

  @IsOptional()
  @IsString()
  @ApiProperty({ required: false, description: 'The frontend build/release identifier, if known.' })
  releaseHash?: string;

  @IsOptional()
  @IsString()
  @ApiProperty({ required: false, description: 'Untrusted, log-only correlation context — never used for auth/scoping.' })
  userId?: string;

  @IsOptional()
  @IsString()
  @ApiProperty({ required: false, description: 'Untrusted, log-only correlation context — never used for auth/scoping.' })
  companyId?: string;
}
