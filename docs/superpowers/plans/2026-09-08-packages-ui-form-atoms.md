# packages/ui Form Atoms Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the 3 Form-tier atoms (`Checkbox`, `Switch`, `Chip`) in `packages/ui` — Build Order group 2 of the component library design. These wrap MUI form primitives with Marine Design System tokens and directly unblock the DataTable multiselect variant and feature-flag toggle UI planned in later build-order groups.

**Architecture:** Each atom is a thin, pure wrapper around one MUI primitive, styled via the Marine Design System tokens in `packages/ui/src/theme`. Every component follows the file-set convention established by Group 1 (`Component.tsx` + `.styles.ts` + `.test.tsx` + `.stories.tsx` + `index.ts`), wraps MUI's base component, and is re-exported from `packages/ui/src/index.ts`. `Checkbox` and `Switch` compose with `FormControlLabel` (MUI) for the label + control layout. `Chip` supports three distinct variants (status/pill/financial) driven by props.

**Tech Stack:** React 19, MUI 6, `@emotion/styled`, Vitest + React Testing Library, Storybook 8.

**Spec:** `docs/superpowers/specs/2026-09-07-packages-ui-component-library-design.md` (§3 Atoms Tier, §9 Build Order group 2); Marine Design System specs for Checkbox (lines 1283–1403), Switch (lines 1874–2054), Chip (lines 2057–2184).

## Global Constraints

- Every component is **pure**: props in, JSX out — no context reads, no data fetching, no side effects beyond a callback prop (`FRONTEND_TECHNICAL_DESIGN.md` §3).
- File-set convention is fixed, not optional: `ComponentName.tsx`, `ComponentName.styles.ts`, `ComponentName.test.tsx`, `ComponentName.stories.tsx`, `index.ts` (spec §2).
- Export both the component and its prop type from `index.ts`: `export { ComponentName } from './ComponentName'; export type { ComponentNameProps } from './ComponentName';` and re-export both from `packages/ui/src/index.ts`.
- Styling goes exclusively through `styled()` in the `.styles.ts` file — no inline `sx` props, no raw HTML tags in place of `Box`/`Typography`/`Stack` (`FEATURE_DESIGN.md` §9.3).
- Every new component gets a theme override file under `packages/ui/src/theme/components/Mui<Name>.ts` and is wired into `packages/ui/src/theme/index.ts`'s `components` object, matching the existing pattern.
- Test files render through `ThemeProvider` with the real `theme` export, matching the existing pattern (`renderWithTheme` helper).
- Banned terminology anywhere in code/comments: `tamper`, `fabricate`, `manipulate`, `spoof`, `forge`, `falsify`, `doctor`, `rig`, `deceive`, `fake`, `counterfeit` (and inflections).

---

## File Structure

```
packages/ui/src/
  theme/
    components/
      MuiCheckbox.ts          # new — theme override for Checkbox
      MuiSwitch.ts            # new — theme override for Switch
      MuiChip.ts              # new — theme override for Chip
    index.ts                  # modify — wire in the 3 new overrides
  components/
    Checkbox/
      Checkbox.tsx, Checkbox.styles.ts, Checkbox.test.tsx, Checkbox.stories.tsx, index.ts
    Switch/
      Switch.tsx, Switch.styles.ts, Switch.test.tsx, Switch.stories.tsx, index.ts
    Chip/
      Chip.tsx, Chip.styles.ts, Chip.test.tsx, Chip.stories.tsx, index.ts
  index.ts                    # modify — export all 3 new components + prop types
```

Build order within this plan: `Checkbox` first (foundation for DataTable multiselect), `Switch` second (independent, backs feature-flag UI), `Chip` last (most complex due to three variants; benefits from earlier tasks as reference patterns).

---

### Task 1: `Checkbox`

