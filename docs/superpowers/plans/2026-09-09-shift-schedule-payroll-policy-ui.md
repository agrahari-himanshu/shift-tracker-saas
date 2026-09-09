# Shift/Schedule Management + Payroll Policy Config UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the `web-admin` UI for two backend feature areas that currently have zero frontend coverage — Shift/Schedule management (manual CRUD + AI-generate/review/publish) and Payroll Policy configuration (company/restaurant scope) — plus the seven shared `packages/ui` primitives both features depend on.

**Architecture:** Strict pure-component → View → Page layering per `FRONTEND_TECHNICAL_DESIGN.md` §5. Two new raw `constate` contexts/composed hooks pattern (`ShiftContext`/`useShiftManagement`; Payroll Policy skips the raw context, matching the `RestaurantContext` "low-churn, no WS" precedent). All backend endpoints already exist; no backend changes in this plan.

**Tech Stack:** React 19, MUI 6, `constate`, `react-hook-form` + `zod`, `vitest` + React Testing Library, `socket.io-client` (via `packages/api-client`'s `WsClient`, already wired).

**Spec:** [`docs/superpowers/specs/2026-09-09-shift-schedule-payroll-policy-ui-design.md`](../specs/2026-09-09-shift-schedule-payroll-policy-ui-design.md)

## Global Constraints

- No hardcoded hex colors, raw `px` spacing, or raw font sizes in any `.styles.ts` — always `theme.palette.*`, `theme.spacing()`, `theme.typography.*` (frontend TDD §6).
- Every pure component wrapped in `React.memo`; `$`-prefixed transient props for anything that must not reach the DOM.
- Views compose **at most two** composed/domain hooks (frontend TDD §5's documented exception); no component reads a raw context directly except inside its own composed hook.
- No new runtime dependency this plan doesn't already list under Tech Stack — `DatePickerInput`/`TimePicker` use native `<input type="date">`/`<input type="time">`, not `@mui/x-date-pickers` (not currently installed; adding it is out of scope).
- Every new shared component/hook is exported from `packages/ui/src/index.ts`.
- File set per component: `Name.tsx`, `Name.styles.ts`, `Name.test.tsx`, `index.ts` (Storybook `.stories.tsx` omitted in this plan — not required by Global Constraints, add later if wanted). Hooks: same minus `.styles.ts`.
- Test runner: `vitest`. Run scoped tests with `pnpm --filter @shift-tracker/ui test -- <pattern>` (packages/ui) or `pnpm --filter web-admin test -- <pattern>` (apps/web-admin).

---

## Phase 1 — Shared `packages/ui` Primitives

### Task 1: `useDebouncedValue` hook

**Files:**
- Create: `packages/ui/src/hooks/useDebouncedValue/useDebouncedValue.ts`
- Create: `packages/ui/src/hooks/useDebouncedValue/useDebouncedValue.test.ts`
- Create: `packages/ui/src/hooks/useDebouncedValue/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Produces: `useDebouncedValue<T>(value: T, delayMs: number): T`

- [ ] **Step 1: Write the failing test**

```typescript
// packages/ui/src/hooks/useDebouncedValue/useDebouncedValue.test.ts
import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDebouncedValue } from './useDebouncedValue';

describe('useDebouncedValue', () => {
  it('returns the initial value immediately', () => {
    const { result } = renderHook(() => useDebouncedValue('a', 250));
    expect(result.current).toBe('a');
  });

  it('does not update before the delay elapses', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 250), {
      initialProps: { value: 0 },
    });
    rerender({ value: 1 });
    vi.advanceTimersByTime(100);
    expect(result.current).toBe(0);
    vi.useRealTimers();
  });

  it('updates to the latest value after the delay elapses', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 250), {
      initialProps: { value: 0 },
    });
    rerender({ value: 1 });
    rerender({ value: 2 });
    vi.advanceTimersByTime(250);
    expect(result.current).toBe(2);
    vi.useRealTimers();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test -- useDebouncedValue`
Expected: FAIL — `Cannot find module './useDebouncedValue'`

- [ ] **Step 3: Write minimal implementation**

```typescript
// packages/ui/src/hooks/useDebouncedValue/useDebouncedValue.ts
import { useEffect, useState } from 'react';

/**
 * Pure hook (frontend TDD §4.1) — debounces `value`, re-emitting only after
 * `delayMs` of no further change. Used to coalesce same-type WS events
 * (frontend TDD §7.4) before a raw context triggers a refetch.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
```

```typescript
// packages/ui/src/hooks/useDebouncedValue/index.ts
export { useDebouncedValue } from './useDebouncedValue';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @shift-tracker/ui test -- useDebouncedValue`
Expected: PASS (3 tests)

- [ ] **Step 5: Export from package index and commit**

Add to `packages/ui/src/index.ts`:
```typescript
export { useDebouncedValue } from './hooks/useDebouncedValue';
```

```bash
git add packages/ui/src/hooks/useDebouncedValue packages/ui/src/index.ts
git commit -m "feat(ui): add useDebouncedValue hook"
```

---

### Task 2: `useToast` hook + `ToastHost` component

**Files:**
- Create: `packages/ui/src/hooks/useToast/toastStore.ts`
- Create: `packages/ui/src/hooks/useToast/useToast.ts`
- Create: `packages/ui/src/hooks/useToast/useToast.test.ts`
- Create: `packages/ui/src/hooks/useToast/index.ts`
- Create: `packages/ui/src/components/ToastHost/ToastHost.tsx`
- Create: `packages/ui/src/components/ToastHost/ToastHost.test.tsx`
- Create: `packages/ui/src/components/ToastHost/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Produces: `useToast(): { show(message: string, variant?: 'success' | 'error' | 'info'): void }`
- Produces: `<ToastHost />` — mount once near the app root (in `AdminShellView`, wired in Task 17); renders every active toast.
- Internal (not exported): `toastStore` — module-level pub/sub store shared by every `useToast()` caller and `ToastHost`.

- [ ] **Step 1: Write the failing test for the store + hook**

```typescript
// packages/ui/src/hooks/useToast/useToast.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useToast } from './useToast';
import { toastStore } from './toastStore';

describe('useToast', () => {
  beforeEach(() => {
    toastStore.getSnapshot().forEach((t) => toastStore.dismiss(t.id));
  });

  it('returns a stable show function across renders', () => {
    const { result, rerender } = renderHook(() => useToast());
    const first = result.current.show;
    rerender();
    expect(result.current.show).toBe(first);
  });

  it('show() pushes a toast into the shared store', () => {
    const { result } = renderHook(() => useToast());
    act(() => {
      result.current.show('Saved', 'success');
    });
    const snapshot = toastStore.getSnapshot();
    expect(snapshot).toHaveLength(1);
    expect(snapshot[0]).toMatchObject({ message: 'Saved', variant: 'success' });
  });

  it('defaults variant to "info"', () => {
    const { result } = renderHook(() => useToast());
    act(() => {
      result.current.show('Hello');
    });
    expect(toastStore.getSnapshot()[0].variant).toBe('info');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test -- useToast`
Expected: FAIL — modules don't exist

- [ ] **Step 3: Write minimal implementation**

```typescript
// packages/ui/src/hooks/useToast/toastStore.ts
export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  message: string;
  variant: ToastVariant;
}

let toasts: ToastMessage[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

/**
 * Module-level pub/sub store backing `useToast`/`ToastHost` (frontend TDD
 * §3.1/§4.1) — every `useToast()` caller writes here; `ToastHost` is the one
 * reader, via `useSyncExternalStore`. Not exported from the package index —
 * `useToast`/`ToastHost` are the only public surface.
 */
export const toastStore = {
  show(message: string, variant: ToastVariant = 'info'): void {
    toasts = [...toasts, { id: nextId++, message, variant }];
    emit();
  },
  dismiss(id: number): void {
    toasts = toasts.filter((toast) => toast.id !== id);
    emit();
  },
  getSnapshot(): ToastMessage[] {
    return toasts;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
```

```typescript
// packages/ui/src/hooks/useToast/useToast.ts
import { useMemo } from 'react';
import { toastStore, ToastVariant } from './toastStore';

export interface UseToastReturn {
  show: (message: string, variant?: ToastVariant) => void;
}

/**
 * Pure hook (frontend TDD §4.1) — any component reporting a success/error
 * toast without prop-drilling a callback. `show` is a stable reference
 * (bound directly to the module-level store) so effects that depend on
 * `useToast()`'s return value don't re-subscribe every render.
 */
export function useToast(): UseToastReturn {
  return useMemo(() => ({ show: toastStore.show }), []);
}
```

```typescript
// packages/ui/src/hooks/useToast/index.ts
export { useToast } from './useToast';
export type { UseToastReturn } from './useToast';
export type { ToastVariant } from './toastStore';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @shift-tracker/ui test -- useToast`
Expected: PASS (3 tests)

- [ ] **Step 5: Write the failing test for `ToastHost`**

```tsx
// packages/ui/src/components/ToastHost/ToastHost.test.tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { act } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { ToastHost } from './ToastHost';
import { toastStore } from '../../hooks/useToast/toastStore';

const renderWithTheme = () => render(<ThemeProvider theme={theme}><ToastHost /></ThemeProvider>);

describe('ToastHost', () => {
  beforeEach(() => {
    toastStore.getSnapshot().forEach((t) => toastStore.dismiss(t.id));
  });

  it('renders nothing when there are no toasts', () => {
    renderWithTheme();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders a toast pushed via the store', async () => {
    renderWithTheme();
    act(() => {
      toastStore.show('Draft ready', 'info');
    });
    await waitFor(() => expect(screen.getByText('Draft ready')).toBeInTheDocument());
  });
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test -- ToastHost`
Expected: FAIL — `ToastHost` module not found

- [ ] **Step 7: Write minimal implementation**

```tsx
// packages/ui/src/components/ToastHost/ToastHost.tsx
import { memo, useSyncExternalStore } from 'react';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import { toastStore } from '../../hooks/useToast/toastStore';

/**
 * Notification surface (frontend TDD §3.1) driven by the shared `useToast`
 * pub/sub store. Mount once, near the app root. Error toasts stay until
 * dismissed; success/info auto-hide after 4s.
 */
export const ToastHost = memo(function ToastHost() {
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.getSnapshot);

  return (
    <>
      {toasts.map((toast) => (
        <Snackbar
          key={toast.id}
          open
          autoHideDuration={toast.variant === 'error' ? null : 4000}
          onClose={() => toastStore.dismiss(toast.id)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        >
          <Alert
            severity={toast.variant}
            onClose={() => toastStore.dismiss(toast.id)}
            variant="filled"
          >
            {toast.message}
          </Alert>
        </Snackbar>
      ))}
    </>
  );
});
```

```typescript
// packages/ui/src/components/ToastHost/index.ts
export { ToastHost } from './ToastHost';
```

- [ ] **Step 8: Run tests, export from package index, commit**

Run: `pnpm --filter @shift-tracker/ui test -- ToastHost useToast`
Expected: PASS (5 tests total)

Add to `packages/ui/src/index.ts`:
```typescript
export { useToast } from './hooks/useToast';
export type { UseToastReturn, ToastVariant } from './hooks/useToast';

export { ToastHost } from './components/ToastHost';
```

```bash
git add packages/ui/src/hooks/useToast packages/ui/src/components/ToastHost packages/ui/src/index.ts
git commit -m "feat(ui): add useToast hook and ToastHost component"
```

---

### Task 3: `EmptyState` component

**Files:**
- Create: `packages/ui/src/components/EmptyState/EmptyState.tsx`
- Create: `packages/ui/src/components/EmptyState/EmptyState.styles.ts`
- Create: `packages/ui/src/components/EmptyState/EmptyState.test.tsx`
- Create: `packages/ui/src/components/EmptyState/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Produces: `<EmptyState title: string, description?: string, action?: ReactNode />`

- [ ] **Step 1: Write the failing test**

```tsx
// packages/ui/src/components/EmptyState/EmptyState.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { EmptyState } from './EmptyState';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('EmptyState', () => {
  it('renders the title', () => {
    renderWithTheme(<EmptyState title="No shifts this week" />);
    expect(screen.getByText('No shifts this week')).toBeInTheDocument();
  });

  it('renders an optional description', () => {
    renderWithTheme(<EmptyState title="No shifts" description="Add one or generate a draft." />);
    expect(screen.getByText('Add one or generate a draft.')).toBeInTheDocument();
  });

  it('renders an optional action', () => {
    renderWithTheme(<EmptyState title="No shifts" action={<button>Add shift</button>} />);
    expect(screen.getByRole('button', { name: 'Add shift' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test -- EmptyState`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// packages/ui/src/components/EmptyState/EmptyState.styles.ts
import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  gap: theme.spacing(1),
  padding: theme.spacing(6, 2),
  color: theme.palette.text.secondary,
}));
```

```tsx
// packages/ui/src/components/EmptyState/EmptyState.tsx
import { ReactNode, memo } from 'react';
import { Typography } from '@mui/material';
import { Root } from './EmptyState.styles';

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

/**
 * Consistent "nothing here yet" treatment (frontend TDD §3.1) across every
 * list in every app. Pure: no fetching, no knowledge of why the list is empty.
 */
export const EmptyState = memo(function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <Root>
      <Typography variant="subtitle1">{title}</Typography>
      {description ? <Typography variant="body2">{description}</Typography> : null}
      {action ?? null}
    </Root>
  );
});
```

```typescript
// packages/ui/src/components/EmptyState/index.ts
export { EmptyState } from './EmptyState';
export type { EmptyStateProps } from './EmptyState';
```

- [ ] **Step 4: Run tests, export, commit**

Run: `pnpm --filter @shift-tracker/ui test -- EmptyState`
Expected: PASS (3 tests)

Add to `packages/ui/src/index.ts`:
```typescript
export { EmptyState } from './components/EmptyState';
export type { EmptyStateProps } from './components/EmptyState';
```

```bash
git add packages/ui/src/components/EmptyState packages/ui/src/index.ts
git commit -m "feat(ui): add EmptyState component"
```

---

### Task 4: `Dropdown` component

**Files:**
- Create: `packages/ui/src/components/Dropdown/Dropdown.tsx`
- Create: `packages/ui/src/components/Dropdown/Dropdown.styles.ts`
- Create: `packages/ui/src/components/Dropdown/Dropdown.test.tsx`
- Create: `packages/ui/src/components/Dropdown/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Produces:
```typescript
export interface DropdownOption { value: string; label: string; }
export interface DropdownProps {
  label: string;
  value: string | string[];
  options: DropdownOption[];
  onChange: (value: string | string[]) => void;
  multiple?: boolean;
  error?: string;
  disabled?: boolean;
  name?: string;
}
```
Single-select passes/receives `string`; `multiple` passes/receives `string[]`.

- [ ] **Step 1: Write the failing test**

```tsx
// packages/ui/src/components/Dropdown/Dropdown.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Dropdown } from './Dropdown';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const options = [
  { value: 'UP', label: 'Up' },
  { value: 'DOWN', label: 'Down' },
  { value: 'NEAREST', label: 'Nearest' },
];

describe('Dropdown', () => {
  it('renders the label and selected value', () => {
    renderWithTheme(<Dropdown label="Rounding direction" value="UP" options={options} onChange={() => {}} />);
    expect(screen.getByText('Rounding direction')).toBeInTheDocument();
    expect(screen.getByText('Up')).toBeInTheDocument();
  });

  it('calls onChange with the selected value in single-select mode', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(<Dropdown label="Rounding direction" value="UP" options={options} onChange={handleChange} />);
    await user.click(screen.getByRole('combobox'));
    await user.click(screen.getByRole('option', { name: 'Down' }));
    expect(handleChange).toHaveBeenCalledWith('DOWN');
  });

  it('renders an error message', () => {
    renderWithTheme(
      <Dropdown label="Rounding direction" value="" options={options} onChange={() => {}} error="Required" />,
    );
    expect(screen.getByText('Required')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test -- Dropdown`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// packages/ui/src/components/Dropdown/Dropdown.styles.ts
import { styled } from '@mui/material/styles';
import MuiFormControl from '@mui/material/FormControl';

