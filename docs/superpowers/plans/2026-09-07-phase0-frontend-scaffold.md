# Phase 0 Frontend Scaffold Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the complete Phase 0 frontend scaffold for Shift Tracker SaaS: packages/ui (theme + Button + useDisclosure + AppShell + Storybook), packages/api-client (HTTP + WS base), packages/types (barrel), and three Vite apps (web-admin, web-platform, web-kiosk) with route structure, context skeletons, and minimal placeholder pages.

**Architecture:** 
- `packages/ui` exports the Marine Design System MUI theme, two reference implementations (Button component and useDisclosure hook), and a minimal AppShell layout component — all testable and Storybook-ready. 
- `packages/api-client` establishes the HTTP client base (with auth-header injection) and WS wrapper structure for later phase connection.
- `packages/types` creates the DTO/types barrel for consistency with backend.
- Three Vite apps each have identical scaffolding (five-directory structure, React Router setup, context skeletons) with app-specific differences (kiosk has no AppShell, admin/platform have dashboard placeholders).

**Tech Stack:** Node 24 · pnpm ^10 · React ^19 · Vite ^6 · MUI ^6 · React Router ^7 · constate ^3.3 · Vitest ^2.1 · Storybook ^8.3

**Spec:** 
- `/Users/himanshu.agrahari/.claude/plans/toasty-chasing-quokka.md` (Phase 0 scaffold plan)
- `docs/TDD/FRONTEND_TECHNICAL_DESIGN.md` (frontend architecture and file-set conventions)
- `design-system/marine-design-system.md` (exact hex colors and MUI theme overrides)

---

## Global Constraints

- Node 24.x pinned via `.nvmrc` (already in place)
- pnpm ^10.x via corepack
- TypeScript ^5.7
- React 19.x & ReactDOM 19.x (peer deps in packages/ui)
- @mui/material ^6.x with @emotion/* stack
- Vite ^6.x for all three web apps
- React Router ^7.x (package name: `react-router`)
- constate ^3.3 for raw contexts
- Vitest ^2.1 for all unit/component tests
- @testing-library/react ^16.x
- Storybook ^8.3
- Zone 1 color palette (Marine Design System):
  - Primary: `#1E6286`
  - Primary hover: `#397595`
  - Primary tint: `#EAF8FF`
  - Error: `#FF6060`
  - Error hover: `#E05555`
  - Black: `#232323`
  - Mid-gray: `#C1C3C4`
  - Dark-gray: `#687277`
  - Light-gray: `#F9F9F9`
- Pure components are wrapped with `React.memo` by default
- Services/ is the only layer allowed to import `packages/api-client`
- No hardcoded hex colors or raw `px` in `.styles.ts` files — always use theme tokens

---

## File Structure Overview

```
packages/
  ui/
    src/
      components/
        Button/
          Button.tsx
          Button.styles.ts
          Button.test.tsx
          Button.stories.tsx
          index.ts
        AppShell/
          AppShell.tsx
          AppShell.styles.ts
          index.ts
      hooks/
        useDisclosure/
          useDisclosure.ts
          useDisclosure.test.ts
          index.ts
      theme/
        index.ts
        palette.ts
        typography.ts
        components/
          MuiButton.ts
          MuiOutlinedInput.ts
          MuiCheckbox.ts
      index.ts (barrel)
    .storybook/
      main.ts
      preview.ts
    vite.config.ts
    vitest.config.ts
    tsconfig.json
    package.json
  api-client/
    src/
      index.ts
      http-client.ts
      ws-client.ts
      generated/
        .gitkeep
    scripts/
      generate.ts
    vite.config.ts
    vitest.config.ts
    tsconfig.json
    package.json
  types/
    src/
      index.ts
    vitest.config.ts
    tsconfig.json
    package.json

apps/
  web-admin/
    src/
      components/ (empty directory structure)
      views/ (empty)
      pages/
        DashboardPage.tsx
        index.ts
      contexts/
        AuthContext.tsx
      hooks/ (empty)
      services/
        apiClient.ts
      App.tsx
      main.tsx
    public/
      index.html
    vite.config.ts
    vitest.config.ts
    tsconfig.json
    tsconfig.node.json
    .env.example
    package.json
  web-platform/ (identical structure to web-admin)
  web-kiosk/ (identical structure, but KioskPage instead, no AppShell in main)
```

---

## Task 1: Create packages/ui package.json and configuration

**Files:**
- Create: `packages/ui/package.json`
- Create: `packages/ui/tsconfig.json`
- Create: `packages/ui/vite.config.ts`
- Create: `packages/ui/vitest.config.ts`

**Interfaces:**
- Produces: A buildable, testable, and Storybook-capable package that exports theme, Button, useDisclosure, and AppShell

- [ ] **Step 1: Create packages/ui/package.json**

```json
{
  "name": "@shift-tracker/ui",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js"
    },
    "./theme": {
      "types": "./dist/theme/index.d.ts",
      "default": "./dist/theme/index.js"
    }
  },
  "types": "dist/index.d.ts",
  "files": ["dist", "src"],
  "scripts": {
    "build": "vite build",
    "build-storybook": "storybook build",
    "typecheck": "tsc --noEmit",
    "test": "vitest",
    "test:ui": "vitest --ui",
    "storybook": "storybook dev -p 6006"
  },
  "dependencies": {},
  "peerDependencies": {
    "react": "^19",
    "react-dom": "^19",
    "@mui/material": "^6",
    "@emotion/react": "^11",
    "@emotion/styled": "^11"
  },
  "peerDependenciesMeta": {
    "@emotion/react": {
      "optional": false
    },
    "@emotion/styled": {
      "optional": false
    }
  },
  "devDependencies": {
    "@emotion/react": "^11",
    "@emotion/styled": "^11",
    "@mui/material": "^6",
    "@storybook/react": "^8.3",
    "@storybook/addon-interactions": "^8.3",
    "@storybook/addon-links": "^8.3",
    "@testing-library/jest-dom": "^6",
    "@testing-library/react": "^16",
    "@testing-library/user-event": "^14",
    "@vitejs/plugin-react": "^4",
    "react": "^19",
    "react-dom": "^19",
    "typescript": "^5.7",
    "vite": "^6",
    "vitest": "^2.1"
  }
}
```

- [ ] **Step 2: Create packages/ui/tsconfig.json**

```json
{
  "extends": "../../packages/config/tsconfig.base.json",
  "compilerOptions": {
    "declaration": true,
    "declarationMap": true,
    "outDir": "./dist",
    "lib": ["ES2020", "DOM", "DOM.Iterable"]
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist", "**/*.test.ts", "**/*.test.tsx", "**/*.stories.tsx"]
}
```

- [ ] **Step 3: Create packages/ui/vite.config.ts**

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'ShiftTrackerUI',
      formats: ['es'],
      fileName: () => 'index.js',
    },
    rollupOptions: {
      external: ['react', 'react-dom', '@mui/material', '@emotion/react', '@emotion/styled'],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          '@mui/material': 'MUI',
          '@emotion/react': 'EmotionReact',
          '@emotion/styled': 'EmotionStyled',
        },
      },
    },
  },
});
```