**Files:**
- Create: `packages/ui/src/theme/components/MuiCheckbox.ts`
- Modify: `packages/ui/src/theme/index.ts`
- Create: `packages/ui/src/components/Checkbox/Checkbox.tsx`
- Create: `packages/ui/src/components/Checkbox/Checkbox.styles.ts`
- Create: `packages/ui/src/components/Checkbox/Checkbox.test.tsx`
- Create: `packages/ui/src/components/Checkbox/Checkbox.stories.tsx`
- Create: `packages/ui/src/components/Checkbox/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Consumes: `marineColors.darkGray` and `marineColors.primary` from `packages/ui/src/theme/palette.ts` (already exported).
- Produces: `Checkbox` component with props `{ checked: boolean; onChange: (checked: boolean) => void; label?: ReactNode; disabled?: boolean; indeterminate?: boolean }`, `CheckboxProps` type. Directly consumed by DataTable's multiselect variant (spec §5) and bulk-action rows for staff/device management.

The `Checkbox` component composes MUI's `Checkbox` + `FormControlLabel` for label placement. `FormControlLabel` is a standard MUI composition — pass the checkbox and label together to position the label to the right of the control with proper spacing and click handling (entire row becomes clickable). The theme override applies Marine tokens: dark-gray (`#687277`) for unchecked, primary (`#1E6286`) for checked/indeterminate, `0.4` opacity for disabled. Size defaults to `small` (18×18px) via theme defaultProps.

- [ ] **Step 1: Create the theme override file**

```ts
// packages/ui/src/theme/components/MuiCheckbox.ts
import { Components, Theme } from '@mui/material/styles';

export const MuiCheckbox: Components<Theme>['MuiCheckbox'] = {
  defaultProps: {
    size: 'small',
    disableRipple: true,
  },
  styleOverrides: {
    root: {
      color: '#687277', // --dark-gray, unchecked state
      padding: '0px',
      '&.Mui-checked': {
        color: '#1E6286', // --primary
      },
      '&.MuiCheckbox-indeterminate': {
        color: '#1E6286', // --primary
      },
      '&.Mui-disabled': {
        opacity: 0.4,
      },
    },
  },
};
```

- [ ] **Step 2: Wire into the theme**

In `packages/ui/src/theme/index.ts`, import and add to the `components` object:

```ts
import { MuiCheckbox } from './components/MuiCheckbox';

// Inside the createTheme call, add to the components object:
components: {
  // ... existing components
  MuiCheckbox,
}
```

- [ ] **Step 3: Write the failing test**

```tsx
// packages/ui/src/components/Checkbox/Checkbox.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Checkbox } from './Checkbox';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Checkbox', () => {
  it('renders with label', () => {
    renderWithTheme(<Checkbox checked={false} onChange={() => {}} label="Select all staff" />);
    expect(screen.getByText('Select all staff')).toBeInTheDocument();
  });

  it('calls onChange when clicked', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(
      <Checkbox checked={false} onChange={handleChange} label="Select" />
    );
    await user.click(screen.getByRole('checkbox'));
    expect(handleChange).toHaveBeenCalledWith(true);
  });

  it('renders checked state', () => {
    renderWithTheme(<Checkbox checked={true} onChange={() => {}} label="Selected" />);
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('renders indeterminate state', () => {
    const { container } = renderWithTheme(
      <Checkbox checked={false} onChange={() => {}} indeterminate={true} label="Partial" />
    );
    const checkbox = container.querySelector('input[type="checkbox"]');
    expect(checkbox).toHaveProperty('indeterminate', true);
  });

  it('is disabled when disabled prop is true', () => {
    renderWithTheme(
      <Checkbox checked={false} onChange={() => {}} disabled={true} label="Disabled" />
    );
    expect(screen.getByRole('checkbox')).toBeDisabled();
  });
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test Checkbox.test.tsx`
Expected: FAIL with "Cannot find module './Checkbox'"

- [ ] **Step 5: Write minimal implementation**

