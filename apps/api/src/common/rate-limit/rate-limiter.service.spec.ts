import { Test } from '@nestjs/testing';
import { RateLimiterService, RateLimitExceededException } from './rate-limiter.service';
import { RateLimitCacheService } from '../cache/rate-limit-cache.service';

describe('RateLimiterService', () => {
  let service: RateLimiterService;
  let cache: any;

  beforeEach(async () => {
    cache = {
      incrementCounter: jest.fn(),
      peekCounter: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        RateLimiterService,
        { provide: RateLimitCacheService, useValue: cache },
      ],
    }).compile();

    service = module.get<RateLimiterService>(RateLimiterService);
  });

  describe('assertWithinLimit', () => {
    it('should allow when under limit', async () => {
      cache.incrementCounter.mockResolvedValue(1);
      await expect(service.assertWithinLimit('login', 'user@example.com', 5, 900)).resolves.toBeUndefined();
    });

    it('should throw when limit exceeded', async () => {
      cache.incrementCounter.mockResolvedValue(6);
      await expect(service.assertWithinLimit('login', 'user@example.com', 5, 900)).rejects.toThrow(
        RateLimitExceededException
      );
    });

    it('should call incrementCounter with correct params', async () => {
      cache.incrementCounter.mockResolvedValue(1);
      await service.assertWithinLimit('login', 'user@example.com', 5, 900);
      expect(cache.incrementCounter).toHaveBeenCalledWith('login', 'user@example.com', 900);
    });
  });

  describe('isExceeded', () => {
    it('should return false when counter is null', async () => {
      cache.peekCounter.mockResolvedValue(null);
      const result = await service.isExceeded('login', 'user@example.com', 5);
      expect(result).toBe(false);
    });

    it('should return false when under limit', async () => {
      cache.peekCounter.mockResolvedValue(3);
      const result = await service.isExceeded('login', 'user@example.com', 5);
      expect(result).toBe(false);
    });

    it('should return true when at or over limit', async () => {
      cache.peekCounter.mockResolvedValue(5);
      const result = await service.isExceeded('login', 'user@example.com', 5);
      expect(result).toBe(true);
    });
  });

  describe('recordOccurrence', () => {
    it('should return count from cache service', async () => {
      cache.incrementCounter.mockResolvedValue(2);
      const result = await service.recordOccurrence('login', 'user@example.com', 900);
      expect(result).toBe(2);
    });

    it('should call incrementCounter with correct params', async () => {
      cache.incrementCounter.mockResolvedValue(1);
      await service.recordOccurrence('login', 'user@example.com', 900);
      expect(cache.incrementCounter).toHaveBeenCalledWith('login', 'user@example.com', 900);
    });
  });
});