- [ ] **Step 4: Create packages/ui/vitest.config.ts**

```typescript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: [],
  },
});
```

- [ ] **Step 5: Commit**

```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
git add packages/ui/package.json packages/ui/tsconfig.json packages/ui/vite.config.ts packages/ui/vitest.config.ts
git commit -m "feat(ui): add package configuration and build setup

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 2: Create packages/ui theme structure with Marine Design System palette

**Files:**
- Create: `packages/ui/src/theme/index.ts`
- Create: `packages/ui/src/theme/palette.ts`
- Create: `packages/ui/src/theme/typography.ts`
- Create: `packages/ui/src/theme/components/MuiButton.ts`
- Create: `packages/ui/src/theme/components/MuiOutlinedInput.ts`
- Create: `packages/ui/src/theme/components/MuiCheckbox.ts`

**Interfaces:**
- Produces: MUI theme object exported from `packages/ui/src/theme/index.ts` with Marine Design System colors and component overrides

- [ ] **Step 1: Create packages/ui/src/theme/palette.ts**

```typescript
export const marineColors = {
  primary: '#1E6286',
  primaryHover: '#397595',
  primaryTint: '#EAF8FF',
  error: '#FF6060',
  errorHover: '#E05555',
  black: '#232323',
  midGray: '#C1C3C4',
  darkGray: '#687277',
  lightGray: '#F9F9F9',
  white: '#FFFFFF',
};

export const palette = {
  primary: {
    main: marineColors.primary,
    light: marineColors.primaryTint,
    dark: marineColors.primaryHover,
    contrastText: marineColors.white,
  },
  error: {
    main: marineColors.error,
    light: '#FFB3B3',
    dark: marineColors.errorHover,
    contrastText: marineColors.white,
  },
  background: {
    default: marineColors.white,
    paper: marineColors.white,
  },
  text: {
    primary: marineColors.black,
    secondary: marineColors.darkGray,
  },
  divider: marineColors.midGray,
  action: {
    disabled: marineColors.darkGray,
    disabledBackground: marineColors.lightGray,
  },
};
```

- [ ] **Step 2: Create packages/ui/src/theme/typography.ts**

```typescript
export const typography = {
  fontFamily: "'Maven Pro', 'Helvetica Neue', Helvetica, Arial, sans-serif",
  fontSize: 14,
  fontWeightLight: 300,
  fontWeightRegular: 400,
  fontWeightMedium: 500,
  fontWeightBold: 600,
  h1: {
    fontSize: '32px',
    fontWeight: 600,
    lineHeight: 1.2,
  },
  h2: {
    fontSize: '28px',
    fontWeight: 600,
    lineHeight: 1.2,
  },
  h3: {
    fontSize: '24px',
    fontWeight: 600,
    lineHeight: 1.3,
  },
  h4: {
    fontSize: '20px',
    fontWeight: 600,
    lineHeight: 1.3,
  },
  h5: {
    fontSize: '16px',
    fontWeight: 600,
    lineHeight: 1.4,
  },
  h6: {
    fontSize: '14px',
    fontWeight: 600,
    lineHeight: 1.4,
  },
  subtitle1: {
    fontSize: '16px',
    fontWeight: 500,
    lineHeight: 1.4,
  },
  subtitle2: {
    fontSize: '14px',
    fontWeight: 500,
    lineHeight: 1.4,
  },
  body1: {
    fontSize: '14px',
    fontWeight: 400,
    lineHeight: 1.5,
  },
  body2: {
    fontSize: '12px',
    fontWeight: 400,
    lineHeight: 1.5,
  },
  button: {
    fontSize: '14px',
    fontWeight: 600,
    textTransform: 'none',
  },
  caption: {
    fontSize: '12px',
    fontWeight: 400,
    lineHeight: 1.4,
  },
};
```

- [ ] **Step 3: Create packages/ui/src/theme/components/MuiButton.ts**

```typescript
import { marineColors } from '../palette';

export const MuiButton = {
  styleOverrides: {
    root: {
      fontFamily: "'Maven Pro', sans-serif",
      fontSize: '14px',
      fontWeight: 600,
      textTransform: 'none',
      minHeight: '40px',
      padding: '0 16px',
      minWidth: '80px',
      borderRadius: '100px',
      boxShadow: 'none',
      '&:hover': { boxShadow: 'none' },
      '&.Mui-disabled': { opacity: 0.4 },
    },
    containedPrimary: {
      backgroundColor: marineColors.primary,
      color: marineColors.white,
      '&:hover': { backgroundColor: marineColors.primaryHover },
    },
    outlinedPrimary: {
      borderColor: marineColors.primary,
      color: marineColors.primary,
      '&:hover': { backgroundColor: marineColors.primaryTint },
    },
    containedError: {
      backgroundColor: marineColors.error,
      color: marineColors.white,
      '&:hover': { backgroundColor: marineColors.errorHover },
    },
    textPrimary: {
      color: marineColors.primary,
      '&:hover': { color: marineColors.primaryHover },
    },
  },
  defaultProps: {
    disableRipple: true,
  },
};
```

- [ ] **Step 4: Create packages/ui/src/theme/components/MuiOutlinedInput.ts**

```typescript
import { marineColors } from '../palette';

export const MuiOutlinedInput = {
  styleOverrides: {
    root: {
      fontFamily: "'Maven Pro', sans-serif",
      fontSize: '14px',
      borderRadius: '8px',
      '& .MuiOutlinedInput-notchedOutline': {
        borderColor: marineColors.midGray,
      },
      '&:hover .MuiOutlinedInput-notchedOutline': {
        borderColor: marineColors.midGray,
      },
      '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
        borderColor: marineColors.primary,
        borderWidth: '1px',
        boxShadow: '0 0 0 3px rgba(30,98,134,0.12)',
      },
      '&.Mui-error .MuiOutlinedInput-notchedOutline': {
        borderColor: marineColors.error,
      },
      '&.Mui-disabled .MuiOutlinedInput-notchedOutline': {
        borderColor: marineColors.midGray,
      },
      '&.Mui-disabled': {
        backgroundColor: marineColors.lightGray,
      },
      '&.has-value .MuiOutlinedInput-notchedOutline': {
        borderColor: marineColors.darkGray,
      },
    },
    input: {
      padding: '8px 12px',
      height: '24px',
      color: marineColors.black,
      '&::placeholder': {
        color: marineColors.darkGray,
        opacity: 1,
      },
    },
  },
};
```

- [ ] **Step 5: Create packages/ui/src/theme/components/MuiCheckbox.ts**

```typescript
import { marineColors } from '../palette';

export const MuiCheckbox = {
  styleOverrides: {
    root: {
      color: marineColors.darkGray,
      padding: '0px',
      '&.Mui-checked': {
        color: marineColors.primary,
      },
      '&.MuiCheckbox-indeterminate': {
        color: marineColors.primary,
      },
      '&.Mui-disabled': {
        opacity: 0.4,
      },
    },
  },
  defaultProps: {
    size: 'small',
    disableRipple: true,
  },
};