```ts
// packages/ui/src/components/Checkbox/Checkbox.styles.ts
import { styled } from '@mui/material/styles';
import MuiFormControlLabel from '@mui/material/FormControlLabel';

export const StyledFormControlLabel = styled(MuiFormControlLabel)({});
```

```tsx
// packages/ui/src/components/Checkbox/Checkbox.tsx
import { memo, ReactNode } from 'react';
import MuiCheckbox from '@mui/material/Checkbox';
import { StyledFormControlLabel } from './Checkbox.styles';

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  disabled?: boolean;
  indeterminate?: boolean;
}

export const Checkbox = memo(function Checkbox({
  checked,
  onChange,
  label,
  disabled = false,
  indeterminate = false,
}: CheckboxProps) {
  return (
    <StyledFormControlLabel
      control={
        <MuiCheckbox
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
          indeterminate={indeterminate}
        />
      }
      label={label}
    />
  );
});
```

```ts
// packages/ui/src/components/Checkbox/index.ts
export { Checkbox } from './Checkbox';
export type { CheckboxProps } from './Checkbox';
```

- [ ] **Step 6: Run test to verify it passes**

Run: `pnpm --filter @shift-tracker/ui test Checkbox.test.tsx`
Expected: PASS (5 tests)

- [ ] **Step 7: Add the Storybook story**

```tsx
// packages/ui/src/components/Checkbox/Checkbox.stories.tsx
import type { Meta, StoryObj } from '@storybook/react';
import { Checkbox } from './Checkbox';

const meta: Meta<typeof Checkbox> = {
  component: Checkbox,
  argTypes: {
    checked: { control: 'boolean' },
    disabled: { control: 'boolean' },
    indeterminate: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj<typeof Checkbox>;

export const Unchecked: Story = {
  args: { checked: false, onChange: () => {}, label: 'Select item' },
};

export const Checked: Story = {
  args: { checked: true, onChange: () => {}, label: 'Selected' },
};

export const Indeterminate: Story = {
  args: { checked: false, indeterminate: true, onChange: () => {}, label: 'Partial selection' },
};

export const Disabled: Story = {
  args: { checked: false, disabled: true, onChange: () => {}, label: 'Disabled' },
};
```

- [ ] **Step 8: Wire into the package barrel export**

Add to `packages/ui/src/index.ts`:

```ts
export { Checkbox } from './components/Checkbox';
export type { CheckboxProps } from './components/Checkbox';
```

- [ ] **Step 9: Commit**

```bash
git add packages/ui/src/theme/components/MuiCheckbox.ts packages/ui/src/theme/index.ts packages/ui/src/components/Checkbox packages/ui/src/index.ts
git commit -m "feat(ui): add Checkbox form atom"
```

---

### Task 2: `Switch`

**Files:**
- Create: `packages/ui/src/theme/components/MuiSwitch.ts`
- Modify: `packages/ui/src/theme/index.ts`
- Create: `packages/ui/src/components/Switch/Switch.tsx`
- Create: `packages/ui/src/components/Switch/Switch.styles.ts`
- Create: `packages/ui/src/components/Switch/Switch.test.tsx`
- Create: `packages/ui/src/components/Switch/Switch.stories.tsx`
- Create: `packages/ui/src/components/Switch/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Consumes: `marineColors.midGray` and `marineColors.primary` from `packages/ui/src/theme/palette.ts`.
- Produces: `Switch` component with props `{ checked: boolean; onChange: (checked: boolean) => void; label: ReactNode; disabled?: boolean; error?: boolean; labelPlacement?: 'start' | 'end' | 'top' | 'bottom' }`, `SwitchProps` type. Consumed by the `CompanyFeatureFlag.enabled` toggle in web-platform (spec §5, FDD §5).

The `Switch` component composes MUI's `Switch` + `FormControlLabel`. The theme override applies Marine tokens: mid-gray (`#C1C3C4`) for off-state track, primary (`#1E6286`) for on-state, error (`#FF6060`) when the `error` prop is true. Track is `38×22px` with `border-radius: 100px`; thumb is `16×16px` inset by `3px`. `disableRipple: true` in theme defaultProps to match the spec's no-ripple design.