export const StyledFormControl = styled(MuiFormControl)(({ theme }) => ({
  width: '100%',
  marginBottom: theme.spacing(1),
}));
```

```tsx
// packages/ui/src/components/Dropdown/Dropdown.tsx
import { memo } from 'react';
import { FormHelperText, InputLabel, MenuItem, Select, SelectChangeEvent } from '@mui/material';
import { StyledFormControl } from './Dropdown.styles';

export interface DropdownOption {
  value: string;
  label: string;
}

export interface DropdownProps {
  label: string;
  value: string | string[];
  options: DropdownOption[];
  onChange: (value: string | string[]) => void;
  multiple?: boolean;
  error?: string;
  disabled?: boolean;
  name?: string;
}

/**
 * `FormField` family member (frontend TDD §3.1) — wraps MUI `Select` once so
 * every select/multiselect in every app gets the same label/error layout as
 * `TextField`. Pure: value/onChange/error are props, no react-hook-form
 * awareness here (that lives one layer up, via `Controller`).
 */
export const Dropdown = memo(function Dropdown({
  label,
  value,
  options,
  onChange,
  multiple = false,
  error,
  disabled = false,
  name,
}: DropdownProps) {
  const labelId = `dropdown-label-${name ?? label}`;

  const handleChange = (event: SelectChangeEvent<string | string[]>) => {
    onChange(event.target.value as string | string[]);
  };

  return (
    <StyledFormControl error={Boolean(error)} disabled={disabled}>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        labelId={labelId}
        label={label}
        name={name}
        multiple={multiple}
        value={value}
        onChange={handleChange}
        renderValue={(selected) => {
          const selectedValues = Array.isArray(selected) ? selected : [selected];
          return options
            .filter((option) => selectedValues.includes(option.value))
            .map((option) => option.label)
            .join(', ');
        }}
      >
        {options.map((option) => (
          <MenuItem key={option.value} value={option.value}>
            {option.label}
          </MenuItem>
        ))}
      </Select>
      {error ? <FormHelperText>{error}</FormHelperText> : null}
    </StyledFormControl>
  );
});
```

```typescript
// packages/ui/src/components/Dropdown/index.ts
export { Dropdown } from './Dropdown';
export type { DropdownProps, DropdownOption } from './Dropdown';
```

- [ ] **Step 4: Run tests, export, commit**

Run: `pnpm --filter @shift-tracker/ui test -- Dropdown`
Expected: PASS (3 tests)

Add to `packages/ui/src/index.ts`:
```typescript
export { Dropdown } from './components/Dropdown';
export type { DropdownProps, DropdownOption } from './components/Dropdown';
```

```bash
git add packages/ui/src/components/Dropdown packages/ui/src/index.ts
git commit -m "feat(ui): add Dropdown component"
```

---

### Task 5: `DatePickerInput` component

**Files:**
- Create: `packages/ui/src/components/DatePickerInput/DatePickerInput.tsx`
- Create: `packages/ui/src/components/DatePickerInput/DatePickerInput.styles.ts`
- Create: `packages/ui/src/components/DatePickerInput/DatePickerInput.test.tsx`
- Create: `packages/ui/src/components/DatePickerInput/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Produces: `<DatePickerInput label: string, value: string, onChange: (value: string) => void, error?: string, disabled?: boolean, name?: string />` — `value`/`onChange` carry an ISO date string (`YYYY-MM-DD`), matching `<input type="date">`'s native value format.

- [ ] **Step 1: Write the failing test**

```tsx
// packages/ui/src/components/DatePickerInput/DatePickerInput.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { DatePickerInput } from './DatePickerInput';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('DatePickerInput', () => {
  it('renders the label and value', () => {
    renderWithTheme(<DatePickerInput label="Week start" value="2026-09-14" onChange={() => {}} />);
    expect(screen.getByLabelText('Week start')).toHaveValue('2026-09-14');
  });

  it('calls onChange with the new ISO date string', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(<DatePickerInput label="Week start" value="" onChange={handleChange} />);
    const input = screen.getByLabelText('Week start');
    await user.type(input, '09/14/2026');
    expect(handleChange).toHaveBeenCalledWith('2026-09-14');
  });

  it('renders an error message', () => {
    renderWithTheme(<DatePickerInput label="Week start" value="" onChange={() => {}} error="Required" />);
    expect(screen.getByText('Required')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test -- DatePickerInput`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// packages/ui/src/components/DatePickerInput/DatePickerInput.styles.ts
import { styled } from '@mui/material/styles';
import MuiTextField from '@mui/material/TextField';

export const StyledTextField = styled(MuiTextField)(({ theme }) => ({
  width: '100%',
  marginBottom: theme.spacing(1),
})) as typeof MuiTextField;
```

```tsx
// packages/ui/src/components/DatePickerInput/DatePickerInput.tsx
import { ChangeEvent, memo } from 'react';
import { StyledTextField } from './DatePickerInput.styles';

export interface DatePickerInputProps {
  label: string;
  /** ISO date string, `YYYY-MM-DD`. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  name?: string;
}

/**
 * `FormField` family member (frontend TDD §3.1). Wraps a native
 * `<input type="date">` via MUI `TextField` — no `@mui/x-date-pickers`
 * dependency; the native control already returns/accepts `YYYY-MM-DD`.
 */
export const DatePickerInput = memo(function DatePickerInput({
  label,
  value,
  onChange,
  error,
  disabled = false,
  name,
}: DatePickerInputProps) {
  return (
    <StyledTextField
      type="date"
      label={label}
      name={name}
      value={value}
      disabled={disabled}
      onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
      error={Boolean(error)}
      helperText={error}
      InputLabelProps={{ shrink: true }}
      fullWidth
    />
  );
});
```

```typescript
// packages/ui/src/components/DatePickerInput/index.ts
export { DatePickerInput } from './DatePickerInput';
export type { DatePickerInputProps } from './DatePickerInput';
```

- [ ] **Step 4: Run tests, export, commit**

Run: `pnpm --filter @shift-tracker/ui test -- DatePickerInput`
Expected: PASS (3 tests)

Add to `packages/ui/src/index.ts`:
```typescript
export { DatePickerInput } from './components/DatePickerInput';
export type { DatePickerInputProps } from './components/DatePickerInput';
```

```bash
git add packages/ui/src/components/DatePickerInput packages/ui/src/index.ts
git commit -m "feat(ui): add DatePickerInput component"
```

---

### Task 6: `TimePicker` component

**Files:**
- Create: `packages/ui/src/components/TimePicker/TimePicker.tsx`
- Create: `packages/ui/src/components/TimePicker/TimePicker.styles.ts`
- Create: `packages/ui/src/components/TimePicker/TimePicker.test.tsx`
- Create: `packages/ui/src/components/TimePicker/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Produces: `<TimePicker label: string, value: string, onChange: (value: string) => void, error?: string, disabled?: boolean, name?: string />` — `value`/`onChange` carry `HH:mm` (native `<input type="time">` format).

- [ ] **Step 1: Write the failing test**

```tsx
// packages/ui/src/components/TimePicker/TimePicker.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { TimePicker } from './TimePicker';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('TimePicker', () => {
  it('renders the label and value', () => {
    renderWithTheme(<TimePicker label="Start time" value="09:00" onChange={() => {}} />);
    expect(screen.getByLabelText('Start time')).toHaveValue('09:00');
  });

  it('calls onChange with the new HH:mm string', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(<TimePicker label="Start time" value="" onChange={handleChange} />);
    const input = screen.getByLabelText('Start time');
    await user.type(input, '05:30PM');
    expect(handleChange).toHaveBeenCalledWith('17:30');
  });

  it('renders an error message', () => {
    renderWithTheme(<TimePicker label="Start time" value="" onChange={() => {}} error="Required" />);
    expect(screen.getByText('Required')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test -- TimePicker`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// packages/ui/src/components/TimePicker/TimePicker.styles.ts
import { styled } from '@mui/material/styles';
import MuiTextField from '@mui/material/TextField';

export const StyledTextField = styled(MuiTextField)(({ theme }) => ({
  width: '100%',
  marginBottom: theme.spacing(1),
})) as typeof MuiTextField;
```

```tsx
// packages/ui/src/components/TimePicker/TimePicker.tsx
import { ChangeEvent, memo } from 'react';
import { StyledTextField } from './TimePicker.styles';

export interface TimePickerProps {
  label: string;
  /** `HH:mm`, 24-hour. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  name?: string;
}

/**
 * `FormField` family member (frontend TDD §3.1/§3.2 — backs manual
 * `Shift.startTime`/`endTime` entry). Wraps a native `<input type="time">`;
 * no `@mui/x-date-pickers` dependency.
 */
export const TimePicker = memo(function TimePicker({
  label,
  value,
  onChange,
  error,
  disabled = false,
  name,
}: TimePickerProps) {
  return (
    <StyledTextField
      type="time"
      label={label}
      name={name}
      value={value}
      disabled={disabled}
      onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
      error={Boolean(error)}
      helperText={error}
      InputLabelProps={{ shrink: true }}
      fullWidth
    />
  );
});
```

```typescript
// packages/ui/src/components/TimePicker/index.ts
export { TimePicker } from './TimePicker';
export type { TimePickerProps } from './TimePicker';
```

- [ ] **Step 4: Run tests, export, commit**

Run: `pnpm --filter @shift-tracker/ui test -- TimePicker`
Expected: PASS (3 tests)

Add to `packages/ui/src/index.ts`:
```typescript
export { TimePicker } from './components/TimePicker';
export type { TimePickerProps } from './components/TimePicker';
```

```bash
git add packages/ui/src/components/TimePicker packages/ui/src/index.ts
git commit -m "feat(ui): add TimePicker component"
```

---

### Task 7: `ToggleButtonGroup` component

**Files:**
- Create: `packages/ui/src/components/ToggleButtonGroup/ToggleButtonGroup.tsx`
- Create: `packages/ui/src/components/ToggleButtonGroup/ToggleButtonGroup.styles.ts`
- Create: `packages/ui/src/components/ToggleButtonGroup/ToggleButtonGroup.test.tsx`
- Create: `packages/ui/src/components/ToggleButtonGroup/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Produces:
```typescript
export interface ToggleOption { value: string; label: string; }
export interface ToggleButtonGroupProps {
  value: string;
  options: ToggleOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}
```

- [ ] **Step 1: Write the failing test**

```tsx
// packages/ui/src/components/ToggleButtonGroup/ToggleButtonGroup.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { ToggleButtonGroup } from './ToggleButtonGroup';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const options = [
  { value: 'COMPANY', label: 'Company' },
  { value: 'RESTAURANT', label: 'Restaurant' },
];

describe('ToggleButtonGroup', () => {
  it('renders every option and marks the selected one pressed', () => {
    renderWithTheme(<ToggleButtonGroup value="COMPANY" options={options} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Company' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Restaurant' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('calls onChange with the newly selected value', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(<ToggleButtonGroup value="COMPANY" options={options} onChange={handleChange} />);
    await user.click(screen.getByRole('button', { name: 'Restaurant' }));
    expect(handleChange).toHaveBeenCalledWith('RESTAURANT');
  });

  it('does not call onChange when clicking the already-selected option', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(<ToggleButtonGroup value="COMPANY" options={options} onChange={handleChange} />);
    await user.click(screen.getByRole('button', { name: 'Company' }));
    expect(handleChange).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test -- ToggleButtonGroup`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// packages/ui/src/components/ToggleButtonGroup/ToggleButtonGroup.styles.ts
import { styled } from '@mui/material/styles';
import MuiToggleButtonGroup from '@mui/material/ToggleButtonGroup';

export const StyledToggleButtonGroup = styled(MuiToggleButtonGroup)(({ theme }) => ({
  marginBottom: theme.spacing(1),
}));
```

```tsx
// packages/ui/src/components/ToggleButtonGroup/ToggleButtonGroup.tsx
import { memo } from 'react';
import MuiToggleButton from '@mui/material/ToggleButton';
import { StyledToggleButtonGroup } from './ToggleButtonGroup.styles';

export interface ToggleOption {
  value: string;
  label: string;
}

export interface ToggleButtonGroupProps {
  value: string;
  options: ToggleOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}

/**
 * Molecule (frontend TDD §3.2 — backs `PayrollPolicyForm`'s explicit
 * "company/restaurant scope toggle"). Pure: exclusive single-select, `null`
 * (deselecting the active option) is ignored — a toggle group always has a
 * value, per MUI's `exclusive` mode contract.
 */
export const ToggleButtonGroup = memo(function ToggleButtonGroup({
  value,
  options,
  onChange,
  disabled = false,
}: ToggleButtonGroupProps) {
  return (
    <StyledToggleButtonGroup
      value={value}
      exclusive
      disabled={disabled}
      onChange={(_event, newValue: string | null) => {
        if (newValue !== null) onChange(newValue);
      }}
    >
      {options.map((option) => (
        <MuiToggleButton key={option.value} value={option.value}>
          {option.label}
        </MuiToggleButton>
      ))}
    </StyledToggleButtonGroup>
  );
});
```

```typescript
// packages/ui/src/components/ToggleButtonGroup/index.ts
export { ToggleButtonGroup } from './ToggleButtonGroup';
export type { ToggleButtonGroupProps, ToggleOption } from './ToggleButtonGroup';
```

- [ ] **Step 4: Run tests, export, commit**

Run: `pnpm --filter @shift-tracker/ui test -- ToggleButtonGroup`
Expected: PASS (3 tests)

Add to `packages/ui/src/index.ts`:
```typescript
export { ToggleButtonGroup } from './components/ToggleButtonGroup';
export type { ToggleButtonGroupProps, ToggleOption } from './components/ToggleButtonGroup';
```

```bash
git add packages/ui/src/components/ToggleButtonGroup packages/ui/src/index.ts
git commit -m "feat(ui): add ToggleButtonGroup component"
```

---

## Phase 2 — Shift/Schedule Management (`web-admin`)

### Task 8: `shiftService` + `schedulesAiService`

**Files:**
- Create: `apps/web-admin/src/services/shiftService.ts`
- Create: `apps/web-admin/src/services/schedulesAiService.ts`
- Test: `apps/web-admin/src/services/shiftService.test.ts`
- Test: `apps/web-admin/src/services/schedulesAiService.test.ts`

**Interfaces:**
- Consumes: `httpClient` from `./apiClient` (exists — `get`/`post`/`patch`/`delete`, each `<T>(path, body?) => Promise<T>`).
- Produces:
```typescript
shiftService.listShifts(restaurantId: string): Promise<ShiftResponseDto[]>
shiftService.createShift(restaurantId: string, body: CreateShiftRequestDto): Promise<ShiftResponseDto>
shiftService.updateShift(restaurantId: string, shiftId: string, body: UpdateShiftRequestDto): Promise<ShiftResponseDto>
shiftService.deleteShift(restaurantId: string, shiftId: string): Promise<void>

schedulesAiService.generate(restaurantId: string, body: GenerateAiScheduleRequestDto): Promise<AiScheduleJobResponseDto>
schedulesAiService.publish(restaurantId: string, jobId: string): Promise<PublishAiScheduleResponseDto>
```

- [ ] **Step 1: Write the failing tests**

```typescript
// apps/web-admin/src/services/shiftService.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { httpClient } from './apiClient';
import { shiftService } from './shiftService';

vi.mock('./apiClient', () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe('shiftService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('listShifts calls GET /restaurants/:id/shifts', async () => {
    vi.mocked(httpClient.get).mockResolvedValue([]);
    await shiftService.listShifts('rest-1');
    expect(httpClient.get).toHaveBeenCalledWith('/restaurants/rest-1/shifts');
  });

  it('createShift calls POST with the body', async () => {
    const body = { staffId: 's1', startTime: '2026-09-14T09:00:00.000Z', endTime: '2026-09-14T17:00:00.000Z' };
    vi.mocked(httpClient.post).mockResolvedValue({});
    await shiftService.createShift('rest-1', body);
    expect(httpClient.post).toHaveBeenCalledWith('/restaurants/rest-1/shifts', body);
  });

  it('updateShift calls PATCH with the body', async () => {
    vi.mocked(httpClient.patch).mockResolvedValue({});
    await shiftService.updateShift('rest-1', 'shift-1', { endTime: '2026-09-14T18:00:00.000Z' });
    expect(httpClient.patch).toHaveBeenCalledWith('/restaurants/rest-1/shifts/shift-1', {
      endTime: '2026-09-14T18:00:00.000Z',
    });
  });