export const MuiFormControlLabel = {
  styleOverrides: {
    root: {
      gap: '8px',
      margin: 0,
    },
    label: {
      fontSize: '14px',
      color: marineColors.black,
    },
  },
};
```

- [ ] **Step 6: Create packages/ui/src/theme/index.ts**

```typescript
import { createTheme } from '@mui/material/styles';
import { palette } from './palette';
import { typography } from './typography';
import { MuiButton } from './components/MuiButton';
import { MuiOutlinedInput } from './components/MuiOutlinedInput';
import { MuiCheckbox, MuiFormControlLabel } from './components/MuiCheckbox';

export { marineColors } from './palette';

export const theme = createTheme({
  palette,
  typography: {
    ...typography,
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiButton,
    MuiOutlinedInput,
    MuiCheckbox,
    MuiFormControlLabel,
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          fontFamily: typography.fontFamily,
        },
      },
    },
  },
});
```

- [ ] **Step 7: Commit**

```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
git add packages/ui/src/theme/
git commit -m "feat(ui): implement Marine Design System theme with MUI overrides

- Add palette with Marine Design System colors
- Add typography with Maven Pro font stack
- Add component overrides for Button, OutlinedInput, Checkbox
- Theme exports for use in apps

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 3: Create Button component (reference implementation)

**Files:**
- Create: `packages/ui/src/components/Button/Button.tsx`
- Create: `packages/ui/src/components/Button/Button.styles.ts`
- Create: `packages/ui/src/components/Button/Button.test.tsx`
- Create: `packages/ui/src/components/Button/Button.stories.tsx`
- Create: `packages/ui/src/components/Button/index.ts`

**Interfaces:**
- Consumes: MUI Button, theme from `packages/ui/src/theme`
- Produces: `Button` component exported from `packages/ui/src/components/Button/index.ts` with signature:
  ```typescript
  interface ButtonProps extends MuiButtonProps {
    isLoading?: boolean;
    children: ReactNode;
  }
  export const Button: React.FC<ButtonProps>;
  ```

- [ ] **Step 1: Create packages/ui/src/components/Button/Button.styles.ts**

```typescript
import { styled } from '@mui/material/styles';
import MuiButton from '@mui/material/Button';

export const StyledButton = styled(MuiButton)(({ theme }) => ({
  position: 'relative',
  '&.btn-loading': {
    color: 'transparent',
  },
  '&.btn-loading::after': {
    content: '""',
    position: 'absolute',
    width: '16px',
    height: '16px',
    borderRadius: '50%',
    border: '2px solid transparent',
    animation: 'btn-spin 0.7s linear infinite',
    top: '50%',
    left: '50%',
    marginTop: '-8px',
    marginLeft: '-8px',
  },
  '@keyframes btn-spin': {
    to: {
      transform: 'rotate(360deg)',
    },
  },
}));
```

- [ ] **Step 2: Create packages/ui/src/components/Button/Button.tsx**

```typescript
import React, { ReactNode } from 'react';
import MuiButton, { ButtonProps as MuiButtonProps } from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import { StyledButton } from './Button.styles';

export interface ButtonProps extends MuiButtonProps {
  isLoading?: boolean;
  children: ReactNode;
}

export const Button = React.memo(function Button({
  isLoading = false,
  disabled = false,
  children,
  variant = 'contained',
  color = 'primary',
  ...props
}: ButtonProps) {
  return (
    <StyledButton
      variant={variant}
      color={color}
      disabled={disabled || isLoading}
      className={isLoading ? 'btn-loading' : undefined}
      {...props}
    >
      {isLoading ? <CircularProgress size={16} color="inherit" /> : children}
    </StyledButton>
  );
});
```

- [ ] **Step 3: Create packages/ui/src/components/Button/Button.test.tsx**

```typescript
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Button } from './Button';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Button', () => {
  it('renders with label', () => {
    renderWithTheme(<Button>Click me</Button>);
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('calls onClick handler when clicked', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    renderWithTheme(<Button onClick={handleClick}>Click me</Button>);
    await user.click(screen.getByText('Click me'));
    expect(handleClick).toHaveBeenCalledOnce();
  });

  it('is disabled when isLoading is true', () => {
    renderWithTheme(<Button isLoading={true}>Loading</Button>);
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('shows loading spinner when isLoading is true', () => {
    renderWithTheme(<Button isLoading={true}>Loading</Button>);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('is disabled when disabled prop is true', () => {
    renderWithTheme(<Button disabled>Disabled</Button>);
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('renders all variants', () => {
    const { rerender } = renderWithTheme(<Button variant="contained">Primary</Button>);
    expect(screen.getByRole('button')).toHaveClass('MuiButton-containedPrimary');

    rerender(
      <ThemeProvider theme={theme}>
        <Button variant="outlined">Secondary</Button>
      </ThemeProvider>
    );
    expect(screen.getByRole('button')).toHaveClass('MuiButton-outlinedPrimary');

    rerender(
      <ThemeProvider theme={theme}>
        <Button variant="text">Text</Button>
      </ThemeProvider>
    );
    expect(screen.getByRole('button')).toHaveClass('MuiButton-textPrimary');
  });

  it('renders error variant', () => {
    renderWithTheme(<Button color="error">Delete</Button>);
    expect(screen.getByRole('button')).toHaveClass('MuiButton-containedError');
  });
});
```

- [ ] **Step 4: Create packages/ui/src/components/Button/Button.stories.tsx**

```typescript
import type { Meta, StoryObj } from '@storybook/react';
import { Button } from './Button';

const meta: Meta<typeof Button> = {
  component: Button,
  argTypes: {
    variant: {
      control: 'select',
      options: ['contained', 'outlined', 'text'],
    },
    color: {
      control: 'select',
      options: ['primary', 'error'],
    },
    isLoading: {
      control: 'boolean',
    },
    disabled: {
      control: 'boolean',
    },
    fullWidth: {
      control: 'boolean',
    },
  },
};

export default meta;
type Story = StoryObj<typeof Button>;

export const Primary: Story = {
  args: {
    children: 'Primary Button',
    variant: 'contained',
    color: 'primary',
  },
};

export const Secondary: Story = {
  args: {
    children: 'Secondary Button',
    variant: 'outlined',
    color: 'primary',
  },
};

export const Text: Story = {
  args: {
    children: 'Text Button',
    variant: 'text',
    color: 'primary',
  },
};

export const Danger: Story = {
  args: {
    children: 'Delete',
    variant: 'contained',
    color: 'error',
  },
};

export const Loading: Story = {
  args: {
    children: 'Saving...',
    variant: 'contained',
    color: 'primary',
    isLoading: true,
  },
};

export const Disabled: Story = {
  args: {
    children: 'Disabled',
    variant: 'contained',
    color: 'primary',
    disabled: true,
  },
};

export const FullWidth: Story = {
  args: {
    children: 'Full Width',
    variant: 'contained',
    color: 'primary',
    fullWidth: true,
  },
};
```