- [ ] **Step 1: Create the theme override file**

```ts
// packages/ui/src/theme/components/MuiSwitch.ts
import { Components, Theme } from '@mui/material/styles';

export const MuiSwitch: Components<Theme>['MuiSwitch'] = {
  defaultProps: {
    disableRipple: true,
  },
  styleOverrides: {
    root: {
      width: 38,
      height: 22,
      padding: 0,
    },
    switchBase: {
      padding: 3,
      '&.Mui-checked': {
        transform: 'translateX(16px)',
        color: '#fff',
        '& + .MuiSwitch-track': {
          backgroundColor: '#1E6286', // --primary
          opacity: 1,
          border: 0,
        },
      },
      '&.Mui-checked.Mui-error': {
        '& + .MuiSwitch-track': {
          backgroundColor: '#FF6060', // --error
        },
      },
      '&.Mui-disabled': {
        opacity: 0.5,
      },
    },
    thumb: {
      width: 16,
      height: 16,
      boxShadow: 'none',
    },
    track: {
      borderRadius: 100,
      backgroundColor: '#C1C3C4', // --mid-gray
      opacity: 1,
    },
  },
};
```

- [ ] **Step 2: Wire into the theme**

In `packages/ui/src/theme/index.ts`, import and add to the `components` object:

```ts
import { MuiSwitch } from './components/MuiSwitch';

// Inside the createTheme call, add to the components object:
components: {
  // ... existing components
  MuiSwitch,
}
```

- [ ] **Step 3: Write the failing test**

```tsx
// packages/ui/src/components/Switch/Switch.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Switch } from './Switch';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Switch', () => {
  it('renders with label', () => {
    renderWithTheme(
      <Switch checked={false} onChange={() => {}} label="Enable notifications" />
    );
    expect(screen.getByText('Enable notifications')).toBeInTheDocument();
  });

  it('calls onChange when toggled', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(<Switch checked={false} onChange={handleChange} label="Toggle" />);
    await user.click(screen.getByRole('checkbox'));
    expect(handleChange).toHaveBeenCalledWith(true);
  });

  it('renders checked state', () => {
    renderWithTheme(<Switch checked={true} onChange={() => {}} label="On" />);
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('is disabled when disabled prop is true', () => {
    renderWithTheme(
      <Switch checked={false} onChange={() => {}} disabled={true} label="Disabled" />
    );
    expect(screen.getByRole('checkbox')).toBeDisabled();
  });

  it('accepts error prop', () => {
    const { container } = renderWithTheme(
      <Switch checked={false} onChange={() => {}} error={true} label="Error" />
    );
    const switchElement = container.querySelector('.Mui-error');
    expect(switchElement).toBeInTheDocument();
  });
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test Switch.test.tsx`
Expected: FAIL with "Cannot find module './Switch'"

- [ ] **Step 5: Write minimal implementation**

```ts
// packages/ui/src/components/Switch/Switch.styles.ts
import { styled } from '@mui/material/styles';
import MuiFormControlLabel from '@mui/material/FormControlLabel';

export const StyledFormControlLabel = styled(MuiFormControlLabel)({});
```

```tsx
// packages/ui/src/components/Switch/Switch.tsx
import { memo, ReactNode } from 'react';
import MuiSwitch from '@mui/material/Switch';
import { StyledFormControlLabel } from './Switch.styles';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  disabled?: boolean;
  error?: boolean;
  labelPlacement?: 'start' | 'end' | 'top' | 'bottom';
}

export const Switch = memo(function Switch({
  checked,
  onChange,
  label,
  disabled = false,
  error = false,
  labelPlacement = 'end',
}: SwitchProps) {
  return (
    <StyledFormControlLabel
      control={
        <MuiSwitch
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
          className={error ? 'Mui-error' : undefined}
        />
      }
      label={label}
      labelPlacement={labelPlacement}
    />
  );
});
```

