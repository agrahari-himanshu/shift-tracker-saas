import { ObservabilityService } from './observability.service';

/**
 * Unit tests for `ObservabilityService.reportClientError` — asserts the frontend-reported
 * payload is logged at 'error' level via the shared Pino logger (packages/logging), including
 * message/stack/url/userAgent/appName/releaseHash, and that userId/companyId (when present) are
 * attached as log-context fields for correlation (TDD §14.2) without being used for anything
 * else.
 */
describe('ObservabilityService', () => {
  function makeLoggerStub() {
    return { setContext: jest.fn(), error: jest.fn() };
  }

  it('logs the full payload at error level, including optional fields when present', () => {
    const logger = makeLoggerStub();
    const service = new ObservabilityService(logger as any);

    const report = {
      message: 'TypeError: cannot read properties of undefined',
      stack: 'TypeError: ...\n  at Component (app.js:42)',
      url: 'https://admin.example.com/restaurants/r1/schedule',
      userAgent: 'Mozilla/5.0 (test)',
      appName: 'web-admin',
      releaseHash: 'abc123',
      userId: 'user-1',
      companyId: 'company-1',
    };

    service.reportClientError(report as any);

    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        message: report.message,
        stack: report.stack,
        url: report.url,
        userAgent: report.userAgent,
        appName: report.appName,
        releaseHash: report.releaseHash,
        userId: report.userId,
        companyId: report.companyId,
      }),
      'Frontend-reported client error',
    );
  });

  it('omits userId/companyId context fields when not supplied, without altering the other fields', () => {
    const logger = makeLoggerStub();
    const service = new ObservabilityService(logger as any);

    const report = {
      message: 'Network request failed',
      url: 'https://kiosk.example.com/',
      userAgent: 'Mozilla/5.0 (test)',
      appName: 'web-kiosk',
    };

    service.reportClientError(report as any);

    const [loggedPayload] = logger.error.mock.calls[0];
    expect(loggedPayload).not.toHaveProperty('userId');
    expect(loggedPayload).not.toHaveProperty('companyId');
    expect(loggedPayload.message).toBe(report.message);
    expect(loggedPayload.appName).toBe(report.appName);
  });

  it('sets the Pino logger context to ObservabilityService on construction', () => {
    const logger = makeLoggerStub();
    new ObservabilityService(logger as any);
    expect(logger.setContext).toHaveBeenCalledWith('ObservabilityService');
  });
});