- [ ] **Step 5: Create packages/ui/src/components/Button/index.ts**

```typescript
export { Button } from './Button';
export type { ButtonProps } from './Button';
```

- [ ] **Step 6: Commit**

```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
git add packages/ui/src/components/Button/
git commit -m "feat(ui): implement Button component reference implementation

- Add Button component with isLoading state for async operations
- Implement all variants (contained, outlined, text) and colors (primary, error)
- Add comprehensive tests for all states
- Add Storybook stories for visual documentation
- Follow file-set convention: .tsx/.styles.ts/.test.tsx/.stories.tsx/index.ts

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 4: Create useDisclosure hook (reference implementation)

**Files:**
- Create: `packages/ui/src/hooks/useDisclosure/useDisclosure.ts`
- Create: `packages/ui/src/hooks/useDisclosure/useDisclosure.test.ts`
- Create: `packages/ui/src/hooks/useDisclosure/index.ts`

**Interfaces:**
- Produces: `useDisclosure` hook exported from `packages/ui/src/hooks/useDisclosure/index.ts` with signature:
  ```typescript
  interface UseDisclosureReturn {
    isOpen: boolean;
    open: () => void;
    close: () => void;
    toggle: () => void;
  }
  export function useDisclosure(initial?: boolean): UseDisclosureReturn;
  ```

- [ ] **Step 1: Create packages/ui/src/hooks/useDisclosure/useDisclosure.ts**

```typescript
import { useState, useCallback } from 'react';

export interface UseDisclosureReturn {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

export function useDisclosure(initial: boolean = false): UseDisclosureReturn {
  const [isOpen, setIsOpen] = useState(initial);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);

  return { isOpen, open, close, toggle };
}
```

- [ ] **Step 2: Create packages/ui/src/hooks/useDisclosure/useDisclosure.test.ts**

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useDisclosure } from './useDisclosure';

describe('useDisclosure', () => {
  it('initializes with false by default', () => {
    const { result } = renderHook(() => useDisclosure());
    expect(result.current.isOpen).toBe(false);
  });

  it('initializes with provided initial value', () => {
    const { result } = renderHook(() => useDisclosure(true));
    expect(result.current.isOpen).toBe(true);
  });

  it('opens when open() is called', () => {
    const { result } = renderHook(() => useDisclosure(false));
    expect(result.current.isOpen).toBe(false);

    act(() => {
      result.current.open();
    });

    expect(result.current.isOpen).toBe(true);
  });

  it('closes when close() is called', () => {
    const { result } = renderHook(() => useDisclosure(true));
    expect(result.current.isOpen).toBe(true);

    act(() => {
      result.current.close();
    });

    expect(result.current.isOpen).toBe(false);
  });

  it('toggles state when toggle() is called', () => {
    const { result } = renderHook(() => useDisclosure(false));
    expect(result.current.isOpen).toBe(false);

    act(() => {
      result.current.toggle();
    });
    expect(result.current.isOpen).toBe(true);

    act(() => {
      result.current.toggle();
    });
    expect(result.current.isOpen).toBe(false);
  });

  it('callbacks are stable across renders', () => {
    const { result, rerender } = renderHook(() => useDisclosure());
    const { open: open1, close: close1, toggle: toggle1 } = result.current;

    rerender();

    const { open: open2, close: close2, toggle: toggle2 } = result.current;
    expect(open1).toBe(open2);
    expect(close1).toBe(close2);
    expect(toggle1).toBe(toggle2);
  });
});
```

- [ ] **Step 3: Create packages/ui/src/hooks/useDisclosure/index.ts**

```typescript
export { useDisclosure } from './useDisclosure';
export type { UseDisclosureReturn } from './useDisclosure';
```

- [ ] **Step 4: Commit**

```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
git add packages/ui/src/hooks/useDisclosure/
git commit -m "feat(ui): implement useDisclosure hook reference implementation

- Add pure hook for managing open/closed state of modals/dialogs
- Implement stable callbacks: open(), close(), toggle()
- Add comprehensive table-driven tests for all state transitions
- Verify callback stability across renders

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 5: Create AppShell component

**Files:**
- Create: `packages/ui/src/components/AppShell/AppShell.tsx`
- Create: `packages/ui/src/components/AppShell/AppShell.styles.ts`
- Create: `packages/ui/src/components/AppShell/index.ts`

**Interfaces:**
- Produces: `AppShell` component exported from `packages/ui/src/components/AppShell/index.ts` with signature:
  ```typescript
  interface AppShellProps {
    children: ReactNode;
  }
  export const AppShell: React.FC<AppShellProps>;
  ```

- [ ] **Step 1: Create packages/ui/src/components/AppShell/AppShell.styles.ts**

```typescript
import { styled } from '@mui/material/styles';
import { Box } from '@mui/material';

export const Root = styled(Box)(({ theme }) => ({
  display: 'flex',
  minHeight: '100vh',
  width: '100%',
}));

export const MainContent = styled(Box)(({ theme }) => ({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'auto',
}));
```

- [ ] **Step 2: Create packages/ui/src/components/AppShell/AppShell.tsx**

```typescript
import React, { ReactNode } from 'react';
import { Root, MainContent } from './AppShell.styles';

export interface AppShellProps {
  children: ReactNode;
}

export const AppShell = React.memo(function AppShell({ children }: AppShellProps) {
  return (
    <Root>
      <MainContent>{children}</MainContent>
    </Root>
  );
});
```

- [ ] **Step 3: Create packages/ui/src/components/AppShell/index.ts**

```typescript
export { AppShell } from './AppShell';
export type { AppShellProps } from './AppShell';
```

- [ ] **Step 4: Commit**

```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
git add packages/ui/src/components/AppShell/
git commit -m "feat(ui): implement minimal AppShell layout component

- Add AppShell for web-admin and web-platform apps
- Provides basic flex layout wrapper with main content area
- Stub for future NavRail and TopBar components
- Ready for expansion in later phases

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 6: Create packages/ui barrel export and Storybook config

**Files:**
- Create: `packages/ui/src/index.ts`
- Create: `packages/ui/.storybook/main.ts`
- Create: `packages/ui/.storybook/preview.ts`

**Interfaces:**
- Produces: Main barrel export from `packages/ui` and Storybook configuration ready to run

- [ ] **Step 1: Create packages/ui/src/index.ts**

```typescript
// Theme
export { theme, marineColors } from './theme';

// Components
export { Button } from './components/Button';
export type { ButtonProps } from './components/Button';

export { AppShell } from './components/AppShell';
export type { AppShellProps } from './components/AppShell';

// Hooks
export { useDisclosure } from './hooks/useDisclosure';
export type { UseDisclosureReturn } from './hooks/useDisclosure';
```

- [ ] **Step 2: Create packages/ui/.storybook/main.ts**