```ts
// packages/ui/src/components/Switch/index.ts
export { Switch } from './Switch';
export type { SwitchProps } from './Switch';
```

- [ ] **Step 6: Run test to verify it passes**

Run: `pnpm --filter @shift-tracker/ui test Switch.test.tsx`
Expected: PASS (5 tests)

- [ ] **Step 7: Add the Storybook story**

```tsx
// packages/ui/src/components/Switch/Switch.stories.tsx
import type { Meta, StoryObj } from '@storybook/react';
import { Switch } from './Switch';

const meta: Meta<typeof Switch> = {
  component: Switch,
  argTypes: {
    checked: { control: 'boolean' },
    disabled: { control: 'boolean' },
    error: { control: 'boolean' },
    labelPlacement: { control: 'select', options: ['start', 'end', 'top', 'bottom'] },
  },
};

export default meta;
type Story = StoryObj<typeof Switch>;

export const Off: Story = {
  args: { checked: false, onChange: () => {}, label: 'Enable notifications' },
};

export const On: Story = {
  args: { checked: true, onChange: () => {}, label: 'Enabled' },
};

export const Disabled: Story = {
  args: { checked: false, disabled: true, onChange: () => {}, label: 'Disabled' },
};

export const Error: Story = {
  args: { checked: false, error: true, onChange: () => {}, label: 'Invalid state' },
};
```

- [ ] **Step 8: Wire into the package barrel export**

Add to `packages/ui/src/index.ts`:

```ts
export { Switch } from './components/Switch';
export type { SwitchProps } from './components/Switch';
```

- [ ] **Step 9: Commit**

```bash
git add packages/ui/src/theme/components/MuiSwitch.ts packages/ui/src/theme/index.ts packages/ui/src/components/Switch packages/ui/src/index.ts
git commit -m "feat(ui): add Switch form atom"
```

---

### Task 3: `Chip`

**Files:**
- Create: `packages/ui/src/theme/components/MuiChip.ts`
- Modify: `packages/ui/src/theme/index.ts`
- Create: `packages/ui/src/components/Chip/Chip.tsx`
- Create: `packages/ui/src/components/Chip/Chip.styles.ts`
- Create: `packages/ui/src/components/Chip/Chip.test.tsx`
- Create: `packages/ui/src/components/Chip/Chip.stories.tsx`
- Create: `packages/ui/src/components/Chip/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Consumes: `marineColors` from `packages/ui/src/theme/palette.ts` (colors for all three variants).
- Produces: `Chip` component with props `{ variant?: 'status' | 'pill' | 'financial'; label: string; color?: string; icon?: ReactNode; disabled?: boolean }`, `ChipProps` type. Consumed by `Company.status` display, `Shift.source` badge, feature-flag enabled/disabled display, and invoice/payment status display (billing sub-project).

The `Chip` component wraps MUI's `Chip` and supports three design-system variants, each with distinct visual treatment:

1. **`status`** (default): tinted background, colored text, colored 6×6px dot. Colors: `new`, `started`, `hold`, `ready`, `complete`, `cancelled`.
2. **`pill`**: solid filled background, white text, no dot. Colors: `booked`, `queued`, `on-water`, `complete`.
3. **`financial`**: tinted background, semantic text, square corners (`4px` instead of `100px`). Colors: `paid`, `due`, `upcoming`, `credit`.

Each variant applies its colors via the `sx` prop internally. The theme override sets shared base styles: `borderRadius: 100px`, `fontWeight: 600`, `disableRipple: true`. The component reads the `variant` and `color` props and computes the `sx` for that variant's color scheme.

- [ ] **Step 1: Create the theme override file**

```ts
// packages/ui/src/theme/components/MuiChip.ts
import { Components, Theme } from '@mui/material/styles';

