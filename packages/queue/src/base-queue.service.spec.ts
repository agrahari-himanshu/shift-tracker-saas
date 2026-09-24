import { ConfigService } from '@nestjs/config';
import { Job } from 'bullmq';
import { BaseQueueService } from './base-queue.service';

const mockQueueClose = jest.fn().mockResolvedValue(undefined);
const mockWorkerClose = jest.fn().mockResolvedValue(undefined);
const mockWorkerOn = jest.fn();
const QueueCtorSpy = jest.fn();
const WorkerCtorSpy = jest.fn();

jest.mock('bullmq', () => {
  return {
    Queue: jest.fn().mockImplementation((...args: unknown[]) => {
      QueueCtorSpy(...args);
      return { close: mockQueueClose };
    }),
    Worker: jest.fn().mockImplementation((...args: unknown[]) => {
      WorkerCtorSpy(...args);
      return { close: mockWorkerClose, on: mockWorkerOn };
    }),
  };
});

class TestQueueService extends BaseQueueService<{ foo: string }> {
  constructor(config: ConfigService) {
    super(config, 'test-queue');
  }

  protected async processJob(_job: Job<{ foo: string }>): Promise<void> {
    // no-op — this test only asserts Worker/Queue construction, never dispatches a real job.
  }
}

function makeConfig(values: Record<string, string>): ConfigService {
  return {
    get: (key: string, fallback?: string) => values[key] ?? fallback,
  } as unknown as ConfigService;
}

/**
 * INFRASTRUCTURE_FDD §12 / TDD §16 (2026-09-24 revision note): a `web`-mode process must never
 * construct a BullMQ `Worker` (it actively polls Redis and runs job handlers in-process — that
 * is exactly the HTTP-starving behavior the process split exists to avoid), while the producer
 * side (`Queue`) must always be constructed regardless of mode so a `web` process can still
 * enqueue jobs.
 */
describe('BaseQueueService WORKER_MODE gating', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('does not construct a Worker when WORKER_MODE=web, but still constructs a Queue', () => {
    const service = new TestQueueService(makeConfig({ WORKER_MODE: 'web' }));

    service.onModuleInit();

    expect(QueueCtorSpy).toHaveBeenCalledTimes(1);
    expect(WorkerCtorSpy).not.toHaveBeenCalled();
  });

  it('constructs a Worker when WORKER_MODE=worker', () => {
    const service = new TestQueueService(makeConfig({ WORKER_MODE: 'worker' }));

    service.onModuleInit();

    expect(QueueCtorSpy).toHaveBeenCalledTimes(1);
    expect(WorkerCtorSpy).toHaveBeenCalledTimes(1);
  });

  it('constructs a Worker when WORKER_MODE=all', () => {
    const service = new TestQueueService(makeConfig({ WORKER_MODE: 'all' }));

    service.onModuleInit();

    expect(QueueCtorSpy).toHaveBeenCalledTimes(1);
    expect(WorkerCtorSpy).toHaveBeenCalledTimes(1);
  });

  it('defaults to constructing a Worker when WORKER_MODE is unset', () => {
    const service = new TestQueueService(makeConfig({}));

    service.onModuleInit();

    expect(QueueCtorSpy).toHaveBeenCalledTimes(1);
    expect(WorkerCtorSpy).toHaveBeenCalledTimes(1);
  });
});
