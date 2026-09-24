import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { ClientErrorReportDto } from '@shift-tracker/types';

/**
 * ObservabilityService — TDD §14 (observability module), resolves `FRONTEND_TECHNICAL_DESIGN.md`
 * §10's "Sentry vs. logging-proxy" open item: frontend errors are logged in-process through the
 * same structured Pino logger every other backend log entry goes through, rather than shipped to
 * a third-party SDK. `userId`/`companyId` (when present) are attached as log-context fields only
 * — TDD §14.2's stable field contract — never used for any query/auth decision, since this
 * endpoint is unauthenticated and the payload is entirely client-supplied and untrusted.
 */
@Injectable()
export class ObservabilityService {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext('ObservabilityService');
  }

  reportClientError(report: ClientErrorReportDto): void {
    const { message, stack, url, userAgent, appName, releaseHash, userId, companyId } = report;

    this.logger.error(
      {
        message,
        stack,
        url,
        userAgent,
        appName,
        releaseHash,
        ...(userId ? { userId } : {}),
        ...(companyId ? { companyId } : {}),
      },
      'Frontend-reported client error',
    );
  }
}
