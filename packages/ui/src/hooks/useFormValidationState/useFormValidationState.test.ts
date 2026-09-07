import { describe, expect, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { z } from 'zod';
import { useFormValidationState } from './useFormValidationState';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

describe('useFormValidationState', () => {
  it('wraps react-hook-form with the zod resolver and starts with no errors', () => {
    const { result } = renderHook(() =>
      useFormValidationState(schema, { defaultValues: { email: '', password: '' } }),
    );
    expect(result.current.formState.errors).toEqual({});
  });

  it('surfaces zod validation errors on submit', async () => {
    const { result } = renderHook(() => {
      const form = useFormValidationState(schema, { defaultValues: { email: 'not-an-email', password: 'short' } });
      // react-hook-form's `formState` is a Proxy that only subscribes a render to
      // the fields it actually reads — touch `.errors` here so this hook's
      // render is subscribed to error updates (mirrors how a real View reads
      // `formState.errors` in JSX).
      void form.formState.errors;
      return form;
    });

    await act(async () => {
      await result.current.handleSubmit(() => {})();
    });

    expect(result.current.formState.errors.email).toBeDefined();
    expect(result.current.formState.errors.password).toBeDefined();
  });

  it('calls the submit handler when values are valid', async () => {
    const { result } = renderHook(() =>
      useFormValidationState(schema, { defaultValues: { email: 'a@b.com', password: 'longenough' } }),
    );

    let called = false;
    await act(async () => {
      await result.current.handleSubmit(() => {
        called = true;
      })();
    });

    expect(called).toBe(true);
    expect(result.current.formState.errors).toEqual({});
  });
});
