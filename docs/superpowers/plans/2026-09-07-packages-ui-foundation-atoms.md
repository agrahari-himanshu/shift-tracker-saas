# packages/ui Foundation Atoms Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the 7 Foundation-tier atoms (`Box`, `Divider`, `Label`, `Link`, `Loader`, `IconButton`, `Tooltip`) in `packages/ui` — Build Order group 1 of the component library design. These have no dependencies on each other or on any other planned component, and every later group (forms, cards, modals, etc.) composes from them.

**Architecture:** Each atom is a thin, pure wrapper around one MUI primitive, styled via the Marine Design System tokens already centralized in `packages/ui/src/theme`. Every component follows the existing file-set convention (`Component.tsx` + `.styles.ts` + `.test.tsx` + `.stories.tsx` + `index.ts`), matches the pattern already established by `packages/ui/src/components/Button`, and is re-exported from `packages/ui/src/index.ts`.

**Tech Stack:** React 19, MUI 6, `@emotion/styled`, Vitest + React Testing Library, Storybook 8.

**Spec:** `docs/superpowers/specs/2026-09-07-packages-ui-component-library-design.md` (§3 Atoms Tier, §9 Build Order group 1)

## Global Constraints

- Every component is **pure**: props in, JSX out — no context reads, no data fetching, no side effects beyond a callback prop (`FRONTEND_TECHNICAL_DESIGN.md` §3).
- File-set convention is fixed, not optional: `ComponentName.tsx`, `ComponentName.styles.ts`, `ComponentName.test.tsx`, `ComponentName.stories.tsx`, `index.ts` (spec §2).
- Export both the component and its prop type from `index.ts`: `export { ComponentName } from './ComponentName'; export type { ComponentNameProps } from './ComponentName';` and re-export both from `packages/ui/src/index.ts`.
- Styling goes exclusively through `styled()` in the `.styles.ts` file — no inline `sx` props, no raw HTML tags in place of `Box`/`Typography`/`Stack` (`FEATURE_DESIGN.md` §9.3).
- Every new component gets a theme override file under `packages/ui/src/theme/components/Mui<Name>.ts` and is wired into `packages/ui/src/theme/index.ts`'s `components` object, matching the existing `MuiButton`/`MuiCheckbox`/`MuiOutlinedInput` pattern.
- Test files render through `ThemeProvider` with the real `theme` export, matching the existing `Button.test.tsx` pattern (`renderWithTheme` helper).
- Banned terminology anywhere in code/comments: `tamper`, `fabricate`, `manipulate`, `spoof`, `forge`, `falsify`, `doctor`, `rig`, `deceive`, `fake`, `counterfeit` (and inflections).

---

## File Structure

```
packages/ui/src/
  theme/
    components/
      MuiTooltip.ts          # new — theme override for Tooltip
      MuiIconButton.ts        # new — theme override for IconButton
      MuiDivider.ts            # new — theme override for Divider
    index.ts                    # modify — wire in the 3 new overrides
  components/
    Box/
      Box.tsx, Box.styles.ts, Box.test.tsx, Box.stories.tsx, index.ts
    Divider/
      Divider.tsx, Divider.styles.ts, Divider.test.tsx, Divider.stories.tsx, index.ts
    Label/
      Label.tsx, Label.styles.ts, Label.test.tsx, Label.stories.tsx, index.ts
    Link/
      Link.tsx, Link.styles.ts, Link.test.tsx, Link.stories.tsx, index.ts
    Loader/
      Loader.tsx, Loader.styles.ts, Loader.test.tsx, Loader.stories.tsx, index.ts
    IconButton/
      IconButton.tsx, IconButton.styles.ts, IconButton.test.tsx, IconButton.stories.tsx, index.ts
    Tooltip/
      Tooltip.tsx, Tooltip.styles.ts, Tooltip.test.tsx, Tooltip.stories.tsx, index.ts
  index.ts                       # modify — export all 7 new components + prop types
```

Build order within this plan: `Box` and `Divider` first (zero-dependency layout primitives), then `Label`/`Link`/`Loader` (independent leaf atoms), then `IconButton`, then `Tooltip` last since the design spec's disabled-button handling is easiest to test once `IconButton` exists as a realistic trigger element.

---

### Task 1: `Box`

