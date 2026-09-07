import { Test } from '@nestjs/testing';
import { FeatureFlagCacheService } from '../feature-flag-cache.service';
import { RedisService } from '../../redis/redis.service';

describe('FeatureFlagCacheService', () => {
  let service: FeatureFlagCacheService;
  let redisService: any;

  beforeEach(async () => {
    redisService = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        FeatureFlagCacheService,
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    service = module.get<FeatureFlagCacheService>(FeatureFlagCacheService);
  });

  describe('getFeatureFlagCache', () => {
    it('should return null when cache miss', async () => {
      redisService.get.mockResolvedValue(null);
      const result = await service.getFeatureFlagCache('company-1', 'AI_SCHEDULING');
      expect(result).toBeNull();
    });

    it('should return true when cached as enabled', async () => {
      redisService.get.mockResolvedValue('1');
      const result = await service.getFeatureFlagCache('company-1', 'AI_SCHEDULING');
      expect(result).toBe(true);
    });

    it('should return false when cached as disabled', async () => {
      redisService.get.mockResolvedValue('0');
      const result = await service.getFeatureFlagCache('company-1', 'AI_SCHEDULING');
      expect(result).toBe(false);
    });

    it('should use correct cache key format', async () => {
      redisService.get.mockResolvedValue(null);
      await service.getFeatureFlagCache('company-1', 'AI_SCHEDULING');
      expect(redisService.get).toHaveBeenCalledWith('flags:company-1:AI_SCHEDULING');
    });
  });

  describe('setFeatureFlagCache', () => {
    it('should set cache with 300 second TTL when enabled', async () => {
      redisService.set.mockResolvedValue(undefined);
      await service.setFeatureFlagCache('company-1', 'AI_SCHEDULING', true);
      expect(redisService.set).toHaveBeenCalledWith('flags:company-1:AI_SCHEDULING', '1', 300);
    });

    it('should set cache with 300 second TTL when disabled', async () => {
      redisService.set.mockResolvedValue(undefined);
      await service.setFeatureFlagCache('company-1', 'AI_SCHEDULING', false);
      expect(redisService.set).toHaveBeenCalledWith('flags:company-1:AI_SCHEDULING', '0', 300);
    });
  });

  describe('deleteFeatureFlagCache', () => {
    it('should delete the cache key', async () => {
      redisService.del.mockResolvedValue(undefined);
      await service.deleteFeatureFlagCache('company-1', 'AI_SCHEDULING');
      expect(redisService.del).toHaveBeenCalledWith('flags:company-1:AI_SCHEDULING');
    });
  });
});