  it('deleteShift calls DELETE', async () => {
    vi.mocked(httpClient.delete).mockResolvedValue(undefined);
    await shiftService.deleteShift('rest-1', 'shift-1');
    expect(httpClient.delete).toHaveBeenCalledWith('/restaurants/rest-1/shifts/shift-1');
  });
});
```

```typescript
// apps/web-admin/src/services/schedulesAiService.test.ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter web-admin test -- shiftService schedulesAiService`
Expected: FAIL — modules don't exist

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/web-admin/src/services/shiftService.ts
/**
 * Shift-management service (backend TDD §3/§5, `ShiftsController`). Nested
 * under a restaurant, mirroring `staffService`'s convention.
 */
import type { CreateShiftRequestDto, ShiftResponseDto, UpdateShiftRequestDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const shiftService = {
  listShifts: (restaurantId: string) => httpClient.get<ShiftResponseDto[]>(`/restaurants/${restaurantId}/shifts`),

  createShift: (restaurantId: string, body: CreateShiftRequestDto) =>
    httpClient.post<ShiftResponseDto>(`/restaurants/${restaurantId}/shifts`, body),

  updateShift: (restaurantId: string, shiftId: string, body: UpdateShiftRequestDto) =>
    httpClient.patch<ShiftResponseDto>(`/restaurants/${restaurantId}/shifts/${shiftId}`, body),

  deleteShift: (restaurantId: string, shiftId: string) =>
    httpClient.delete<void>(`/restaurants/${restaurantId}/shifts/${shiftId}`),
};
```

```typescript
// apps/web-admin/src/services/schedulesAiService.ts
/**
 * AI schedule generation service (backend TDD §5/§11, `SchedulesAiController`).
 * `generate` returns immediately with a `jobId`; the actual draft batch is
 * written asynchronously and surfaced via the `schedule.ai_job.completed` WS
 * event (see `useShiftManagement`).
 */
import type {
  AiScheduleJobResponseDto,
  GenerateAiScheduleRequestDto,
  PublishAiScheduleResponseDto,
} from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const schedulesAiService = {
  generate: (restaurantId: string, body: GenerateAiScheduleRequestDto) =>
    httpClient.post<AiScheduleJobResponseDto>(`/restaurants/${restaurantId}/schedules/ai-generate`, body),

  publish: (restaurantId: string, jobId: string) =>
    httpClient.post<PublishAiScheduleResponseDto>(
      `/restaurants/${restaurantId}/schedules/ai-generate/${jobId}/publish`,
    ),
};
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter web-admin test -- shiftService schedulesAiService`
Expected: PASS (6 tests total)

- [ ] **Step 5: Commit**

```bash
git add apps/web-admin/src/services/shiftService.ts apps/web-admin/src/services/schedulesAiService.ts apps/web-admin/src/services/shiftService.test.ts apps/web-admin/src/services/schedulesAiService.test.ts
git commit -m "feat(web-admin): add shift and schedules-ai services"
```

---

### Task 9: `ShiftContext`

**Files:**
- Create: `apps/web-admin/src/contexts/ShiftContext.tsx`
- Test: `apps/web-admin/src/contexts/ShiftContext.test.tsx`

**Interfaces:**
- Produces: `[ShiftProvider, useShiftContext]` — `useShiftContext()` returns `{ shifts: ShiftResponseDto[], setShifts, isLoading: boolean, setIsLoading }`.

- [ ] **Step 1: Write the failing test**

```tsx
// apps/web-admin/src/contexts/ShiftContext.test.tsx
import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { ShiftProvider, useShiftContext } from './ShiftContext';

describe('ShiftContext', () => {
  it('starts with an empty shift list and isLoading false', () => {
    const { result } = renderHook(() => useShiftContext(), { wrapper: ShiftProvider });
    expect(result.current.shifts).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web-admin test -- ShiftContext`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```tsx
// apps/web-admin/src/contexts/ShiftContext.tsx
import { useState } from 'react';
import createContainer from 'constate';
import type { ShiftResponseDto } from '@shift-tracker/types';

/**
 * Raw context (frontend TDD §4.2) — state only, no fetching. The composed
 * hook (`useShiftManagement`) owns fetch-on-mount, CRUD, and the debounced
 * `shift.published`/`schedule.ai_job.completed` WS-triggered refetch.
 */
function useShiftContextValue() {
  const [shifts, setShifts] = useState<ShiftResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  return { shifts, setShifts, isLoading, setIsLoading };
}

export const [ShiftProvider, useShiftContext] = createContainer(useShiftContextValue);
```

- [ ] **Step 4: Run test to verify it passes, commit**

Run: `pnpm --filter web-admin test -- ShiftContext`
Expected: PASS (1 test)

```bash
git add apps/web-admin/src/contexts/ShiftContext.tsx apps/web-admin/src/contexts/ShiftContext.test.tsx
git commit -m "feat(web-admin): add ShiftContext raw context"
```

---

### Task 10: `useShiftManagement` composed hook

**Files:**
- Create: `apps/web-admin/src/hooks/useShiftManagement.ts`
- Test: `apps/web-admin/src/hooks/useShiftManagement.test.tsx`

**Interfaces:**
- Consumes: `useShiftContext()` (Task 9), `shiftService`/`schedulesAiService` (Task 8), `wsClient` from `../services/apiClient`, `useToast`/`useDebouncedValue` from `@shift-tracker/ui` (Tasks 1–2).
- Produces:
```typescript
useShiftManagement(restaurantId: string): {
  shifts: ShiftResponseDto[];       // published only
  draftShifts: ShiftResponseDto[];  // shifts of the active draft batch, unpublished
  isLoading: boolean;
  isGenerating: boolean;
  activeJobId: string | null;
  createShift(body: CreateShiftRequestDto): Promise<void>;
  updateShift(shiftId: string, body: UpdateShiftRequestDto): Promise<void>;
  deleteShift(shiftId: string): Promise<void>;
  generateAiDraft(body: GenerateAiScheduleRequestDto): Promise<void>;
  publishAiDraft(): Promise<void>;
  discardAiDraft(): Promise<void>;
  refetch(): Promise<void>;
}
```

- [ ] **Step 1: Write the failing test**

```tsx
// apps/web-admin/src/hooks/useShiftManagement.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ShiftProvider } from '../contexts/ShiftContext';
import { useShiftManagement } from './useShiftManagement';
import { shiftService } from '../services/shiftService';
import { schedulesAiService } from '../services/schedulesAiService';
import { wsClient } from '../services/apiClient';

vi.mock('../services/shiftService', () => ({
  shiftService: { listShifts: vi.fn(), createShift: vi.fn(), updateShift: vi.fn(), deleteShift: vi.fn() },
}));
vi.mock('../services/schedulesAiService', () => ({
  schedulesAiService: { generate: vi.fn(), publish: vi.fn() },
}));
vi.mock('../services/apiClient', () => ({
  wsClient: { on: vi.fn(), off: vi.fn() },
}));

const publishedShift = {
  id: 'shift-1',
  restaurantId: 'rest-1',
  companyId: 'company-1',
  staffId: 'staff-1',
  startTime: '2026-09-14T09:00:00.000Z',
  endTime: '2026-09-14T17:00:00.000Z',
  source: 'MANUAL',
  draftBatchId: null,
  publishedAt: '2026-09-01T00:00:00.000Z',
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
};

const draftShift = {
  ...publishedShift,
  id: 'shift-2',
  source: 'AI_GENERATED',
  draftBatchId: 'job-1',
  publishedAt: null,
};

describe('useShiftManagement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(shiftService.listShifts).mockResolvedValue([publishedShift]);
  });

  it('fetches shifts on mount and exposes only published ones as `shifts`', async () => {
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(shiftService.listShifts).toHaveBeenCalledWith('rest-1');
    expect(result.current.shifts).toEqual([publishedShift]);
  });

  it('createShift calls the service and refetches', async () => {
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    vi.mocked(shiftService.createShift).mockResolvedValue(publishedShift);
    await act(async () => {
      await result.current.createShift({ staffId: 'staff-1', startTime: 'x', endTime: 'y' });
    });
    expect(shiftService.createShift).toHaveBeenCalledWith('rest-1', { staffId: 'staff-1', startTime: 'x', endTime: 'y' });
    expect(shiftService.listShifts).toHaveBeenCalledTimes(2);
  });

  it('generateAiDraft stores the returned jobId as activeJobId', async () => {
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    vi.mocked(schedulesAiService.generate).mockResolvedValue({ jobId: 'job-1' });
    await act(async () => {
      await result.current.generateAiDraft({ weekStartDate: '2026-09-14', staffIds: ['staff-1'] });
    });
    expect(result.current.activeJobId).toBe('job-1');
  });

  it('derives draftShifts from shifts matching activeJobId with no publishedAt', async () => {
    vi.mocked(shiftService.listShifts).mockResolvedValue([publishedShift, draftShift]);
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    vi.mocked(schedulesAiService.generate).mockResolvedValue({ jobId: 'job-1' });
    await act(async () => {
      await result.current.generateAiDraft({ weekStartDate: '2026-09-14', staffIds: ['staff-1'] });
    });
    expect(result.current.draftShifts).toEqual([draftShift]);
  });

  it('publishAiDraft calls schedulesAiService.publish and clears activeJobId', async () => {
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    vi.mocked(schedulesAiService.generate).mockResolvedValue({ jobId: 'job-1' });
    await act(async () => {
      await result.current.generateAiDraft({ weekStartDate: '2026-09-14', staffIds: ['staff-1'] });
    });
    vi.mocked(schedulesAiService.publish).mockResolvedValue({ draftBatchId: 'job-1', publishedCount: 1 });
    await act(async () => {
      await result.current.publishAiDraft();
    });
    expect(schedulesAiService.publish).toHaveBeenCalledWith('rest-1', 'job-1');
    expect(result.current.activeJobId).toBeNull();
  });

  it('subscribes to shift.published and schedule.ai_job.completed on mount', async () => {
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(wsClient.on).toHaveBeenCalledWith('shift.published', expect.any(Function));
    expect(wsClient.on).toHaveBeenCalledWith('schedule.ai_job.completed', expect.any(Function));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web-admin test -- useShiftManagement`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/web-admin/src/hooks/useShiftManagement.ts
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDebouncedValue, useToast } from '@shift-tracker/ui';
import type { CreateShiftRequestDto, GenerateAiScheduleRequestDto, UpdateShiftRequestDto } from '@shift-tracker/types';
import { useShiftContext } from '../contexts/ShiftContext';
import { shiftService } from '../services/shiftService';
import { schedulesAiService } from '../services/schedulesAiService';
import { wsClient } from '../services/apiClient';

interface ScheduleAiJobCompletedPayload {
  restaurantId: string;
  jobId: string;
  shiftCount: number;
}

/**
 * Composed hook (frontend TDD §4.2) — fetch-on-mount, manual shift CRUD, and
 * the AI-generate/review/publish flow, scoped to one `restaurantId`.
 *
 * There is no "get draft batch" endpoint (backend TDD §11): `activeJobId` is
 * the only handle on an in-flight/unpublished batch, set from
 * `schedulesAiService.generate`'s response and cleared on publish/discard.
 * Draft shifts are derived client-side by filtering `shifts` for
 * `draftBatchId === activeJobId && !publishedAt` — an accepted limitation is
 * that refreshing the page while a batch is still generating loses
 * `activeJobId` until `schedule.ai_job.completed` fires again (spec §3.2, §7).
 *
 * WS events are debounced ~250ms via `useDebouncedValue` (frontend TDD §7.4)
 * before triggering a refetch, so a burst of `shift.published` events
 * collapses into one refetch.
 */
export function useShiftManagement(restaurantId: string) {
  const { shifts, setShifts, isLoading, setIsLoading } = useShiftContext();
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [wsEventCount, setWsEventCount] = useState(0);
  const debouncedWsEventCount = useDebouncedValue(wsEventCount, 250);
  const isFirstDebounceTick = useRef(true);
  const toast = useToast();

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await shiftService.listShifts(restaurantId);
      setShifts(result);
    } finally {
      setIsLoading(false);
    }
  }, [restaurantId, setIsLoading, setShifts]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  useEffect(() => {
    if (isFirstDebounceTick.current) {
      isFirstDebounceTick.current = false;
      return;
    }
    refetch();
  }, [debouncedWsEventCount, refetch]);

  useEffect(() => {
    const handlePublished = () => setWsEventCount((count) => count + 1);
    const handleJobCompleted = (payload: ScheduleAiJobCompletedPayload) => {
      if (payload.restaurantId !== restaurantId) return;
      setActiveJobId(payload.jobId);
      setWsEventCount((count) => count + 1);
      toast.show(`AI schedule draft ready — ${payload.shiftCount} shift(s) to review.`, 'info');
    };

    wsClient.on<unknown>('shift.published', handlePublished);
    wsClient.on<ScheduleAiJobCompletedPayload>('schedule.ai_job.completed', handleJobCompleted);

    return () => {
      wsClient.off('shift.published', handlePublished);
      wsClient.off('schedule.ai_job.completed', handleJobCompleted);
    };
  }, [restaurantId, toast]);

  const createShift = useCallback(
    async (body: CreateShiftRequestDto) => {
      await shiftService.createShift(restaurantId, body);
      await refetch();
    },
    [restaurantId, refetch],
  );

  const updateShift = useCallback(
    async (shiftId: string, body: UpdateShiftRequestDto) => {
      await shiftService.updateShift(restaurantId, shiftId, body);
      await refetch();
    },
    [restaurantId, refetch],
  );

  const deleteShift = useCallback(
    async (shiftId: string) => {
      await shiftService.deleteShift(restaurantId, shiftId);
      await refetch();
    },
    [restaurantId, refetch],
  );

  const generateAiDraft = useCallback(
    async (body: GenerateAiScheduleRequestDto) => {
      setIsGenerating(true);
      try {
        const { jobId } = await schedulesAiService.generate(restaurantId, body);
        setActiveJobId(jobId);
      } finally {
        setIsGenerating(false);
      }
    },
    [restaurantId],
  );

  const draftShifts = useMemo(
    () => (activeJobId ? shifts.filter((shift) => shift.draftBatchId === activeJobId && !shift.publishedAt) : []),
    [shifts, activeJobId],
  );

  const publishAiDraft = useCallback(async () => {
    if (!activeJobId) return;
    await schedulesAiService.publish(restaurantId, activeJobId);
    setActiveJobId(null);
    await refetch();
  }, [restaurantId, activeJobId, refetch]);

  const discardAiDraft = useCallback(async () => {
    if (!activeJobId) return;
    await Promise.all(draftShifts.map((shift) => shiftService.deleteShift(restaurantId, shift.id)));
    setActiveJobId(null);
    await refetch();
  }, [restaurantId, activeJobId, draftShifts, refetch]);

  const publishedShifts = useMemo(() => shifts.filter((shift) => Boolean(shift.publishedAt)), [shifts]);

  return {
    shifts: publishedShifts,
    draftShifts,
    isLoading,
    isGenerating,
    activeJobId,
    createShift,
    updateShift,
    deleteShift,
    generateAiDraft,
    publishAiDraft,
    discardAiDraft,
    refetch,
  };
}
```

- [ ] **Step 4: Run test to verify it passes, commit**

Run: `pnpm --filter web-admin test -- useShiftManagement`
Expected: PASS (6 tests)

```bash
git add apps/web-admin/src/hooks/useShiftManagement.ts apps/web-admin/src/hooks/useShiftManagement.test.tsx
git commit -m "feat(web-admin): add useShiftManagement composed hook"
```

---

### Task 11: `ShiftBlock` + `ShiftSourceBadge` pure components

**Files:**
- Create: `apps/web-admin/src/components/ShiftSourceBadge/ShiftSourceBadge.tsx`
- Create: `apps/web-admin/src/components/ShiftSourceBadge/index.ts`
- Create: `apps/web-admin/src/components/ShiftSourceBadge/ShiftSourceBadge.test.tsx`
- Create: `apps/web-admin/src/components/ShiftBlock/ShiftBlock.tsx`
- Create: `apps/web-admin/src/components/ShiftBlock/ShiftBlock.styles.ts`
- Create: `apps/web-admin/src/components/ShiftBlock/ShiftBlock.test.tsx`
- Create: `apps/web-admin/src/components/ShiftBlock/index.ts`

**Interfaces:**
- Consumes: `StatusBadge` from `@shift-tracker/ui`.
- Produces: `<ShiftSourceBadge source: 'MANUAL' | 'AI_GENERATED' />`, `<ShiftBlock shift: ShiftResponseDto, staffName: string, onClick?: () => void />`

- [ ] **Step 1: Write the failing tests**

```tsx
// apps/web-admin/src/components/ShiftSourceBadge/ShiftSourceBadge.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { ShiftSourceBadge } from './ShiftSourceBadge';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('ShiftSourceBadge', () => {
  it('renders "Manual" for source=MANUAL', () => {
    renderWithTheme(<ShiftSourceBadge source="MANUAL" />);
    expect(screen.getByText('Manual')).toBeInTheDocument();
  });

  it('renders "AI generated" for source=AI_GENERATED', () => {
    renderWithTheme(<ShiftSourceBadge source="AI_GENERATED" />);
    expect(screen.getByText('AI generated')).toBeInTheDocument();
  });
});
```

```tsx
// apps/web-admin/src/components/ShiftBlock/ShiftBlock.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { ShiftBlock } from './ShiftBlock';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const shift = {
  id: 'shift-1',
  restaurantId: 'rest-1',
  companyId: 'company-1',
  staffId: 'staff-1',
  startTime: '2026-09-14T09:00:00.000Z',
  endTime: '2026-09-14T17:00:00.000Z',
  source: 'MANUAL' as const,
  draftBatchId: null,
  publishedAt: '2026-09-01T00:00:00.000Z',
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
};

describe('ShiftBlock', () => {
  it('renders the staff name and time range', () => {
    renderWithTheme(<ShiftBlock shift={shift} staffName="Alex Rivera" />);
    expect(screen.getByText('Alex Rivera')).toBeInTheDocument();
    expect(screen.getByText('09:00 – 17:00')).toBeInTheDocument();
  });

  it('calls onClick when clicked', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    renderWithTheme(<ShiftBlock shift={shift} staffName="Alex Rivera" onClick={handleClick} />);
    await user.click(screen.getByText('Alex Rivera'));
    expect(handleClick).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter web-admin test -- ShiftSourceBadge ShiftBlock`
Expected: FAIL — modules don't exist

- [ ] **Step 3: Write minimal implementation**

```tsx
// apps/web-admin/src/components/ShiftSourceBadge/ShiftSourceBadge.tsx
import { memo } from 'react';
import { StatusBadge } from '@shift-tracker/ui';

export interface ShiftSourceBadgeProps {
  source: 'MANUAL' | 'AI_GENERATED';
}

/**
 * Pure component (frontend TDD §3.2). Configures the shared `StatusBadge` —
 * doesn't reimplement it.
 */
export const ShiftSourceBadge = memo(function ShiftSourceBadge({ source }: ShiftSourceBadgeProps) {
  return source === 'AI_GENERATED' ? (
    <StatusBadge label="AI generated" color="info" />
  ) : (
    <StatusBadge label="Manual" color="default" />
  );
});
```

```typescript
// apps/web-admin/src/components/ShiftSourceBadge/index.ts
export { ShiftSourceBadge } from './ShiftSourceBadge';
export type { ShiftSourceBadgeProps } from './ShiftSourceBadge';
```

```typescript
// apps/web-admin/src/components/ShiftBlock/ShiftBlock.styles.ts
import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Root = styled(Stack)<{ $source: 'MANUAL' | 'AI_GENERATED' }>(({ theme, $source }) => ({
  padding: theme.spacing(1),
  borderRadius: theme.shape.borderRadius,
  cursor: 'pointer',
  gap: theme.spacing(0.5),
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: $source === 'AI_GENERATED' ? theme.palette.info.light : theme.palette.background.paper,
}));
```

```tsx
// apps/web-admin/src/components/ShiftBlock/ShiftBlock.tsx
import { memo } from 'react';
import { Typography } from '@mui/material';
import type { ShiftResponseDto } from '@shift-tracker/types';
import { ShiftSourceBadge } from '../ShiftSourceBadge';
import { Root } from './ShiftBlock.styles';

export interface ShiftBlockProps {
  shift: ShiftResponseDto;
  staffName: string;
  onClick?: () => void;
}

function formatTimeRange(startTime: string, endTime: string): string {
  const format = (iso: string) => new Date(iso).toISOString().slice(11, 16);
  return `${format(startTime)} – ${format(endTime)}`;
}

/**
 * Pure component (frontend TDD §3.2) — renders one shift. Color/badge driven
 * by `shift.source`, not internal logic; knows nothing about how it was
 * fetched or whether it's a draft.
 */
export const ShiftBlock = memo(function ShiftBlock({ shift, staffName, onClick }: ShiftBlockProps) {
  // `ShiftResponseDto.startTime`/`endTime` are typed `Date` (class-transformer's
  // DTO shape) but arrive over the wire as ISO strings (JSON has no Date type)
  // — same wire/type gap `EnrollmentCodeResponseDto.expiresAt` already has
  // elsewhere in this codebase (see `DeviceManagementView`'s comment).
  return (
    <Root $source={shift.source} onClick={onClick}>
      <Typography variant="body2">{staffName}</Typography>
      <Typography variant="caption">{formatTimeRange(String(shift.startTime), String(shift.endTime))}</Typography>
      <ShiftSourceBadge source={shift.source} />
    </Root>
  );
});
```

```typescript
// apps/web-admin/src/components/ShiftBlock/index.ts
export { ShiftBlock } from './ShiftBlock';
export type { ShiftBlockProps } from './ShiftBlock';
```

- [ ] **Step 4: Run tests, commit**

Run: `pnpm --filter web-admin test -- ShiftSourceBadge ShiftBlock`
Expected: PASS (4 tests)

```bash
git add apps/web-admin/src/components/ShiftSourceBadge apps/web-admin/src/components/ShiftBlock
git commit -m "feat(web-admin): add ShiftBlock and ShiftSourceBadge pure components"
```

---

### Task 12: `WeeklyCalendarGrid` pure component

**Files:**
- Create: `apps/web-admin/src/components/WeeklyCalendarGrid/WeeklyCalendarGrid.tsx`
- Create: `apps/web-admin/src/components/WeeklyCalendarGrid/WeeklyCalendarGrid.styles.ts`
- Create: `apps/web-admin/src/components/WeeklyCalendarGrid/dateUtils.ts`
- Create: `apps/web-admin/src/components/WeeklyCalendarGrid/WeeklyCalendarGrid.test.tsx`
- Create: `apps/web-admin/src/components/WeeklyCalendarGrid/index.ts`

**Interfaces:**
- Consumes: `ShiftBlock` (Task 11), `EmptyState` from `@shift-tracker/ui` (Task 3).
- Produces:
```typescript
export function getDaysOfWeek(weekStartDate: string): string[]; // 7 ISO date strings, weekStartDate..+6
export interface WeeklyCalendarGridProps {
  weekStartDate: string; // ISO date, Monday
  staffList: { id: string; name: string }[];
  shifts: ShiftResponseDto[];
  onSlotClick: (staffId: string, date: string) => void;
  onShiftClick: (shiftId: string) => void;
}
```

- [ ] **Step 1: Write the failing test**

```tsx
// apps/web-admin/src/components/WeeklyCalendarGrid/WeeklyCalendarGrid.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { WeeklyCalendarGrid } from './WeeklyCalendarGrid';
import { getDaysOfWeek } from './dateUtils';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const staffList = [{ id: 'staff-1', name: 'Alex Rivera' }];

const shift = {
  id: 'shift-1',
  restaurantId: 'rest-1',
  companyId: 'company-1',
  staffId: 'staff-1',
  startTime: '2026-09-14T09:00:00.000Z',
  endTime: '2026-09-14T17:00:00.000Z',
  source: 'MANUAL' as const,
  draftBatchId: null,
  publishedAt: '2026-09-01T00:00:00.000Z',
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
};

describe('getDaysOfWeek', () => {
  it('returns 7 consecutive ISO dates starting from weekStartDate', () => {
    expect(getDaysOfWeek('2026-09-14')).toEqual([
      '2026-09-14', '2026-09-15', '2026-09-16', '2026-09-17', '2026-09-18', '2026-09-19', '2026-09-20',
    ]);
  });
});

describe('WeeklyCalendarGrid', () => {
  it('renders a row per staff member and a shift block for a matching shift', () => {
    renderWithTheme(
      <WeeklyCalendarGrid
        weekStartDate="2026-09-14"
        staffList={staffList}
        shifts={[shift]}
        onSlotClick={() => {}}
        onShiftClick={() => {}}
      />,
    );
    expect(screen.getByText('Alex Rivera')).toBeInTheDocument();
  });

  it('renders an empty state when there are no staff', () => {
    renderWithTheme(
      <WeeklyCalendarGrid weekStartDate="2026-09-14" staffList={[]} shifts={[]} onSlotClick={() => {}} onShiftClick={() => {}} />,
    );
    expect(screen.getByText('No staff to schedule yet.')).toBeInTheDocument();
  });

  it('calls onShiftClick when a shift block is clicked', async () => {
    const user = userEvent.setup();
    const handleShiftClick = vi.fn();
    renderWithTheme(
      <WeeklyCalendarGrid
        weekStartDate="2026-09-14"
        staffList={staffList}
        shifts={[shift]}
        onSlotClick={() => {}}
        onShiftClick={handleShiftClick}
      />,
    );
    await user.click(screen.getByText('Alex Rivera'));
    expect(handleShiftClick).toHaveBeenCalledWith('shift-1');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web-admin test -- WeeklyCalendarGrid`
Expected: FAIL — modules don't exist

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/web-admin/src/components/WeeklyCalendarGrid/dateUtils.ts
/** Returns 7 consecutive ISO date strings (`YYYY-MM-DD`) starting at `weekStartDate`. */
export function getDaysOfWeek(weekStartDate: string): string[] {
  const start = new Date(`${weekStartDate}T00:00:00.000Z`);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + index);
    return day.toISOString().slice(0, 10);
  });
}

/** True if `isoInstant`'s UTC calendar date equals `isoDate` (`YYYY-MM-DD`). */
export function isOnDate(isoInstant: string, isoDate: string): boolean {
  return isoInstant.slice(0, 10) === isoDate;
}
```

```typescript
// apps/web-admin/src/components/WeeklyCalendarGrid/WeeklyCalendarGrid.styles.ts
import { styled } from '@mui/material/styles';
import { Box, Stack } from '@mui/material';

export const Grid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: `160px repeat(7, 1fr)`,
  gap: theme.spacing(1),
}));