**Files:**
- Create: `packages/ui/src/components/Box/Box.tsx`
- Create: `packages/ui/src/components/Box/Box.styles.ts`
- Create: `packages/ui/src/components/Box/Box.test.tsx`
- Create: `packages/ui/src/components/Box/Box.stories.tsx`
- Create: `packages/ui/src/components/Box/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Consumes: nothing (leaf component).
- Produces: `Box` component, `BoxProps` type (`export interface BoxProps extends MuiBoxProps {}`). Later tasks/components (`Card`, `ContentCard`, etc.) import `Box` from `@shift-tracker/ui` as their layout primitive.

`Box` is a themed re-export of MUI's `Box` — no new visual spec, just ensures every layout usage across the three apps goes through one package-owned import rather than `@mui/material/Box` directly (so a future token change only touches one place).

- [ ] **Step 1: Write the failing test**

```tsx
// packages/ui/src/components/Box/Box.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Box } from './Box';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Box', () => {
  it('renders children', () => {
    renderWithTheme(<Box>Hello</Box>);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('applies padding prop', () => {
    renderWithTheme(<Box data-testid="box" padding={2} />);
    const box = screen.getByTestId('box');
    expect(box).toHaveStyle({ padding: '16px' });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test Box.test.tsx`
Expected: FAIL with "Cannot find module './Box'"

- [ ] **Step 3: Write minimal implementation**

```ts
// packages/ui/src/components/Box/Box.styles.ts
import { styled } from '@mui/material/styles';
import MuiBox from '@mui/material/Box';

export const StyledBox = styled(MuiBox)({});
```

```tsx
// packages/ui/src/components/Box/Box.tsx
import { memo } from 'react';
import { BoxProps as MuiBoxProps } from '@mui/material/Box';
import { StyledBox } from './Box.styles';

export interface BoxProps extends MuiBoxProps {}

export const Box = memo(function Box(props: BoxProps) {
  return <StyledBox {...props} />;
});
```

```ts
// packages/ui/src/components/Box/index.ts
export { Box } from './Box';
export type { BoxProps } from './Box';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @shift-tracker/ui test Box.test.tsx`
Expected: PASS (2 tests)

- [ ] **Step 5: Add the Storybook story**

```tsx
// packages/ui/src/components/Box/Box.stories.tsx
import type { Meta, StoryObj } from '@storybook/react';
import { Box } from './Box';

const meta: Meta<typeof Box> = {
  component: Box,
};

export default meta;
type Story = StoryObj<typeof Box>;

export const Default: Story = {
  args: {
    padding: 2,
    children: 'Box content',
  },
};
```

- [ ] **Step 6: Wire into the package barrel export**

Add to `packages/ui/src/index.ts` (after the existing `AppShell` export block):

```ts
export { Box } from './components/Box';
export type { BoxProps } from './components/Box';
```

- [ ] **Step 7: Commit**

```bash
git add packages/ui/src/components/Box packages/ui/src/index.ts
git commit -m "feat(ui): add Box foundation atom"
```

---

### Task 2: `Divider`

**Files:**
- Create: `packages/ui/src/theme/components/MuiDivider.ts`
- Modify: `packages/ui/src/theme/index.ts`
- Create: `packages/ui/src/components/Divider/Divider.tsx`
- Create: `packages/ui/src/components/Divider/Divider.styles.ts`
- Create: `packages/ui/src/components/Divider/Divider.test.tsx`
- Create: `packages/ui/src/components/Divider/Divider.stories.tsx`
- Create: `packages/ui/src/components/Divider/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Consumes: `marineColors.midGray` from `packages/ui/src/theme/palette.ts` (already exported).
- Produces: `Divider` component, `DividerProps` type. Consumed by the `Card`/`ContentCard` organisms in a later build-order group (spec §5) to separate a card's header from its body.

No dedicated Marine Design System visual spec exists for `Divider` — use the existing `palette.divider` token (`marineColors.midGray`, `#C1C3C4`), which the theme's base `palette` object already assigns to MUI's built-in `divider` token, so no new override value needs inventing.

- [ ] **Step 1: Write the failing test**

```tsx
// packages/ui/src/components/Divider/Divider.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Divider } from './Divider';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Divider', () => {
  it('renders a separator role', () => {
    renderWithTheme(<Divider />);
    expect(screen.getByRole('separator')).toBeInTheDocument();
  });

  it('renders vertical orientation when specified', () => {
    renderWithTheme(<Divider orientation="vertical" data-testid="divider" />);
    expect(screen.getByTestId('divider')).toHaveClass('MuiDivider-vertical');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test Divider.test.tsx`
Expected: FAIL with "Cannot find module './Divider'"

- [ ] **Step 3: Write minimal implementation**

```ts
// packages/ui/src/theme/components/MuiDivider.ts
import { Components, Theme } from '@mui/material/styles';

export const MuiDivider: Components<Theme>['MuiDivider'] = {
  styleOverrides: {
    root: {
      borderColor: '#C1C3C4', // marineColors.midGray
    },
  },
};
```

```ts
// packages/ui/src/components/Divider/Divider.styles.ts
import { styled } from '@mui/material/styles';
import MuiDivider from '@mui/material/Divider';

export const StyledDivider = styled(MuiDivider)({});
```

```tsx
// packages/ui/src/components/Divider/Divider.tsx
import { memo } from 'react';
import { DividerProps as MuiDividerProps } from '@mui/material/Divider';
import { StyledDivider } from './Divider.styles';

export interface DividerProps extends MuiDividerProps {}

export const Divider = memo(function Divider(props: DividerProps) {
  return <StyledDivider {...props} />;
});
```

```ts
// packages/ui/src/components/Divider/index.ts
export { Divider } from './Divider';
export type { DividerProps } from './Divider';
```

Modify `packages/ui/src/theme/index.ts`:

```ts
import { MuiDivider } from './components/MuiDivider';
// ...in the createTheme components object, add:
    MuiDivider,
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @shift-tracker/ui test Divider.test.tsx`
Expected: PASS (2 tests)

- [ ] **Step 5: Add the Storybook story**

```tsx
// packages/ui/src/components/Divider/Divider.stories.tsx
import type { Meta, StoryObj } from '@storybook/react';
import { Divider } from './Divider';

const meta: Meta<typeof Divider> = {
  component: Divider,
  argTypes: {
    orientation: { control: 'select', options: ['horizontal', 'vertical'] },
  },
};

export default meta;
type Story = StoryObj<typeof Divider>;

export const Horizontal: Story = { args: { orientation: 'horizontal' } };
export const Vertical: Story = { args: { orientation: 'vertical' } };
```

- [ ] **Step 6: Wire into the package barrel export**

Add to `packages/ui/src/index.ts`:

```ts
export { Divider } from './components/Divider';
export type { DividerProps } from './components/Divider';
```

- [ ] **Step 7: Commit**

```bash
git add packages/ui/src/theme packages/ui/src/components/Divider packages/ui/src/index.ts
git commit -m "feat(ui): add Divider foundation atom"
```

---

### Task 3: `Label`

**Files:**
- Create: `packages/ui/src/components/Label/Label.tsx`
- Create: `packages/ui/src/components/Label/Label.styles.ts`
- Create: `packages/ui/src/components/Label/Label.test.tsx`
- Create: `packages/ui/src/components/Label/Label.stories.tsx`
- Create: `packages/ui/src/components/Label/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Consumes: `marineColors.darkGray`/`marineColors.black` from `packages/ui/src/theme/palette.ts`.
- Produces: `Label` component (`{ children: ReactNode; htmlFor?: string; required?: boolean }`), `LabelProps` type. Consumed by the later `InputWithLabel` molecule (spec §4) as the field-label element.

Corresponds to the Marine Design System's `ExternalLabel` (Atoms/Input usage pattern) — a standalone text label for a form field, separate from the input itself. Required fields render a trailing asterisk in the error color so it's visually distinct without relying on color alone (screen readers get it via `aria-required` passed through to the paired input, not from this label).

- [ ] **Step 1: Write the failing test**

```tsx
// packages/ui/src/components/Label/Label.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Label } from './Label';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Label', () => {
  it('renders label text', () => {
    renderWithTheme(<Label>Staff name</Label>);
    expect(screen.getByText('Staff name')).toBeInTheDocument();
  });

  it('associates with a field via htmlFor', () => {
    renderWithTheme(<Label htmlFor="staff-name">Staff name</Label>);
    expect(screen.getByText('Staff name')).toHaveAttribute('for', 'staff-name');
  });

  it('shows a required marker when required is true', () => {
    renderWithTheme(<Label required>Staff name</Label>);
    expect(screen.getByText('*')).toBeInTheDocument();
  });

  it('does not show a required marker by default', () => {
    renderWithTheme(<Label>Staff name</Label>);
    expect(screen.queryByText('*')).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test Label.test.tsx`
Expected: FAIL with "Cannot find module './Label'"

- [ ] **Step 3: Write minimal implementation**

```ts
// packages/ui/src/components/Label/Label.styles.ts
import { styled } from '@mui/material/styles';
import MuiFormLabel from '@mui/material/FormLabel';

export const StyledLabel = styled(MuiFormLabel)(({ theme }) => ({
  fontSize: '13px',
  fontWeight: 500,
  color: theme.palette.text.secondary,
  '&.Mui-focused': {
    color: theme.palette.text.secondary,
  },
}));

export const RequiredMarker = styled('span')(({ theme }) => ({
  color: theme.palette.error.main,
  marginLeft: '2px',
}));
```

```tsx
// packages/ui/src/components/Label/Label.tsx
import { ReactNode, memo } from 'react';
import { StyledLabel, RequiredMarker } from './Label.styles';

export interface LabelProps {
  children: ReactNode;
  htmlFor?: string;
  required?: boolean;
}

export const Label = memo(function Label({ children, htmlFor, required = false }: LabelProps) {
  return (
    <StyledLabel htmlFor={htmlFor}>
      {children}
      {required ? <RequiredMarker>*</RequiredMarker> : null}
    </StyledLabel>
  );
});
```

```ts
// packages/ui/src/components/Label/index.ts
export { Label } from './Label';
export type { LabelProps } from './Label';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @shift-tracker/ui test Label.test.tsx`
Expected: PASS (4 tests)

- [ ] **Step 5: Add the Storybook story**

```tsx
// packages/ui/src/components/Label/Label.stories.tsx
import type { Meta, StoryObj } from '@storybook/react';
import { Label } from './Label';

const meta: Meta<typeof Label> = {
  component: Label,
  argTypes: { required: { control: 'boolean' } },
};

export default meta;
type Story = StoryObj<typeof Label>;

export const Default: Story = { args: { children: 'Staff name' } };
export const Required: Story = { args: { children: 'Staff name', required: true } };
```

- [ ] **Step 6: Wire into the package barrel export**

Add to `packages/ui/src/index.ts`:

```ts
export { Label } from './components/Label';
export type { LabelProps } from './components/Label';
```

- [ ] **Step 7: Commit**

```bash
git add packages/ui/src/components/Label packages/ui/src/index.ts
git commit -m "feat(ui): add Label foundation atom"
```

---

### Task 4: `Link`

**Files:**
- Create: `packages/ui/src/components/Link/Link.tsx`
- Create: `packages/ui/src/components/Link/Link.styles.ts`
- Create: `packages/ui/src/components/Link/Link.test.tsx`
- Create: `packages/ui/src/components/Link/Link.stories.tsx`
- Create: `packages/ui/src/components/Link/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Consumes: `marineColors.primary`/`marineColors.primaryHover` from `packages/ui/src/theme/palette.ts`.
- Produces: `Link` component wrapping MUI's `Link` (`href`, `onClick`, `children` — the full `MuiLinkProps` surface), `LinkProps` type. No other task in this plan depends on it, but it's a foundation atom every app-level "forgot password" / "back to login" style link uses instead of raw `@mui/material/Link` or an `<a>` tag.

Not in the Marine Design System doc as its own section — built as a generic atom applying the Marine primary-color token for consistent underline/hover color across all three apps, per the spec's explicit call-out (§3).

- [ ] **Step 1: Write the failing test**

```tsx
// packages/ui/src/components/Link/Link.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Link } from './Link';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Link', () => {
  it('renders with href', () => {
    renderWithTheme(<Link href="/login">Back to login</Link>);
    expect(screen.getByRole('link', { name: 'Back to login' })).toHaveAttribute('href', '/login');
  });

  it('calls onClick handler when clicked', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    renderWithTheme(<Link href="#" onClick={handleClick}>Click me</Link>);
    await user.click(screen.getByRole('link'));
    expect(handleClick).toHaveBeenCalledOnce();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test Link.test.tsx`
Expected: FAIL with "Cannot find module './Link'"

- [ ] **Step 3: Write minimal implementation**

```ts
// packages/ui/src/components/Link/Link.styles.ts
import { styled } from '@mui/material/styles';
import MuiLink from '@mui/material/Link';

export const StyledLink = styled(MuiLink)(({ theme }) => ({
  color: theme.palette.primary.main,
  textDecorationColor: theme.palette.primary.main,
  cursor: 'pointer',
  '&:hover': {
    color: theme.palette.primary.dark,
  },
}));
```

```tsx
// packages/ui/src/components/Link/Link.tsx
import { memo } from 'react';
import { LinkProps as MuiLinkProps } from '@mui/material/Link';
import { StyledLink } from './Link.styles';

export interface LinkProps extends MuiLinkProps {}

export const Link = memo(function Link(props: LinkProps) {
  return <StyledLink underline="hover" {...props} />;
});
```

```ts
// packages/ui/src/components/Link/index.ts
export { Link } from './Link';
export type { LinkProps } from './Link';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @shift-tracker/ui test Link.test.tsx`
Expected: PASS (2 tests)

- [ ] **Step 5: Add the Storybook story**

```tsx
// packages/ui/src/components/Link/Link.stories.tsx
import type { Meta, StoryObj } from '@storybook/react';
import { Link } from './Link';

const meta: Meta<typeof Link> = {
  component: Link,
};

export default meta;
type Story = StoryObj<typeof Link>;

export const Default: Story = { args: { href: '#', children: 'Back to login' } };
```

- [ ] **Step 6: Wire into the package barrel export**

Add to `packages/ui/src/index.ts`:

```ts
export { Link } from './components/Link';
export type { LinkProps } from './components/Link';
```

- [ ] **Step 7: Commit**

```bash
git add packages/ui/src/components/Link packages/ui/src/index.ts
git commit -m "feat(ui): add Link foundation atom"
```

---

### Task 5: `Loader`

**Files:**
- Create: `packages/ui/src/components/Loader/Loader.tsx`
- Create: `packages/ui/src/components/Loader/Loader.styles.ts`
- Create: `packages/ui/src/components/Loader/Loader.test.tsx`
- Create: `packages/ui/src/components/Loader/Loader.stories.tsx`
- Create: `packages/ui/src/components/Loader/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Consumes: `marineColors.primary` from `packages/ui/src/theme/palette.ts`.
- Produces: `Loader` component (`{ size?: 'small' | 'medium' | 'large'; label?: string }`), `LoaderProps` type. Consumed by later async-state UI (e.g. `DataTable`'s loading state, `EmptyState`'s companion loading treatment) in later build-order groups.

Wraps MUI's `CircularProgress`. `size` maps to concrete pixel values (`small` = 16px, matching `Button`'s existing inline spinner; `medium` = 24px; `large` = 40px) rather than exposing a raw numeric `size` prop, so every loading spinner across the app picks from the same three sizes instead of ad hoc values.

- [ ] **Step 1: Write the failing test**

```tsx
// packages/ui/src/components/Loader/Loader.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Loader } from './Loader';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Loader', () => {
  it('renders a progressbar role', () => {
    renderWithTheme(<Loader />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('renders an accessible label when provided', () => {
    renderWithTheme(<Loader label="Loading staff list" />);
    expect(screen.getByText('Loading staff list')).toBeInTheDocument();
  });

  it('defaults to medium size (24px)', () => {
    renderWithTheme(<Loader />);
    const spinner = screen.getByRole('progressbar');
    expect(spinner).toHaveStyle({ width: '24px', height: '24px' });
  });

  it('renders small size (16px) when specified', () => {
    renderWithTheme(<Loader size="small" />);
    const spinner = screen.getByRole('progressbar');
    expect(spinner).toHaveStyle({ width: '16px', height: '16px' });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test Loader.test.tsx`
Expected: FAIL with "Cannot find module './Loader'"

- [ ] **Step 3: Write minimal implementation**

```ts
// packages/ui/src/components/Loader/Loader.styles.ts
import { styled } from '@mui/material/styles';
import MuiCircularProgress from '@mui/material/CircularProgress';
import MuiStack from '@mui/material/Stack';

export const LoaderRoot = styled(MuiStack)({
  alignItems: 'center',
  gap: '8px',
});

export const StyledCircularProgress = styled(MuiCircularProgress)(({ theme }) => ({
  color: theme.palette.primary.main,
}));

export const LOADER_SIZE_PX = {
  small: 16,
  medium: 24,
  large: 40,
} as const;
```

```tsx
// packages/ui/src/components/Loader/Loader.tsx
import { memo } from 'react';
import Typography from '@mui/material/Typography';
import { LoaderRoot, StyledCircularProgress, LOADER_SIZE_PX } from './Loader.styles';

export interface LoaderProps {
  size?: 'small' | 'medium' | 'large';
  label?: string;
}

export const Loader = memo(function Loader({ size = 'medium', label }: LoaderProps) {
  return (
    <LoaderRoot direction="row">
      <StyledCircularProgress size={LOADER_SIZE_PX[size]} />
      {label ? <Typography variant="body2">{label}</Typography> : null}
    </LoaderRoot>
  );
});
```

```ts
// packages/ui/src/components/Loader/index.ts
export { Loader } from './Loader';
export type { LoaderProps } from './Loader';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @shift-tracker/ui test Loader.test.tsx`
Expected: PASS (4 tests)

- [ ] **Step 5: Add the Storybook story**

```tsx
// packages/ui/src/components/Loader/Loader.stories.tsx
import type { Meta, StoryObj } from '@storybook/react';
import { Loader } from './Loader';

const meta: Meta<typeof Loader> = {
  component: Loader,
  argTypes: {
    size: { control: 'select', options: ['small', 'medium', 'large'] },
  },
};

export default meta;
type Story = StoryObj<typeof Loader>;

export const Default: Story = { args: {} };
export const WithLabel: Story = { args: { label: 'Loading staff list' } };
export const Large: Story = { args: { size: 'large' } };
```

- [ ] **Step 6: Wire into the package barrel export**

Add to `packages/ui/src/index.ts`:

```ts
export { Loader } from './components/Loader';
export type { LoaderProps } from './components/Loader';
```

- [ ] **Step 7: Commit**

```bash
git add packages/ui/src/components/Loader packages/ui/src/index.ts
git commit -m "feat(ui): add Loader foundation atom"
```

---

### Task 6: `IconButton`

**Files:**
- Create: `packages/ui/src/theme/components/MuiIconButton.ts`
- Modify: `packages/ui/src/theme/index.ts`
- Create: `packages/ui/src/components/IconButton/IconButton.tsx`
- Create: `packages/ui/src/components/IconButton/IconButton.styles.ts`
- Create: `packages/ui/src/components/IconButton/IconButton.test.tsx`
- Create: `packages/ui/src/components/IconButton/IconButton.stories.tsx`
- Create: `packages/ui/src/components/IconButton/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Consumes: `marineColors.darkGray`/`marineColors.primary` from `packages/ui/src/theme/palette.ts`.
- Produces: `IconButton` component (`MuiIconButtonProps & { 'aria-label': string }` — `aria-label` made required, not optional, since an icon-only button with no accessible name is a defect), `IconButtonProps` type. Directly required by Task 7 (`Tooltip`)'s story/test fixture, and by the later `ContentCard` kebab-menu organism and `Menu` molecule (spec §4/§5).

- [ ] **Step 1: Write the failing test**

```tsx
// packages/ui/src/components/IconButton/IconButton.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import { theme } from '../../theme';
import { IconButton } from './IconButton';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('IconButton', () => {
  it('renders with an accessible name from aria-label', () => {
    renderWithTheme(
      <IconButton aria-label="Close dialog">
        <CloseIcon />
      </IconButton>
    );
    expect(screen.getByRole('button', { name: 'Close dialog' })).toBeInTheDocument();
  });

  it('calls onClick handler when clicked', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    renderWithTheme(
      <IconButton aria-label="Close dialog" onClick={handleClick}>
        <CloseIcon />
      </IconButton>
    );
    await user.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledOnce();
  });

  it('is disabled when disabled prop is true', () => {
    renderWithTheme(
      <IconButton aria-label="Close dialog" disabled>
        <CloseIcon />
      </IconButton>
    );
    expect(screen.getByRole('button')).toBeDisabled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test IconButton.test.tsx`
Expected: FAIL with "Cannot find module './IconButton'"

- [ ] **Step 3: Write minimal implementation**

```ts
// packages/ui/src/theme/components/MuiIconButton.ts
import { Components, Theme } from '@mui/material/styles';

export const MuiIconButton: Components<Theme>['MuiIconButton'] = {
  styleOverrides: {
    root: {
      color: '#687277', // marineColors.darkGray
      '&:hover': {
        backgroundColor: '#EAF8FF', // marineColors.primaryTint
        color: '#1E6286', // marineColors.primary
      },
    },
  },
};
```

```ts
// packages/ui/src/components/IconButton/IconButton.styles.ts
import { styled } from '@mui/material/styles';
import MuiIconButton from '@mui/material/IconButton';

export const StyledIconButton = styled(MuiIconButton)({});
```

```tsx
// packages/ui/src/components/IconButton/IconButton.tsx
import { memo } from 'react';
import { IconButtonProps as MuiIconButtonProps } from '@mui/material/IconButton';
import { StyledIconButton } from './IconButton.styles';

export interface IconButtonProps extends Omit<MuiIconButtonProps, 'aria-label'> {
  'aria-label': string;
}

export const IconButton = memo(function IconButton(props: IconButtonProps) {
  return <StyledIconButton {...props} />;
});
```

```ts
// packages/ui/src/components/IconButton/index.ts
export { IconButton } from './IconButton';
export type { IconButtonProps } from './IconButton';
```

Modify `packages/ui/src/theme/index.ts`:

```ts
import { MuiIconButton } from './components/MuiIconButton';
// ...in the createTheme components object, add:
    MuiIconButton,
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @shift-tracker/ui test IconButton.test.tsx`
Expected: PASS (3 tests)

- [ ] **Step 5: Add the Storybook story**

```tsx
// packages/ui/src/components/IconButton/IconButton.stories.tsx
import type { Meta, StoryObj } from '@storybook/react';
import CloseIcon from '@mui/icons-material/Close';
import { IconButton } from './IconButton';

const meta: Meta<typeof IconButton> = {
  component: IconButton,
};

export default meta;
type Story = StoryObj<typeof IconButton>;

export const Default: Story = {
  args: { 'aria-label': 'Close dialog', children: <CloseIcon /> },
};

export const Disabled: Story = {
  args: { 'aria-label': 'Close dialog', children: <CloseIcon />, disabled: true },
};
```

- [ ] **Step 6: Wire into the package barrel export**

Add to `packages/ui/src/index.ts`:

```ts
export { IconButton } from './components/IconButton';
export type { IconButtonProps } from './components/IconButton';
```

- [ ] **Step 7: Commit**

```bash
git add packages/ui/src/theme packages/ui/src/components/IconButton packages/ui/src/index.ts
git commit -m "feat(ui): add IconButton foundation atom"
```

---

### Task 7: `Tooltip`

**Files:**
- Create: `packages/ui/src/theme/components/MuiTooltip.ts`
- Modify: `packages/ui/src/theme/index.ts`
- Create: `packages/ui/src/components/Tooltip/Tooltip.tsx`
- Create: `packages/ui/src/components/Tooltip/Tooltip.styles.ts`
- Create: `packages/ui/src/components/Tooltip/Tooltip.test.tsx`
- Create: `packages/ui/src/components/Tooltip/Tooltip.stories.tsx`
- Create: `packages/ui/src/components/Tooltip/index.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Consumes: `Button` (existing component, `packages/ui/src/components/Button`) as the test/story fixture's trigger element.
- Produces: `Tooltip` component (`{ title: ReactNode; children: ReactElement; placement?: 'top' | 'bottom' | 'left' | 'right'; trigger?: 'hover' | 'click'; disabled?: boolean }`), `TooltipProps` type. Directly required by the app-specific `TimeLogRow` component (`web-admin`, out of this plan's scope) for its `adjustmentPolicySnapshot` tooltip (spec §3, FRONTEND_TECHNICAL_DESIGN §3.2).

Implements the Marine Design System's Tooltip spec exactly (`marine-design-system.md` §Tooltip): `85%`-opacity black background, white 12px/500 text, 4px radius, 6px/10px padding, 220px max width, arrow enabled, `top` placement default. The `disabled` prop auto-wraps `children` in a `<span>` so a disabled trigger element (which doesn't fire mouse events) still shows the tooltip on hover — this is the one behavior in the design spec that needs its own test, not just a visual-spec match.

- [ ] **Step 1: Write the failing test**

```tsx
// packages/ui/src/components/Tooltip/Tooltip.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Tooltip } from './Tooltip';
import { Button } from '../Button';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Tooltip', () => {
  it('shows the tooltip content on hover', async () => {
    const user = userEvent.setup();
    renderWithTheme(
      <Tooltip title="Rounded to nearest 15 minutes">
        <Button>Hours</Button>
      </Tooltip>
    );
    await user.hover(screen.getByRole('button', { name: 'Hours' }));
    await waitFor(() => {
      expect(screen.getByText('Rounded to nearest 15 minutes')).toBeInTheDocument();
    });
  });

  it('wraps a disabled child in a span so hover still works', async () => {
    const user = userEvent.setup();
    renderWithTheme(
      <Tooltip title="Feature not available on your plan" disabled>
        <Button disabled>Upgrade required</Button>
      </Tooltip>
    );
    const wrapper = screen.getByText('Upgrade required').closest('span');
    expect(wrapper).toBeInTheDocument();
    await user.hover(wrapper as HTMLElement);
    await waitFor(() => {
      expect(screen.getByText('Feature not available on your plan')).toBeInTheDocument();
    });
  });

  it('opens on click when trigger is click', async () => {
    const user = userEvent.setup();
    renderWithTheme(
      <Tooltip title="Correction reason required" trigger="click">
        <Button>Info</Button>
      </Tooltip>
    );
    expect(screen.queryByText('Correction reason required')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Info' }));
    await waitFor(() => {
      expect(screen.getByText('Correction reason required')).toBeInTheDocument();
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @shift-tracker/ui test Tooltip.test.tsx`
Expected: FAIL with "Cannot find module './Tooltip'"

- [ ] **Step 3: Write minimal implementation**

```ts
// packages/ui/src/theme/components/MuiTooltip.ts
import { Components, Theme } from '@mui/material/styles';

export const MuiTooltip: Components<Theme>['MuiTooltip'] = {
  defaultProps: {
    arrow: true,
    placement: 'top',
  },
  styleOverrides: {
    tooltip: {
      backgroundColor: 'rgba(35,35,35,0.85)',
      color: '#fff',
      fontSize: '12px',
      fontWeight: 500,
      borderRadius: '4px',
      padding: '6px 10px',
      maxWidth: 220,
    },
    arrow: {
      color: 'rgba(35,35,35,0.85)',
    },
  },
};
```

```ts
// packages/ui/src/components/Tooltip/Tooltip.styles.ts
import { styled } from '@mui/material/styles';
import MuiTooltip from '@mui/material/Tooltip';

export const StyledTooltip = styled(MuiTooltip)({});
```

```tsx
// packages/ui/src/components/Tooltip/Tooltip.tsx
import { ReactElement, ReactNode, memo, useState } from 'react';
import { StyledTooltip } from './Tooltip.styles';

export interface TooltipProps {
  title: ReactNode;
  children: ReactElement;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  trigger?: 'hover' | 'click';
  disabled?: boolean;
}

export const Tooltip = memo(function Tooltip({
  title,
  children,
  placement = 'top',
  trigger = 'hover',
  disabled = false,
}: TooltipProps) {
  const [clickOpen, setClickOpen] = useState(false);

  const wrappedChildren = disabled ? <span>{children}</span> : children;

  if (trigger === 'click') {
    return (
      <StyledTooltip
        title={title}
        placement={placement}
        open={clickOpen}
        onClose={() => setClickOpen(false)}
        disableHoverListener
        disableFocusListener
        disableTouchListener
      >
        <span onClick={() => setClickOpen((open) => !open)}>{wrappedChildren}</span>
      </StyledTooltip>
    );
  }

  return (
    <StyledTooltip title={title} placement={placement}>
      {wrappedChildren}
    </StyledTooltip>
  );
});
```

```ts
// packages/ui/src/components/Tooltip/index.ts
export { Tooltip } from './Tooltip';
export type { TooltipProps } from './Tooltip';
```

Modify `packages/ui/src/theme/index.ts`:

```ts
import { MuiTooltip } from './components/MuiTooltip';
// ...in the createTheme components object, add:
    MuiTooltip,
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @shift-tracker/ui test Tooltip.test.tsx`
Expected: PASS (3 tests)

- [ ] **Step 5: Add the Storybook story**

```tsx
// packages/ui/src/components/Tooltip/Tooltip.stories.tsx
import type { Meta, StoryObj } from '@storybook/react';
import { Tooltip } from './Tooltip';
import { Button } from '../Button';

const meta: Meta<typeof Tooltip> = {
  component: Tooltip,
  argTypes: {
    placement: { control: 'select', options: ['top', 'bottom', 'left', 'right'] },
    trigger: { control: 'select', options: ['hover', 'click'] },
  },
};

export default meta;
type Story = StoryObj<typeof Tooltip>;

export const Hover: Story = {
  args: { title: 'Rounded to nearest 15 minutes', children: <Button>Hours</Button> },
};

export const Click: Story = {
  args: { title: 'Correction reason required', trigger: 'click', children: <Button>Info</Button> },
};

export const OnDisabledButton: Story = {
  args: {
    title: 'Feature not available on your plan',
    disabled: true,
    children: <Button disabled>Upgrade required</Button>,
  },
};
```

- [ ] **Step 6: Wire into the package barrel export**

Add to `packages/ui/src/index.ts`:

```ts
export { Tooltip } from './components/Tooltip';
export type { TooltipProps } from './components/Tooltip';
```

- [ ] **Step 7: Commit**

```bash
git add packages/ui/src/theme packages/ui/src/components/Tooltip packages/ui/src/index.ts
git commit -m "feat(ui): add Tooltip foundation atom"
```

---

### Task 8: Full package verification

**Files:** none created/modified — this task only runs checks across everything Tasks 1-7 touched.

**Interfaces:**
- Consumes: all 7 components from Tasks 1-7.
- Produces: nothing — this is the plan's exit gate.

- [ ] **Step 1: Run the full test suite for the package**

Run: `pnpm --filter @shift-tracker/ui test`
Expected: PASS — all existing tests (`Button`, `AppShell`, `TextField`, `ConfirmDialog`, `StatusBadge`, `DataTable`, hooks) plus the 7 new components' tests (20 new tests total) pass with no regressions.

- [ ] **Step 2: Run the typecheck**

Run: `pnpm --filter @shift-tracker/ui typecheck`
Expected: PASS — no TypeScript errors, confirming every new export's types are sound and `packages/ui/src/index.ts` compiles.

- [ ] **Step 3: Build Storybook to confirm every new story renders**

Run: `pnpm --filter @shift-tracker/ui build-storybook`
Expected: PASS — build succeeds with no errors, confirming all 7 new `.stories.tsx` files are valid.

- [ ] **Step 4: Commit (only if any fixes were needed in prior steps)**

```bash
git add packages/ui
git commit -m "fix(ui): resolve verification issues in foundation atoms"
```

If Steps 1-3 all passed with no changes needed, skip this commit — there's nothing new to commit.

---

## Spec Coverage Check

Every component in spec §3 marked as build-order group 1 (`Box`, `Divider`, `Label`, `Link`, `Loader`, `IconButton`, `Tooltip`) has a task above. Group 2 onward (`Checkbox`, `Switch`, `Chip`, form molecules, etc.) is intentionally out of scope for this plan — per the spec's own build-order sequencing (§9), each group becomes its own plan when work on it starts, matching this project's existing phased-roadmap convention (`CLAUDE.md`).
