# Component Library Update Proposal

_Updated June 2026 — re-audited against molo-design-system-variant.html_

## Goal

Close the three-way gap between the design system documentation, HTML prototypes, and the React component library so that:

1. Prototypes accurately reflect how components look and behave in the product
2. Engineers can look at a prototype and immediately know which React component to use and how to configure it
3. Every component in the React library has a documented entry in `marine-design-system.md` — with props, variants, and the exact component name

**"Done" for any engineering item means:**

1. Code change is complete and verified against `molo-design-system-variant.html`
2. A Storybook story exists for the component covering all variants, sizes, and states shown in the DS
3. DS documentation is maintained separately by design — engineers do not update the DS files

---

## How to Read This

**Criticality**

- **Critical** — foundational atoms used across the entire product, or tables/record forms central to the operator experience
- **High** — widely used, directly visible to operators
- **Medium** — used in specific flows or secondary surfaces

**Effort**

- **Low** — less than a day
- **Medium** — 1–3 days
- **High** — 1+ week

**Risk**

- **Low** — visual-only; no behavior change
- **Medium** — touches form behavior or shared state; needs QA pass
- **High** — touches data display or widely-used APIs; regression risk

---

## IMS Integration Strategy

### Background

The previous proposal called for extracting shared components into a new `packages/ui` library. **That approach is dropped.** Instead, IMS (`apps/clients/ims-frontend`) will consume `packages/react-components` directly — fix components once in Molo's library, both products benefit.

**What we found:**

IMS does not currently depend on `packages/react-components` at all — it ships its own copies of Button, Card, DataTable, Checkbox, Switch, Sorting, Tooltip, and others in `apps/clients/ims-frontend/src/components/Generic/`. Both products have been independently diverging the same components from the same origin. The same `border: 1px solid lightgray` hardcoded bug appears verbatim in both `Sorting` implementations.