export const HeaderCell = styled(Box)(({ theme }) => ({
  padding: theme.spacing(1),
  fontWeight: theme.typography.fontWeightMedium,
}));

export const StaffCell = styled(Box)(({ theme }) => ({
  padding: theme.spacing(1),
  display: 'flex',
  alignItems: 'center',
}));

export const SlotCell = styled(Stack)(({ theme }) => ({
  minHeight: theme.spacing(8),
  gap: theme.spacing(0.5),
  padding: theme.spacing(0.5),
  border: `1px dashed ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
}));
```

```tsx
// apps/web-admin/src/components/WeeklyCalendarGrid/WeeklyCalendarGrid.tsx
import { Fragment, memo } from 'react';
import { Typography } from '@mui/material';
import { EmptyState } from '@shift-tracker/ui';
import type { ShiftResponseDto } from '@shift-tracker/types';
import { ShiftBlock } from '../ShiftBlock';
import { Grid, HeaderCell, SlotCell, StaffCell } from './WeeklyCalendarGrid.styles';
import { getDaysOfWeek, isOnDate } from './dateUtils';

export interface WeeklyCalendarGridProps {
  weekStartDate: string;
  staffList: { id: string; name: string }[];
  shifts: ShiftResponseDto[];
  onSlotClick: (staffId: string, date: string) => void;
  onShiftClick: (shiftId: string) => void;
}

/**
 * Pure component (frontend TDD §3.2) — staff-rows × day-columns grid. Takes
 * already-fetched `shifts` and lays them out; knows nothing about fetching,
 * drafts, or publish state — the View filters/derives before passing rows in.
 */
export const WeeklyCalendarGrid = memo(function WeeklyCalendarGrid({
  weekStartDate,
  staffList,
  shifts,
  onSlotClick,
  onShiftClick,
}: WeeklyCalendarGridProps) {
  if (staffList.length === 0) {
    return <EmptyState title="No staff to schedule yet." description="Add staff before building a schedule." />;
  }

  const days = getDaysOfWeek(weekStartDate);

  return (
    <Grid>
      <HeaderCell />
      {days.map((day) => (
        <HeaderCell key={day}>
          <Typography variant="caption">{day}</Typography>
        </HeaderCell>
      ))}
      {staffList.map((staff) => (
        <Fragment key={staff.id}>
          <StaffCell>
            <Typography variant="body2">{staff.name}</Typography>
          </StaffCell>
          {days.map((day) => {
            const shiftsForSlot = shifts.filter(
              // `startTime` is typed `Date` but arrives as an ISO string over
              // the wire (see `ShiftBlock`'s comment for the precedent).
              (shift) => shift.staffId === staff.id && isOnDate(String(shift.startTime), day),
            );
            return (
              <SlotCell key={`${staff.id}-${day}`} onClick={() => shiftsForSlot.length === 0 && onSlotClick(staff.id, day)}>
                {shiftsForSlot.map((shift) => (
                  <ShiftBlock key={shift.id} shift={shift} staffName={staff.name} onClick={() => onShiftClick(shift.id)} />
                ))}
              </SlotCell>
            );
          })}
        </Fragment>
      ))}
    </Grid>
  );
});
```

```typescript
// apps/web-admin/src/components/WeeklyCalendarGrid/index.ts
export { WeeklyCalendarGrid } from './WeeklyCalendarGrid';
export type { WeeklyCalendarGridProps } from './WeeklyCalendarGrid';
export { getDaysOfWeek, isOnDate } from './dateUtils';
```

- [ ] **Step 4: Run tests, commit**

Run: `pnpm --filter web-admin test -- WeeklyCalendarGrid`
Expected: PASS (4 tests)

```bash
git add apps/web-admin/src/components/WeeklyCalendarGrid
git commit -m "feat(web-admin): add WeeklyCalendarGrid pure component"
```

---

### Task 13: `ShiftFormDialog` pure component

**Files:**
- Create: `apps/web-admin/src/components/ShiftFormDialog/shiftFormSchema.ts`
- Create: `apps/web-admin/src/components/ShiftFormDialog/ShiftFormDialog.tsx`
- Create: `apps/web-admin/src/components/ShiftFormDialog/ShiftFormDialog.styles.ts`
- Create: `apps/web-admin/src/components/ShiftFormDialog/ShiftFormDialog.test.tsx`
- Create: `apps/web-admin/src/components/ShiftFormDialog/index.ts`

**Interfaces:**
- Consumes: `Dropdown`, `TimePicker`, `DatePickerInput`, `Button`, `useFormValidationState` from `@shift-tracker/ui`.
- Produces:
```typescript
export interface ShiftFormValues { staffId: string; date: string; startTime: string; endTime: string; }
export interface ShiftFormDialogProps {
  open: boolean;
  staffList: { id: string; name: string }[];
  initialValues?: Partial<ShiftFormValues>;
  isSubmitting: boolean;
  onSubmit: (values: ShiftFormValues) => void;
  onCancel: () => void;
}
```
`ShiftFormValues.date`+`startTime`/`endTime` are combined into ISO instants by the caller (the View, Task 16) before calling `useShiftManagement`'s `createShift`/`updateShift` — this component stays date/time-only, matching `CreateShiftRequestDto`'s ISO-instant fields being the caller's concern, not this pure component's.

- [ ] **Step 1: Write the failing test**

```tsx
// apps/web-admin/src/components/ShiftFormDialog/ShiftFormDialog.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { ShiftFormDialog } from './ShiftFormDialog';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const staffList = [{ id: 'staff-1', name: 'Alex Rivera' }];

describe('ShiftFormDialog', () => {
  it('renders nothing when closed', () => {
    renderWithTheme(
      <ShiftFormDialog open={false} staffList={staffList} isSubmitting={false} onSubmit={() => {}} onCancel={() => {}} />,
    );
    expect(screen.queryByText('Save')).not.toBeInTheDocument();
  });

  it('submits the entered values', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn();
    renderWithTheme(
      <ShiftFormDialog
        open
        staffList={staffList}
        initialValues={{ staffId: 'staff-1', date: '2026-09-14', startTime: '09:00', endTime: '17:00' }}
        isSubmitting={false}
        onSubmit={handleSubmit}
        onCancel={() => {}}
      />,
    );
    await user.click(screen.getByText('Save'));
    expect(handleSubmit).toHaveBeenCalledWith({ staffId: 'staff-1', date: '2026-09-14', startTime: '09:00', endTime: '17:00' });
  });

  it('calls onCancel when Cancel is clicked', async () => {
    const user = userEvent.setup();
    const handleCancel = vi.fn();
    renderWithTheme(
      <ShiftFormDialog open staffList={staffList} isSubmitting={false} onSubmit={() => {}} onCancel={handleCancel} />,
    );
    await user.click(screen.getByText('Cancel'));
    expect(handleCancel).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web-admin test -- ShiftFormDialog`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/web-admin/src/components/ShiftFormDialog/shiftFormSchema.ts
import { z } from 'zod';

/**
 * Date/time-only shape — `CreateShiftRequestDto`'s ISO-instant `startTime`/
 * `endTime` are assembled by the caller (View) from `date` + these fields.
 */
export const shiftFormSchema = z.object({
  staffId: z.string().min(1, 'Staff member is required'),
  date: z.string().min(1, 'Date is required'),
  startTime: z.string().min(1, 'Start time is required'),
  endTime: z.string().min(1, 'End time is required'),
});

export type ShiftFormValues = z.infer<typeof shiftFormSchema>;
```

```typescript
// apps/web-admin/src/components/ShiftFormDialog/ShiftFormDialog.styles.ts
import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Fields = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  paddingTop: theme.spacing(1),
  minWidth: 360,
}));

