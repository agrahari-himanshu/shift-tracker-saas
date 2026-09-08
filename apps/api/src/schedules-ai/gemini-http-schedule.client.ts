import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import { GeminiScheduleClient, GenerateScheduleInput, GeneratedShiftSuggestion } from './gemini-schedule-client';

/**
 * TDD §11 — the real Gemini-backed implementation, registered under `GEMINI_SCHEDULE_CLIENT`
 * outside of tests. Uses the Generative Language API's `generateContent` REST endpoint directly
 * over `fetch` (no new SDK dependency needed on Node 24's global `fetch`) rather than adding
 * `@google/generative-ai` — this repo has no existing Gemini call to follow a precedent from,
 * so a plain REST call keeps the surface area this module owns small and inspectable.
 *
 * `GEMINI_API_KEY` is a new secret this module introduces — flagged in the final report:
 * `docs/INFRASTRUCTURE_FDD.md` §5 lists AWS Secrets Manager entries for DB/JWT/payment-provider
 * keys but does not yet mention a Gemini key; it needs the same treatment before this ships to
 * a real environment (injected into the Fargate task at runtime, never committed).
 *
 * The model is asked to return strict JSON (`responseMimeType: 'application/json'`) matching a
 * fixed shape; a malformed or unparseable response throws, which is exactly what TDD §11 wants:
 * "the job fails and BullMQ's retry policy (3 attempts, exponential backoff) applies — a failure
 * never partially writes shifts."
 */
@Injectable()
export class GeminiHttpScheduleClient implements GeminiScheduleClient {
  constructor(
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext('GeminiHttpScheduleClient');
  }

  async generateSchedule(input: GenerateScheduleInput): Promise<GeneratedShiftSuggestion[]> {
    const apiKey = this.config.get<string>('GEMINI_API_KEY');
    if (!apiKey) {
      throw new InternalServerErrorException('GEMINI_API_KEY is not configured.');
    }
    const model = this.config.get<string>('GEMINI_SCHEDULE_MODEL', 'gemini-1.5-flash');

    const prompt = this.buildPrompt(input);
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      },
    );

    if (!response.ok) {
      throw new Error(`Gemini API request failed: ${response.status} ${await response.text()}`);
    }

    const body = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = body.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Gemini response contained no candidate text.');
    }

    return this.parseAndValidate(text, input);
  }

  private buildPrompt(input: GenerateScheduleInput): string {
    return [
      `Generate a one-week staff shift schedule for a restaurant in timezone ${input.restaurantTimezone},`,
      `starting Monday ${input.weekStartDate}.`,
      `Staff (id, name, weekly hour cap in hours, null = no cap): ${JSON.stringify(input.staff)}.`,
      input.targetHoursPerStaff
        ? `Target hours per staff id (soft constraint): ${JSON.stringify(input.targetHoursPerStaff)}.`
        : '',
      `Do not schedule any staff member past their weekly hour cap if one is set — this is a soft`,
      `constraint, a human manager reviews the result before it is published.`,
      `Respond with ONLY a JSON array, no prose, where each element is`,
      `{ "staffId": string, "startTime": ISO8601 string, "endTime": ISO8601 string }.`,
    ]
      .filter(Boolean)
      .join(' ');
  }

  private parseAndValidate(text: string, input: GenerateScheduleInput): GeneratedShiftSuggestion[] {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('Gemini response was not valid JSON.');
    }
    if (!Array.isArray(parsed)) {
      throw new Error('Gemini response JSON was not an array.');
    }

    const staffIds = new Set(input.staff.map((s) => s.id));
    const suggestions: GeneratedShiftSuggestion[] = [];
    for (const entry of parsed) {
      if (
        typeof entry !== 'object' ||
        entry === null ||
        typeof (entry as Record<string, unknown>).staffId !== 'string' ||
        typeof (entry as Record<string, unknown>).startTime !== 'string' ||
        typeof (entry as Record<string, unknown>).endTime !== 'string'
      ) {
        continue; // malformed entry — dropped, not trusted, rather than failing the whole batch
      }
      const candidate = entry as GeneratedShiftSuggestion;
      // Never trust the model's staffId blindly — `AiScheduleProcessor` re-validates this too,
      // but rejecting here keeps a clearly-hallucinated id from ever reaching the caller.
      if (!staffIds.has(candidate.staffId)) continue;
      if (Number.isNaN(new Date(candidate.startTime).getTime()) || Number.isNaN(new Date(candidate.endTime).getTime())) {
        continue;
      }
      suggestions.push(candidate);
    }
    return suggestions;
  }
}
