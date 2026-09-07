import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { PinoLogger } from 'nestjs-pino';

/**
 * Maps every thrown error to a stable `{ statusCode, errorCode, message }` envelope
 * (TDD §13.3). `errorCode` is the stable contract the frontends/api-client switch on,
 * never the human-readable `message`. Full error detail (stack + context) is logged via
 * the structured logger — never returned in the HTTP response.
 */
@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext('GlobalHttpExceptionFilter');
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorCode = 'INTERNAL_ERROR';
    let message = 'An unexpected error occurred.';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'object' && body !== null) {
        const b = body as Record<string, unknown>;
        errorCode = (b.errorCode as string) ?? this.defaultErrorCodeFor(statusCode);
        message = Array.isArray(b.message) ? b.message.join(', ') : ((b.message as string) ?? exception.message);
      } else {
        message = String(body);
        errorCode = this.defaultErrorCodeFor(statusCode);
      }
    }

    this.logger.error({ err: exception, statusCode, errorCode }, 'Unhandled request error');

    response.status(statusCode).json({ statusCode, errorCode, message });
  }

  private defaultErrorCodeFor(statusCode: number): string {
    switch (statusCode) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.PAYMENT_REQUIRED:
        return 'PAYMENT_REQUIRED';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'TOO_MANY_REQUESTS';
      default:
        return 'INTERNAL_ERROR';
    }
  }
}