**The blocker: IMS has its own MUI theme.** Its `_app.tsx` wraps the app in a separate `ThemeProvider` with different breakpoints (`lg: 1440` vs Molo's `lg: 1200`) and its own component overrides. If IMS simply imports Molo components without resolving the theme, tokens will fall through to MUI defaults.

**Decision required before IMS migration can start:**

| Option                          | What it means                                                             | Trade-off                                                                         |
| ------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **A — IMS adopts Molo's theme** | Remove IMS's ThemeProvider; use `packages/react-components` theme         | Simplest long-term; short-term risk of visual regressions on IMS-specific screens |
| **B — Shared theme package**    | Extract palette + base overrides to `packages/theme`; both apps extend it | Cleanest architecture; more upfront work                                          |
| **C — Dual ThemeProvider**      | IMS wraps Molo components in a nested ThemeProvider                       | Fragile; token resolution unreliable; not recommended                             |

**Recommendation: Option A.** IMS and Molo are the same product family with the same brand. Maintaining two separate themes is what created the divergence in the first place. The breakpoint difference (`lg: 1440` vs `1200`) is the main concrete difference — align both to `1280px` max-content-width per the DS spec, and the theme gap largely closes. IMS-specific overrides (if any remain) can be added to Molo's theme as a product-scoped variant.

**IMS migration tickets are prefixed IS-. They should not start until the theme decision is made and the theme is aligned.**

---

## Track 1 — IMS Component Migration

Once the theme decision is made, each IMS Generic component migrates to the Molo equivalent. This is a find-and-replace exercise per component, not a rebuild.

| IMS component                          | Molo equivalent                               | Notes                                                       |
| -------------------------------------- | --------------------------------------------- | ----------------------------------------------------------- |
| `Generic/Button`                       | `packages/react-components/Button`            | IMS defaults `fullWidth=true` — add explicitly at callsites |
| `Generic/Checkbox`                     | `packages/react-components/Checkbox`          | After T4 token fixes                                        |
| `Generic/Switch`                       | `packages/react-components/Switch`            | IMS adds `error` prop — add to Molo Switch in T5            |
| `Generic/Sorting`                      | `packages/react-components/Sorting`           | After S7-equivalent fix                                     |
| `Generic/Card` + `CardList`            | `packages/react-components/Card` + `CardList` | After T18 Record Card redesign                              |
| `Generic/DataTable`                    | `packages/react-components/DataTable`         | After T16a–T16c; verify column config                       |
| `Generic/Tooltip` + `ClickableTooltip` | `packages/react-components/Tooltip`           | Add `trigger='click'` prop (see IS-1)                       |
| `Generic/Dropdown`                     | `packages/react-components/Dropdown`          | After T12 consolidation                                     |
| `Generic/TimePicker` / `TimePicker24`  | `packages/react-components/TimePicker`        | After T29 rebuild                                           |

### IS-1 — Add `trigger='click'` to Tooltip

**Effort:** Low | **Risk:** Low

IMS's `ClickableTooltip` adds click-to-open behavior that Molo's `Tooltip` lacks.

**Instructions:**

1. Add `trigger?: 'hover' | 'click'` prop to `packages/react-components/src/components/Tooltip/Tooltip.tsx` — default `'hover'`
2. When `trigger='click'`: disable hover open/close; toggle open state on click; close on outside click
3. Update IMS callsites: replace `<ClickableTooltip>` with `<Tooltip trigger='click'>`

---

## Track 2 — Foundation: Tokens & Theme

---

### T1 — Token system expansion + `palette.black` bug fix

**Effort:** Medium | **Risk:** Low | **Criticality:** Critical

The HTML north star has been significantly expanded since the original audit. The token system now includes semantic background/border tokens, a radius scale, a shadow scale, z-index tokens, and a renamed spacing scale. All of these need to land in `packages/react-components/src/theme/` before any component work begins.

**Part A — New color tokens**

Add to `packages/react-components/src/theme/utils/palette.ts`:

| New token              | Value     | Usage                            |
| ---------------------- | --------- | -------------------------------- |
| `colors.primarySubtle` | `#c8ecfa` | Mid-tint between tint and light  |
| `colors.primaryDark`   | `#15526a` | Darkest primary — pressed states |
| `colors.successBg`     | `#e3faf3` | Alert/banner success backgrounds |
| `colors.successBorder` | `#7de0c2` | Alert/banner success borders     |
| `colors.warningBg`     | `#fdf8e1` | Alert/banner warning backgrounds |
| `colors.warningBorder` | `#f5d800` | Alert/banner warning borders     |
| `colors.errorBg`       | `#fff0f0` | Alert/banner error backgrounds   |
| `colors.errorBorder`   | `#ffb3b3` | Alert/banner error borders       |
| `colors.orangeBg`      | `#fff3ed` | Orange tint background           |
| `colors.orangeBorder`  | `#ffc9a8` | Orange tint border               |

Note: `--warning-tint: #FBF4CD` from the old DS is superseded by `--warning-bg: #fdf8e1`. Update any hardcoded `#FBF4CD` references to the new value.

**Part B — CSS custom property tokens**

Add a `:root` block in `packages/react-components/src/theme/utils/globalStyles.ts` (create if missing). These parallel the MUI theme tokens and are used in styled-components and any CSS-in-JS that can't access the MUI theme object:

```ts
// Radius scale
'--radius-sm': '4px',
'--radius-md': '8px',
'--radius-lg': '12px',
'--radius-xl': '16px',
'--radius-full': '9999px',

// Shadow scale (replaces --card-shadow)
'--shadow-sm': '0 1px 2px rgba(13,17,23,0.06)',
'--shadow-md': '0 2px 8px rgba(13,17,23,0.08), 0 1px 3px rgba(13,17,23,0.04)',
'--shadow-lg': '0 8px 24px rgba(13,17,23,0.10), 0 2px 6px rgba(13,17,23,0.05)',

// Border shortcuts
'--border-default': '1px solid #E3E3E3',
'--border-strong': '1px solid #C1C3C4',
'--border-focus': '2px solid #1E6286',

// Z-index scale
'--z-base': '0',
'--z-dropdown': '100',
'--z-sticky': '200',
'--z-modal': '300',
'--z-toast': '400',
```

Replace all remaining uses of `var(--card-shadow)` in component styles with `var(--shadow-md)` (cards) or `var(--shadow-lg)` (modals/drawers). Delete the `--card-shadow` definition.

**Part C — Semantic token rename**

Apply the full token rename from the original proposal. Key mapping:

| New semantic name    | Old Molo name                | Value     |
| -------------------- | ---------------------------- | --------- |
| `primary.main`       | `customColors.lapisLazuli`   | `#1E6286` |
| `primary.light`      | `customColors.steelBlue`     | `#3689B2` |
| `primary.dark`       | `primary.dark`               | `#397595` |
| `error.main`         | `error.main`                 | `#FF6060` |
| `warning.main`       | `pending.main`               | `#EBC207` |
| `success.main`       | `customColors.teal`          | `#0DB38C` |
| `text.primary`       | `customText.primary`         | `#232323` |
| `text.secondary`     | `customText.secondary`       | `#646D72` |
| `text.disabled`      | `customText.disabled`        | `#6E7A82` |
| `colors.darkGray`    | `customColors.neutralGray`   | `#687277` |
| `colors.midGray`     | `customInput.border`         | `#C1C3C4` |
| `colors.lightGray`   | `customColors.conditionGray` | `#F9F9F9` |
| `colors.divider`     | `customColors.gray`          | `#E3E3E3` |
| `colors.primaryTint` | `customColors.barelyBlue`    | `#EAF8FF` |
| `colors.white`       | `customColors.white`         | `#FFFFFF` |
| `colors.orange`      | `customColors.orangeCarrot`  | `#FF8F60` |

**Part D — `palette.black` bug fix**

`theme.palette.black` is not defined anywhere in `palette.ts` — it resolves to `undefined` at runtime, causing invisible text in any component that uses it.

1. Search `packages/react-components/src` for `theme.palette.black` — replace every instance with `theme.palette.text.primary`
2. Known callsites: `PendingChanges.styles.ts` — verify those components render visible text after the fix

---

## Track 3 — Priority 0: Page Layout System

This is the most impactful item in the proposal. Without it, every page will continue rolling its own container.

---

### T0a — Page layout wrapper components

**Effort:** Medium | **Risk:** Medium | **Criticality:** Critical

**Instructions:**

1. Create `packages/react-components/src/components/PageLayout/PageLayout.tsx` with three named exports:

   **`<RecordPageLayout>`** — detail/edit pages (booking detail, customer profile, task detail)
   - Max-width: `1280px`, centered (`margin: 0 auto`)
   - Padding: `40px` desktop (≥1025px), `24px` tablet (641–1024px), `16px` mobile (≤640px) — matches DS layout spec
   - Two-column grid: `grid-template-columns: 2fr 1fr; gap: 24px; align-items: start`
   - Mobile: single column; sidebar moves below main content
   - Props: `children: ReactNode`, `className?: string`

   **`<TablePageLayout>`** — list/table pages (task queue, bookings list)
   - Max-width: `1280px`, centered
   - Same padding scale
   - Single column flex: `display: flex; flex-direction: column; gap: 16px`
   - Props: `children: ReactNode`, `className?: string`

   **`<FormPageLayout>`** — focused transactional flows and settings forms
   - Max-width: `840px`, centered
   - Same padding scale
   - Single column flex: `display: flex; flex-direction: column; gap: 16px`
   - Props: `children: ReactNode`, `className?: string`

2. Export `<PageTitle>` styled component from the same file: `font-size: 32px; font-weight: 600` (matches DS H1 spec). Mobile (≤640px): `font-size: 24px`. This is the canonical page heading — pages should use it instead of defining their own.
3. Update `getMixins.ts`: change `maxWidth: theme.breakpoints.values.lg` to `maxWidth: '1280px'`
4. Do not migrate existing pages yet — that's T0b

> **Note:** The DS north star specifies H1 at **32px**, not 28px. If you have instances of `font-size: 28px` on page titles, those are wrong. The `RecordView` `StyledDetailTitle` at 32px is actually correct per the new spec — T24 below is updated accordingly.

---

### T0b — Migrate existing pages to layout wrappers

**Effort:** High | **Risk:** Medium | **Criticality:** Critical

**Depends on T0a.**

**Instructions:**

1. Audit every page under `apps/clients/molo/src/pages/` — classify each as record, table, or form layout
2. For each page:
   - Replace the local `StyledPageContainer` with the appropriate layout wrapper
   - Remove margin hacks (`marginLeft: '-8px'`, `width: calc(100% + 16px)`)
   - Replace local title components with `<PageTitle>` from T0a
   - Verify at desktop, tablet, and mobile
3. Known problem pages: `TaskQueue` (margin hack), `TaskDetail` (width calc hack; also has inline section components that should become `ContentCard` from T18b)
4. After migration, audit `App.tsx` outer padding — margin hacks may have been compensating for it

---

## Track 4 — Priority 1: Fix First

---

### T2 — VirtualizedDataTable crash fix

**Effort:** Low | **Risk:** High | **Criticality:** Critical

Two bugs. The first causes a crash on row click. The second causes incorrect selection behavior.

**Bug 1 — `geFieldValue` typo:**

1. Open `packages/react-components/src/components/VirtualizedDataTable/VirtualizedDataTable.tsx`
2. Rename `geFieldValue` → `getFieldValue` and update all callsites in the same file
3. Test: clicking any row should no longer throw

**Bug 2 — selection type mismatch:**

1. In the same file, find where `primaryUniqueKey` is used to look up rows in `selectedRows`
2. `primaryUniqueKey` is typed as `string` but `selectedRows` contains `number` values (or vice versa)
3. Normalize: cast both sides to `string` for the comparison, or fix the type definition
4. Test: selecting rows should toggle correctly and persist across re-renders

---

## Track 5 — Priority 2: Atoms

---

### T3 — Button

**Effort:** Low | **Risk:** Low | **Criticality:** Critical

The DS now specifies **four variants** (Primary, Secondary, Ghost, Destructive) and **two sizes** (Default, Large) plus icon-only rules. All fixes are in `packages/react-components/src/theme/components/MuiButton.ts` and `Button.tsx`.

**Instructions:**

1. **Font weight:** `fontWeight: 500` → `fontWeight: 600` in `root`
2. **Default size:** `padding: '12px 16px'`, `min-height: '40px'`, `min-width: '80px'`, `font-size: '14px'`. Replace any `paddingTop`/`paddingBottom` approach with this shorthand.
3. **Large size:** Add `size='large'` variant overrides: `padding: '14px 22px'`, `font-size: '15px'`. No min-width on large.
4. **Ghost variant:** The DS calls this `variant='text'` in MUI terms. Ensure the text button hover uses `customColors.primaryTint` background as a subtle circle effect — not a full-width fill. Check `MuiButton.ts` `text` variant overrides.
5. **Icon-only buttons:** Per DS spec, icon-only is always `btn-ghost` (`variant='text'`) at `40×40px`. The `IconButton` component handles this natively in MUI. Add a note in the Button Storybook: never use `variant='outlined'` (Secondary) for icon-only buttons. If there are existing `<Button variant='outlined'>` icon-only callsites, migrate them to `<IconButton>`.
6. **Remove hover box-shadow:** Delete `boxShadow` from `containedPrimary` and `containedError` hover states
7. **Primary hover:** Confirm `primary.dark` = `#397595` (--primary-hover). If so, `containedPrimary` hover `backgroundColor` is correct.
8. **Danger hover:** `containedError` hover → `#E05555`
9. **Disabled state:** Add `'&.Mui-disabled': { opacity: 0.45 }` to `root` — DS spec uses `opacity: 0.45` for all disabled buttons
10. **Loading state:** Replace inline `<CircularProgress>` (causes button width change) with: wrap label in `<span style={{ visibility: isLoading ? 'hidden' : 'visible' }}>`, render centered spinner via `position: absolute`. Change in `Button.tsx`, not just the theme file.
11. **Secondary hover:** Move `customButtons.secondary.backgroundHover` to the `outlined` variant only — it should not bleed onto contained buttons as a global default.

---

### T4 — Checkbox

**Effort:** Low | **Risk:** Low | **Criticality:** Critical

1. Open `packages/react-components/src/components/Checkbox/` styles
2. Replace near-gray variants: `customColors.lightGray` → `colors.lightGray`; `customColors.darkerGray`/`palette.draft.main` → `colors.darkGray`
3. Checked state: `primary.main` (`#1E6286`)
4. Disabled state: `opacity: 0.45` (matches DS spec and button disabled rule)

---

### T5 — Switch

**Effort:** Low | **Risk:** Low | **Criticality:** Critical

1. Apply same gray token cleanup as T4
2. On state: `primary.main`; error state: `error.main`
3. Add `error?: boolean` prop (IMS has this — needed for IS-1 migration). When `error={true}`, track color uses `error.main`.

---

### T6 — Tabs

**Effort:** Low | **Risk:** Low | **Criticality:** Critical

1. Open `packages/react-components/src/components/Tabs/Tabs.styles.ts`
2. Active indicator height: `2px` → `3px`
3. Active tab font weight: `bold` (700) → `600`
4. Inactive tab color: `text.primary` (black) → `colors.darkGray` (`#687277`)
5. Fix `active` prop DOM warning: wrap with `styled('div', transientOptions)<{ $active?: boolean }>`, rename prop to `$active`

---

### T7 — RadioButton

**Effort:** Medium | **Risk:** Low | **Criticality:** High

1. Selected/active border: `primary.main` (`#1E6286`)
2. Label gap: `8px` between circle and label text
3. Verify all four states: unselected, selected, hover, disabled (disabled at `opacity: 0.45`)

---

### T8 — Stepper rename

**Effort:** Low | **Risk:** Low | **Criticality:** High

1. Rename `StepIconComponent` → `Stepper` everywhere
2. `StyledStepIcon`: `25px` × `25px` → `22px` × `22px`
3. Inactive color: `action.disabled` → `colors.darkGray` (`#687277`)
4. Rename `ProgressStepper` → `StatusStepper` everywhere
5. Completed dot color: `success.status` (`#22C782`) → `success.main` (`#0DB38C`)

---

### T9 — Toast Notification

**Effort:** Medium | **Risk:** Low | **Criticality:** High

Replace `react-hot-toast` with MUI `Snackbar` + `Alert`.

**Instructions:**

1. Remove `react-hot-toast` dependency
2. Create `packages/react-components/src/components/Toast/ToastProvider.tsx` — context provider managing a toast queue; exposes `showToast({ message, variant })` via context
3. Mount one MUI `Snackbar` per queued toast. Position: `top-right` desktop/tablet, `bottom-center` mobile (≤640px)
4. Inside each `Snackbar`, render MUI `Alert` with `severity` from `variant`. Auto-dismiss after 2200ms.
5. Theme `Alert` variants in `MuiAlert.ts`:
   - `success`: `colors.black` (`#232323`) background, white text
   - `error`: `error.main` background, white text
6. Export `useToast()` hook — callers use `showToast({ message, variant: 'success' })`
7. Mount `<ToastProvider>` in `App.tsx` replacing `<Toaster>`
8. Replace all `renderSuccessToast` / `renderErrorToast` callsites

---

## Track 6 — Priority 3: Form Atoms

Do these as a block — partial migration creates mixed state.

---

### T11 — Input label migration (floating → fixed)

**Effort:** Medium | **Risk:** Medium | **Criticality:** Critical

1. Find all `<Input` usages without `ExternalLabel` wrapper — add `<ExternalLabel label="...">` and remove `label` prop from `<Input>`
2. Once all callsites migrated: remove floating-label overrides from `MuiInputLabel.ts` and `MuiInputBase.ts`
3. Add missing focus state to `MuiOutlinedInput.ts`:
   ```ts
   '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
     borderColor: props.theme.palette.primary.main,
     boxShadow: '0 0 0 3px rgba(30,98,134,0.12)',
   },
   ```
4. Confirm all Input variants (default, filled, focused, error, disabled) in Storybook

---

### T12 — Dropdown consolidation + List component

**Effort:** Medium | **Risk:** Medium | **Criticality:** Critical

The DS now formally defines **List** as a standalone primitive that Dropdown composes. Build List first, then update Dropdown.

**Part A — List component (new build)**

1. Create `packages/react-components/src/components/List/List.tsx`
2. Supported option variants (all rendered as `MenuItem` internally):
   - Plain text
   - With leading checkbox (`variant='checkbox'`)
   - With leading radio (`variant='radio'`)
   - With leading icon (`icon` prop)
   - Title + subtitle (`subtitle` prop on ListOption)
   - With trailing badge or count (`trailing` prop)
3. Grouped list: accepts `sections: { header: string, options: ListOption[] }[]` prop
4. Empty state: when `options` array is empty, render centered icon + "No results" + optional subtext
5. Option states: resting, hover (`--light-gray` background), selected (`--primary-tint` background, `--primary` text), disabled (`opacity: 0.4`, non-interactive)
6. Export from `packages/react-components/src/index.ts`

**Part B — Dropdown consolidation**

1. Rebuild `Dropdown` to use `ExternalLabel` for the label; use `List` internally for options
2. Remove floating-label overrides
3. Add `actions` prop — sticky footer with Clear + Apply buttons (as shown in toolbar chip dropdowns)
4. Migrate all `DropdownWithLabel` callsites to `Dropdown` + `ExternalLabel`; delete `DropdownWithLabel`
5. Focus ring: `--primary` border + `rgba(30,98,134,0.12)` box-shadow
6. Add `variant='checkbox'` and `variant='radio'` — delegates to List's option variants
7. Add `displayChips?: boolean` — selected values as `Chip variant='selectable' size='small'` with `onDelete`; overflow shows `+N`
8. Add `clearable?: boolean` — renders × button in trigger when value selected
9. **`DropdownMulti` decision:** If multi-select is fully covered by `variant='checkbox'`, delete `DropdownMulti` and migrate callsites. If it has distinct behavior, absorb as `multiple?: boolean` on `Dropdown`. Either way, `DropdownMulti` does not survive this ticket.
10. Delete `Filters` and `QuickFiltersBaseModal` — covered by `Dropdown variant='checkbox'` and `variant='radio'`

---

### T13 — ExternalLabel

**Effort:** Low | **Risk:** Low | **Criticality:** Critical

1. Label color: `text.primary` (`#232323`) — no near-gray variant
2. Required indicator: `error.main` (`#FF6060`)

---

### T14 — InputHelper + RequiredLabel

**Effort:** Low | **Risk:** Low | **Criticality:** High

1. Confirm helper text uses `colors.darkGray` and error text uses `error.main`
2. No code changes expected — documentation pass only if tokens are correct

---

### T15 — PhoneInput

**Effort:** Low | **Risk:** Low | **Criticality:** High

1. Replace `palette.draft.main` (`#6D787B`) with `colors.darkGray` (`#687277`)
2. Replace `customColors.darkerGray`/`customInput.borderFilled` with canonical tokens
3. Country picker divider: `customInput.border` (`#C1C3C4`) in both filled and hover states

---

## Track 7 — Priority 4: Tables + Record Forms

---

### T16a — DataTable visual alignment

**Effort:** Low | **Risk:** Medium | **Criticality:** Critical

6 confirmed gaps. Fix all six in a single PR.

1. `CommonCell` font-size: `16px` → `14px`
2. `CommonCell` padding: `16px` → `16px 12px`
3. `HeadCell` background: add `colors.lightGray` (`#F9F9F9`)
4. `HeadCell` font color: `text.secondary` → `text.primary`
5. `HeadCell` padding: `12px` override
6. First visible `HeadCell` and `RowCell`: `padding-left: 24px` — pass `isFirstVisible?: boolean` prop from `Head.tsx`; do not use `:first-of-type` (checkbox th is always in DOM)
7. `StyledTableRow` hover: `action.hover` → `#F7FAFC`
8. Row height on `RowCell`: `80px` → `56px`
9. Table wrapper: `border-radius: 16px`, `border: 1px solid colors.divider`, `overflow: hidden`
10. Sticky actions column: replace `box-shadow` with `border-left: 1px solid colors.divider`
11. Sticky pinned column: replace `box-shadow` with `border-right: 1px solid colors.divider`

---

### T16b — DataTable multiselect variant

**Effort:** Medium | **Risk:** Medium | **Criticality:** Critical

1. Add `multiselect?: boolean` prop
2. When `true`: render checkbox column first in both `Head` and each `Row`
3. Add `BulkActionBar` above table:
   - Always visible; count hidden when 0 selected
   - Action buttons `--mid-gray` until 1+ rows selected; activate on first selection
   - `bulkActions: { label: string, onClick: (selectedIds: string[]) => void, danger?: boolean }[]` prop
4. Selected row background: `colors.primaryTint` (`#EAF8FF`)
5. Select-all: checked (all), unchecked (none), indeterminate (some) — set MUI Checkbox `indeterminate` prop

---

### T16c — DataTable implementation convergence

**Effort:** Medium | **Risk:** Medium | **Criticality:** Critical

**Depends on T2.**

1. Add `virtualize?: boolean` prop to `DataTable`
2. `virtualize={false}` (default): existing `DesktopTable` path
3. `virtualize={true}`: VirtualizedDataTable TanStack Virtual logic, moved into `DesktopTable` as a conditional path
4. `VirtualizedDataTable` → deprecated re-export of `<DataTable virtualize>` — mark `@deprecated`
5. `DesktopTable` stays internal — not exported from `index.ts`
6. Find-and-replace callsites: `VirtualizedDataTable` → `<DataTable virtualize>`

---

### T16d — DataTable column-level sorting

**Effort:** Low | **Risk:** Low | **Criticality:** Medium

Server-side only — component emits sort change; parent re-fetches.

**Visual spec:** Sortable headers render label + two-arrow icon always visible. Both arrows at 35% opacity when unsorted; active direction full opacity in `--primary`. Click cycles: unsorted → asc → desc → unsorted. One column sorted at a time.

1. Add `onSortChange?: (sort: { field: string; direction: 'asc' | 'desc' } | null) => void` to `IDataTableProps`
2. Add sort state to `DataTable`
3. Pass `sortState` + `handleSortChange` down to `DesktopTable` → `Head`
4. Sortable headers: MUI `TableSortLabel`; `active` and `direction` from sort state
5. Always-visible icon: `.MuiTableSortLabel-icon { opacity: 0.35 !important }`, active: `opacity: 1 !important`
6. `MobileTable`: `isSortable` ignored on mobile

---

### T17 — StickyFooter (Page Footer)

**Effort:** Medium | **Risk:** Low | **Criticality:** Critical

The DS now calls this **Page Footer** and has updated the cancel button rule and prop API.

**Instructions:**

1. `position: sticky` → `position: fixed; bottom: 0; left: 0; right: 0`
2. Add inner wrapper: `max-width: 1280px; margin: 0 auto; padding: 0 40px` (tablet: `0 24px`, mobile: `0 16px`)
3. Remove `$applyNegativeMargin` hack
4. Default layout: `justify-content: flex-end`
5. **Cancel button variant rule:** Ghost (`variant='text'`) on desktop/tablet; Secondary (`variant='outlined'`) on mobile. The outlined border balances the filled primary button in the constrained side-by-side mobile layout.
6. Add `adornment?: ReactNode` prop — left-aligned on desktop (total, checkbox), full-width row above buttons on mobile. Rename existing `leftContent?` → `adornment` if it exists.
7. Add `validationError?: string` prop — renders error icon + message above buttons on desktop (right-aligned), above button row on mobile (left-aligned). Replace existing `errorMessages: string[]` + `ErrorTooltip` with this.
8. Mobile layout (≤640px): buttons full-width side-by-side (`flex: 1` each), adornment above buttons as full-width row
9. Add body padding: `~88px` padding-bottom when footer is mounted — `useEffect` on `document.body`
10. Prop cleanup: remove `isDisabledRightButton` (per always-enabled CTA rule)

---

### T18 — Record Card redesign

**Effort:** Medium | **Risk:** Low | **Criticality:** Critical

The DS now clearly names this component **Record Card** — it is the card-view equivalent of a table row, rendered by `DataTable` when the user switches to card/mobile view. This is distinct from `ContentCard` (detail page sections). The existing `Card` component in `packages/react-components` maps to this concept.

**Visual spec:**

- Header: `--light-gray` bg, border-bottom `--divider`, padding `16px`. Title (`16px/600`) + optional badge (inline right of title) + optional subtitle below title + kebab far right.
- Divider: `1px solid --divider` between header and body, and between body and footer.
- Body: 2-column label/value grid.
- Footer: row actions as secondary buttons (0–3).
- No shadow. Border: `1px solid --divider`.

**Instructions:**

1. Rename component to `RecordCard` or keep `Card` with updated spec — either is acceptable, but update DS documentation to match
2. Remove `box-shadow` from wrapper
3. Header: add `CardHeaderLeft` (`flex: 1; min-width: 0; flex-direction: column; gap: 4px`); right slot `flex-shrink: 0; align-self: flex-start`
4. Reduce footer spacer from 24px to 16px
5. Label: `14px/600 text.primary`; Value: `14px/400 text.primary`
6. New props:
   - `subtitle?: string` — `13px/400 --dark-gray` below title
   - `badge?: Pick<BadgeProps, 'label' | 'color'>` — inline beside title (see T34 — this is `Badge`, not Chip)
   - `headerAction?: ReactNode` — rendered in right slot before kebab, `align-self: center`
7. Replace `customColors.cardDisabled` with `colors.darkGray`
8. Find all callsites: `grep -rn "<Card " apps/clients/molo/src apps/clients/ims-frontend/src` — prop API is additive; no callsite changes required

---

### T18b — ContentCard (new build)

**Effort:** Medium | **Risk:** Low | **Criticality:** Critical

For detail page sections (Customer, Units, Notes, etc.). Border only, no shadow. The DS specifies four optional independent props: `subtitle`, `textButton`, `kebab`, `collapsible`.

**Instructions:**

1. Create `packages/react-components/src/components/ContentCard/ContentCard.tsx`
2. Props:
   - `title: string`
   - `subtitle?: string` — `14px/400 --dark-gray` below title
   - `textButton?: { label: string, onClick: () => void }` — ghost text button in header right slot
   - `kebab?: MenuItem[]` — overflow menu in header right slot, using `Menu` component from T38
   - `collapsible?: boolean` — default `false`
   - `defaultOpen?: boolean` — default `true`, only when `collapsible={true}`
   - `children: ReactNode`
   - `className?: string`
3. Card shell: `background: white`, `border: 1px solid colors.divider`, `border-radius: 16px`, `padding: 24px`, `display: flex; flex-direction: column; gap: 16px`. Mobile (≤640px): `padding: 16px`
4. Header: `display: flex; align-items: flex-start; justify-content: space-between; gap: 12px`
5. Title: `18px/600 text.primary`. Mobile: `16px`
6. Divider: `1px solid colors.divider` — always visible; hidden only when collapsed (body hides, divider hides)
7. Collapsible: chevron left of title; click anywhere on header toggles state. Chevron: `ExpandMore` (open) / `ChevronRight` (closed). Use MUI `Collapse` for animation.
8. Deprecate `Block`, `ActionBlock`, `Collapse` for card-shaped surfaces — add `@deprecated` JSDoc pointing to `ContentCard`
9. In two-column page layouts, `ContentCard` width is determined by the layout grid — do not set explicit widths on the card itself

---

### T18c — ExpandableCard (new build)

**Effort:** Medium | **Risk:** Low | **Criticality:** High

A new component not in the previous proposal. Used for reservation cards and booking unit blocks — anywhere a record needs a collapsible summary header that reveals structured content.

**Structure (three slots):**

1. **Header** — shaded (`--light-gray` bg), always clickable, collapses the whole card
2. **Body** — primary content: form fields, read-only data, unit total row
3. **Sub-sections** — optional repeatable mini-accordions stacked below the body, each separated by a `border-top: 1px solid --divider`

**MUI implementation:** Outer card = `Accordion + AccordionSummary + AccordionDetails`. Each sub-section is a separate `Accordion` inside `AccordionDetails` — **not** nested inside the outer Accordion. Set `sx={{ flexDirection: 'row' }}` on AccordionSummary to put chevron on the left.

**Instructions:**

1. Create `packages/react-components/src/components/ExpandableCard/ExpandableCard.tsx`
2. Props:
   - `title: string` — header label
   - `summaryValue?: string` — right-aligned value in header (e.g. "$420.00")
   - `kebab?: MenuItem[]` — overflow menu; does not trigger collapse
   - `children: ReactNode` — fully open slot (form fields, key-value pairs, nested accordions)
   - `defaultExpanded?: boolean` — default `true`
3. Header styles: `--light-gray` background, `border-bottom: 1px solid --divider` when expanded, chevron icon button left, title `16px/600`, summary value `16px/600 --black` right-aligned, kebab far right
4. Body: white background, `padding: 16px 24px`
5. Sub-section API: export a `ExpandableCardSection` companion component with props `title: string`, `actions?: ReactNode` (e.g. "+ Add" ghost button), `children: ReactNode`. Each renders as a mini-Accordion inside the parent's body slot.
6. Deprecate `AccordionForm` for this use case — add `@deprecated` JSDoc

---

### T18d — Stat Card (new build)

**Effort:** Low | **Risk:** Low | **Criticality:** Medium

KPI/metrics cards for dashboard surfaces. Not in the previous proposal.

**Instructions:**

1. Create `packages/react-components/src/components/StatCard/StatCard.tsx`
2. Props: `label: string`, `value: string | number`, `delta?: { value: string, direction: 'up' | 'down' | 'neutral' }`
3. Styles: `background: white`, `border: 1px solid --divider`, `border-radius: 12px`, `padding: 20px`
4. Label: `12px/600 uppercase 0.5px tracking --dark-gray`
5. Value: `28px/600 --black` (use `22px` for longer values like currency)
6. Delta: small arrow SVG + text. `direction='up'` → `--success`; `direction='down'` → `--error`; `direction='neutral'` → `--dark-gray`

---

### T19 — Modal rebuild

**Effort:** High | **Risk:** Medium | **Criticality:** High

**Updated sizes from the HTML north star** (different from original proposal):

- Confirmation modal: `360px` (unchanged)
- Form Modal Small: `480px` (was 480 — unchanged)
- Form Modal Medium: `640px` (was 620 — updated)
- Max-height: **`80vh`** for all modals (was `calc(100vh - 48/64px)`)

**Part A — `ContentModal` (Form Modal):**

1. Create `packages/react-components/src/components/ContentModal/ContentModal.tsx`
2. Two sizes via `size` prop: `'sm' | 'md'`
   - `sm`: `max-width: 480px`
   - `md`: `max-width: 640px`
3. Max-height: `80vh` — header and footer fixed, body scrolls independently
4. Structure: fixed header → scrollable body → fixed footer
5. Header: `padding: 24px 24px 16px`; title (`20px/600`); optional subtitle (`14px/400`); X close button top-right
6. Scrollable body: `padding: 0 24px 16px`, `overflow-y: auto`
7. Footer: `padding: 16px 24px 24px`, `border-top: 1px solid --divider`, Cancel (ghost) left + primary action right
8. `border-radius: 16px`, `box-shadow: var(--shadow-lg)`, `background: white`
9. Backdrop: `rgba(0,0,0,0.4)`, click-outside closes unless `preventClose={true}`
10. Props: `size?: 'sm' | 'md'` (default `'sm'`), `title: string`, `subtitle?: string`, `onClose: () => void`, `onSubmit?: () => void`, `submitLabel?: string`, `cancelLabel?: string`, `meta?: ReactNode`, `children: ReactNode`, `preventClose?: boolean`, `isLoading?: boolean`
11. Mobile (≤640px): render as Bottom Sheet (Part C)
12. Deprecate `FormModal` and `ModifyModal` — add `@deprecated` JSDoc pointing to `ContentModal`
13. Migrate `GenericModal` callsites; delete once migrated

**Part B — `ConfirmationModal`:**

1. Create `packages/react-components/src/components/ConfirmationModal/ConfirmationModal.tsx`
2. Fixed: `360px`, `max-width: calc(100vw - 32px)`
3. Header: `icon?: ReactNode` slot — DS shows optional contextual icon (e.g. `warning_amber`) left of title. When present, icon renders flex-inline left of `modal-header-text`.
4. Title: `20px/600`; body text: `14px --dark-gray`
5. Footer: no border, Cancel (ghost) + action button right-aligned
6. `border-radius: 16px`, `padding: 24px`, `box-shadow: var(--shadow-lg)`
7. Props: `title: string`, `body?: string`, `confirmLabel?: string`, `cancelLabel?: string`, `onConfirm: () => void`, `onCancel?: () => void`, `confirmVariant?: 'primary' | 'danger'`, `icon?: ReactNode`, `isLoading?: boolean`
8. Deprecate `ActionModal` and `ConfirmModal` — `@deprecated` JSDoc
9. Migrate all callsites

**Part C — Bottom Sheet (mobile variant of `ContentModal`):**

1. When `ContentModal` renders on mobile (≤640px), switch to `Drawer anchor="bottom"`
2. `border-radius: 16px 16px 0 0`, `height: auto; max-height: 80vh`
3. Drag handle: centered pill, `36×4px`, `border-radius: 2px`, `--mid-gray`, `padding: 12px 0 0`
4. Footer buttons: full-width side-by-side (`flex: 1`)
5. iOS scroll lock: `document.body` `position: fixed` on open; restore on close
6. `DrawerOrModal` becomes private implementation detail — remove from `index.ts` export

---

### T20 — Alert (new build — replaces InlineBanner proposal)

**Effort:** Medium | **Risk:** Low | **Criticality:** High

> **Name change from original proposal:** The DS names this component **Alert**, not InlineBanner. The API has also changed: `type` instead of `variant`, `title` as required (not `message`), `description` as optional body text.

**Instructions:**

1. Build `packages/react-components/src/components/Alert/Alert.tsx`
2. Props:
   - `type: 'info' | 'success' | 'warning' | 'error'` — required
   - `title: string` — required; short scannable heading
   - `description?: string` — supporting detail beneath title; omit for title-only alerts
   - `action?: { label: string, onClick: () => void }` — ghost text button on the right
   - `onDismiss?: () => void` — renders × icon button; omit for persistent alerts
3. Structure: icon (left, `flex-shrink: 0`) → body (`flex: 1`, title + description stacked `gap: 4px`) → actions slot (right, `flex-shrink: 0`). Base: `display: flex; align-items: flex-start; gap: 12px; padding: 16px; border-radius: 12px; border: 1px solid`
4. Variant styles (from DS HTML):
   - `info`: background `--primary-tint` (`#EAF8FF`), border `#b3d9ef`, icon `--primary`
   - `success`: background `--success-bg` (`#e3faf3`), border `--success-border` (`#7de0c2`), icon `--success`
   - `warning`: background `--warning-bg` (`#fdf8e1`), border `--warning-border` (`#f5d800`), icon `--warning`
   - `error`: background `--error-bg` (`#fff0f0`), border `--error-border` (`#ffb3b3`), icon `--error`
5. Title: `14px/600 --black`. Description: `14px/400 --black`. Action button: ghost text, `14px/600`. Dismiss: ghost icon button.
6. Icon: use Material Icons Outlined; `info_outline` for info, `check_circle` for success, triangle-warning SVG for warning, circle-error SVG for error
7. Migrate `PendingActionAlert` to `<Alert type='warning'>`
8. Migrate `SurchargeBlock` warning to `<Alert type='info'>` or `'warning'`

---

## Track 8 — Priority 5: Build New

---

### T21 — VesselStrip generalization

**Effort:** Low | **Risk:** Low | **Criticality:** Medium

1. Add `actionLabel?: string` prop
2. Remove hardcoded `{t('taskManagement.vesselStrip.change')}` — replace with `{actionLabel}`
3. Rename `onChangeClick` → `onActionClick`
4. Update all callsites: `grep -rn "VesselStrip" apps/clients/molo/src` — pass `actionLabel="Change" onActionClick={...}`
5. Verify export from `packages/react-components/src/index.ts`

---

### T22 — Pricing Rail (new build)

**Effort:** Medium | **Risk:** Low | **Criticality:** High

Documented in `marine-design-system.md`, used in prototypes, no React equivalent.

**Instructions:**

1. Read the Pricing Rail entry in `marine-design-system.md` before writing code
2. Build `packages/react-components/src/components/PricingRail/PricingRail.tsx`
3. Props: `lineItems: { label: string, value: string, muted?: boolean }[]`, `total: { label: string, value: string }`, `coupon?: { code: string, onRemove: () => void }`, `className?: string`
4. Visual: label/value two-column layout; divider before total; total bold; coupon chip with remove action
5. Mobile: collapses to footer panel — implement per DS spec

---

### T38 — Menu (new build)

**Effort:** Medium | **Risk:** Low | **Criticality:** Medium

1. Build `packages/react-components/src/components/Menu/Menu.tsx`
2. Props: `items: MenuItem[]`, `trigger?: ReactNode`, `aria-label?: string`
   ```ts
   type MenuItem =
     | {
         label: string;
         onClick: () => void;
         icon?: ReactNode;
         danger?: boolean;
         disabled?: boolean;
       }
     | { divider: true };
   ```
3. Default trigger: `IconButton` with `MoreVert` icon
4. Component owns open/close state internally
5. Popover: `box-shadow: var(--shadow-lg)`, `border-radius: 8px` (DS: `--radius-md`), right-aligned
6. Items: `14px/500`, `12px` vertical padding, hover `--light-gray` background
7. `danger={true}`: label color `--error`, always last, separated by divider
8. Disabled: `--mid-gray` color, `pointer-events: none`
9. Mobile (≤640px): render as bottom sheet (no header, drag handle only) — use `DrawerOrModal` as primitive
10. Identify the 3–5 highest-traffic inline kebab menus and migrate as proof of concept

---

### T39 — SearchInput (new build)

**Effort:** Low | **Risk:** Low | **Criticality:** Medium

1. Build `packages/react-components/src/components/SearchInput/SearchInput.tsx`
2. Props: `value: string`, `onChange: (value: string) => void`, `placeholder?: string`, `disabled?: boolean`, `onClear?: () => void`
3. Base: MUI `OutlinedInput` with `Search` icon in `--dark-gray` as `startAdornment`
4. When `value` non-empty + `onClear` provided: clear `IconButton` as `endAdornment`
5. No submit behavior — filter input only; callers debounce

---

### T41 — SideDrawer (new build)

**Effort:** Medium | **Risk:** Low | **Criticality:** High

**Updated widths from DS HTML:** Small = `400px`, Large = `600px` (was `460px` default in original proposal).

1. Create `packages/react-components/src/components/SideDrawer/SideDrawer.tsx`
2. Props:
   - `open: boolean`
   - `onClose: () => void`
   - `title: string`
   - `subtitle?: string`
   - `children: React.ReactNode`
   - `footer?: React.ReactNode`
   - `size?: 'small' | 'large'` — default `'small'` (400px); `'large'` = 600px
3. Structure: `Drawer anchor="right"` → `DrawerHeader` (flex-shrink:0, padding: 24px 24px 16px, title + optional subtitle + close icon) → `DrawerBody` (flex:1, overflow-y:auto, padding: 0 24px 16px) → `DrawerFooter` (flex-shrink:0, border-top, padding: 16px 24px 24px)
4. `MuiDrawer.ts` theme override: `display: flex; flex-direction: column; box-shadow: var(--shadow-lg); max-width: 95vw`
5. Footer: secondary left, primary right (`justify-content: flex-end`)
6. Deprecate `FiltersModal` and `OptionSelectorModal` — `@deprecated` pointing to `SideDrawer`

---

### T43 — Toolbar (new build)

**Effort:** Medium | **Risk:** Low | **Criticality:** High

The DS defines a Table Toolbar as a distinct component — not just a collection of filters. It includes the search input, filter chips (each with its own dropdown), a "More filters" secondary button, and a results count row.

**Instructions:**

1. Build `packages/react-components/src/components/Toolbar/Toolbar.tsx`
2. Props:
   - `search?: { value: string, onChange: (v: string) => void, placeholder?: string }` — renders `SearchInput`
   - `filters?: FilterConfig[]` — each renders as a `Filter` chip (see T40)
   - `moreFilters?: { count?: number, onClick: () => void }` — renders "More filters" secondary button with optional badge
   - `resultCount?: { shown: number, total: number }` — renders count row below toolbar
3. `FilterConfig`: `{ label: string, variant: 'list' | 'date' | 'search', options?: ..., value: ..., onChange: ... }`
4. Layout: `display: flex; align-items: center; gap: 8px` (toolbar row); results count sits below in its own row as `14px --dark-gray`
5. This replaces the pattern of building toolbar rows inline per page. Existing per-page filter toolbars can migrate to this component during the page migration (T0b).

---

### T44 — Data Display: Avatar, AvatarStack, Skeleton (new build)

**Effort:** Low | **Risk:** Low | **Criticality:** Medium

New section in the DS not covered by the original proposal.

**Instructions:**

1. Build `packages/react-components/src/components/Avatar/Avatar.tsx`
   - Props: `initials: string`, `size?: 'sm' | 'md' | 'lg'` (sm=28px, md=36px, lg=48px), `color?: string`, `bg?: string`
   - Default: `--primary-tint` bg, `--primary-hover` text
   - `border-radius: 8px` (`--radius-md`) — not circular; the DS shows rounded square avatars
2. Build `AvatarStack` — renders overlapping avatars with `+N` overflow
   - Props: `avatars: AvatarProps[]`, `max?: number` (default 3)
   - Overlap: `-8px` negative margin on each avatar after the first
3. Build `Skeleton` — shimmer placeholder for loading states
   - Props: `width?: string | number`, `height?: string | number`, `variant?: 'text' | 'rect' | 'circle'`, `borderRadius?: string`
   - Animation: shimmer from `--light-gray` to `#e0e0e0` (same direction as MUI Skeleton default)
   - Note: MUI already has `Skeleton` — wrap it with DS-aligned defaults rather than rebuilding from scratch

---

## Track 9 — Priority 6: Page-Level Fixes + Cleanup

---

### T23 — Delete zero-value wrapper components

**Effort:** Low | **Risk:** Low

Delete `CommonTitle`, `BackToButton`, `ButtonsWrapper`, `Row`, `WhiteBoxWrapper`. Replace with `<Typography>`, `<Button variant='text'>`, MUI `<Box>` or `<Stack>`.

---

### T24 — RecordView fixes

**Effort:** Low | **Risk:** Low | **Criticality:** High

**Depends on T23.**

> **Updated from original:** The DS H1 is now **32px**. Do not change `StyledDetailTitle` from 32px to 28px — 32px is correct per the updated spec. Only change it if the font weight is wrong (should be 600).

1. `Title` font weight: confirm `600` — do not change size
2. `StatusIconButton`: `color: black` → `color: ${theme.palette.text.primary}`
3. Replace `customColors.lightGray` on dropdown items with `colors.lightGray`
4. Replace duplicate `BackToButton` instances with a single responsive one (or just `<Button variant='text'>` with responsive display)

---

### T25 — TabsView fixes

**Effort:** Low | **Risk:** Low | **Criticality:** Medium

**Depends on T23.**

1. Replace `<CommonTitle>` with direct title + breadcrumb markup
2. Remove `StyledActionButton` margin hack; fix the root margin on the Tabs component instead

---

### T26 — FilterListView token fix

**Effort:** Low | **Risk:** Low | **Criticality:** Medium

1. `customColors.darkGray` (resolves to MUI `grey[500]` = `#9E9E9E`) → `colors.darkGray` (`#687277`)
2. `customColors.lightGray` → `colors.lightGray` (`#F9F9F9`)

---

### T27 — Toggle visual fix

**Effort:** Low | **Risk:** Low | **Criticality:** Medium

`Toggle` = the rectangular segmented button group (not the Switch/toggle which is already correct). Three issues: onClick bug, hardcoded 2-option API, wrong visual style.

1. **Fix onClick bug:** Remove `onClick` from each `<ToggleButton>` — they fire with wrong value. `ToggleButtonGroup.onChange` handles selection.
2. **Fix API:** Replace `option1`/`option2` props with `options: ToggleOption[]`; add `disabled?: boolean` to `ToggleOption`
3. **Fix visual style:**
   - Group: `border-radius: 8px`, `border: 1px solid --primary`, `overflow: hidden`, white bg
   - Buttons: `padding: 10px 16px`, divider `border-right: 1px solid --primary`, last button no right border
   - Active: `--primary-light` (`#3689B2`) bg, white text
   - Inactive: white bg, `--primary` text
4. Update callsites: `grep -rn "<Toggle " apps/clients/molo/src` — replace `option1`/`option2` with `options={[...]}`

---

### T28 — NavbarHeader token fixes

**Effort:** Low | **Risk:** Low | **Criticality:** Medium

1. `customButtons.secondary.backgroundHover` → `colors.primaryTint` (`#EAF8FF`)
2. Replace remaining near-gray/near-primary-tint variants with canonical tokens

---

## Track 10 — Priority 7: Decisions Already Made

---

### T29 — TimePicker rebuild

**Decision made: rebuild to DS spec**

1. Remove deprecated MUI X `TimePicker`, `TimePickerInput`, `TimePeriodPicker`, `TimeDesktopModal`, `TimeMobileModal`, `ClockViewControl`
2. Rebuild as single `TimePicker`: text input + AM/PM toggle (desktop), bottom sheet (mobile)
3. Props: `value: string | null`, `onChange: (value: string) => void`, `label?: string`, `disabled?: boolean`, `error?: string`
4. Use `ExternalLabel` for label
5. Migrate all callsites

---

### T30 — NestedDropdown token alignment

**Decision made: align to DS color scale**

Replace bespoke `customNestedDropdown.*` namespace with DS tokens:

- `customNestedDropdown.buttonText` → `primary.main`
- `customNestedDropdown.buttonBorder` → `customInput.border`
- `customNestedDropdown.buttonBorderHover` → `colors.darkGray`
- `customNestedDropdown.buttonBackgroundHover` → `colors.lightGray`
- `customNestedDropdown.menuBorder` → `colors.divider`
- `customNestedDropdown.menuItemBgSelected` → `colors.primaryTint`
- `customNestedDropdown.menuItemBgHover` → `colors.lightGray`
- `customNestedDropdown.menuItemText` → `text.primary`
- `customNestedDropdown.menuItemIcon` → `colors.darkGray`

Remove `customNestedDropdown` namespace from `palette.ts`.

---

### T31 — Column header label color

**Decision made: `--black` (`#232323`)**

1. `Card.styles.ts`: `customColors.labelGray` → `text.primary`
2. `Collapse.styles.ts`: same
3. Search remaining `customColors.labelGray` references — replace all
4. Remove `customColors.labelGray` from `palette.ts`

---

### T32 — Selected row background

**Decision made: `--primary-tint` (`#EAF8FF`)**

1. `ContactList.styles.ts`: `customColors.grayishBlue` → `colors.primaryTint`
2. Search remaining `customColors.grayishBlue` — replace all
3. Remove `customColors.grayishBlue` from `palette.ts`

---

### T33 — Success green

**Decision made: `#0DB38C`**

1. `palette.ts`: `success.main` = `#0DB38C`
2. Remove `customColors.teal` — now identical to `success.main`
3. Replace all hardcoded `#08E4A2` / `customColors.teal` with `success.main`

---

## Track 11 — Priority 8: Consolidation + Renames

---

### T34 — Badge + Chip consolidation

**Effort:** Medium | **Risk:** Low | **Criticality:** High

The DS separates two distinct concepts that are currently conflated:

**Badge** = non-interactive status label with dot (vessel/reservation/payment status). CSS class `badge`. Variants: `success`, `primary`, `warning`, `danger`, `default`, `outline`, `orange`, `info`.

**Chip** = interactive filter/selection element in toolbars. CSS class `chip` / `chip-active`.

**Tag/Pill** = non-interactive category label. CSS class `pill`. Variants: neutral and primary color.

**Current problem:** The codebase `Chip` component conflates all three. The DS wants them separate.

**Instructions:**

1. **Rename/rebuild `Chip` → `Badge`** for non-interactive status display:
   - `variant`: maps to `success | primary | warning | danger | default | outline | orange | info`
   - Always has a colored dot via `dot?: boolean` prop
   - `border-radius: 100px`, `font-size: 13px`, `font-weight: 500`, white text (except warning = black text)
   - No hover, no ripple — `disableRipple`, `clickable={false}`

2. **Keep `Chip` for interactive filter chips only** (the toolbar pattern):
   - Rest: `--divider` border, white bg, `--dark-gray` text, `expand_more` icon
   - Active (`selected={true}`): `--primary` text, `--primary-tint` bg, count badge inside
   - No standalone `color` prop — chips are not status indicators

3. **Add `Tag` (Pill)** for category labels (vessel type, etc.):
   - Neutral: `--light-gray` bg, `--dark-gray` text
   - Primary: `--primary-tint` bg, `--primary` text
   - `border-radius: 100px`, `font-size: 13px`

4. **Migrate existing `Chip` callsites:**
   - `variant='status'` → `Badge` with appropriate `variant`
   - `variant='pill'` → `Tag` (neutral or primary)
   - `variant='financial'` → `Badge` with appropriate semantic color
   - `variant='filter'` → `Chip` (toolbar context) or `Toggle` (always-visible row)
   - `variant='color'` / `variant='selectable'` → map to Badge/Chip/Tag as appropriate

5. **`TimeChipGrid`:** Replace with `Chip` items in `display: flex; flex-wrap: wrap; gap: 6px`. Move slot generation logic to a utility. Delete `TimeChipGrid`.

---

### T35 — PaymentMethodSummaryBlock → PaymentMethodList

**Effort:** Low | **Risk:** Low

Rename component, update export, migrate callsites.

---

### T36 — AutoCompleteSearch casing fix

**Effort:** Low | **Risk:** Low

Rename `AutoCompleteSearch` → `AutocompleteSearch` (follows MUI `Autocomplete` convention). Update file, export, all callsites.

---

### T37 — QuantityCounter → QuantityStepper

**Effort:** Low | **Risk:** Low

Rename `QuantityCounter` → `QuantityStepper`. Update file, export, all callsites.

---

### T40 — Filter (FilterButton rename + variant expansion)

**Effort:** Medium | **Risk:** Low | **Criticality:** High

`FilterButton` → `Filter`. The filter chip that lives in the toolbar — it is the trigger for the Toolbar (T43) filter pattern.

1. Rename `FilterButton` → `Filter` everywhere
2. Add `variant?: 'list' | 'search' | 'date' | 'custom'` (default `'list'`)
3. `variant='list'` — dropdown list of checkboxes; `multiple` for multi-select
4. `variant='search'` — list with search input at top
5. `variant='date'` — date/date-range picker surface
6. `variant='custom'` — `children` prop for arbitrary surface
7. Add `count?: number` — badge when > 0
8. Add `pending?: boolean` — orange dot for unsaved state
9. Deprecate `FilterOptionChip` — delete after callsite migration
10. Migrate remaining `Chip variant='filter'` callsites: `grep -rn "variant.*filter" apps/clients/molo/src`

---

### T42 — EmptyState consolidation

**Effort:** Low | **Risk:** Low | **Criticality:** Medium

Consolidate `EmptyState`, `NoItems`, `SearchNotFound`, `NoFilesFound` → single `EmptyState`.

**Inline layout** (full list/table pages): centered title + optional subheader + optional CTA button.
**Icon layout** (cards/panels): 80px icon in `--mid-gray`, centered label, optional CTA.

Props: `layout?: 'inline' | 'icon'`, `title: string`, `subheader?: string`, `icon?: ReactNode`, `actions?: ReactNode`

Migrate all callsites; delete `NoItems`, `SearchNotFound`, `NoFilesFound`.

---

### T43b — DatePickerWithActions migration → DatePickerInput

**Effort:** Low | **Risk:** Low | **Criticality:** High

`DatePickerWithActions` commits on outside-click — wrong interaction model.

1. Find all callsites: `grep -rn "DatePickerWithActions" apps/clients/molo/src`
2. Replace with `DatePickerInput` — requires `name` prop; wrap with `ExternalLabel`; remove Cancel/Save footer buttons
3. Delete `DatePickerWithActions` once all callsites migrated

---

## Sequencing Summary

```
Week 1–2
  T1   Token system expansion + palette.black bug fix    ← unblocks all token work
  T2   VirtualizedDataTable crash fix                    ← live bug
  T0a  Page layout wrapper components                    ← unblocks all page work
  [Decision] IMS theme strategy                         ← must be made before IS-series

Week 2–4
  T3   Button (Ghost variant, Large size, icon rules)
  T4   Checkbox
  T5   Switch (+ error prop for IS migration)
  T6   Tabs
  T7   RadioButton
  T8   Stepper rename + token fixes
  T9   Toast rebuild

Week 4–6
  T11–T15   Form atoms block (Input, Dropdown, List, ExternalLabel, PhoneInput)
  T27   Toggle visual fix
  T34   Badge + Chip + Tag consolidation

Week 6–8
  T16a  DataTable visual alignment
  T16b  DataTable multiselect
  T16d  DataTable column-level sorting
  T16c  DataTable convergence (depends on T2)
  T17   Page Footer (StickyFooter rebuild)
  T18   Record Card redesign
  T18b  ContentCard new build
  T18c  ExpandableCard new build
  T18d  Stat Card new build
  T19   Modal rebuild (ContentModal + ConfirmationModal + Bottom Sheet)
  T38   Menu new build
  T41   SideDrawer new build (updated widths)
  T20   Alert new build (replaces InlineBanner)
  T43   Toolbar new build
  T44   Data Display (Avatar, AvatarStack, Skeleton)

Week 8–10
  T0b   Migrate all pages to layout wrappers
  T21   VesselStrip generalization
  T22   Pricing Rail new build
  T23   Delete zero-value wrapper components
  T24   RecordView fixes (H1 stays 32px — see note)
  T25   TabsView fixes
  T26   FilterListView token fix
  T28   NavbarHeader token fixes
  T35   PaymentMethodSummaryBlock → PaymentMethodList
  T36   AutoCompleteSearch casing fix
  T37   QuantityCounter → QuantityStepper
  T39   SearchInput new build
  T40   Filter (FilterButton rename + variants)
  T42   EmptyState consolidation
  T43b  DatePickerWithActions → DatePickerInput

Week 10+
  T29   TimePicker rebuild (high effort — schedule separately)
  T30   NestedDropdown token alignment
  T31   Column header label fix (can batch with T1)
  T32   Selected row background (can batch with T1)
  T33   Success green (can batch with T1)
  IS-1+ IMS component migrations (after theme decision + T-series components are stable)
```

---

## Open Design Decisions

1. **IMS theme strategy** — Option A (IMS adopts Molo theme), B (shared package), or C (dual ThemeProvider). **Must decide before IS-series can start.** See "IMS Integration Strategy" section above.
2. **Record Card vs Card naming** — Proposal uses "Record Card" to distinguish from ContentCard. Confirm whether to rename the exported component or keep as `Card` with updated docs.

## Resolved Decisions

1. **T33 — Success green:** `#0DB38C`. ✅
2. **T31 — Column header label:** `--black` (`#232323`). ✅
3. **T32 — Selected row background:** `--primary-tint` (`#EAF8FF`). ✅
4. **T30 — NestedDropdown:** Align to DS color scale. ✅
5. **T29 — TimePicker:** Rebuild to DS spec. ✅
6. **H1 typography:** **32px** desktop, 24px mobile (corrected from 28px — aligns with updated north star HTML). ✅