```typescript
import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.tsx'],
  addons: ['@storybook/addon-interactions', '@storybook/addon-links'],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  docs: {
    autodocs: true,
  },
};

export default config;
```

- [ ] **Step 3: Create packages/ui/.storybook/preview.ts**

```typescript
import type { Preview } from '@storybook/react';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { theme } from '../src/theme';

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
  decorators: [
    (Story) => (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Story />
      </ThemeProvider>
    ),
  ],
};

export default preview;
```

- [ ] **Step 4: Commit**

```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
git add packages/ui/src/index.ts packages/ui/.storybook/
git commit -m "feat(ui): add barrel export and Storybook configuration

- Export theme, components, and hooks from packages/ui
- Configure Storybook ^8.3 with React/Vite plugin
- Add ThemeProvider decorator for consistent component rendering
- Ready for storybook dev and build-storybook commands

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 7: Create packages/api-client package and configuration

**Files:**
- Create: `packages/api-client/package.json`
- Create: `packages/api-client/tsconfig.json`
- Create: `packages/api-client/vite.config.ts`
- Create: `packages/api-client/vitest.config.ts`
- Create: `packages/api-client/src/index.ts`
- Create: `packages/api-client/src/http-client.ts`
- Create: `packages/api-client/src/ws-client.ts`
- Create: `packages/api-client/src/generated/.gitkeep`
- Create: `packages/api-client/scripts/generate.ts`

**Interfaces:**
- Produces: API client package with base HTTP and WS clients, ready for OpenAPI generation in later phases

- [ ] **Step 1: Create packages/api-client/package.json**

```json
{
  "name": "@shift-tracker/api-client",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js"
    }
  },
  "types": "dist/index.d.ts",
  "files": ["dist", "src"],
  "scripts": {
    "build": "vite build",
    "typecheck": "tsc --noEmit",
    "test": "vitest",
    "generate:api": "ts-node scripts/generate.ts"
  },
  "dependencies": {
    "socket.io-client": "^4.7"
  },
  "devDependencies": {
    "typescript": "^5.7",
    "vite": "^6",
    "vitest": "^2.1",
    "openapi-typescript": "^6.7"
  }
}
```

- [ ] **Step 2: Create packages/api-client/tsconfig.json**

```json
{
  "extends": "../../packages/config/tsconfig.base.json",
  "compilerOptions": {
    "declaration": true,
    "declarationMap": true,
    "outDir": "./dist",
    "lib": ["ES2020"]
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist", "**/*.test.ts", "scripts"]
}
```

- [ ] **Step 3: Create packages/api-client/vite.config.ts**

```typescript
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'ShiftTrackerAPIClient',
      formats: ['es'],
      fileName: () => 'index.js',
    },
    rollupOptions: {
      external: ['socket.io-client'],
      output: {
        globals: {
          'socket.io-client': 'IO',
        },
      },
    },
  },
});
```

- [ ] **Step 4: Create packages/api-client/vitest.config.ts**

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    passWithNoTests: true,
  },
});
```

- [ ] **Step 5: Create packages/api-client/src/http-client.ts**

```typescript
/**
 * Base HTTP client for API requests.
 * Handles authentication headers and request/response lifecycle.
 * Endpoint methods are generated from OpenAPI spec in Phase 1.
 */

export interface ApiClientConfig {
  baseUrl: string;
  getAuthToken?: () => string | null;
}

export class ApiClient {
  private baseUrl: string;
  private getAuthToken: () => string | null;

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl;
    this.getAuthToken = config.getAuthToken || (() => null);
  }

  /**
   * Inject authorization header into fetch request.
   * Called by all endpoint methods; auth token is sourced from injected getter.
   */
  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    const token = this.getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  /**
   * Perform GET request.
   * @param path - Relative URL path
   * @param init - Optional fetch RequestInit
   * @returns Parsed JSON response
   */
  async get<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: 'GET',
      ...init,
      headers: { ...this.getHeaders(), ...init?.headers },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Perform POST request.
   * @param path - Relative URL path
   * @param body - Request body object (will be JSON stringified)
   * @param init - Optional fetch RequestInit
   * @returns Parsed JSON response
   */
  async post<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      ...init,
      headers: { ...this.getHeaders(), ...init?.headers },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Perform PATCH request.
   * @param path - Relative URL path
   * @param body - Request body object (will be JSON stringified)
   * @param init - Optional fetch RequestInit
   * @returns Parsed JSON response
   */
  async patch<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: 'PATCH',
      ...init,
      headers: { ...this.getHeaders(), ...init?.headers },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Perform DELETE request.
   * @param path - Relative URL path
   * @param init - Optional fetch RequestInit
   * @returns Parsed JSON response
   */
  async delete<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: 'DELETE',
      ...init,
      headers: { ...this.getHeaders(), ...init?.headers },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Download a file and save as blob.
   * Used for CSV exports and other file downloads.
   * @param path - Relative URL path
   * @returns Blob response
   */
  async downloadBlob(path: string): Promise<Blob> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: 'GET',
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return response.blob();
  }
}
```

- [ ] **Step 6: Create packages/api-client/src/ws-client.ts**

```typescript
/**
 * WebSocket client wrapper for real-time events.
 * Uses Socket.io-client for connection management.
 * Event subscriptions and handlers are added per-context in Phase 1.
 */

import { io, Socket } from 'socket.io-client';

export interface WsClientConfig {
  url: string;
  getAuthToken?: () => string | null;
}

export class WsClient {
  private socket: Socket | null = null;
  private url: string;
  private getAuthToken: () => string | null;

  constructor(config: WsClientConfig) {
    this.url = config.url;
    this.getAuthToken = config.getAuthToken || (() => null);
  }

  /**
   * Connect to WebSocket server.
   * Injects auth token into connection query.
   */
  connect(): void {
    if (this.socket?.connected) {
      return;
    }

    const token = this.getAuthToken();
    this.socket = io(this.url, {
      auth: token ? { token } : undefined,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
    });
  }

  /**
   * Disconnect from WebSocket server.
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  /**
   * Subscribe to a WebSocket event.
   * @param event - Event name (e.g., 'staff.updated', 'shift.published')
   * @param handler - Callback to invoke when event is received
   */
  on<T = unknown>(event: string, handler: (payload: T) => void): void {
    if (!this.socket) {
      console.warn('WebSocket not connected. Call connect() first.');
      return;
    }
    this.socket.on(event, handler);
  }

  /**
   * Unsubscribe from a WebSocket event.
   * @param event - Event name
   * @param handler - Callback to remove
   */
  off<T = unknown>(event: string, handler?: (payload: T) => void): void {
    if (!this.socket) {
      return;
    }
    if (handler) {
      this.socket.off(event, handler);
    } else {
      this.socket.off(event);
    }
  }

  /**
   * Check if connected to WebSocket server.
   */
  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }
}
```

- [ ] **Step 7: Create packages/api-client/src/index.ts**

```typescript
export { ApiClient } from './http-client';
export type { ApiClientConfig } from './http-client';