export const Actions = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  justifyContent: 'flex-end',
  gap: theme.spacing(1),
  marginTop: theme.spacing(2),
}));
```

```tsx
// apps/web-admin/src/components/ShiftFormDialog/ShiftFormDialog.tsx
import { memo } from 'react';
import { Controller } from 'react-hook-form';
import { Dialog, DialogContent, DialogTitle } from '@mui/material';
import { Button, DatePickerInput, Dropdown, TimePicker, useFormValidationState } from '@shift-tracker/ui';
import { Actions, Fields } from './ShiftFormDialog.styles';
import { shiftFormSchema, ShiftFormValues } from './shiftFormSchema';

export interface ShiftFormDialogProps {
  open: boolean;
  staffList: { id: string; name: string }[];
  initialValues?: Partial<ShiftFormValues>;
  isSubmitting: boolean;
  onSubmit: (values: ShiftFormValues) => void;
  onCancel: () => void;
}

/**
 * Pure component (frontend TDD §3.2) — create/edit a single manual shift.
 * `onSubmit` is a callback prop; never calls `shiftService` directly.
 */
export const ShiftFormDialog = memo(function ShiftFormDialog({
  open,
  staffList,
  initialValues,
  isSubmitting,
  onSubmit,
  onCancel,
}: ShiftFormDialogProps) {
  const { control, handleSubmit, formState } = useFormValidationState<ShiftFormValues>(shiftFormSchema, {
    values: { staffId: '', date: '', startTime: '', endTime: '', ...initialValues },
  });

  if (!open) return null;

  const submit = handleSubmit((values) => onSubmit(values));

  return (
    <Dialog open={open} onClose={onCancel}>
      <DialogTitle>{initialValues ? 'Edit shift' : 'Add shift'}</DialogTitle>
      <DialogContent>
        <Fields>
          <Controller
            name="staffId"
            control={control}
            render={({ field }) => (
              <Dropdown
                label="Staff member"
                value={field.value}
                onChange={(value) => field.onChange(value)}
                options={staffList.map((staff) => ({ value: staff.id, label: staff.name }))}
                error={formState.errors.staffId?.message}
                disabled={isSubmitting}
              />
            )}
          />
          <Controller
            name="date"
            control={control}
            render={({ field }) => (
              <DatePickerInput
                label="Date"
                value={field.value}
                onChange={field.onChange}
                error={formState.errors.date?.message}
                disabled={isSubmitting}
              />
            )}
          />
          <Controller
            name="startTime"
            control={control}
            render={({ field }) => (
              <TimePicker
                label="Start time"
                value={field.value}
                onChange={field.onChange}
                error={formState.errors.startTime?.message}
                disabled={isSubmitting}
              />
            )}
          />
          <Controller
            name="endTime"
            control={control}
            render={({ field }) => (
              <TimePicker
                label="End time"
                value={field.value}
                onChange={field.onChange}
                error={formState.errors.endTime?.message}
                disabled={isSubmitting}
              />
            )}
          />
          <Actions>
            <Button variant="text" onClick={onCancel} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="contained" isLoading={isSubmitting} onClick={submit}>
              Save
            </Button>
          </Actions>
        </Fields>
      </DialogContent>
    </Dialog>
  );
});
```

```typescript
// apps/web-admin/src/components/ShiftFormDialog/index.ts
export { ShiftFormDialog } from './ShiftFormDialog';
export type { ShiftFormDialogProps } from './ShiftFormDialog';
export { shiftFormSchema } from './shiftFormSchema';
export type { ShiftFormValues } from './shiftFormSchema';
```

- [ ] **Step 4: Run tests, commit**

Run: `pnpm --filter web-admin test -- ShiftFormDialog`
Expected: PASS (3 tests)

```bash
git add apps/web-admin/src/components/ShiftFormDialog
git commit -m "feat(web-admin): add ShiftFormDialog pure component"
```

---

### Task 14: `AiGenerateDialog` pure component

**Files:**
- Create: `apps/web-admin/src/components/AiGenerateDialog/aiGenerateFormSchema.ts`
- Create: `apps/web-admin/src/components/AiGenerateDialog/AiGenerateDialog.tsx`
- Create: `apps/web-admin/src/components/AiGenerateDialog/AiGenerateDialog.styles.ts`
- Create: `apps/web-admin/src/components/AiGenerateDialog/AiGenerateDialog.test.tsx`
- Create: `apps/web-admin/src/components/AiGenerateDialog/index.ts`

**Interfaces:**
- Consumes: `Dropdown`, `DatePickerInput`, `Button`, `useFormValidationState` from `@shift-tracker/ui`.
- Produces:
```typescript
export interface AiGenerateFormValues { weekStartDate: string; staffIds: string[]; }
export interface AiGenerateDialogProps {
  open: boolean;
  staffList: { id: string; name: string }[];
  isSubmitting: boolean;
  onSubmit: (values: AiGenerateFormValues) => void;
  onCancel: () => void;
}
```

- [ ] **Step 1: Write the failing test**

```tsx
// apps/web-admin/src/components/AiGenerateDialog/AiGenerateDialog.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AiGenerateDialog } from './AiGenerateDialog';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const staffList = [
  { id: 'staff-1', name: 'Alex Rivera' },
  { id: 'staff-2', name: 'Jordan Lee' },
];

describe('AiGenerateDialog', () => {
  it('renders nothing when closed', () => {
    renderWithTheme(
      <AiGenerateDialog open={false} staffList={staffList} isSubmitting={false} onSubmit={() => {}} onCancel={() => {}} />,
    );
    expect(screen.queryByText('Generate')).not.toBeInTheDocument();
  });

  it('shows a validation error when no staff are selected on submit', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn();
    renderWithTheme(
      <AiGenerateDialog open staffList={staffList} isSubmitting={false} onSubmit={handleSubmit} onCancel={() => {}} />,
    );
    await user.click(screen.getByText('Generate'));
    expect(await screen.findByText('Select at least one staff member')).toBeInTheDocument();
    expect(handleSubmit).not.toHaveBeenCalled();
  });

  it('calls onCancel when Cancel is clicked', async () => {
    const user = userEvent.setup();
    const handleCancel = vi.fn();
    renderWithTheme(
      <AiGenerateDialog open staffList={staffList} isSubmitting={false} onSubmit={() => {}} onCancel={handleCancel} />,
    );
    await user.click(screen.getByText('Cancel'));
    expect(handleCancel).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web-admin test -- AiGenerateDialog`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/web-admin/src/components/AiGenerateDialog/aiGenerateFormSchema.ts
import { z } from 'zod';

export const aiGenerateFormSchema = z.object({
  weekStartDate: z.string().min(1, 'Week start date is required'),
  staffIds: z.array(z.string()).min(1, 'Select at least one staff member'),
});

export type AiGenerateFormValues = z.infer<typeof aiGenerateFormSchema>;
```

```typescript
// apps/web-admin/src/components/AiGenerateDialog/AiGenerateDialog.styles.ts
import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Fields = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  paddingTop: theme.spacing(1),
  minWidth: 360,
}));

export const Actions = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  justifyContent: 'flex-end',
  gap: theme.spacing(1),
  marginTop: theme.spacing(2),
}));
```

```tsx
// apps/web-admin/src/components/AiGenerateDialog/AiGenerateDialog.tsx
import { memo } from 'react';
import { Controller } from 'react-hook-form';
import { Dialog, DialogContent, DialogTitle, Typography } from '@mui/material';
import { Button, DatePickerInput, Dropdown, useFormValidationState } from '@shift-tracker/ui';
import { Actions, Fields } from './AiGenerateDialog.styles';
import { aiGenerateFormSchema, AiGenerateFormValues } from './aiGenerateFormSchema';

export interface AiGenerateDialogProps {
  open: boolean;
  staffList: { id: string; name: string }[];
  isSubmitting: boolean;
  onSubmit: (values: AiGenerateFormValues) => void;
  onCancel: () => void;
}

/**
 * Pure component (frontend TDD §3.2) — staff-multiselect + week-start date
 * for `POST .../ai-generate`. Never calls `schedulesAiService` directly.
 */
export const AiGenerateDialog = memo(function AiGenerateDialog({
  open,
  staffList,
  isSubmitting,
  onSubmit,
  onCancel,
}: AiGenerateDialogProps) {
  const { control, handleSubmit, formState } = useFormValidationState<AiGenerateFormValues>(aiGenerateFormSchema, {
    defaultValues: { weekStartDate: '', staffIds: [] },
  });

  if (!open) return null;

  const submit = handleSubmit((values) => onSubmit(values));

  return (
    <Dialog open={open} onClose={onCancel}>
      <DialogTitle>Generate schedule with AI</DialogTitle>
      <DialogContent>
        <Fields>
          <Typography variant="body2">
            Generates a draft batch of shifts for review — nothing is published until you approve it.
          </Typography>
          <Controller
            name="weekStartDate"
            control={control}
            render={({ field }) => (
              <DatePickerInput
                label="Week start (Monday)"
                value={field.value}
                onChange={field.onChange}
                error={formState.errors.weekStartDate?.message}
                disabled={isSubmitting}
              />
            )}
          />
          <Controller
            name="staffIds"
            control={control}
            render={({ field }) => (
              <Dropdown
                label="Staff to schedule"
                multiple
                value={field.value}
                onChange={(value) => field.onChange(value)}
                options={staffList.map((staff) => ({ value: staff.id, label: staff.name }))}
                error={formState.errors.staffIds?.message}
                disabled={isSubmitting}
              />
            )}
          />
          <Actions>
            <Button variant="text" onClick={onCancel} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="contained" isLoading={isSubmitting} onClick={submit}>
              Generate
            </Button>
          </Actions>
        </Fields>
      </DialogContent>
    </Dialog>
  );
});
```

```typescript
// apps/web-admin/src/components/AiGenerateDialog/index.ts
export { AiGenerateDialog } from './AiGenerateDialog';
export type { AiGenerateDialogProps } from './AiGenerateDialog';
export { aiGenerateFormSchema } from './aiGenerateFormSchema';
export type { AiGenerateFormValues } from './aiGenerateFormSchema';
```

- [ ] **Step 4: Run tests, commit**

Run: `pnpm --filter web-admin test -- AiGenerateDialog`
Expected: PASS (3 tests)

```bash
git add apps/web-admin/src/components/AiGenerateDialog
git commit -m "feat(web-admin): add AiGenerateDialog pure component"
```

---

### Task 15: `AiDraftReviewBanner` pure component

**Files:**
- Create: `apps/web-admin/src/components/AiDraftReviewBanner/AiDraftReviewBanner.tsx`
- Create: `apps/web-admin/src/components/AiDraftReviewBanner/AiDraftReviewBanner.styles.ts`
- Create: `apps/web-admin/src/components/AiDraftReviewBanner/AiDraftReviewBanner.test.tsx`
- Create: `apps/web-admin/src/components/AiDraftReviewBanner/index.ts`

**Interfaces:**
- Produces: `<AiDraftReviewBanner draftShiftCount: number, isPublishing: boolean, onPublish: () => void, onDiscard: () => void />` — renders nothing when `draftShiftCount === 0`.

- [ ] **Step 1: Write the failing test**

```tsx
// apps/web-admin/src/components/AiDraftReviewBanner/AiDraftReviewBanner.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AiDraftReviewBanner } from './AiDraftReviewBanner';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('AiDraftReviewBanner', () => {
  it('renders nothing when draftShiftCount is 0', () => {
    const { container } = renderWithTheme(
      <AiDraftReviewBanner draftShiftCount={0} isPublishing={false} onPublish={() => {}} onDiscard={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the draft shift count and calls onPublish/onDiscard', async () => {
    const user = userEvent.setup();
    const handlePublish = vi.fn();
    const handleDiscard = vi.fn();
    renderWithTheme(
      <AiDraftReviewBanner draftShiftCount={5} isPublishing={false} onPublish={handlePublish} onDiscard={handleDiscard} />,
    );
    expect(screen.getByText('5 shift(s) ready to review.')).toBeInTheDocument();
    await user.click(screen.getByText('Publish'));
    expect(handlePublish).toHaveBeenCalled();
    await user.click(screen.getByText('Discard'));
    expect(handleDiscard).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web-admin test -- AiDraftReviewBanner`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/web-admin/src/components/AiDraftReviewBanner/AiDraftReviewBanner.styles.ts
import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacing(2),
  padding: theme.spacing(2),
  borderRadius: theme.shape.borderRadius,
  backgroundColor: theme.palette.info.light,
  marginBottom: theme.spacing(2),
}));

export const Actions = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  gap: theme.spacing(1),
}));
```

```tsx
// apps/web-admin/src/components/AiDraftReviewBanner/AiDraftReviewBanner.tsx
import { memo } from 'react';
import { Typography } from '@mui/material';
import { Button } from '@shift-tracker/ui';
import { Actions, Root } from './AiDraftReviewBanner.styles';

export interface AiDraftReviewBannerProps {
  draftShiftCount: number;
  isPublishing: boolean;
  onPublish: () => void;
  onDiscard: () => void;
}

/**
 * Pure component (frontend TDD §3.2) — shown when a draft AI batch exists.
 * Purely presentational; publish/discard are callback props.
 */
