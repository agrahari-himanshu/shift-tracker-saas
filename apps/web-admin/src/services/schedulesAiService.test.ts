import { describe, it, expect, vi, beforeEach } from 'vitest';
import { httpClient } from './apiClient';
import { schedulesAiService } from './schedulesAiService';

vi.mock('./apiClient', () => ({
  httpClient: { post: vi.fn() },
}));

describe('schedulesAiService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('generate calls POST /restaurants/:id/schedules/ai-generate with the body', async () => {
    const body = { weekStartDate: '2026-09-14', staffIds: ['s1', 's2'] };
    vi.mocked(httpClient.post).mockResolvedValue({ jobId: 'job-1' });
    await schedulesAiService.generate('rest-1', body);
    expect(httpClient.post).toHaveBeenCalledWith('/restaurants/rest-1/schedules/ai-generate', body);
  });

  it('publish calls POST /restaurants/:id/schedules/ai-generate/:jobId/publish', async () => {
    vi.mocked(httpClient.post).mockResolvedValue({ draftBatchId: 'job-1', publishedCount: 4 });
    await schedulesAiService.publish('rest-1', 'job-1');
    expect(httpClient.post).toHaveBeenCalledWith('/restaurants/rest-1/schedules/ai-generate/job-1/publish');
  });
});