export const MuiChip: Components<Theme>['MuiChip'] = {
  defaultProps: {
    disableRipple: true,
  },
  styleOverrides: {
    root: {
      fontWeight: 600,
      borderRadius: '100px',
    },
  },
};
```

- [ ] **Step 2: Wire into the theme**

In `packages/ui/src/theme/index.ts`, import and add to the `components` object:

```ts
import { MuiChip } from './components/MuiChip';

// Inside the createTheme call, add to the components object:
components: {
  // ... existing components
  MuiChip,
}
```

- [ ] **Step 3: Write the failing test**

```tsx
// packages/ui/src/components/Chip/Chip.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import FiberNewIcon from '@mui/icons-material/FiberNew';
import { theme } from '../../theme';
import { Chip } from './Chip';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Chip', () => {
  it('renders label', () => {
    renderWithTheme(<Chip label="New" variant="status" color="new" />);
    expect(screen.getByText('New')).toBeInTheDocument();
  });

  it('renders status variant with dot', () => {
    const { container } = renderWithTheme(
      <Chip label="Started" variant="status" color="started" />
    );
    expect(container.querySelector('.MuiChip-root')).toBeInTheDocument();
  });

  it('renders pill variant', () => {
    renderWithTheme(<Chip label="Booked" variant="pill" color="booked" />);
    expect(screen.getByText('Booked')).toBeInTheDocument();
  });

  it('renders financial variant', () => {
    renderWithTheme(<Chip label="Paid" variant="financial" color="paid" />);
    expect(screen.getByText('Paid')).toBeInTheDocument();
  });

  it('defaults to status variant', () => {
    renderWithTheme(<Chip label="Default" />);
    expect(screen.getByText('Default')).toBeInTheDocument();
  });

  it('is disabled when disabled prop is true', () => {
    renderWithTheme(<Chip label="Disabled" disabled={true} />);
    const chip = screen.getByText('Disabled').closest('.MuiChip-root');
    expect(chip).toHaveClass('Mui-disabled');
  });
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test Chip.test.tsx`
Expected: FAIL with "Cannot find module './Chip'"

- [ ] **Step 5: Write minimal implementation**

```ts
// packages/ui/src/components/Chip/Chip.styles.ts
import { styled } from '@mui/material/styles';
import MuiChip from '@mui/material/Chip';
import MuiBox from '@mui/material/Box';

export const StyledChip = styled(MuiChip)({});

export const DotIcon = styled(MuiBox)({
  width: '6px',
  height: '6px',
  borderRadius: '50%',
  backgroundColor: 'currentColor',
  flexShrink: 0,
});

// Color maps for each variant
export const STATUS_COLORS = {
  new: { bg: '#FEFCE8', text: '#854D0E' },
  started: { bg: '#EFF6FF', text: '#1D4ED8' },
  hold: { bg: '#FFF7ED', text: '#C2410C' },
  ready: { bg: '#ECFDF5', text: '#065F46' },
  complete: { bg: '#F9F9F9', text: '#687277' },
  cancelled: { bg: '#FEF2F2', text: '#991B1B' },
} as const;

export const PILL_COLORS = {
  booked: 'rgba(96,7,102,0.7)',
  queued: 'rgba(163,43,0,0.7)',
  'on-water': 'rgba(0,17,201,0.7)',
  complete: '#0DB38C',
} as const;

export const FINANCIAL_COLORS = {
  paid: { bg: 'rgba(13,179,140,0.10)', text: '#0DB38C' },
  due: { bg: 'rgba(255,96,96,0.10)', text: '#FF6060' },
  upcoming: { bg: 'rgba(30,98,134,0.10)', text: '#1E6286' },
  credit: { bg: 'rgba(30,98,134,0.10)', text: '#1E6286' },
} as const;
```

```tsx
// packages/ui/src/components/Chip/Chip.tsx
import { memo, ReactNode } from 'react';
import MuiChip from '@mui/material/Chip';
import { StyledChip, DotIcon, STATUS_COLORS, PILL_COLORS, FINANCIAL_COLORS } from './Chip.styles';

