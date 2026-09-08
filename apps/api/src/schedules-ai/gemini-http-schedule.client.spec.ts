import { InternalServerErrorException } from '@nestjs/common';
import { GeminiHttpScheduleClient } from './gemini-http-schedule.client';

function makeConfigStub(values: Record<string, string | undefined>) {
  return { get: jest.fn((key: string, fallback?: string) => values[key] ?? fallback) };
}

function makeLoggerStub() {
  return { setContext: jest.fn(), error: jest.fn() };
}

const input = {
  weekStartDate: '2026-09-14',
  restaurantTimezone: 'America/New_York',
  staff: [{ id: 'staff-1', name: 'Staffer', weeklyHourCapHours: 40 }],
};

describe('GeminiHttpScheduleClient (TDD §11 — never trust the model output blindly)', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('throws if GEMINI_API_KEY is not configured, rather than silently calling the API unauthenticated', async () => {
    const client = new GeminiHttpScheduleClient(makeConfigStub({}) as any, makeLoggerStub() as any);
    await expect(client.generateSchedule(input)).rejects.toBeInstanceOf(InternalServerErrorException);
  });

  it('parses a well-formed JSON array response into validated suggestions', async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify([
                    { staffId: 'staff-1', startTime: '2026-09-14T09:00:00Z', endTime: '2026-09-14T17:00:00Z' },
                  ]),
                },
              ],
            },
          },
        ],
      }),
    })) as any;

    const client = new GeminiHttpScheduleClient(makeConfigStub({ GEMINI_API_KEY: 'test-key' }) as any, makeLoggerStub() as any);
    const result = await client.generateSchedule(input);
    expect(result).toEqual([{ staffId: 'staff-1', startTime: '2026-09-14T09:00:00Z', endTime: '2026-09-14T17:00:00Z' }]);
  });

  it('drops a suggestion referencing a staffId that was never in the input (a hallucinated id)', async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify([
                    { staffId: 'staff-1', startTime: '2026-09-14T09:00:00Z', endTime: '2026-09-14T17:00:00Z' },
                    { staffId: 'made-up-staff', startTime: '2026-09-15T09:00:00Z', endTime: '2026-09-15T17:00:00Z' },
                  ]),
                },
              ],
            },
          },
        ],
      }),
    })) as any;

    const client = new GeminiHttpScheduleClient(makeConfigStub({ GEMINI_API_KEY: 'test-key' }) as any, makeLoggerStub() as any);
    const result = await client.generateSchedule(input);
    expect(result).toHaveLength(1);
    expect(result[0].staffId).toBe('staff-1');
  });

  it('throws on malformed (non-JSON) model output rather than returning a partial guess', async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'not json at all' }] } }],
      }),
    })) as any;

    const client = new GeminiHttpScheduleClient(makeConfigStub({ GEMINI_API_KEY: 'test-key' }) as any, makeLoggerStub() as any);
    await expect(client.generateSchedule(input)).rejects.toThrow(/not valid JSON/);
  });

  it('throws when the Gemini API responds with a non-OK status (so BullMQ retries, per §11)', async () => {
    global.fetch = jest.fn(async () => ({
      ok: false,
      status: 503,
      text: async () => 'service unavailable',
    })) as any;

    const client = new GeminiHttpScheduleClient(makeConfigStub({ GEMINI_API_KEY: 'test-key' }) as any, makeLoggerStub() as any);
    await expect(client.generateSchedule(input)).rejects.toThrow(/Gemini API request failed/);
  });
});
