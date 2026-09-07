import { Exclude } from 'class-transformer';

/**
 * Base DTO class with global serialization strategy.
 * All DTOs should extend this class to ensure consistent @Exclude()/@Expose() behavior
 * with NestJS's ClassSerializerInterceptor.
 *
 * Strategy: Exclude all fields by default (@Exclude() at class level), then explicitly
 * @Expose() fields that should be serialized in responses. This ensures:
 * - No sensitive fields leak unless explicitly marked
 * - Consistent behavior across all endpoints
 * - Clear intent: what's exposed is intentional
 */
@Exclude()
export class BaseDto {}