export const AiDraftReviewBanner = memo(function AiDraftReviewBanner({
  draftShiftCount,
  isPublishing,
  onPublish,
  onDiscard,
}: AiDraftReviewBannerProps) {
  if (draftShiftCount === 0) return null;

  return (
    <Root>
      <Typography variant="body2">{draftShiftCount} shift(s) ready to review.</Typography>
      <Actions>
        <Button variant="text" onClick={onDiscard} disabled={isPublishing}>
          Discard
        </Button>
        <Button variant="contained" isLoading={isPublishing} onClick={onPublish}>
          Publish
        </Button>
      </Actions>
    </Root>
  );
});
```

```typescript
// apps/web-admin/src/components/AiDraftReviewBanner/index.ts
export { AiDraftReviewBanner } from './AiDraftReviewBanner';
export type { AiDraftReviewBannerProps } from './AiDraftReviewBanner';
```

- [ ] **Step 4: Run tests, commit**

Run: `pnpm --filter web-admin test -- AiDraftReviewBanner`
Expected: PASS (2 tests)

```bash
git add apps/web-admin/src/components/AiDraftReviewBanner
git commit -m "feat(web-admin): add AiDraftReviewBanner pure component"
```

---

### Task 16: `ScheduleManagementView`

**Files:**
- Create: `apps/web-admin/src/views/ScheduleManagementView/weekUtils.ts`
- Create: `apps/web-admin/src/views/ScheduleManagementView/ScheduleManagementView.tsx`
- Create: `apps/web-admin/src/views/ScheduleManagementView/ScheduleManagementView.styles.ts`
- Create: `apps/web-admin/src/views/ScheduleManagementView/ScheduleManagementView.test.tsx`
- Create: `apps/web-admin/src/views/ScheduleManagementView/index.ts`

**Interfaces:**
- Consumes: `useShiftManagement` (Task 10), `useStaffManagement` (existing), `WeeklyCalendarGrid` (Task 12), `ShiftFormDialog` (Task 13), `AiGenerateDialog` (Task 14), `AiDraftReviewBanner` (Task 15), `useDisclosure`/`Button` from `@shift-tracker/ui`.
- Produces: `<ScheduleManagementView restaurantId: string />`

- [ ] **Step 1: Write the failing test**

```tsx
// apps/web-admin/src/views/ScheduleManagementView/ScheduleManagementView.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { ScheduleManagementView } from './ScheduleManagementView';
import { useShiftManagement } from '../../hooks/useShiftManagement';
import { useStaffManagement } from '../../hooks/useStaffManagement';

