import { Test } from '@nestjs/testing';
import { RateLimitCacheService } from '../rate-limit-cache.service';
import { RedisService } from '../../redis/redis.service';

describe('RateLimitCacheService', () => {
  let service: RateLimitCacheService;
  let redisService: any;

  beforeEach(async () => {
    redisService = {
      incr: jest.fn(),
      expire: jest.fn(),
      get: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        RateLimitCacheService,
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    service = module.get<RateLimitCacheService>(RateLimitCacheService);
  });

  describe('incrementCounter', () => {
    it('should increment counter and set TTL on first call', async () => {
      redisService.incr.mockResolvedValue(1);
      redisService.expire.mockResolvedValue(undefined);

      const result = await service.incrementCounter('login', 'user@example.com', 900);

      expect(result).toBe(1);
      expect(redisService.incr).toHaveBeenCalledWith('throttle:login:user@example.com');
      expect(redisService.expire).toHaveBeenCalledWith('throttle:login:user@example.com', 900);
    });

    it('should increment counter without setting TTL on subsequent calls', async () => {
      redisService.incr.mockResolvedValue(5);
      redisService.expire.mockResolvedValue(undefined);

      const result = await service.incrementCounter('login', 'user@example.com', 900);

      expect(result).toBe(5);
      expect(redisService.incr).toHaveBeenCalledWith('throttle:login:user@example.com');
      expect(redisService.expire).not.toHaveBeenCalled();
    });

    it('should use correct cache key format', async () => {
      redisService.incr.mockResolvedValue(1);
      redisService.expire.mockResolvedValue(undefined);

      await service.incrementCounter('invite', 'company-123', 3600);

      expect(redisService.incr).toHaveBeenCalledWith('throttle:invite:company-123');
    });
  });

  describe('peekCounter', () => {
    it('should return null when counter does not exist', async () => {
      redisService.get.mockResolvedValue(null);
      const result = await service.peekCounter('login', 'user@example.com');
      expect(result).toBeNull();
    });

    it('should return the counter value when it exists', async () => {
      redisService.get.mockResolvedValue('5');
      const result = await service.peekCounter('login', 'user@example.com');
      expect(result).toBe(5);
      expect(redisService.get).toHaveBeenCalledWith('throttle:login:user@example.com');
    });
  });
});