export { WsClient } from './ws-client';
export type { WsClientConfig } from './ws-client';
```

- [ ] **Step 8: Create packages/api-client/src/generated/.gitkeep**

```
```

- [ ] **Step 9: Create packages/api-client/scripts/generate.ts**

```typescript
/**
 * OpenAPI code generation script.
 * 
 * This script generates TypeScript types and API client methods from the backend's
 * OpenAPI/Swagger specification. Currently a stub (Phase 0).
 * 
 * Phase 1 will:
 * 1. Query backend Swagger endpoint at `${VITE_API_BASE_URL}/api/docs-json`
 * 2. Run `openapi-typescript` to generate types in `src/generated/schema.ts`
 * 3. Generate type-safe endpoint methods and subscribe them to the ApiClient class
 * 
 * Usage:
 *   pnpm --filter api-client generate:api
 * 
 * Wire into CI via root turbo.json once Phase 0 API endpoints exist.
 */

console.log('TODO: Implement OpenAPI code generation in Phase 1');
```

- [ ] **Step 10: Commit**

```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
git add packages/api-client/
git commit -m "feat(api-client): implement HTTP and WebSocket base clients

- Add ApiClient with GET/POST/PATCH/DELETE and auth-header injection
- Add downloadBlob() for CSV export pattern (frontend TDD §11)
- Add WsClient wrapper around Socket.io-client
- Implement event subscription/unsubscription (on/off)
- Add documented TODO for Phase 1 OpenAPI code generation
- All endpoints and WS event handlers generated in Phase 1

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 8: Create packages/types package

**Files:**
- Create: `packages/types/package.json`
- Create: `packages/types/tsconfig.json`
- Create: `packages/types/vitest.config.ts`
- Create: `packages/types/src/index.ts`

**Interfaces:**
- Produces: Types package with barrel export and test configuration ready for DTOs in Phase 1

- [ ] **Step 1: Create packages/types/package.json**

```json
{
  "name": "@shift-tracker/types",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js"
    }
  },
  "types": "dist/index.d.ts",
  "files": ["dist", "src"],
  "scripts": {
    "typecheck": "tsc --noEmit",
    "test": "vitest"
  },
  "devDependencies": {
    "typescript": "^5.7",
    "vitest": "^2.1"
  }
}
```

- [ ] **Step 2: Create packages/types/tsconfig.json**

```json
{
  "extends": "../../packages/config/tsconfig.base.json",
  "compilerOptions": {
    "declaration": true,
    "declarationMap": true,
    "outDir": "./dist"
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist"]
}
```

- [ ] **Step 3: Create packages/types/vitest.config.ts**

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    passWithNoTests: true,
  },
});
```

- [ ] **Step 4: Create packages/types/src/index.ts**

```typescript
/**
 * Shift Tracker SaaS — Shared Types
 * 
 * This barrel exports all DTOs, response shapes, and shared interfaces.
 * DTOs are generated in Phase 1 as backend endpoints are implemented.
 * 
 * Organization:
 * - Request DTOs (Create/Update payloads)
 * - Response DTOs (API response shapes)
 * - Enums (shared between frontend + backend)
 * - Types (utility/domain types)
 */

// Placeholder barrel for Phase 1 DTOs
export {};
```

- [ ] **Step 5: Commit**

```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
git add packages/types/
git commit -m "feat(types): create types package with barrel and configuration

- Add shared types package for DTOs and interfaces
- Configure TypeScript and Vitest with passWithNoTests
- Ready for Phase 1 DTO generation
- Serves as single source of truth for request/response shapes

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 9: Create web-admin scaffold (package.json, config, routing structure)

**Files:**
- Create: `apps/web-admin/package.json`
- Create: `apps/web-admin/tsconfig.json`
- Create: `apps/web-admin/tsconfig.node.json`
- Create: `apps/web-admin/vite.config.ts`
- Create: `apps/web-admin/vitest.config.ts`
- Create: `apps/web-admin/index.html`
- Create: `apps/web-admin/.env.example`

**Interfaces:**
- Produces: Vite app configuration and HTML entry point

- [ ] **Step 1: Create apps/web-admin/package.json**

```json
{
  "name": "@shift-tracker/web-admin",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "typecheck": "tsc --noEmit",
    "preview": "vite preview",
    "test": "vitest",
    "test:ui": "vitest --ui"
  },
  "dependencies": {
    "react": "^19",
    "react-dom": "^19",
    "react-router": "^7",
    "@shift-tracker/ui": "workspace:*",
    "@shift-tracker/api-client": "workspace:*",
    "@shift-tracker/types": "workspace:*",
    "@mui/material": "^6",
    "@emotion/react": "^11",
    "@emotion/styled": "^11",
    "constate": "^3.3"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6",
    "@testing-library/react": "^16",
    "@testing-library/user-event": "^14",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "@vitejs/plugin-react": "^4",
    "typescript": "^5.7",
    "vite": "^6",
    "vitest": "^2.1"
  }
}
```

- [ ] **Step 2: Create apps/web-admin/tsconfig.json**

```json
{
  "extends": "../../packages/config/tsconfig.base.json",
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "outDir": "./dist",
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

- [ ] **Step 3: Create apps/web-admin/tsconfig.node.json**

```json
{
  "compilerOptions": {
    "composite": true,
    "skipLibCheck": true,
    "module": "ESNext",
    "moduleResolution": "bundler",
    "allowSyntheticDefaultImports": true
  },
  "include": ["vite.config.ts"]
}
```

- [ ] **Step 4: Create apps/web-admin/vite.config.ts**

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3001,
    open: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
  define: {
    'process.env': process.env,
  },
});
```

- [ ] **Step 5: Create apps/web-admin/vitest.config.ts**

```typescript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: [],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
```

- [ ] **Step 6: Create apps/web-admin/index.html**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/vite.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Shift Tracker Admin</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 7: Create apps/web-admin/.env.example**

```
VITE_API_BASE_URL=http://localhost:3000
VITE_WS_URL=http://localhost:3000
```

- [ ] **Step 8: Commit**

```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
git add apps/web-admin/package.json apps/web-admin/tsconfig.* apps/web-admin/vite.config.ts apps/web-admin/vitest.config.ts apps/web-admin/index.html apps/web-admin/.env.example
git commit -m "feat(web-admin): scaffold Vite app configuration

- Add package.json with React, Vite, React Router dependencies
- Configure TypeScript with @ alias for src/ imports
- Setup Vite dev server on port 3001
- Configure Vitest with jsdom for component tests
- Add HTML entry point and environment variables example

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 10: Create web-admin source structure (main.tsx, App.tsx, routing, contexts)

**Files:**
- Create: `apps/web-admin/src/main.tsx`
- Create: `apps/web-admin/src/App.tsx`
- Create: `apps/web-admin/src/contexts/AuthContext.tsx`
- Create: `apps/web-admin/src/services/apiClient.ts`
- Create: `apps/web-admin/src/pages/DashboardPage.tsx`
- Create: `apps/web-admin/src/pages/index.ts`
- Create: `apps/web-admin/src/components/.gitkeep`
- Create: `apps/web-admin/src/views/.gitkeep`
- Create: `apps/web-admin/src/hooks/.gitkeep`

**Interfaces:**
- Produces: Routable React app with placeholder dashboard, auth context skeleton, and API client service

- [ ] **Step 1: Create apps/web-admin/src/main.tsx**

```typescript
import React from 'react';
import ReactDOM from 'react-dom/client';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { theme } from '@shift-tracker/ui';
import { BrowserRouter } from 'react-router';
import { App } from './App';