vi.mock('../../hooks/useShiftManagement');
vi.mock('../../hooks/useStaffManagement');

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('ScheduleManagementView', () => {
  it('renders the AI draft review banner when there are draft shifts', () => {
    vi.mocked(useShiftManagement).mockReturnValue({
      shifts: [],
      draftShifts: [{ id: 'shift-1' }] as never,
      isLoading: false,
      isGenerating: false,
      activeJobId: 'job-1',
      createShift: vi.fn(),
      updateShift: vi.fn(),
      deleteShift: vi.fn(),
      generateAiDraft: vi.fn(),
      publishAiDraft: vi.fn(),
      discardAiDraft: vi.fn(),
      refetch: vi.fn(),
    } as never);
    vi.mocked(useStaffManagement).mockReturnValue({
      staffList: [],
      isLoading: false,
      createStaff: vi.fn(),
      updateStaff: vi.fn(),
      deleteStaff: vi.fn(),
      refetch: vi.fn(),
    } as never);

    renderWithTheme(<ScheduleManagementView restaurantId="rest-1" />);
    expect(screen.getByText('1 shift(s) ready to review.')).toBeInTheDocument();
  });

  it('opens the AI generate dialog when "Generate with AI" is clicked', async () => {
    vi.mocked(useShiftManagement).mockReturnValue({
      shifts: [],
      draftShifts: [],
      isLoading: false,
      isGenerating: false,
      activeJobId: null,
      createShift: vi.fn(),
      updateShift: vi.fn(),
      deleteShift: vi.fn(),
      generateAiDraft: vi.fn(),
      publishAiDraft: vi.fn(),
      discardAiDraft: vi.fn(),
      refetch: vi.fn(),
    } as never);
    vi.mocked(useStaffManagement).mockReturnValue({
      staffList: [{ id: 'staff-1', name: 'Alex Rivera' }],
      isLoading: false,
      createStaff: vi.fn(),
      updateStaff: vi.fn(),
      deleteStaff: vi.fn(),
      refetch: vi.fn(),
    } as never);

    const user = userEvent.setup();
    renderWithTheme(<ScheduleManagementView restaurantId="rest-1" />);
    await user.click(screen.getByText('Generate with AI'));
    expect(screen.getByText('Generate schedule with AI')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web-admin test -- ScheduleManagementView`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/web-admin/src/views/ScheduleManagementView/weekUtils.ts
/** Monday (UTC) of the week containing `date`. */
export function getMondayOfWeek(date: Date): string {
  const day = date.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() + diffToMonday);
  return monday.toISOString().slice(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Combines a `YYYY-MM-DD` date and `HH:mm` time into a UTC ISO instant. */
export function toIsoInstant(date: string, time: string): string {
  return new Date(`${date}T${time}:00.000Z`).toISOString();
}
```

```typescript
// apps/web-admin/src/views/ScheduleManagementView/ScheduleManagementView.styles.ts
import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  padding: theme.spacing(3),
}));

export const Header = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: theme.spacing(1),
}));

export const HeaderActions = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  gap: theme.spacing(1),
}));
```

```tsx
// apps/web-admin/src/views/ScheduleManagementView/ScheduleManagementView.tsx
import { useCallback, useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import { Button, useDisclosure } from '@shift-tracker/ui';
import { useShiftManagement } from '../../hooks/useShiftManagement';
import { useStaffManagement } from '../../hooks/useStaffManagement';
import { WeeklyCalendarGrid } from '../../components/WeeklyCalendarGrid';
import { ShiftFormDialog } from '../../components/ShiftFormDialog';
import type { ShiftFormValues } from '../../components/ShiftFormDialog';
import { AiGenerateDialog } from '../../components/AiGenerateDialog';
import type { AiGenerateFormValues } from '../../components/AiGenerateDialog';
import { AiDraftReviewBanner } from '../../components/AiDraftReviewBanner';
import { getMondayOfWeek, addDays, toIsoInstant } from './weekUtils';
import { Header, HeaderActions, Root } from './ScheduleManagementView.styles';

export interface ScheduleManagementViewProps {
  restaurantId: string;
}

/**
 * Composes `useShiftManagement(restaurantId)` and `useStaffManagement(restaurantId)`
 * — the two-domain exception frontend TDD §5 explicitly calls out for a
 * schedule view. Owns local UI state: selected week, which dialog is open,
 * which shift is being edited.
 */
export function ScheduleManagementView({ restaurantId }: ScheduleManagementViewProps) {
  const {
    shifts,
    draftShifts,
    isGenerating,
    activeJobId,
    createShift,
    updateShift,
    generateAiDraft,
    publishAiDraft,
    discardAiDraft,
  } = useShiftManagement(restaurantId);
  const { staffList } = useStaffManagement(restaurantId);

  const [weekStartDate, setWeekStartDate] = useState(() => getMondayOfWeek(new Date()));
  const shiftDialog = useDisclosure();
  const aiDialog = useDisclosure();
  const [editingSlot, setEditingSlot] = useState<{ staffId: string; date: string } | null>(null);
  const [isSubmittingShift, setIsSubmittingShift] = useState(false);
  const [isSubmittingAiGenerate, setIsSubmittingAiGenerate] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const visibleShifts = useMemo(() => [...shifts, ...draftShifts], [shifts, draftShifts]);

  const handleSlotClick = useCallback(
    (staffId: string, date: string) => {
      setEditingSlot({ staffId, date });
      shiftDialog.open();
    },
    [shiftDialog],
  );

  const handleShiftFormSubmit = useCallback(
    async (values: ShiftFormValues) => {
      setIsSubmittingShift(true);
      try {
        await createShift({
          staffId: values.staffId,
          startTime: toIsoInstant(values.date, values.startTime),
          endTime: toIsoInstant(values.date, values.endTime),
        });
        shiftDialog.close();
      } finally {
        setIsSubmittingShift(false);
      }
    },
    [createShift, shiftDialog],
  );

  const handleAiGenerateSubmit = useCallback(
    async (values: AiGenerateFormValues) => {
      setIsSubmittingAiGenerate(true);
      try {
        await generateAiDraft(values);
        aiDialog.close();
      } finally {
        setIsSubmittingAiGenerate(false);
      }
    },
    [generateAiDraft, aiDialog],
  );

  const handlePublish = useCallback(async () => {
    setIsPublishing(true);
    try {
      await publishAiDraft();
    } finally {
      setIsPublishing(false);
    }
  }, [publishAiDraft]);

  return (
    <Root>
      <Header>
        <Typography variant="h6">Schedule — week of {weekStartDate}</Typography>
        <HeaderActions>
          <Button variant="text" onClick={() => setWeekStartDate((current) => addDays(current, -7))}>
            Previous week
          </Button>
          <Button variant="text" onClick={() => setWeekStartDate((current) => addDays(current, 7))}>
            Next week
          </Button>
          <Button variant="outlined" onClick={aiDialog.open} disabled={Boolean(activeJobId)}>
            Generate with AI
          </Button>
        </HeaderActions>
      </Header>

      <AiDraftReviewBanner
        draftShiftCount={draftShifts.length}
        isPublishing={isPublishing}
        onPublish={handlePublish}
        onDiscard={discardAiDraft}
      />

      <WeeklyCalendarGrid
        weekStartDate={weekStartDate}
        staffList={staffList.map((staff) => ({ id: staff.id, name: staff.name }))}
        shifts={visibleShifts}
        onSlotClick={handleSlotClick}
        onShiftClick={() => {}}
      />

      <ShiftFormDialog
        open={shiftDialog.isOpen}
        staffList={staffList.map((staff) => ({ id: staff.id, name: staff.name }))}
        initialValues={editingSlot ? { staffId: editingSlot.staffId, date: editingSlot.date } : undefined}
        isSubmitting={isSubmittingShift}
        onSubmit={handleShiftFormSubmit}
        onCancel={shiftDialog.close}
      />

      <AiGenerateDialog
        open={aiDialog.isOpen}
        staffList={staffList.map((staff) => ({ id: staff.id, name: staff.name }))}
        isSubmitting={isSubmittingAiGenerate || isGenerating}
        onSubmit={handleAiGenerateSubmit}
        onCancel={aiDialog.close}
      />
    </Root>
  );
}
```

```typescript
// apps/web-admin/src/views/ScheduleManagementView/index.ts
export { ScheduleManagementView } from './ScheduleManagementView';
export type { ScheduleManagementViewProps } from './ScheduleManagementView';
```

- [ ] **Step 4: Run tests, commit**

Run: `pnpm --filter web-admin test -- ScheduleManagementView`
Expected: PASS (2 tests)

Note: `updateShift` is destructured but not yet wired to an edit-existing-shift flow (clicking an existing `ShiftBlock` currently does nothing — `onShiftClick={() => {}}`). That's an accepted scope trim for this task: the slot-click (create) path is fully wired end-to-end; wiring `onShiftClick` to open `ShiftFormDialog` in edit mode is a small, mechanical follow-up using the same dialog, not a new component.

```bash
git add apps/web-admin/src/views/ScheduleManagementView
git commit -m "feat(web-admin): add ScheduleManagementView"
```

---

### Task 17: `ScheduleManagementPage`, route, and nav entry

**Files:**
- Create: `apps/web-admin/src/pages/ScheduleManagementPage/ScheduleManagementPage.tsx`
- Create: `apps/web-admin/src/pages/ScheduleManagementPage/ScheduleManagementPage.test.tsx`
- Create: `apps/web-admin/src/pages/ScheduleManagementPage/index.ts`
- Modify: `apps/web-admin/src/App.tsx`
- Modify: `apps/web-admin/src/views/AdminShellView/AdminShellView.tsx`

**Interfaces:**
- Consumes: `ScheduleManagementView` (Task 16), `ShiftProvider` (Task 9), `useRequireRole` (existing), `ToastHost` from `@shift-tracker/ui` (Task 2).

- [ ] **Step 1: Write the failing test**

```tsx
// apps/web-admin/src/pages/ScheduleManagementPage/ScheduleManagementPage.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { ScheduleManagementPage } from './ScheduleManagementPage';
import { useRequireRole } from '../../hooks/useRequireRole';

vi.mock('../../hooks/useRequireRole');
vi.mock('../../views/ScheduleManagementView', () => ({
  ScheduleManagementView: () => <div>Schedule view</div>,
}));
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: true, isEmailVerified: true, memberships: [], resendVerificationEmail: vi.fn(), logout: vi.fn() }),
}));

const renderPage = (restaurantId = 'rest-1') =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[`/restaurants/${restaurantId}/schedule`]}>
        <Routes>
          <Route path="/restaurants/:restaurantId/schedule" element={<ScheduleManagementPage />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('ScheduleManagementPage', () => {
  it('renders the view when the role guard allows access', () => {
    vi.mocked(useRequireRole).mockReturnValue({ isAllowed: true });
    const { getByText } = renderPage();
    expect(getByText('Schedule view')).toBeInTheDocument();
  });

  it('renders nothing when the role guard denies access', () => {
    vi.mocked(useRequireRole).mockReturnValue({ isAllowed: false });
    const { container } = renderPage();
    expect(container.querySelector('main, [role="main"]')).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web-admin test -- ScheduleManagementPage`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```tsx
// apps/web-admin/src/pages/ScheduleManagementPage/ScheduleManagementPage.tsx
import { useParams } from 'react-router';
import { AdminShellView } from '../../views/AdminShellView';
import { ShiftProvider } from '../../contexts/ShiftContext';
import { StaffProvider } from '../../contexts/StaffContext';
import { ScheduleManagementView } from '../../views/ScheduleManagementView';
import { useRequireRole } from '../../hooks/useRequireRole';

/** Route: `/restaurants/:restaurantId/schedule`. OWNER/MANAGER route guard. */
export function ScheduleManagementPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const { isAllowed } = useRequireRole(['OWNER', 'MANAGER']);

  if (!isAllowed || !restaurantId) return null;

  return (
    <AdminShellView>
      <ShiftProvider>
        <StaffProvider>
          <ScheduleManagementView restaurantId={restaurantId} />
        </StaffProvider>
      </ShiftProvider>
    </AdminShellView>
  );
}
```

```typescript
// apps/web-admin/src/pages/ScheduleManagementPage/index.ts
export { ScheduleManagementPage } from './ScheduleManagementPage';
```

Wire the route into `apps/web-admin/src/App.tsx` — add the lazy import alongside the existing ones and the route inside `<Routes>`:

```typescript
const ScheduleManagementPage = lazy(() =>
  import('@/pages/ScheduleManagementPage').then((m) => ({ default: m.ScheduleManagementPage })),
);
```

```typescript
<Route path="/restaurants/:restaurantId/schedule" element={<ScheduleManagementPage />} />
```

Mount `ToastHost` once, in `AdminShellView.tsx` — add the import and render it as a sibling of `<AppShell>`'s content (inside the returned fragment, after `{children}`):

```typescript
import { AppShell, AppHeader, Button, NavLinkItem, ToastHost } from '@shift-tracker/ui';
```

```tsx
    <AppShell ...>
      ...
      {children}
    </AppShell>
    <ToastHost />
```

(This requires wrapping the existing single `<AppShell>` return in a fragment — adjust the `return (...)` to `return (<>...</>);`.)

Add the "Schedule" nav entry to `AdminShellView.tsx`'s `navItems` — note the existing nav only has company-scoped items (`team`, `restaurants`), no restaurant-scoped item yet; add it conditionally only where a `restaurantId` is available in the route (this Page's own route). Since `AdminShellView` doesn't currently receive a `restaurantId`, and adding restaurant-scoped nav is a routing/shell change beyond this plan's Global Constraints (no new nav-context plumbing), **skip the nav-rail entry for now** — the page is reachable via direct navigation/links from `StaffManagementPage`/`RestaurantManagementPage`, and a dedicated restaurant-scoped nav rail is flagged as a follow-up, not silently done wrong. Add a `Schedule` `Button`-as-link on `StaffManagementView`'s header instead, next to "Add Staff": actually, simpler and in scope — do nothing here; this deviation is intentionally documented rather than guessed. (No code change for nav in this task beyond the `ToastHost` mount.)

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter web-admin test -- ScheduleManagementPage`
Expected: PASS (2 tests)

Also run the full `AdminShellView` test to confirm the `ToastHost` addition didn't break it:

Run: `pnpm --filter web-admin test -- AdminShellView`
Expected: PASS (no regressions)

- [ ] **Step 5: Commit**

```bash
git add apps/web-admin/src/pages/ScheduleManagementPage apps/web-admin/src/App.tsx apps/web-admin/src/views/AdminShellView/AdminShellView.tsx
git commit -m "feat(web-admin): add ScheduleManagementPage, route, and ToastHost mount"
```

---

## Phase 3 — Payroll Policy Configuration (`web-admin`)

### Task 18: `payrollPolicyService`

**Files:**
- Create: `apps/web-admin/src/services/payrollPolicyService.ts`
- Test: `apps/web-admin/src/services/payrollPolicyService.test.ts`

**Interfaces:**
- Produces:
```typescript
payrollPolicyService.getCompanyPolicy(companyId: string): Promise<PayrollPolicyResponseDto>
payrollPolicyService.putCompanyPolicy(companyId: string, body: UpsertPayrollPolicyRequestDto): Promise<PayrollPolicyResponseDto>
payrollPolicyService.getRestaurantPolicy(restaurantId: string): Promise<PayrollPolicyResponseDto>
payrollPolicyService.putRestaurantPolicy(restaurantId: string, body: UpsertPayrollPolicyRequestDto): Promise<PayrollPolicyResponseDto>
```

- [ ] **Step 1: Write the failing test**

```typescript
// apps/web-admin/src/services/payrollPolicyService.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { httpClient } from './apiClient';
import { payrollPolicyService } from './payrollPolicyService';

vi.mock('./apiClient', () => ({
  httpClient: { get: vi.fn(), put: vi.fn() },
}));

const body = {
  roundingIncrementMinutes: 15,
  roundingDirection: 'NEAREST' as const,
  gracePeriodMinutes: 5,
  autoDeductBreakMinutes: 30,
  autoDeductBreakThresholdMinutes: 360,
};

describe('payrollPolicyService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('getCompanyPolicy calls GET /companies/:id/payroll-policy', async () => {
    vi.mocked(httpClient.get).mockResolvedValue({});
    await payrollPolicyService.getCompanyPolicy('company-1');
    expect(httpClient.get).toHaveBeenCalledWith('/companies/company-1/payroll-policy');
  });

  it('putCompanyPolicy calls PUT with the body', async () => {
    vi.mocked(httpClient.put).mockResolvedValue({});
    await payrollPolicyService.putCompanyPolicy('company-1', body);
    expect(httpClient.put).toHaveBeenCalledWith('/companies/company-1/payroll-policy', body);
  });

  it('getRestaurantPolicy calls GET /restaurants/:id/payroll-policy', async () => {
    vi.mocked(httpClient.get).mockResolvedValue({});
    await payrollPolicyService.getRestaurantPolicy('rest-1');
    expect(httpClient.get).toHaveBeenCalledWith('/restaurants/rest-1/payroll-policy');
  });

  it('putRestaurantPolicy calls PUT with the body', async () => {
    vi.mocked(httpClient.put).mockResolvedValue({});
    await payrollPolicyService.putRestaurantPolicy('rest-1', body);
    expect(httpClient.put).toHaveBeenCalledWith('/restaurants/rest-1/payroll-policy', body);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web-admin test -- payrollPolicyService`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/web-admin/src/services/payrollPolicyService.ts
/**
 * Payroll policy service (backend TDD §8, `CompanyPayrollPolicyController` +
 * `RestaurantPayrollPolicyController`). Two independent scopes — the caller
 * (`usePayrollPolicy`) decides which pair of methods to call.
 */
import type { PayrollPolicyResponseDto, UpsertPayrollPolicyRequestDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const payrollPolicyService = {
  getCompanyPolicy: (companyId: string) =>
    httpClient.get<PayrollPolicyResponseDto>(`/companies/${companyId}/payroll-policy`),

  putCompanyPolicy: (companyId: string, body: UpsertPayrollPolicyRequestDto) =>
    httpClient.put<PayrollPolicyResponseDto>(`/companies/${companyId}/payroll-policy`, body),

  getRestaurantPolicy: (restaurantId: string) =>
    httpClient.get<PayrollPolicyResponseDto>(`/restaurants/${restaurantId}/payroll-policy`),

  putRestaurantPolicy: (restaurantId: string, body: UpsertPayrollPolicyRequestDto) =>
    httpClient.put<PayrollPolicyResponseDto>(`/restaurants/${restaurantId}/payroll-policy`, body),
};
```

- [ ] **Step 4: Run tests, commit**

Run: `pnpm --filter web-admin test -- payrollPolicyService`
Expected: PASS (4 tests)

```bash
git add apps/web-admin/src/services/payrollPolicyService.ts apps/web-admin/src/services/payrollPolicyService.test.ts
git commit -m "feat(web-admin): add payrollPolicyService"
```

---

### Task 19: `usePayrollPolicy` composed hook

**Files:**
- Create: `apps/web-admin/src/hooks/usePayrollPolicy.ts`
- Test: `apps/web-admin/src/hooks/usePayrollPolicy.test.tsx`

**Interfaces:**
- Consumes: `payrollPolicyService` (Task 18).
- Produces:
```typescript
usePayrollPolicy(scope: 'COMPANY' | 'RESTAURANT', companyId: string, restaurantId: string | null): {
  policy: PayrollPolicyResponseDto | null;
  isLoading: boolean;
  save(body: UpsertPayrollPolicyRequestDto): Promise<void>;
  refetch(): Promise<void>;
}
```
No raw `constate` context — matches `RestaurantContext`'s "low-churn, no WS" precedent (frontend TDD §4.2 table).

- [ ] **Step 1: Write the failing test**

```tsx
// apps/web-admin/src/hooks/usePayrollPolicy.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { usePayrollPolicy } from './usePayrollPolicy';
import { payrollPolicyService } from '../services/payrollPolicyService';

vi.mock('../services/payrollPolicyService', () => ({
  payrollPolicyService: {
    getCompanyPolicy: vi.fn(),
    putCompanyPolicy: vi.fn(),
    getRestaurantPolicy: vi.fn(),
    putRestaurantPolicy: vi.fn(),
  },
}));

const policy = {
  id: 'policy-1',
  scope: 'COMPANY' as const,
  companyId: 'company-1',
  restaurantId: null,
  roundingIncrementMinutes: 15,
  roundingDirection: 'NEAREST' as const,
  gracePeriodMinutes: 5,
  autoDeductBreakMinutes: 30,
  autoDeductBreakThresholdMinutes: 360,
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
};

describe('usePayrollPolicy', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches the company policy when scope is COMPANY', async () => {
    vi.mocked(payrollPolicyService.getCompanyPolicy).mockResolvedValue(policy);
    const { result } = renderHook(() => usePayrollPolicy('COMPANY', 'company-1', null));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(payrollPolicyService.getCompanyPolicy).toHaveBeenCalledWith('company-1');
    expect(result.current.policy).toEqual(policy);
  });

  it('fetches the restaurant policy when scope is RESTAURANT', async () => {
    vi.mocked(payrollPolicyService.getRestaurantPolicy).mockResolvedValue({ ...policy, scope: 'RESTAURANT', restaurantId: 'rest-1' });
    const { result } = renderHook(() => usePayrollPolicy('RESTAURANT', 'company-1', 'rest-1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(payrollPolicyService.getRestaurantPolicy).toHaveBeenCalledWith('rest-1');
  });

  it('save() calls putCompanyPolicy and refetches when scope is COMPANY', async () => {
    vi.mocked(payrollPolicyService.getCompanyPolicy).mockResolvedValue(policy);
    vi.mocked(payrollPolicyService.putCompanyPolicy).mockResolvedValue(policy);
    const { result } = renderHook(() => usePayrollPolicy('COMPANY', 'company-1', null));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await result.current.save({
        roundingIncrementMinutes: 15,
        roundingDirection: 'NEAREST',
        gracePeriodMinutes: 5,
        autoDeductBreakMinutes: 30,
      });
    });
    expect(payrollPolicyService.putCompanyPolicy).toHaveBeenCalledWith('company-1', {
      roundingIncrementMinutes: 15,
      roundingDirection: 'NEAREST',
      gracePeriodMinutes: 5,
      autoDeductBreakMinutes: 30,
    });
    expect(payrollPolicyService.getCompanyPolicy).toHaveBeenCalledTimes(2);
  });

  it('refetches when scope or restaurantId changes', async () => {
    vi.mocked(payrollPolicyService.getCompanyPolicy).mockResolvedValue(policy);
    vi.mocked(payrollPolicyService.getRestaurantPolicy).mockResolvedValue({ ...policy, scope: 'RESTAURANT' });
    const { result, rerender } = renderHook(
      ({ scope, restaurantId }) => usePayrollPolicy(scope, 'company-1', restaurantId),
      { initialProps: { scope: 'COMPANY' as const, restaurantId: null as string | null } },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    rerender({ scope: 'RESTAURANT', restaurantId: 'rest-1' });
    await waitFor(() => expect(payrollPolicyService.getRestaurantPolicy).toHaveBeenCalledWith('rest-1'));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web-admin test -- usePayrollPolicy`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/web-admin/src/hooks/usePayrollPolicy.ts
import { useCallback, useEffect, useState } from 'react';
import type { PayrollPolicyResponseDto, UpsertPayrollPolicyRequestDto } from '@shift-tracker/types';
import { payrollPolicyService } from '../services/payrollPolicyService';

/**
 * Composed hook (frontend TDD §4.2) — resolves/writes `PayrollAdjustmentPolicy`
 * at company or restaurant scope. No raw `constate` context: this is a
 * single-record, low-churn resource with no WS event to react to (policy
 * changes are always the result of this hook's own `save`), matching
 * `RestaurantContext`'s documented "no WS, low-churn" exception.
 */
export function usePayrollPolicy(scope: 'COMPANY' | 'RESTAURANT', companyId: string, restaurantId: string | null) {
  const [policy, setPolicy] = useState<PayrollPolicyResponseDto | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const result =
        scope === 'COMPANY'
          ? await payrollPolicyService.getCompanyPolicy(companyId)
          : await payrollPolicyService.getRestaurantPolicy(restaurantId as string);
      setPolicy(result);
    } finally {
      setIsLoading(false);
    }
  }, [scope, companyId, restaurantId]);

  useEffect(() => {
    if (scope === 'RESTAURANT' && !restaurantId) return;
    refetch();
  }, [refetch, scope, restaurantId]);

  const save = useCallback(
    async (body: UpsertPayrollPolicyRequestDto) => {
      if (scope === 'COMPANY') {
        await payrollPolicyService.putCompanyPolicy(companyId, body);
      } else {
        await payrollPolicyService.putRestaurantPolicy(restaurantId as string, body);
      }
      await refetch();
    },
    [scope, companyId, restaurantId, refetch],
  );

  return { policy, isLoading, save, refetch };
}
```

- [ ] **Step 4: Run tests, commit**

Run: `pnpm --filter web-admin test -- usePayrollPolicy`
Expected: PASS (4 tests)

```bash
git add apps/web-admin/src/hooks/usePayrollPolicy.ts apps/web-admin/src/hooks/usePayrollPolicy.test.tsx
git commit -m "feat(web-admin): add usePayrollPolicy composed hook"
```

---

### Task 20: `PayrollPolicyForm` pure component

**Files:**
- Create: `apps/web-admin/src/components/PayrollPolicyForm/payrollPolicyFormSchema.ts`
- Create: `apps/web-admin/src/components/PayrollPolicyForm/PayrollPolicyForm.tsx`
- Create: `apps/web-admin/src/components/PayrollPolicyForm/PayrollPolicyForm.styles.ts`
- Create: `apps/web-admin/src/components/PayrollPolicyForm/PayrollPolicyForm.test.tsx`
- Create: `apps/web-admin/src/components/PayrollPolicyForm/index.ts`

**Interfaces:**
- Consumes: `Dropdown`, `TextField`, `Button`, `useFormValidationState` from `@shift-tracker/ui`.
- Produces:
```typescript
export type PayrollPolicyFormValues = UpsertPayrollPolicyRequestDto; // roundingIncrementMinutes, roundingDirection, gracePeriodMinutes, autoDeductBreakMinutes, autoDeductBreakThresholdMinutes?
export interface PayrollPolicyFormProps {
  initialValues?: Partial<PayrollPolicyFormValues>;
  isSubmitting: boolean;
  onSubmit: (values: PayrollPolicyFormValues) => void;
}
```
Note: the company/restaurant **scope toggle** itself is owned by the View (Task 21), per the spec §4.1 — this component only renders the policy fields.

- [ ] **Step 1: Write the failing test**

```tsx
// apps/web-admin/src/components/PayrollPolicyForm/PayrollPolicyForm.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { PayrollPolicyForm } from './PayrollPolicyForm';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const initialValues = {
  roundingIncrementMinutes: 15,
  roundingDirection: 'NEAREST' as const,
  gracePeriodMinutes: 5,
  autoDeductBreakMinutes: 30,
  autoDeductBreakThresholdMinutes: 360,
};

describe('PayrollPolicyForm', () => {
  it('renders prefilled values', () => {
    renderWithTheme(<PayrollPolicyForm initialValues={initialValues} isSubmitting={false} onSubmit={() => {}} />);
    expect(screen.getByDisplayValue('15')).toBeInTheDocument();
  });

  it('submits the entered values', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn();
    renderWithTheme(<PayrollPolicyForm initialValues={initialValues} isSubmitting={false} onSubmit={handleSubmit} />);
    await user.click(screen.getByText('Save policy'));
    expect(handleSubmit).toHaveBeenCalledWith(initialValues);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web-admin test -- PayrollPolicyForm`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/web-admin/src/components/PayrollPolicyForm/payrollPolicyFormSchema.ts
import { z } from 'zod';
import type { UpsertPayrollPolicyRequestDto } from '@shift-tracker/types';

/**
 * Written against `UpsertPayrollPolicyRequestDto`'s shape (frontend TDD §9).
 * Validation rules are maintained separately from the backend's
 * `class-validator` decorators and may drift — a known, accepted gap (TDD §10).
 */
export const payrollPolicyFormSchema = z.object({
  roundingIncrementMinutes: z.coerce.number().int().min(0, 'Must be 0 or greater'),
  roundingDirection: z.enum(['UP', 'DOWN', 'NEAREST']),
  gracePeriodMinutes: z.coerce.number().int().min(0, 'Must be 0 or greater'),
  autoDeductBreakMinutes: z.coerce.number().int().min(0, 'Must be 0 or greater'),
  autoDeductBreakThresholdMinutes: z.coerce.number().int().min(0).nullable().optional(),
}) satisfies z.ZodType<UpsertPayrollPolicyRequestDto>;

export type PayrollPolicyFormValues = z.infer<typeof payrollPolicyFormSchema>;
```

```typescript
// apps/web-admin/src/components/PayrollPolicyForm/PayrollPolicyForm.styles.ts
import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Fields = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  maxWidth: 480,
}));

export const Actions = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  justifyContent: 'flex-end',
  marginTop: theme.spacing(2),
}));
```

```tsx
// apps/web-admin/src/components/PayrollPolicyForm/PayrollPolicyForm.tsx
import { memo } from 'react';
import { Controller } from 'react-hook-form';
import { Button, Dropdown, TextField, useFormValidationState } from '@shift-tracker/ui';
import { Actions, Fields } from './PayrollPolicyForm.styles';
import { payrollPolicyFormSchema, PayrollPolicyFormValues } from './payrollPolicyFormSchema';

export interface PayrollPolicyFormProps {
  initialValues?: Partial<PayrollPolicyFormValues>;
  isSubmitting: boolean;
  onSubmit: (values: PayrollPolicyFormValues) => void;
}

const ROUNDING_DIRECTION_OPTIONS = [
  { value: 'UP', label: 'Up' },
  { value: 'DOWN', label: 'Down' },
  { value: 'NEAREST', label: 'Nearest' },
];

/**
 * Pure component (frontend TDD §3.2) — rounding/grace/auto-deduct fields.
 * The company/restaurant scope toggle is owned by the caller (View); this
 * component only ever edits the fields of one already-selected scope.
 */
export const PayrollPolicyForm = memo(function PayrollPolicyForm({
  initialValues,
  isSubmitting,
  onSubmit,
}: PayrollPolicyFormProps) {
  const { control, handleSubmit, formState } = useFormValidationState<PayrollPolicyFormValues>(
    payrollPolicyFormSchema,
    {
      values: {
        roundingIncrementMinutes: 0,
        roundingDirection: 'NEAREST',
        gracePeriodMinutes: 0,
        autoDeductBreakMinutes: 0,
        autoDeductBreakThresholdMinutes: null,
        ...initialValues,
      },
    },
  );

  const submit = handleSubmit((values) => onSubmit(values));

  return (
    <Fields>
      <Controller
        name="roundingIncrementMinutes"
        control={control}
        render={({ field }) => (
          <TextField
            label="Rounding increment (minutes)"
            value={String(field.value)}
            onChange={field.onChange}
            error={formState.errors.roundingIncrementMinutes?.message}
            disabled={isSubmitting}
          />
        )}
      />
      <Controller
        name="roundingDirection"
        control={control}
        render={({ field }) => (
          <Dropdown
            label="Rounding direction"
            value={field.value}
            onChange={(value) => field.onChange(value)}
            options={ROUNDING_DIRECTION_OPTIONS}
            error={formState.errors.roundingDirection?.message}
            disabled={isSubmitting}
          />
        )}
      />
      <Controller
        name="gracePeriodMinutes"
        control={control}
        render={({ field }) => (
          <TextField
            label="Grace period (minutes)"
            value={String(field.value)}
            onChange={field.onChange}
            error={formState.errors.gracePeriodMinutes?.message}
            disabled={isSubmitting}
          />
        )}
      />
      <Controller
        name="autoDeductBreakMinutes"
        control={control}
        render={({ field }) => (
          <TextField
            label="Auto-deduct break (minutes)"
            value={String(field.value)}
            onChange={field.onChange}
            error={formState.errors.autoDeductBreakMinutes?.message}
            disabled={isSubmitting}
          />
        )}
      />
      <Controller
        name="autoDeductBreakThresholdMinutes"
        control={control}
        render={({ field }) => (
          <TextField
            label="Auto-deduct threshold (minutes, blank = never)"
            value={field.value != null ? String(field.value) : ''}
            onChange={(value) => field.onChange(value === '' ? null : value)}
            error={formState.errors.autoDeductBreakThresholdMinutes?.message}
            disabled={isSubmitting}
          />
        )}
      />
      <Actions>
        <Button variant="contained" isLoading={isSubmitting} onClick={submit}>
          Save policy
        </Button>
      </Actions>
    </Fields>
  );
});
```

```typescript
// apps/web-admin/src/components/PayrollPolicyForm/index.ts
export { PayrollPolicyForm } from './PayrollPolicyForm';
export type { PayrollPolicyFormProps } from './PayrollPolicyForm';
export { payrollPolicyFormSchema } from './payrollPolicyFormSchema';
export type { PayrollPolicyFormValues } from './payrollPolicyFormSchema';
```

- [ ] **Step 4: Run tests, commit**

Run: `pnpm --filter web-admin test -- PayrollPolicyForm`
Expected: PASS (2 tests)

```bash
git add apps/web-admin/src/components/PayrollPolicyForm
git commit -m "feat(web-admin): add PayrollPolicyForm pure component"
```

---

### Task 21: `PayrollPolicySettingsView`

**Files:**
- Create: `apps/web-admin/src/views/PayrollPolicySettingsView/PayrollPolicySettingsView.tsx`
- Create: `apps/web-admin/src/views/PayrollPolicySettingsView/PayrollPolicySettingsView.styles.ts`
- Create: `apps/web-admin/src/views/PayrollPolicySettingsView/PayrollPolicySettingsView.test.tsx`
- Create: `apps/web-admin/src/views/PayrollPolicySettingsView/index.ts`

**Interfaces:**
- Consumes: `usePayrollPolicy` (Task 19), `useRestaurantManagement` (existing), `PayrollPolicyForm` (Task 20), `ToggleButtonGroup`/`Dropdown` from `@shift-tracker/ui`.
- Produces: `<PayrollPolicySettingsView companyId: string />`

- [ ] **Step 1: Write the failing test**

```tsx
// apps/web-admin/src/views/PayrollPolicySettingsView/PayrollPolicySettingsView.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { PayrollPolicySettingsView } from './PayrollPolicySettingsView';
import { usePayrollPolicy } from '../../hooks/usePayrollPolicy';
import { useRestaurantManagement } from '../../hooks/useRestaurantManagement';

vi.mock('../../hooks/usePayrollPolicy');
vi.mock('../../hooks/useRestaurantManagement');

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const policy = {
  id: 'policy-1',
  scope: 'COMPANY' as const,
  companyId: 'company-1',
  restaurantId: null,
  roundingIncrementMinutes: 15,
  roundingDirection: 'NEAREST' as const,
  gracePeriodMinutes: 5,
  autoDeductBreakMinutes: 30,
  autoDeductBreakThresholdMinutes: 360,
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
};

describe('PayrollPolicySettingsView', () => {
  it('defaults to Company scope and does not show a restaurant picker', () => {
    vi.mocked(usePayrollPolicy).mockReturnValue({ policy, isLoading: false, save: vi.fn(), refetch: vi.fn() } as never);
    vi.mocked(useRestaurantManagement).mockReturnValue({
      restaurantList: [{ id: 'rest-1', name: 'Main St' }],
      isLoading: false,
      createRestaurant: vi.fn(),
      updateRestaurant: vi.fn(),
      deleteRestaurant: vi.fn(),
      refetch: vi.fn(),
    } as never);

    renderWithTheme(<PayrollPolicySettingsView companyId="company-1" />);
    expect(screen.getByRole('button', { name: 'Company' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByLabelText('Restaurant')).not.toBeInTheDocument();
  });

  it('shows a restaurant picker after switching to Restaurant scope', async () => {
    const user = userEvent.setup();
    vi.mocked(usePayrollPolicy).mockReturnValue({ policy, isLoading: false, save: vi.fn(), refetch: vi.fn() } as never);
    vi.mocked(useRestaurantManagement).mockReturnValue({
      restaurantList: [{ id: 'rest-1', name: 'Main St' }],
      isLoading: false,
      createRestaurant: vi.fn(),
      updateRestaurant: vi.fn(),
      deleteRestaurant: vi.fn(),
      refetch: vi.fn(),
    } as never);

    renderWithTheme(<PayrollPolicySettingsView companyId="company-1" />);
    await user.click(screen.getByRole('button', { name: 'Restaurant' }));
    expect(screen.getByText('Restaurant')).toBeInTheDocument();
  });

  it('calls save with the form values when the form submits', async () => {
    const user = userEvent.setup();
    const handleSave = vi.fn();
    vi.mocked(usePayrollPolicy).mockReturnValue({ policy, isLoading: false, save: handleSave, refetch: vi.fn() } as never);
    vi.mocked(useRestaurantManagement).mockReturnValue({
      restaurantList: [],
      isLoading: false,
      createRestaurant: vi.fn(),
      updateRestaurant: vi.fn(),
      deleteRestaurant: vi.fn(),
      refetch: vi.fn(),
    } as never);

    renderWithTheme(<PayrollPolicySettingsView companyId="company-1" />);
    await user.click(screen.getByText('Save policy'));
    expect(handleSave).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web-admin test -- PayrollPolicySettingsView`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/web-admin/src/views/PayrollPolicySettingsView/PayrollPolicySettingsView.styles.ts
import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  padding: theme.spacing(3),
}));
```

```tsx
// apps/web-admin/src/views/PayrollPolicySettingsView/PayrollPolicySettingsView.tsx
import { useState } from 'react';
import { Typography } from '@mui/material';
import { Dropdown, ToggleButtonGroup } from '@shift-tracker/ui';
import { usePayrollPolicy } from '../../hooks/usePayrollPolicy';
import { useRestaurantManagement } from '../../hooks/useRestaurantManagement';
import { PayrollPolicyForm } from '../../components/PayrollPolicyForm';
import type { PayrollPolicyFormValues } from '../../components/PayrollPolicyForm';
import { Root } from './PayrollPolicySettingsView.styles';

export interface PayrollPolicySettingsViewProps {
  companyId: string;
}

const SCOPE_OPTIONS = [
  { value: 'COMPANY', label: 'Company' },
  { value: 'RESTAURANT', label: 'Restaurant' },
];

/**
 * Holds the scope toggle and (when Restaurant scope) the selected restaurant
 * as local UI state (frontend TDD §5) — neither is domain state. Calls
 * `usePayrollPolicy` and `useRestaurantManagement` (read-only use of the
 * latter here, resolving restaurant identity for the picker).
 */
export function PayrollPolicySettingsView({ companyId }: PayrollPolicySettingsViewProps) {
  const [scope, setScope] = useState<'COMPANY' | 'RESTAURANT'>('COMPANY');
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { restaurantList } = useRestaurantManagement();
  const { policy, save } = usePayrollPolicy(scope, companyId, selectedRestaurantId);

  const handleScopeChange = (value: string) => {
    setScope(value as 'COMPANY' | 'RESTAURANT');
    setSelectedRestaurantId(null);
  };

  const handleSubmit = async (values: PayrollPolicyFormValues) => {
    setIsSubmitting(true);
    try {
      await save(values);
    } finally {
      setIsSubmitting(false);
    }
  };

  const canEdit = scope === 'COMPANY' || Boolean(selectedRestaurantId);

  return (
    <Root>
      <Typography variant="h6">Payroll policy</Typography>
      <ToggleButtonGroup value={scope} options={SCOPE_OPTIONS} onChange={handleScopeChange} />
      {scope === 'RESTAURANT' ? (
        <Dropdown
          label="Restaurant"
          value={selectedRestaurantId ?? ''}
          onChange={(value) => setSelectedRestaurantId(value as string)}
          options={restaurantList.map((restaurant) => ({ value: restaurant.id, label: restaurant.name }))}
        />
      ) : null}
      {canEdit ? (
        <PayrollPolicyForm
          key={`${scope}-${selectedRestaurantId ?? 'company'}`}
          initialValues={policy ?? undefined}
          isSubmitting={isSubmitting}
          onSubmit={handleSubmit}
        />
      ) : null}
    </Root>
  );
}
```

```typescript
// apps/web-admin/src/views/PayrollPolicySettingsView/index.ts
export { PayrollPolicySettingsView } from './PayrollPolicySettingsView';
export type { PayrollPolicySettingsViewProps } from './PayrollPolicySettingsView';
```

- [ ] **Step 4: Run tests, commit**

Run: `pnpm --filter web-admin test -- PayrollPolicySettingsView`
Expected: PASS (3 tests)

```bash
git add apps/web-admin/src/views/PayrollPolicySettingsView
git commit -m "feat(web-admin): add PayrollPolicySettingsView"
```

---

### Task 22: `PayrollPolicySettingsPage`, route, and nav entry

**Files:**
- Create: `apps/web-admin/src/pages/PayrollPolicySettingsPage/PayrollPolicySettingsPage.tsx`
- Create: `apps/web-admin/src/pages/PayrollPolicySettingsPage/PayrollPolicySettingsPage.test.tsx`
- Create: `apps/web-admin/src/pages/PayrollPolicySettingsPage/index.ts`
- Modify: `apps/web-admin/src/App.tsx`
- Modify: `apps/web-admin/src/views/AdminShellView/AdminShellView.tsx`

**Interfaces:**
- Consumes: `PayrollPolicySettingsView` (Task 21), `useRequireRole` (existing).

- [ ] **Step 1: Write the failing test**

```tsx
// apps/web-admin/src/pages/PayrollPolicySettingsPage/PayrollPolicySettingsPage.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { PayrollPolicySettingsPage } from './PayrollPolicySettingsPage';
import { useRequireRole } from '../../hooks/useRequireRole';

vi.mock('../../hooks/useRequireRole');
vi.mock('../../views/PayrollPolicySettingsView', () => ({
  PayrollPolicySettingsView: () => <div>Payroll policy view</div>,
}));
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: true, isEmailVerified: true, memberships: [], resendVerificationEmail: vi.fn(), logout: vi.fn() }),
}));

