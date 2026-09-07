import { Test } from '@nestjs/testing';
import Redis from 'ioredis';
import { RedisService } from './redis.service';

describe('RedisService', () => {
  let service: RedisService;
  let mockRedis: any;

  beforeEach(async () => {
    mockRedis = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      incr: jest.fn(),
      expire: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        RedisService,
        { provide: 'REDIS_CLIENT', useValue: mockRedis },
      ],
    }).compile();

    service = module.get<RedisService>(RedisService);
  });

  describe('get', () => {
    it('should return null when key does not exist', async () => {
      redis.get.mockResolvedValue(null);
      const result = await service.get('test-key');
      expect(result).toBeNull();
    });

    it('should return the value when key exists', async () => {
      redis.get.mockResolvedValue('test-value');
      const result = await service.get('test-key');
      expect(result).toBe('test-value');
    });
  });

  describe('set', () => {
    it('should set a key with TTL when exSeconds is provided', async () => {
      redis.set.mockResolvedValue('OK');
      await service.set('test-key', 'test-value', 300);
      expect(redis.set).toHaveBeenCalledWith('test-key', 'test-value', 'EX', 300);
    });

    it('should set a key without TTL when exSeconds is not provided', async () => {
      redis.set.mockResolvedValue('OK');
      await service.set('test-key', 'test-value');
      expect(redis.set).toHaveBeenCalledWith('test-key', 'test-value');
    });
  });

  describe('del', () => {
    it('should delete a key', async () => {
      redis.del.mockResolvedValue(1);
      await service.del('test-key');
      expect(redis.del).toHaveBeenCalledWith('test-key');
    });
  });

  describe('incr', () => {
    it('should increment a counter', async () => {
      redis.incr.mockResolvedValue(1);
      const result = await service.incr('counter');
      expect(result).toBe(1);
      expect(redis.incr).toHaveBeenCalledWith('counter');
    });
  });

  describe('expire', () => {
    it('should set expiration on a key', async () => {
      redis.expire.mockResolvedValue(1);
      await service.expire('test-key', 300);
      expect(redis.expire).toHaveBeenCalledWith('test-key', 300);
    });
  });
});