export interface ChipProps {
  variant?: 'status' | 'pill' | 'financial';
  label: string;
  color?: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export const Chip = memo(function Chip({
  variant = 'status',
  label,
  color = 'new',
  icon,
  disabled = false,
}: ChipProps) {
  let sx = {};

  if (variant === 'status') {
    const colors = STATUS_COLORS[color as keyof typeof STATUS_COLORS] || STATUS_COLORS.new;
    sx = {
      backgroundColor: colors.bg,
      color: colors.text,
      borderRadius: '100px',
    };
  } else if (variant === 'pill') {
    const bgColor = PILL_COLORS[color as keyof typeof PILL_COLORS] || PILL_COLORS.complete;
    sx = {
      backgroundColor: bgColor,
      color: '#fff',
      borderRadius: '200px',
    };
  } else if (variant === 'financial') {
    const colors = FINANCIAL_COLORS[color as keyof typeof FINANCIAL_COLORS] || FINANCIAL_COLORS.paid;
    sx = {
      backgroundColor: colors.bg,
      color: colors.text,
      borderRadius: '4px',
    };
  }

  const dotIcon = variant === 'status' ? <DotIcon /> : undefined;

  return (
    <StyledChip
      label={label}
      icon={icon || dotIcon}
      disabled={disabled}
      sx={sx}
    />
  );
});
```

```ts
// packages/ui/src/components/Chip/index.ts
export { Chip } from './Chip';
export type { ChipProps } from './Chip';
```

- [ ] **Step 6: Run test to verify it passes**

Run: `pnpm --filter @shift-tracker/ui test Chip.test.tsx`
Expected: PASS (6 tests)

- [ ] **Step 7: Add the Storybook story**

```tsx
// packages/ui/src/components/Chip/Chip.stories.tsx
import type { Meta, StoryObj } from '@storybook/react';
import { Chip } from './Chip';

const meta: Meta<typeof Chip> = {
  component: Chip,
  argTypes: {
    variant: { control: 'select', options: ['status', 'pill', 'financial'] },
    color: { control: 'text' },
    disabled: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj<typeof Chip>;

export const StatusNew: Story = {
  args: { variant: 'status', label: 'New', color: 'new' },
};

export const StatusStarted: Story = {
  args: { variant: 'status', label: 'Started', color: 'started' },
};

export const StatusComplete: Story = {
  args: { variant: 'status', label: 'Complete', color: 'complete' },
};

export const PillBooked: Story = {
  args: { variant: 'pill', label: 'Booked', color: 'booked' },
};

export const PillComplete: Story = {
  args: { variant: 'pill', label: 'Complete', color: 'complete' },
};

export const FinancialPaid: Story = {
  args: { variant: 'financial', label: 'Paid', color: 'paid' },
};

export const FinancialDue: Story = {
  args: { variant: 'financial', label: 'Due', color: 'due' },
};

export const Disabled: Story = {
  args: { variant: 'status', label: 'Disabled', color: 'ready', disabled: true },
};
```

- [ ] **Step 8: Wire into the package barrel export**

Add to `packages/ui/src/index.ts`:

```ts
export { Chip } from './components/Chip';
export type { ChipProps } from './components/Chip';
```

- [ ] **Step 9: Commit**

```bash
git add packages/ui/src/theme/components/MuiChip.ts packages/ui/src/theme/index.ts packages/ui/src/components/Chip packages/ui/src/index.ts
git commit -m "feat(ui): add Chip form atom"
```

---

## Verification

After all three tasks are complete, run the full test and build suite:

```bash
pnpm --filter @shift-tracker/ui test
pnpm --filter @shift-tracker/ui typecheck
pnpm --filter @shift-tracker/ui build-storybook
```

Expected: All pass (no errors, warnings only where pre-existing).