const renderPage = (companyId = 'company-1') =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[`/companies/${companyId}/payroll-policy`]}>
        <Routes>
          <Route path="/companies/:companyId/payroll-policy" element={<PayrollPolicySettingsPage />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('PayrollPolicySettingsPage', () => {
  it('renders the view when OWNER guard allows access', () => {
    vi.mocked(useRequireRole).mockReturnValue({ isAllowed: true });
    const { getByText } = renderPage();
    expect(getByText('Payroll policy view')).toBeInTheDocument();
  });

  it('renders nothing when the guard denies access', () => {
    vi.mocked(useRequireRole).mockReturnValue({ isAllowed: false });
    const { queryByText } = renderPage();
    expect(queryByText('Payroll policy view')).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web-admin test -- PayrollPolicySettingsPage`
Expected: FAIL — module not found

- [ ] **Step 3: Write minimal implementation**

```tsx
// apps/web-admin/src/pages/PayrollPolicySettingsPage/PayrollPolicySettingsPage.tsx
import { useParams } from 'react-router';
import { AdminShellView } from '../../views/AdminShellView';
import { PayrollPolicySettingsView } from '../../views/PayrollPolicySettingsView';
import { useRequireRole } from '../../hooks/useRequireRole';

/**
 * Route: `/companies/:companyId/payroll-policy`. OWNER-only — policy changes
 * affect pay calculation company-wide (backend TDD §8's write-access rule
 * for both `CompanyPayrollPolicyController` and `RestaurantPayrollPolicyController`).
 */
export function PayrollPolicySettingsPage() {
  const { companyId } = useParams<{ companyId: string }>();
  const { isAllowed } = useRequireRole(['OWNER']);

  if (!isAllowed || !companyId) return null;

  return (
    <AdminShellView>
      <PayrollPolicySettingsView companyId={companyId} />
    </AdminShellView>
  );
}
```

```typescript
// apps/web-admin/src/pages/PayrollPolicySettingsPage/index.ts
export { PayrollPolicySettingsPage } from './PayrollPolicySettingsPage';
```

Wire the route into `apps/web-admin/src/App.tsx`:

```typescript
const PayrollPolicySettingsPage = lazy(() =>
  import('@/pages/PayrollPolicySettingsPage').then((m) => ({ default: m.PayrollPolicySettingsPage })),
);
```

```typescript
<Route path="/companies/:companyId/payroll-policy" element={<PayrollPolicySettingsPage />} />
```

Add the "Payroll Policy" nav entry to `AdminShellView.tsx`'s `navItems` (company-scoped, alongside the existing `team`/`restaurants` entries — this one *is* in scope for the nav rail since it's company-scoped like the others):

```typescript
        {
          key: 'payroll-policy',
          label: 'Payroll Policy',
          href: `/companies/${companyId}/payroll-policy`,
          isActive: location.pathname === `/companies/${companyId}/payroll-policy`,
        },
```

(Add this object into the existing `items.push(...)` call in `AdminShellView.tsx`, alongside `team` and `restaurants`.)

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter web-admin test -- PayrollPolicySettingsPage`
Expected: PASS (2 tests)

Run: `pnpm --filter web-admin test -- AdminShellView`
Expected: PASS (no regressions from the new nav item)

- [ ] **Step 5: Commit**

```bash
git add apps/web-admin/src/pages/PayrollPolicySettingsPage apps/web-admin/src/App.tsx apps/web-admin/src/views/AdminShellView/AdminShellView.tsx
git commit -m "feat(web-admin): add PayrollPolicySettingsPage, route, and nav entry"
```

---

## Final Verification

- [ ] **Step 1: Run the full test suite for both affected packages**

Run: `pnpm --filter @shift-tracker/ui test && pnpm --filter web-admin test`
Expected: PASS, no regressions in previously-passing suites (`StaffManagementView`, `AdminShellView`, etc.)

- [ ] **Step 2: Typecheck both packages**

Run: `pnpm --filter @shift-tracker/ui typecheck && pnpm --filter web-admin typecheck`
Expected: no errors (check `package.json` for the exact script name if `typecheck` doesn't exist — fall back to `tsc --noEmit` in each package)

- [ ] **Step 3: Manually smoke-test in the browser**

Run `pnpm run start-all`, then:
1. Log in, navigate to `/restaurants/:restaurantId/schedule` directly (no nav entry per Task 17's documented deviation) — confirm the calendar grid renders, clicking an empty slot opens `ShiftFormDialog`, saving creates a shift visible in the grid.
2. Click "Generate with AI", submit with at least one staff member selected — confirm the dialog closes and (once the async job completes) a toast appears and `AiDraftReviewBanner` shows the draft count; click Publish, confirm the banner disappears and the shifts appear in the grid as published.
3. Navigate to `/companies/:companyId/payroll-policy` via the new "Payroll Policy" nav entry — confirm the Company-scope form loads with real values, edit and save, confirm the save persists on reload; toggle to Restaurant scope, pick a restaurant, confirm a (possibly different) policy loads and saves independently.