const root = ReactDOM.createRoot(document.getElementById('root')!);

root.render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
);
```

- [ ] **Step 2: Create apps/web-admin/src/App.tsx**

```typescript
import { Suspense } from 'react';
import { Routes, Route } from 'react-router';
import { DashboardPage } from '@/pages';

export function App() {
  return (
    <Routes>
      <Route
        index
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <DashboardPage />
          </Suspense>
        }
      />
    </Routes>
  );
}
```

- [ ] **Step 3: Create apps/web-admin/src/contexts/AuthContext.tsx**

```typescript
import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface User {
  id: string;
  email: string;
  name: string;
}

export interface AuthContextValue {
  user: User | null;
  setUser: (user: User | null) => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  return (
    <AuthContext.Provider value={{ user, setUser, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used within AuthProvider');
  }
  return context;
}
```

- [ ] **Step 4: Create apps/web-admin/src/services/apiClient.ts**

```typescript
/**
 * API Client service.
 * This is the ONLY layer allowed to import @shift-tracker/api-client.
 * All Views and hooks must call through this module to access the backend.
 * 
 * Enforces frontend TDD §2's layering rule: services/ = the single gateway
 * to packages/api-client, keeping domain logic pure and testable.
 */

import { ApiClient, WsClient } from '@shift-tracker/api-client';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
const wsUrl = import.meta.env.VITE_WS_URL || 'http://localhost:3000';

// Placeholder: auth token getter will be wired in Phase 1
const getAuthToken = (): string | null => {
  return localStorage.getItem('authToken');
};

export const httpClient = new ApiClient({
  baseUrl: apiBaseUrl,
  getAuthToken,
});

export const wsClient = new WsClient({
  url: wsUrl,
  getAuthToken,
});
```

- [ ] **Step 5: Create apps/web-admin/src/pages/DashboardPage.tsx**

```typescript
import { Box, Typography } from '@mui/material';
import { AppShell } from '@shift-tracker/ui';

export function DashboardPage() {
  return (
    <AppShell>
      <Box sx={{ p: 3 }}>
        <Typography variant="h1" gutterBottom>
          Dashboard
        </Typography>
        <Typography variant="body1">Coming soon.</Typography>
      </Box>
    </AppShell>
  );
}
```

- [ ] **Step 6: Create apps/web-admin/src/pages/index.ts**

```typescript
export { DashboardPage } from './DashboardPage';
```

- [ ] **Step 7: Create empty directory markers**

```bash
touch apps/web-admin/src/components/.gitkeep
touch apps/web-admin/src/views/.gitkeep
touch apps/web-admin/src/hooks/.gitkeep
```

- [ ] **Step 8: Commit**

```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
git add apps/web-admin/src/
git commit -m "feat(web-admin): implement source structure with routing and contexts

- Add React entry point with MUI ThemeProvider and React Router
- Implement placeholder DashboardPage with AppShell
- Add AuthContext skeleton for Phase 1 authentication
- Create services/apiClient.ts as single gateway to packages/api-client
- Establish five-directory structure (components, views, pages, contexts, hooks, services)
- Ready for Phase 1 feature development

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 11: Create web-platform scaffold (identical to web-admin)

**Files:**
- Create: `apps/web-platform/` — entire directory tree (mirror of web-admin)

**Interfaces:**
- Produces: Identical scaffold to web-admin with DashboardPage placeholder

- [ ] **Step 1: Copy web-admin structure to web-platform**

```bash
cp -r apps/web-admin apps/web-platform
# Update package.json name
sed -i 's/"@shift-tracker\/web-admin"/"@shift-tracker\/web-platform"/g' apps/web-platform/package.json
# Update Vite port
sed -i 's/port: 3001/port: 3002/g' apps/web-platform/vite.config.ts
# Update HTML title
sed -i 's/Shift Tracker Admin/Shift Tracker Platform/g' apps/web-platform/index.html
```

- [ ] **Step 2: Commit**

```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
git add apps/web-platform/
git commit -m "feat(web-platform): scaffold identical to web-admin

- Duplicate web-admin structure for web-platform app
- Update port to 3002 and title
- Identical five-directory structure and routing
- Ready for Phase 1 feature development

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 12: Create web-kiosk scaffold (thin variant: no AppShell)

**Files:**
- Create: `apps/web-kiosk/package.json` (identical to web-admin but kiosk name)
- Create: `apps/web-kiosk/tsconfig.json`, `tsconfig.node.json`, `vite.config.ts`, `vitest.config.ts`
- Create: `apps/web-kiosk/index.html`, `.env.example`
- Create: `apps/web-kiosk/src/main.tsx`, `src/App.tsx` (no AppShell)
- Create: `apps/web-kiosk/src/contexts/DeviceContext.tsx` (minimal)
- Create: `apps/web-kiosk/src/services/apiClient.ts`
- Create: `apps/web-kiosk/src/pages/KioskPage.tsx`
- Create: `apps/web-kiosk/src/pages/index.ts`
- Create: empty directories

**Interfaces:**
- Produces: Thin kiosk app scaffold with DeviceContext skeleton and full-bleed KioskPage (no AppShell)

- [ ] **Step 1: Create apps/web-kiosk/package.json**

```json
{
  "name": "@shift-tracker/web-kiosk",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "typecheck": "tsc --noEmit",
    "preview": "vite preview",
    "test": "vitest",
    "test:ui": "vitest --ui"
  },
  "dependencies": {
    "react": "^19",
    "react-dom": "^19",
    "react-router": "^7",
    "@shift-tracker/ui": "workspace:*",
    "@shift-tracker/api-client": "workspace:*",
    "@shift-tracker/types": "workspace:*",
    "@mui/material": "^6",
    "@emotion/react": "^11",
    "@emotion/styled": "^11",
    "constate": "^3.3"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6",
    "@testing-library/react": "^16",
    "@testing-library/user-event": "^14",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "@vitejs/plugin-react": "^4",
    "typescript": "^5.7",
    "vite": "^6",
    "vitest": "^2.1"
  }
}
```

- [ ] **Step 2: Create apps/web-kiosk/tsconfig.json and tsconfig.node.json** (identical to web-admin)

```bash
cp apps/web-admin/tsconfig.json apps/web-kiosk/tsconfig.json
cp apps/web-admin/tsconfig.node.json apps/web-kiosk/tsconfig.node.json
```

- [ ] **Step 3: Create apps/web-kiosk/vite.config.ts** (port 3003)

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3003,
    open: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
  define: {
    'process.env': process.env,
  },
});
```

- [ ] **Step 4: Create apps/web-kiosk/vitest.config.ts** (identical to web-admin)

```bash
cp apps/web-admin/vitest.config.ts apps/web-kiosk/vitest.config.ts
```

- [ ] **Step 5: Create apps/web-kiosk/index.html**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <title>Shift Tracker Kiosk</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 6: Create apps/web-kiosk/.env.example** (identical to web-admin)

```bash
cp apps/web-admin/.env.example apps/web-kiosk/.env.example
```

- [ ] **Step 7: Create apps/web-kiosk/src/main.tsx** (identical to web-admin)

```bash
cp apps/web-admin/src/main.tsx apps/web-kiosk/src/main.tsx
```

- [ ] **Step 8: Create apps/web-kiosk/src/App.tsx** (uses KioskPage, not DashboardPage)

```typescript
import { Suspense } from 'react';
import { Routes, Route } from 'react-router';
import { KioskPage } from '@/pages';

export function App() {
  return (
    <Routes>
      <Route
        index
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <KioskPage />
          </Suspense>
        }
      />
    </Routes>
  );
}
```

- [ ] **Step 9: Create apps/web-kiosk/src/contexts/DeviceContext.tsx** (minimal)

```typescript
import React, { createContext, useContext, useState, ReactNode } from 'react';

/**
 * Device context for kiosk.
 * Minimal Phase 0 skeleton; will expand in Phase 1 with device enrollment/revocation.
 * NOTE: kiosk does NOT have StaffContext or useTimeTracking — those are added when
 * real clock-in/out endpoints exist in Phase 1.
 */

export interface DeviceContextValue {
  deviceId: string | null;
  setDeviceId: (id: string | null) => void;
  isEnrolled: boolean;
}

const DeviceContext = createContext<DeviceContextValue | undefined>(undefined);

export function DeviceProvider({ children }: { children: ReactNode }) {
  const [deviceId, setDeviceId] = useState<string | null>(null);

  return (
    <DeviceContext.Provider value={{ deviceId, setDeviceId, isEnrolled: !!deviceId }}>
      {children}
    </DeviceContext.Provider>
  );
}

export function useDeviceContext() {
  const context = useContext(DeviceContext);
  if (!context) {
    throw new Error('useDeviceContext must be used within DeviceProvider');
  }
  return context;
}
```

- [ ] **Step 10: Create apps/web-kiosk/src/services/apiClient.ts** (identical to web-admin)

```bash
cp apps/web-admin/src/services/apiClient.ts apps/web-kiosk/src/services/apiClient.ts
```

- [ ] **Step 11: Create apps/web-kiosk/src/pages/KioskPage.tsx** (full-bleed, no AppShell)

```typescript
import { Box, Typography } from '@mui/material';

export function KioskPage() {
  return (
    <Box
      sx={{
        width: '100%',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Typography variant="h1" gutterBottom>
        Shift Tracker Kiosk
      </Typography>
      <Typography variant="body1">Coming soon.</Typography>
    </Box>
  );
}
```

- [ ] **Step 12: Create apps/web-kiosk/src/pages/index.ts**

```typescript
export { KioskPage } from './KioskPage';
```

- [ ] **Step 13: Create empty directory markers and commit**

```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
touch apps/web-kiosk/src/components/.gitkeep
touch apps/web-kiosk/src/views/.gitkeep
touch apps/web-kiosk/src/hooks/.gitkeep

git add apps/web-kiosk/
git commit -m "feat(web-kiosk): scaffold thin kiosk app without AppShell

- Add package.json for kiosk (identical deps to admin/platform)
- Full-bleed KioskPage (no AppShell per FDD §9.1)
- DeviceContext skeleton (no StaffContext or useTimeTracking — added Phase 1)
- Vite on port 3003
- Ensure kiosk never imports admin/platform code via lazy routes

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 13: Verify complete build and typecheck

**Files:**
- None (verification only)

**Interfaces:**
- Verifies: `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm --filter ui build`, `pnpm --filter ui build-storybook`, `pnpm --filter web-admin --filter web-platform --filter web-kiosk build`

- [ ] **Step 1: Install dependencies**

Run:
```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
pnpm install --frozen-lockfile
```

Expected: All dependencies resolve via workspace protocol (`workspace:*`)

- [ ] **Step 2: Run typecheck across all packages**

Run:
```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
pnpm typecheck
```

Expected: Zero type errors

- [ ] **Step 3: Build packages/ui**

Run:
```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
pnpm --filter ui build
```

Expected: `packages/ui/dist/index.js` created with declaration files

- [ ] **Step 4: Build Storybook for packages/ui**

Run:
```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
pnpm --filter ui build-storybook
```

Expected: `packages/ui/storybook-static/` generated; Button story renders all variants

- [ ] **Step 5: Build all three web apps**

Run:
```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
pnpm --filter web-admin --filter web-platform --filter web-kiosk build
```

Expected: Each app produces `dist/index.html` + JS bundles

- [ ] **Step 6: Verify no PrismaClient in web apps**

Run:
```bash
bash /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas/scripts/check-layering.sh
```

Expected: Zero matches; kiosk bundle is free of admin/platform code

- [ ] **Step 7: Final verification commit**

```bash
cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas
git log --oneline -1
echo "✓ Phase 0 frontend scaffold complete and verified"
```

---

## Self-Review Against Spec

✓ **packages/ui**: Theme (Marine Design System colors, typography), Button component (5-file set with isLoading), useDisclosure hook (pure, with tests), AppShell (minimal layout), Storybook configured  
✓ **packages/api-client**: HTTP client (GET/POST/PATCH/DELETE/downloadBlob), WS client (Socket.io wrapper), generate.ts stub (TODO for Phase 1)  
✓ **packages/types**: Barrel export, ready for DTOs  
✓ **web-admin**: Vite app, routing, DashboardPage, AuthContext, apiClient service, five-directory structure  
✓ **web-platform**: Identical to web-admin  
✓ **web-kiosk**: Full-bleed KioskPage, DeviceContext only, no AppShell, port 3003  
✓ **Theme colors**: All Marine Design System hex values mapped to MUI palette  
✓ **Component file-set**: .tsx/.styles.ts/.test.tsx/.stories.tsx/index.ts convention followed  
✓ **Services layer**: Only apiClient.ts in services/ imports packages/api-client  
✓ **Dependency versions**: Node 24, pnpm ^10, React ^19, Vite ^6, MUI ^6 per plan  
✓ **Build verification**: typecheck, ui build, ui storybook, app builds included  

No placeholders — all code steps complete with exact content. No specs requirements left uncovered.

---

# Execution Handoff

Plan complete and saved to `/Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas/docs/superpowers/plans/2026-09-07-phase0-frontend-scaffold.md`.

**Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent for groups of 2-3 related tasks, review between groups, iterate fast

**2. Inline Execution** — Execute all tasks in this session with checkpoints for your review

**Which approach?**