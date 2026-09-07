# Molo Component Library Audit

Auditing the `react-components` library against `marine-design-system.md` as the North Star.

**Goal:** Standardize the component library so designers can build HTML prototypes that match the real product, and engineers have a clear reference for which components to use and what needs to be built or fixed.

**Status key:**

- ✅ Match — usable as-is
- ⚠️ Close — minor updates needed in existing component
- ❌ Gap — new component needed or significant rework required
- 🔍 Unknown — needs further investigation

---

## Color Tokens

**Status: ⚠️ Close — rename project needed**

The color values are ~90% aligned between the design system and the codebase. The issue is naming — the codebase uses descriptive names (`lapisLazuli`, `barelyBlue`, `conditionGray`) instead of semantic names (`primary`, `primary-tint`, `light-gray`). This makes it harder to use tokens consistently and makes the design system and codebase harder to cross-reference.

**Findings:**

| Design System Token | Value               | Codebase Key                     | Notes                                                                                  |
| ------------------- | ------------------- | -------------------------------- | -------------------------------------------------------------------------------------- |
| `--primary`         | `#1E6286`           | `primary.main`                   | ✅                                                                                     |
| `--primary-light`   | `#3689B2`           | `customColors.steelBlue`         | ✅                                                                                     |
| `--primary-hover`   | `#174f6e`           | —                                | ⚠️ not defined — closest is `customButtons.primary.backgroundFocus: #4b819e` (lighter) |
| `--success`         | `#0DB38C`           | `customColors.teal`              | ⚠️ `success.main` is `#08E4A2` — misaligned, needs a decision                          |
| `--warning`         | `#EBC207`           | `pending.main`                   | ✅                                                                                     |
| `--error`           | `#FF6060`           | `error.main`                     | ✅                                                                                     |
| `--orange`          | `#FF8F60`           | `customColors.orangeCarrot`      | ✅                                                                                     |
| `--black`           | `#232323`           | `customText.primary`             | ✅                                                                                     |
| `--dark-gray`       | `#687277`           | `customColors.neutralGray`       | ⚠️ `customText.secondary` is `#646D72` — close but not the same, two grays in use      |
| `--mid-gray`        | `#C1C3C4`           | `customInput.border`             | ✅                                                                                     |
| `--light-gray`      | `#F9F9F9`           | `customColors.conditionGray`     | ✅                                                                                     |
| `--divider`         | `#E3E3E3`           | `customColors.gray` / `paleGray` | ✅                                                                                     |
| `--primary-tint`    | `#EAF8FF`           | `customColors.barelyBlue`        | ✅                                                                                     |
| `--card-shadow`     | (see design system) | —                                | ⚠️ not defined in theme — applied ad hoc                                               |

**Decisions needed:**

1. Which green is `--success`? `#0DB38C` (design system) or `#08E4A2` (codebase `success.main`)? The design system value exists in the codebase as `customColors.teal` but isn't wired as the semantic success color.
2. Which dark gray is canonical? `#687277` (design system) or `#646D72` (codebase `customText.secondary`)?

**Action:** Once decisions are made, remap `src/theme/utils/palette.ts` to semantic names matching the design system. Values mostly don't change — it's a rename. Update all `Mui*.ts` component overrides to reference the new names after. This is a refactor, not a redesign — nothing should visually change.

**Effort:** Medium — engineering, ~2–3 days. Low visual risk if done carefully (add new names alongside old, migrate references one by one, remove old names last).

**File:** `src/theme/utils/palette.ts`

---

## Components

---

### Button

**Status: ⚠️ Close**

**Codebase files:** `src/theme/components/MuiButton.ts`, `src/components/Button/Button.tsx`

**Findings:**

| Property            | Design System            | Codebase                                           | Status                                      |
| ------------------- | ------------------------ | -------------------------------------------------- | ------------------------------------------- |
| Border radius       | `100px`                  | `100px`                                            | ✅                                          |
| Font size           | `14px`                   | `14px`                                             | ✅                                          |
| Font weight         | `600`                    | `500`                                              | ⚠️                                          |
| Height              | `height: 40px`           | `maxHeight: 40px`                                  | ⚠️ fragile — can render shorter             |
| Primary hover color | `#397595`                | `primary.dark: #397595`                            | ✅ aligned — design system updated to match |
| Secondary hover     | `#f0f7fb`                | `customButtons.secondary.backgroundHover: #EEF9FF` | ✅ close enough                             |
| Danger variant      | `--error` bg, white text | `error.main`                                       | ✅                                          |
| Disabled            | `opacity: 0.4`           | not defined — MUI default                          | ⚠️ verify                                   |
| Text transform      | none                     | `textTransform: none`                              | ✅                                          |

**Additional findings from Button.tsx / Button.styles.ts:**

| Issue                                        | Detail                                                                                                         | Status                    |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `text-transform: 'none'` in styled component | JS string with quotes — renders as literal `'none'`, not valid CSS. This override does nothing.                | ❌ silent bug             |
| `onClick` required                           | Typed as non-optional, but `type="submit"` buttons inside forms don't need one — forces callers to pass no-ops | ⚠️ overly restrictive API |

**Action:**

1. `maxHeight: 40px` → `height: 40px` in `MuiButton.ts`
2. `fontWeight: 500` → `fontWeight: 600` in `MuiButton.ts` (confirm decision first)
3. Fix `Button.styles.ts`: `text-transform: 'none'` → `text-transform: none` (remove quotes) — or delete the line entirely since `MuiButton.ts` already handles it
4. Make `onClick` optional in `ButtonComponentProps`

**Effort:** Low — engineering, ~1 hour

---

### Input

**Status: ❌ Gap — new component needed**

**Codebase files:** `src/components/Input/Input.tsx`, `src/theme/components/MuiInputBase.ts`, `src/theme/components/MuiInputLabel.ts`

**Findings:**

| Property         | Design System           | Codebase                            | Status                                 |
| ---------------- | ----------------------- | ----------------------------------- | -------------------------------------- |
| Height           | `40px`                  | `sizeSmall: 40px`                   | ✅                                     |
| Border radius    | `8px`                   | not defined (MUI default ~4px)      | ⚠️                                     |
| Label position   | Static, above field     | Floating inside field (MUI default) | ❌ fundamental difference              |
| Label style      | `14px / 600 / --black`  | `14px / 400 / secondary gray`       | ❌ weight and color wrong              |
| Placeholder      | Visible, gray           | Replaced by floating label          | ❌ different pattern                   |
| Error message    | Below field, `12px` red | Via `HelperText` component          | ✅ same concept                        |
| Tooltip on label | Supported               | Not supported                       | ❌ missing                             |
| Form dependency  | Standalone              | Requires `react-hook-form` context  | ⚠️ hard dependency, limits flexibility |

**Decision:** Build a new `MoloInput` component that matches the design system spec exactly. Use it in all new work going forward. Mark existing `Input` as `@deprecated` so it isn't used in new work. Migrate existing forms incrementally — one form at a time, tracked separately.

**Do not** change the global MUI theme to fix the label pattern — it would break every existing form in the product simultaneously.

**Action:**

1. Build `MoloInput` to spec (static label above, `8px` border radius, tooltip support, standalone — no required form context)
2. Add `@deprecated` JSDoc to existing `Input` component
3. Add `MoloInput` to Storybook
4. Create migration backlog — list of forms to update over time

**Effort:** High — engineering, ~2–3 days to build + test. Migration effort depends on number of forms (tracked separately).

---

---

### Tabs

**Status: ⚠️ Close — 4 fixes needed**

**Codebase files:** `src/components/Tabs/Tabs.tsx`, `src/components/Tabs/Tabs.styles.ts`

**Findings:**

| Property                    | Design System                              | Codebase                                                     | Status |
| --------------------------- | ------------------------------------------ | ------------------------------------------------------------ | ------ |
| Border-bottom on container  | `1px solid --divider`                      | `theme.palette.divider`                                      | ✅     |
| Gap between tabs            | `24px`                                     | `24px`                                                       | ✅     |
| Active color                | `--primary`                                | `theme.palette.primary.main`                                 | ✅     |
| Inactive color              | `--dark-gray`                              | `theme.palette.text.primary` (`#232323` — too dark)          | ⚠️     |
| Hover color                 | `--black`                                  | `theme.palette.primary.main` — goes primary instead of black | ⚠️     |
| Font weight active          | `600`                                      | `bold` (700) — too heavy                                     | ⚠️     |
| Font weight inactive        | `600`                                      | `normal` (400) — too light                                   | ⚠️     |
| Active indicator height     | `3px`                                      | `2px`                                                        | ⚠️     |
| Active padding compensation | `padding-bottom: 9px` (offsets 3px border) | none — active tab renders 2px taller than inactive           | ⚠️     |
| Font size                   | `14px`                                     | not explicitly set — verify inherits correctly               | 🔍     |

**Action:** All fixes in `Tabs.styles.ts`:

1. `TabItem` inactive color → `theme.palette.customColors.neutralGray` (`--dark-gray`)
2. `TabItem` hover color → `theme.palette.customText.primary` (`--black`)
3. `TabItem` font-weight → always `600` (remove active/inactive conditional)
4. `ActiveBar` height → `3px`
5. `TabItem` add `padding-bottom: 9px` when active (to compensate for the 3px border keeping all tabs the same height)
6. Explicitly set `font-size: 14px` on `TabItem`

**Effort:** Low — engineering, ~1 hour. All style-only changes, no logic changes needed.

---

---

### Checkbox

**Status: ⚠️ Close — 2 fixes needed, 1 structural concern**

**Codebase files:** `src/components/Checkbox/Checkbox.tsx`, `src/theme/components/MuiCheckbox.ts`

**Findings:**

| Property                       | Design System         | Codebase                                              | Status                                  |
| ------------------------------ | --------------------- | ----------------------------------------------------- | --------------------------------------- |
| Checkbox size                  | `18×18px`             | MUI default `24×24px` — not overridden                | ⚠️                                      |
| Checked color                  | `--primary` (blue)    | `customText.primary` (`#232323` — black)              | ⚠️ checked state renders black not blue |
| Label font size                | `14px`                | `14px`                                                | ✅                                      |
| Label font weight              | `400`                 | `400`                                                 | ✅                                      |
| Label color                    | `--black` (`#232323`) | `customText.primary` (`#232323`)                      | ✅                                      |
| Gap between checkbox and label | `8px`                 | `margin: unset` — MUI default gap, needs visual check | 🔍                                      |
| Disabled state                 | not defined           | `action.disabledBackground` (`#DBDFE1`)               | ✅                                      |
| Entire row clickable           | yes                   | yes — `FormControlLabel`                              | ✅                                      |
| Form dependency                | standalone            | requires `react-hook-form` context                    | ⚠️ same issue as Input                  |

**Structural concern:** The `Checkbox` component accepts a `useRadioButtons` prop that switches it to render a `Radio` instead. The design system treats checkbox and radio as two separate components with distinct visual patterns. Merging them into one component creates ambiguity and prevents independent visual control.

**Action:**

1. Fix `MuiCheckbox.ts` — change `colorPrimary` from `customText.primary` to `primary.main` so checked state renders blue
2. Fix `MuiCheckbox.ts` — add `18×18px` size override
3. Share `MuiFormControlLabel.ts` to verify label font size, weight, color, and gap
4. Long-term: extract radio button into its own `MoloRadio` component

**Effort:** Low for color + size fix — ~30 mins. Radio separation is a separate backlog item.

---

### Chip / Status Badge / Pill

**Status: ❌ Gap — codebase `Chip` covers three design system components inconsistently**

**Codebase files:** `src/components/Chip/Chip.tsx`, `src/components/Chip/Chip.styles.ts`, `src/theme/components/MuiChip.ts`

**Background:** The codebase uses a single `Chip` component with a `colorType` enum and `dotColor`/`selected` props to handle what the design system defines as three separate components: Status Badge, Pill, and Filter Chip. The component logic is sound but the visual spec diverges significantly.

**Findings:**

| Property              | Design System                                                        | Codebase                                  | Status         |
| --------------------- | -------------------------------------------------------------------- | ----------------------------------------- | -------------- |
| Font size             | `12px` (badge + pill)                                                | `14px`                                    | ❌             |
| Font weight           | `600`                                                                | `500`                                     | ⚠️             |
| Border radius         | `100px`                                                              | `100px`                                   | ✅             |
| Status badge colors   | 6 semantic variants (new, started, hold, ready, complete, cancelled) | `colorType` enum with different semantics | ❌             |
| Dot indicator         | `6px`, `currentColor`                                                | `7px`, explicit `$color` prop             | ⚠️             |
| Pill white text       | always white                                                         | white on most `colorType` variants        | ✅             |
| Filter/selected state | `--primary-tint` bg, `--primary` border                              | `barelyBlue` bg, `primary.main` border    | ✅ same values |
| Count badge           | not in spec                                                          | supported via `count` prop                | — additive     |

**Decision:**

1. **Filter Chip** → `Chip` with `selected` prop is a close match. Fix font size (`14px` → `12px`) and font weight (`500` → `600`) in `MuiChip.ts`.
2. **Status Badge** → Build `MoloStatusBadge`. New component, `12px/600`, 6 semantic color variants matching the spec. Deprecate `Chip` with `dotColor` for this use case.
3. **Pill** → Build `MoloPill`. New component, `12px/600`, solid fill, always white text, 4 variants (Booked, Queued, On Water, Complete). Deprecate `Chip` for this use case.

**Effort:** Low for Filter Chip fixes — ~30 mins. Medium for `MoloStatusBadge` and `MoloPill` — ~1 day each to build + add to Storybook.

---

### AccordionForm

**Status: ❌ Wrong pattern — do not extend, migrate away from**

**Codebase files:** `src/components/AccordionForm/AccordionForm.tsx`, `src/components/AccordionForm/AccordionForm.styles.ts`

**Background:** `AccordionForm` manages its own per-card edit/read-only toggle state. This is the wrong pattern going forward. The product is moving to **page-level edit mode** — a single "Edit" action at the page level switches all cards on the page from read-only to editable simultaneously, driven by a shared `isEditing` boolean passed down from the page. `AccordionForm` works against this model.

**Important:** `AccordionForm` also does NOT build on `Block` — it has its own `Wrapper` styled component duplicating card styles. Fixing `Block` will not fix `AccordionForm`.

**Decision:**

- Do not extend `AccordionForm` with new features
- Do not use it in new work
- Migrate existing usages to `Block` with page-level edit pattern over time (tracked as a separate backlog)
- The form logic (`react-hook-form` wiring, field display dependencies) will need to be reimplemented in the new pattern — this is a non-trivial migration

**No immediate action required — flag as deprecated for new work.**

---

### Block

**Status: ❌ Gap — needs significant expansion to support all content card variants**

**Codebase files:** `src/components/Block/Block.tsx`, `src/components/Block/Block.styles.ts`

**Background:** `Block` is the `content-card` equivalent and the foundation for all card-based UI. The product is moving to a **page-level edit pattern** — a single `isEditing` boolean at the page level drives all cards from read-only to edit state simultaneously. `Block` needs to be the component that supports this pattern, replacing `AccordionForm` and absorbing `ActionBlock`.

**New props needed on Block:**

- `collapsible` — chevron in header, manages open/close internally
- `actions` — array of button/icon configs rendered in the header right slot (replaces `ActionBlock`)
- `isEditing` — passed from page level; Block renders read-only children or edit children accordingly
- `readOnlyContent` / `editContent` — or a render prop pattern — so Block can swap body content based on `isEditing`

**What this means for other components:**

- `ActionBlock` — deprecate once `Block` has `actions` prop. All usages migrate to `Block`.
- `AccordionForm` — deprecate. Migrate usages to `Block` with page-level edit pattern over time.

**Findings:**

| Property                       | Design System                         | Codebase                                           | Status                                   |
| ------------------------------ | ------------------------------------- | -------------------------------------------------- | ---------------------------------------- |
| Border radius                  | `16px`                                | `16px`                                             | ✅                                       |
| Border                         | `1px solid var(--divider)`            | `1px solid customColors.gray` (same value)         | ✅                                       |
| Padding                        | `24px`                                | `20px 24px` — vertical is 20px, not 24px           | ⚠️                                       |
| Box shadow                     | `var(--card-shadow)`                  | Not defined                                        | ❌                                       |
| Title size/weight              | `18px / 600`                          | `18px / 600`                                       | ✅                                       |
| Title + subtitle layout        | stacked vertically, `gap: 2px`        | side by side — `flex-direction` missing            | ❌                                       |
| Subtitle font size             | `14px / 400`                          | `16px / 400`                                       | ⚠️                                       |
| Subtitle color                 | `--dark-gray`                         | Not set — inherits `text.primary` (#232323, black) | ⚠️                                       |
| Divider between title and body | `1px solid --divider`                 | Not present                                        | ❌                                       |
| `margin-top` baked in          | n/a — layout belongs outside the card | `16px / 24px / 32px` at breakpoints                | ⚠️ layout concern leaking into component |

**Action:**

1. `padding: 20px 24px` → `padding: 24px` in `StyledWrapper`
2. Add `box-shadow` — needs `--card-shadow` added to MUI theme first (ties back to color token work)
3. Subtitle: `font-size: 16px` → `14px`, add `color: theme.palette.customColors.neutralGray`
4. Add `flex-direction: column` to `TitleWrapper` — title and subtitle currently render side by side instead of stacked
5. Add a divider between `TitleWrapper` and the `Grid` when title is present
6. Remove `margin-top` from `StyledWrapper` — callers should own their spacing

**Effort:** Low — ~1 hour. Style-only, no logic changes. Margin-top removal needs visual review across all usages before shipping.

---

### BlockItem

**Status: ✅ Match — but consider deleting**

**Codebase files:** `src/components/BlockItem/BlockItem.tsx`

**Background:** A one-line wrapper around MUI's `<Grid item>` that passes through the standard MUI breakpoint props (`xs`, `sm`, `md`, `lg`, `xl`). Used to define column spans within a `Block`'s grid layout.

**Findings:** There's nothing wrong with it — it works correctly and the test confirms it. The question is whether it needs to exist at all.

The entire component is:

```tsx
<Grid item {...props}>
  {children}
</Grid>
```

That's identical to writing `<Grid item xs={12} md={6}>` directly. The abstraction adds no behavior, no styling, and no API surface beyond what MUI already provides. Any engineer can write `<Grid item>` without needing to import `BlockItem`.

**Decision:** Candidate for deletion. Before removing:

1. Check how many usages exist in the codebase — if it's used in dozens of places, the rename cost may outweigh the benefit
2. If usages are low (<10), delete and replace with direct `<Grid item>` calls

If kept: no changes needed.

**Effort:** ~15 mins to find usages + delete or leave as-is.

**Files:** `src/components/BlockItem/BlockItem.tsx`

---

### ActionBlock

**Status: ❌ Deprecate — functionality moving into Block**

**Codebase files:** `src/components/ActionBlock/ActionBlock.tsx`, `src/components/ActionBlock/ActionBlock.styles.ts`

**Background:** `ActionBlock` adds header actions and collapsible behavior on top of `Block`. Both of these capabilities are being added directly to `Block` as props (`actions`, `collapsible`). Once that work ships, `ActionBlock` is redundant.

**Decision:** Do not use in new work. Migrate existing usages to `Block` once the `actions` and `collapsible` props are available. No visual fixes needed in the interim — not worth investing in a component that is being deprecated.

---

---

### DesktopTable

**Status: ⚠️ Close — 5 visual gaps, 2 structural decisions needed**

**Codebase files:** `src/components/Table/DesktopTable/` (DesktopTable.tsx, Head.tsx, Body.tsx, Row.tsx + styles)

**Background:** The primary operator list table. Supports pinned columns (sticky left), sticky actions column (sticky right), multiselect, infinite scroll, row expand/collapse, and per-row action menus. This is the component to treat as the baseline for the table audit — not `Table` (TanStack) or `VirtualizedDataTable`.

**Findings:**

| Property               | Design System                                                  | Codebase                                                         | Status                                                     |
| ---------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| Outer border-radius    | `16px`                                                         | Not on `TableContainer` — missing                                | ❌                                                         |
| Outer border           | `1px solid var(--divider)`                                     | Not set                                                          | ❌                                                         |
| `border-collapse`      | `separate` + `border-spacing: 0` (required for sticky shadows) | Not set — MUI default is `collapse`, which breaks sticky shadows | ⚠️                                                         |
| Header background      | `var(--light-gray)`                                            | `white` — `HeadCell` sets `background-color: white`              | ❌                                                         |
| Header font color      | `var(--black)`                                                 | `customText.secondary` (dark gray)                               | ⚠️                                                         |
| Header font size       | `14px / 600`                                                   | `600` ✅, size inherited from MUI default                        | 🔍                                                         |
| Row height             | ~52px (`16px` padding top/bottom)                              | `80px` — significantly taller                                    | ⚠️                                                         |
| Row hover              | `#F7FAFC`                                                      | `theme.palette.action.hover` — MUI default, may not match        | ⚠️                                                         |
| Sticky left shadow     | `4px 0 4px 0 rgba(0,0,0,0.04)`                                 | `rgba(42,51,60,0.08) 1px 0px 12px 0px` — wider, darker           | ⚠️                                                         |
| Sticky right shadow    | `-4px 0 4px 0 rgba(0,0,0,0.04)`                                | `rgba(42,51,60,0.08) 1px 0px 12px 0px` — same mismatch           | ⚠️                                                         |
| Actions column content | kebab menu only                                                | inline text/icon buttons (up to 3) OR kebab OR combo             | ✅ codebase is correct — design system spec needs updating |
| First column padding   | `24px left`                                                    | dynamic via `getStickyLeftPosition` — needs visual check         | 🔍                                                         |
| Row expand/collapse    | not in spec                                                    | `onRowToggle` prop                                               | — additive                                                 |
| Infinite scroll        | not in spec                                                    | supported                                                        | — additive                                                 |
| Loading skeleton       | not in spec                                                    | `LoadingTable` component                                         | — additive                                                 |
| Header tooltip         | not in spec                                                    | `column.headerTooltip`                                           | — additive                                                 |

**Structural decisions needed:**

1. **Row height (80px vs ~52px):** Changing this affects how much data fits on screen across the entire product. Needs a deliberate product decision before touching.
2. **Actions pattern:** The design system uses a kebab menu only in the sticky right column. The codebase supports both inline text buttons (`actionsToShow`) and a kebab (`drawerOptions`). Worth deciding whether to standardize on one pattern.

**Action:**

1. Add `border-radius: 16px` and `border: 1px solid var(--divider)` to `TableContainer`
2. Add `border-collapse: separate; border-spacing: 0` to the MUI Table — critical for sticky shadows
3. `HeadCell` background → `theme.palette.customColors.conditionGray` (`--light-gray`)
4. `HeadCell` color → `theme.palette.customText.primary` (`--black`)
5. Align sticky column shadow values to spec: `4px 0 4px 0 rgba(0,0,0,0.04)`
6. Row height — decision needed before changing

**Enhancement (not in spec — needs design + engineering):**
Column sorting is not currently supported and not in the design system spec. Adding it requires: (1) sort indicator design added to the design system, (2) engineering implementation. Note: TanStack Table (the other `Table` component) has sorting built in — this is relevant if the team considers consolidating to one table component.

**Effort:** Low for items 1–5 (~1 hour). Row height and sort are separate decisions.

---

### Table (TanStack)

**Status: ⚠️ Close — different use case than DesktopTable, visual gaps vs spec**

**Codebase files:** `src/components/Table/Table.tsx`, `src/components/Table/Table.styles.ts`

**Background:** A lighter-weight table built on TanStack Table (`@tanstack/react-table`) instead of plain MUI. Has sub-row expansion and a `vb-modal-table` variant suggesting it's primarily used inside modals. No sticky columns, no infinite scroll, no row actions. Not the primary operator list view — treat as a secondary/embedded table.

**Naming note:** Having both `Table` and `DesktopTable` is confusing. Suggested rename: `Table` → `EmbeddedTable` or `ModalTable` to make the use case clear.

**Findings:**

| Property              | Design System                | Codebase                                  | Status     |
| --------------------- | ---------------------------- | ----------------------------------------- | ---------- |
| Outer border-radius   | `16px`                       | Not present in PRIMARY variant            | ❌         |
| Outer border          | `1px solid var(--divider)`   | Not set                                   | ❌         |
| Header background     | `var(--light-gray)`          | Not set — MUI default                     | ⚠️         |
| Header font           | `14px / 600`                 | `600` ✅, size not explicitly set         | ⚠️         |
| Body cell padding     | `16px 12px`                  | `8px 1rem` — vertical too tight           | ⚠️         |
| Row hover             | `#F7FAFC`                    | Not set                                   | ⚠️         |
| First column padding  | `24px left`                  | `0` — removes padding entirely            | ❌         |
| Sticky actions column | `position: sticky; right: 0` | Not supported                             | ❌         |
| Column sorting        | not in spec                  | Built into TanStack — available if needed | — additive |
| Sub-row expansion     | not in spec                  | Supported                                 | — additive |
| Empty state           | not in spec                  | `EmptyState` component                    | — additive |
| Loading state         | not in spec                  | Hides table entirely — no skeleton        | ⚠️         |

**Decision:** Keep as a separate component for embedded/modal table use cases. Fix visual gaps to match spec. Rename to clarify intent.

**Effort:** Low — ~1 hour for visual fixes. Rename is a find-and-replace.

---

### DataTable (+ MobileTable, cellFormatters, Row, CollapsedRow, LoadingTable)

**Status: ⚠️ Close — correct architecture, 3 bugs, 1 dead dependency**

**Codebase files:** `src/components/DataTable/DataTable.tsx`, `MobileTable.tsx`, `cellFormatters.tsx`, `Row/Row.tsx`, `Row/CollapsedRow.tsx`, `LoadingTable.tsx` + associated styles

**Background:** `DataTable` is the public API for all list views. It routes to `DesktopTable` (already audited) or `MobileTable` based on viewport and `treatTabletAsMobile` prop. `cellFormatters` is the shared rendering layer for both. `MobileTable` shows the pinned/first column + actions, with all other columns collapsing under a chevron. `CollapsedRow` renders the expanded detail in a 2-column grid.

**Codebase verdict:** Keep — correct responsive orchestration pattern. `DataTable` is the right public API; `DesktopTable` and `MobileTable` should be internal.

**Design system verdict:** Mobile table pattern is already documented. No new entries needed — visual gaps are covered by the existing table spec.

**Findings:**

| Property                | Design System                         | Codebase                                   | Status                                             |
| ----------------------- | ------------------------------------- | ------------------------------------------ | -------------------------------------------------- |
| Mobile alternating rows | `--light-gray` background on odd rows | `customColors.lightGray`                   | ⚠️ Same undocumented token flagged in DesktopTable |
| Mobile row hover        | `--primary-tint`                      | `theme.palette.action.hover` — MUI default | ⚠️                                                 |
| Header font size        | `14px / 600`                          | `TABLE_HEADER_FONT_SIZE = '16px'`          | ⚠️ No design system heading at 16px/600            |
| Chip text color         | `--white`                             | `customColors.white` — undocumented token  | ⚠️ added to undocumented tokens                    |
| Collapsed detail grid   | 2-column, `gap: 12px`                 | ✅ matches                                 | ✅                                                 |
| Loading state           | Skeleton rows                         | `LoadingTable` — 2-cell skeleton rows      | ✅                                                 |

**Bugs:**

1. **`cellFormatters` mapping error** — `'switch'`, `'checkbox'`, and `'dropdown'` field types all map to `BooleanFormatter` (renders "Yes"/"No"). A dropdown cell should render its selected label, not a boolean. Almost certainly wrong.
2. **`CheckboxFormatter` uses react-hook-form** — a single checkbox in a table cell doesn't need a `FormProvider`. Should be a simple controlled component.
3. **`TABLE_HEADER_FONT_SIZE = '16px'`** — doesn't match any design system type scale. Should be `14px / 600` per the table header spec.

**Action:**

1. Fix `formatterMap` — `'dropdown'` should use `MultiOptionFormatter` or a label-lookup formatter, not `BooleanFormatter`
2. Remove `FormProvider`/`useForm` from `CheckboxFormatter` — replace with direct controlled checkbox
3. `TABLE_HEADER_FONT_SIZE` → `'14px'`
4. Confirm `customColors.white` value — likely replace with `theme.palette.common.white`
5. Mobile row hover → `theme.palette.customColors.barelyBlue` (`--primary-tint`)

**Effort:** Low — ~1–2 hours. Formatter bug fix is the highest priority (affects displayed data).

---

### RadioButton

**Status: ⚠️ Close — inherits Checkbox fixes, 2 additional concerns**

**Codebase files:** `src/components/RadioButton/RadioButton.tsx`, `src/theme/components/MuiRadio.ts`

**Background:** `MuiRadio.ts` spreads `MuiCheckbox` directly — so all Checkbox theme fixes (size, checked color) will apply to radio automatically with no separate radio work needed. The component is correctly standalone with no `react-hook-form` dependency.

**Findings:**

| Property                    | Design System           | Codebase                                                              | Status                          |
| --------------------------- | ----------------------- | --------------------------------------------------------------------- | ------------------------------- |
| Size                        | `20×20px`               | Inherits `MuiCheckbox` — currently MUI default `24×24px`              | ⚠️ fixed when Checkbox is fixed |
| Unchecked border color      | `var(--dark-gray)`      | Inherits `MuiCheckbox`                                                | 🔍 verify after Checkbox fix    |
| Checked color               | `var(--primary)` (blue) | Inherits `MuiCheckbox` — currently black                              | ⚠️ fixed when Checkbox is fixed |
| Label font size             | `14px`                  | `14px` via `MuiFormControlLabel`                                      | ✅                              |
| Label font weight           | `500` always            | `400` default, `500` only when `boldLabelOnCheck` is true and checked | ⚠️                              |
| Label color                 | `var(--black)`          | `customText.primary`                                                  | ✅                              |
| Gap between radio and label | `8px`                   | `MuiFormControlLabel` default — needs visual check                    | 🔍                              |
| Disabled state              | not defined             | MUI default                                                           | ✅                              |
| Form dependency             | standalone              | standalone                                                            | ✅                              |

**Action:**

1. No separate radio fix needed for size or color — Checkbox fix flows through automatically
2. `boldLabelOnCheck` prop makes `font-weight: 500` conditional — label should always be `500`. Either remove the prop or change the default so weight is always `500`
3. Verify gap renders correctly after Checkbox fix ships

**Effort:** Near zero once Checkbox is fixed. Label weight tweak is ~5 mins.

---

### ActionModal

**Status: ⚠️ Close — maps to Confirmation Modal, several visual gaps**

**Codebase files:** `src/components/ActionModal/ActionModal.tsx`, `src/components/ActionModal/ActionModal.styles.ts`

**Background:** `ActionModal` is the codebase's confirmation modal — centered dialog, title, description, two action buttons. Uses MUI `Dialog` + `NiceModal` for open/close state management. The `size='large'` variant (422px) doesn't map to any design system spec — that use case is now covered by the content modal (`cm-md` or `cm-lg`).

**Findings:**

| Property               | Design System                     | Codebase                                                              | Status        |
| ---------------------- | --------------------------------- | --------------------------------------------------------------------- | ------------- |
| Width                  | `360px`                           | `321px` (small), `422px` (large)                                      | ⚠️ both wrong |
| Border radius          | `16px`                            | MUI default `4px` — not overridden                                    | ❌            |
| Padding                | `24px` all sides                  | Title: `32px` top / `8px` bottom, Actions: `32px 24px` — inconsistent | ⚠️            |
| Box shadow             | `var(--card-shadow)`              | MUI default elevation shadow                                          | ⚠️            |
| Title size/weight      | `20px / 600`                      | `18px / 600`                                                          | ⚠️            |
| Title alignment        | left                              | centered                                                              | ❌            |
| Description font size  | `14px`                            | `16px`                                                                | ⚠️            |
| Description color      | `--dark-gray`                     | not set — inherits black                                              | ⚠️            |
| Description alignment  | left                              | centered                                                              | ❌            |
| Close button           | X icon in header row, right side  | not present                                                           | ❌            |
| Footer                 | no divider, right-aligned buttons | centered buttons, no left slot                                        | ⚠️            |
| Footer button width    | variable, `gap: 8px`              | fixed `width: 132px` — breaks on small screens                        | ⚠️            |
| Danger variant         | right button `btn-danger`         | `primaryBtnColor='error'` prop                                        | ✅            |
| Loading state          | not in spec                       | spinner replaces button text                                          | — additive    |
| `hideDescription` prop | not in spec                       | supported                                                             | — additive    |

**Action:**

1. `StyledDialog` width → `360px`
2. Add `border-radius: 16px` on `.MuiPaper-root`
3. Add `box-shadow` matching `var(--card-shadow)` on `.MuiPaper-root`
4. Padding — standardize to `24px` all sides across title, content, and actions
5. `StyledDialogTitle` and `StyledDialogContent` → left-align
6. `StyledDialogTitle` font-size `18px` → `20px`
7. `StyledDialogContent` font-size `16px` → `14px`, add `color: theme.palette.customColors.neutralGray`
8. Add X close button in title row (right side)
9. `StyledDialogActions` → `justify-content: flex-end`, remove center alignment, no border-top
10. `StyledButton` fixed `width: 132px` → remove fixed width, use natural button sizing
11. Deprecate `size='large'` — callers should use content modal instead

**Effort:** Low — ~1 hour. All style changes in `ActionModal.styles.ts`.

---

### ConfirmModal

**Status: ❌ Delete — wrapper adds no value, creates two components where one is enough**

**Codebase files:** `src/components/ConfirmModal/ConfirmModal.tsx`

**Background:** `ConfirmModal` is a thin prop-renaming wrapper over `ActionModal`. It exists solely to rename `onPrimaryAction`/`onSecondaryAction` to `onConfirm`/`onCancel` at call sites. No logic lives here.

**Findings:**

- The rename is incomplete — `hideDescription`, `size`, `className`, and `isLoading` pass through with original names, so the API isn't actually consistent
- Engineers now have two components to know about with no documented rule for when to use which
- `ActionModal` is already confirmation-specific in practice (`primaryBtnColor`, two-button layout, centered dialog) — the "generic" framing doesn't hold up
- Creates unnecessary indirection: two files to read, two import paths, two things to update when ActionModal changes

**Action:**

1. Rename `ActionModal`'s props to confirmation-flavored names (`onConfirm`/`onCancel`) when fixing the visual gaps
2. Delete `ConfirmModal`
3. Update all call sites to import `ActionModal` directly
4. Include in same ticket as `ActionModal` visual fixes

---

### ContactList

**Status: ❌ Gap — feature component built on custom state instead of design primitives; should be rebuilt on SelectableList**

**Codebase files:** `src/components/ContactList/ContactList.tsx`, `src/components/ContactList/ContactList.styles.ts`

**Background:** Selectable contact picker used for assigning contacts to bookings or similar flows. Supports single-select (highlighted row) and multi-select (checkbox rows). Includes an optional labeled divider that separates current-marina contacts from contacts at other locations.

**Findings:**

| Property            | Design System                                                    | Codebase                                                | Status                                          |
| ------------------- | ---------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------- |
| Single-select row   | `SelectableListItem` — `--primary-tint` background when selected | `grayishBlue` — likely `--primary-tint` but unconfirmed | ⚠️ Needs confirm                                |
| Multi-select row    | `SelectableListItem` with checkbox                               | Checkbox + row click handler via react-hook-form        | ⚠️ Same pattern, different implementation       |
| Labeled divider     | Not in spec                                                      | `SetDivider` — centered text, ruled lines either side   | — additive, worth documenting                   |
| Company name color  | `--dark-gray`                                                    | `customColors.darkGray`                                 | ✅                                              |
| Divider label color | `--dark-gray`                                                    | `customColors.darkerGray`                               | ❌ Unknown value — added to undocumented tokens |
| Row padding         | 16px top/bottom                                                  | `padding: 16px 0`                                       | ✅                                              |

**Additional issues:**

- `react-hook-form` used purely for UI selection state — no form submission involved. This is the same over-coupling we've flagged elsewhere. Selection state should be local `useState`.
- `customColors.grayishBlue` (selected row background) is likely `--primary-tint` (`#EAF8FF`) but needs engineering confirmation — added to undocumented tokens.
- `customColors.darkerGray` (divider label text) is a new undocumented token — added to undocumented tokens.
- Typo in styles: `ContactComanyName` should be `ContactCompanyName`.
- The `SelectableList` + `SelectableListItem` primitives didn't exist when this was written — this component hand-rolls the same pattern.

**Action:**

1. Confirm `customColors.grayishBlue` → likely replace with `customColors.barelyBlue` (`--primary-tint`)
2. Confirm `customColors.darkerGray` → map to appropriate semantic token
3. Replace `react-hook-form` state management with `useState` for checkbox values
4. Rebuild row markup on `SelectableListItem` primitives once those are stabilized
5. Fix `ContactComanyName` typo
6. Add labeled divider (`SetDivider`) as a `Divider` variant to the design system

**Effort:** Medium — react-hook-form removal is a refactor (~2–3 hours). Visual fixes are minor.

---

### CreateAccount

**Status: ⚠️ Close — appropriate use of react-hook-form, but naming drift, raw color values, and a z-index hack need fixing**

**Codebase files:** `src/components/CreateAccount/CreateAccount.tsx`, `src/components/CreateAccount/CreateAccount.styles.ts`

**Background:** Account creation form used during onboarding. Pre-fills username from an external source (disabled), requires password + confirm password with yup validation. Includes a caps lock warning and a general error text slot.

**Codebase verdict:** Keep — this is a legitimate product screen that warrants its own component. react-hook-form + yup is correct here (real validation, real submission). Not a candidate for design primitives.

**Design system verdict:** Skip — authentication screens are one-offs. The caps lock warning pattern is worth noting as a UX pattern, but not worth a design system entry.

**Findings:**

| Property                 | Design System           | Codebase                                   | Status |
| ------------------------ | ----------------------- | ------------------------------------------ | ------ |
| Caps lock asterisk color | `--error` (`#FF6060`)   | `color: red` — raw value                   | ❌     |
| Caps lock text color     | `--black` (`#232323`)   | `color: black` — raw value                 | ❌     |
| Error text               | `--error`, left-aligned | `Typography color='error'`, center-aligned | ⚠️     |
| Form label z-index       | —                       | `zIndex: 1500` — above modals              | ❌ bug |

**Additional issues:**

- Prop names (`loginTitleKey`, `capLocksOnKey`) suggest copy-paste from a login form — should be renamed to match the create-account context
- `zIndex: 1500` on form labels is masking a layering conflict, not solving it — needs investigation to find the real cause

**Action:**

1. Replace `color: red` → `theme.palette.error.main` and `color: black` → `theme.palette.customText.primary` in styles
2. Center-aligned error `Typography` → left-align to match design system inline error pattern
3. Investigate and fix the root cause of the `zIndex: 1500` hack
4. Rename `loginTitleKey` → `submitBtnKey` (or similar) and `capLocksOnKey` → `capsLockWarningKey`

**Effort:** Low — ~1 hour, all cosmetic + naming.

---

### CustomPickersDay

**Status: ⚠️ Close — appropriate product extension, 2 token fixes and 1 possible bug**

**Codebase files:** `src/components/CustomPickersDay/CustomPickersDay.tsx`, `src/components/CustomPickersDay/CustomPickersDay.styles.ts`

**Background:** A custom day cell renderer slotted into MUI's `DatePicker`/`DateRangePicker` via the `renderDay` prop. Extends `PickersDay` with marina-rental domain states: date range highlighting, holiday indicator (asterisk + blue text), unavailable dates (red, strikethrough), and optional price display below the day number.

**Codebase verdict:** Keep — this is a legitimate, well-scoped product extension of an MUI primitive. Domain concepts (prices, holidays, unavailability, range selection) belong here, not in a generic date picker.

**Design system verdict:** Add the date picker states to the design system spec as documentation — especially the unavailable/holiday/price variants, which affect how calendar screens should be designed. No new component needed; this is an extension of the existing `DatePickerInput` entry.

**Findings:**

| Property                | Design System    | Codebase                       | Status                                          |
| ----------------------- | ---------------- | ------------------------------ | ----------------------------------------------- |
| Selected day background | `--primary`      | `primary.main`                 | ✅                                              |
| Selected day text       | `--white`        | `#fff` — raw value             | ⚠️                                              |
| Range highlight fill    | `--primary-tint` | `barelyBlue` (same value)      | ✅                                              |
| Holiday text color      | not in spec      | `customColors.strongLightBlue` | ❌ Unknown token — added to undocumented tokens |
| Unavailable text color  | not in spec      | `error.main` (`--error`)       | ✅                                              |
| Day cell size           | not specified    | `48px × 48px`                  | — needs spec                                    |
| Price text size         | not in spec      | `10px`                         | — additive                                      |

**Additional issues:**

- Selected day hover resolves to `lapisLazuli` (= `--primary`), same as the selected background — hover has no visible effect on a selected day. Likely a bug; hover should lighten or darken slightly.
- Range selection CSS (MUI injected classes for start/end/month-boundary) is the correct approach for MUI date pickers — no changes needed there.

**Action:**

1. Replace `color: #fff` on selected day text → `theme.palette.common.white` or `#FFFFFF` token
2. Investigate and confirm `customColors.strongLightBlue` — map to `--primary-light` or document as new token
3. Confirm whether `lapisLazuli` hover on selected day is intentional or a bug
4. Add holiday/unavailable/price/range states to the design system DatePickerInput spec

**Effort:** Low — ~30 min for token fixes. Bug investigation separate.

---

### CustomStaticDateModal

**Status: ⚠️ Close — correct mobile pattern, 3 minor issues**

**Codebase files:** `src/components/CustomStaticDateModal/CustomStaticDateModal.tsx`, `src/components/CustomStaticDateModal/CustomStaticDateModal.styles.ts`

**Background:** Full-screen mobile date picker. When a date field is tapped on mobile, this slides up as a full-width `Drawer` containing MUI's `StaticDatePicker` (inline, no popup). Header has a back button and a text input mirror of the selected date; bottom bar shows the selected date label and a Save button. Registered as a NiceModal and opened by ID.

**Codebase verdict:** Keep — this is the correct pattern for mobile date selection. Full-screen takeover with a static calendar is standard mobile UX; a floating popup would be unusable on small screens.

**Design system verdict:** Add as a mobile variant note under the `DatePickerInput` spec — designers need to know that on mobile, tapping a date field opens this full-screen drawer, not a floating picker.

**Findings:**

| Property                   | Design System                        | Codebase                                                                    | Status              |
| -------------------------- | ------------------------------------ | --------------------------------------------------------------------------- | ------------------- |
| Mobile date picker pattern | Not yet documented                   | Full-screen drawer with `StaticDatePicker`                                  | — needs documenting |
| Bottom bar                 | Matches mobile sticky footer pattern | `min-height: 80px`, `padding: 20px 16px`, `border-top: 1px solid --divider` | ✅                  |
| Bottom bar background      | `--white`                            | `background: #fff` — raw value                                              | ⚠️                  |
| Drawer z-index             | —                                    | `z-index: 9999` — intentional full-screen takeover                          | ✅ acceptable       |
| `overflow` value           | —                                    | `overflow: none` — invalid CSS, browser ignores it                          | ❌ bug              |
| `$showDaysOfWeek` prop     | —                                    | Declared but never used in styles or TSX                                    | ⚠️ dead code        |

**Additional issues:**

- **Back button behavior is wrong** — tapping a date commits the value immediately via `handleOnChangeCalendar`. Both the Back and Save buttons simply close the modal. This means tapping a date and pressing Back still saves that date — Back should restore the previous value instead.
- `openTo="year"` — picker opens to year view, not month/day. Unusual default; confirm if intentional.
- Two `@ts-ignore` comments suppressing type errors on `renderInput` and `onChange` — likely MUI version mismatch, resolve on next MUI upgrade.

**Action:**

1. Fix Back button — store previous value on modal open, restore it if user presses Back without pressing Save
2. Fix tap-then-back flow to match intended model: tap selects (visual only), Save commits, Back cancels
3. `overflow: none` → `overflow: hidden` in `StyledStaticDatePicker`
4. `background: #fff` → `theme.palette.common.white` in `BottomBarWrapper`
5. Remove `$showDaysOfWeek` transient prop and its type declaration — dead code
6. Confirm whether `openTo="year"` is intentional
7. Resolve `@ts-ignore` suppressions when MUI is upgraded

**Effort:** Low-medium — Back button fix is behavioral (~1 hour), rest is cosmetic (~30 min).

---

### ActiveRequestCard

**Status: ⚠️ Close — mobile feature card, 4 minor visual fixes**

**Codebase files:** `src/components/ActiveRequestCard/ActiveRequestCard.tsx`, `src/components/ActiveRequestCard/ActiveRequestCard.styles.ts`

**Background:** A mobile-specific card showing a single task/request — task type, status badge, vessel, date, time, and a progress stepper. Not the same pattern as the design system's mobile list (`pt-card`) — this is a standalone floating card, not a row in an expandable table. Worth adding to the design system spec as its own mobile card variant.

**Findings:**

| Property                 | Design System (content-card mobile) | Codebase                                   | Status |
| ------------------------ | ----------------------------------- | ------------------------------------------ | ------ |
| Border radius            | `16px`                              | `12px`                                     | ⚠️     |
| Border                   | `1px solid var(--divider)`          | `1px solid customColors.gray` (same value) | ✅     |
| Padding                  | `16px` (mobile)                     | `16px`                                     | ✅     |
| Box shadow               | `var(--card-shadow)`                | not set                                    | ❌     |
| Gap between sections     | `16px`                              | `12px`                                     | ⚠️     |
| Title font size/weight   | `16px / 600`                        | `16px / 600`                               | ✅     |
| Title color              | `--black`                           | `customText.primary`                       | ✅     |
| Detail value font size   | `14px`                              | `13px`                                     | ⚠️     |
| Detail value font weight | `400`                               | `500`                                      | ⚠️     |
| Status badge             | `Chip`                              | `Chip`                                     | ✅     |
| Progress stepper         | supported                           | `ProgressStepper`                          | ✅     |
| Kebab menu               | supported                           | `DrawerOptionListWithIcon`                 | ✅     |
| Built on `Block`         | —                                   | No — own `Card` styled component           | ⚠️     |

**Decision:** Leave as-is — it's a mobile feature card. `Block` is desktop-first and not appropriate here. Fix the visual gaps and add this pattern to the design system spec.

**Action:**

1. `border-radius: 12px` → `16px` in `Card`
2. Add `box-shadow: var(--card-shadow)` to `Card`
3. `gap: 12px` → `16px` on `Card`
4. `DetailValue` font-size `13px` → `14px`, font-weight `500` → `400`

**Effort:** Low — ~15 mins, all in `ActiveRequestCard.styles.ts`.

---

### CustomStaticDatePicker

**Status: ✅ Match — correct public API for mobile date selection, no visual issues**

**Codebase files:** `src/components/CustomStaticDatePicker/CustomStaticDatePicker.tsx`, `src/components/CustomStaticDatePicker/CustomStaticDatePicker.styles.ts`

**Background:** The public-facing wrapper that combines `DatePickerInput` + `CustomStaticDateModal` into a single droppable form field. On mobile, clicking the input opens the full-screen drawer picker instead of a floating popup. This is what engineers should import — `CustomStaticDateModal` is an internal implementation detail.

**Codebase verdict:** Keep — this is the correct composition pattern. The three-layer structure (picker input → static modal → custom day renderer) is well separated.

**Design system verdict:** No new entry needed — already covered by the mobile behavior note added to the Date Picker section.

**Findings:**

- No visual issues — styles are minimal (flex wrapper only)
- `column-gap: 8px` on a wrapper with a single child has no effect — likely a leftover from a two-input layout (start/end dates). Dead style, harmless.
- `onFocus: noop` intentionally suppresses keyboard on mobile when the field receives focus — click opens the drawer instead. Correct pattern.
- `useId()` for modal IDs ensures multiple instances on the same page each get a unique modal — correct.
- Each instance wraps its own `LocalizationProvider` — fine for isolated use, minor inefficiency if many instances appear on one page.

**Action:** No changes required. Optionally remove the dead `column-gap: 8px`.

---

### AddItem

**Status: ⚠️ Close — thin wrapper around Button, padding override is wrong**

**Codebase files:** `src/components/AddItem/AddItem.tsx`, `src/components/AddItem/AddItem.styles.ts`

**Background:** A button with a leading `+` icon and a label. Wraps the codebase `Button` component. No separate design system equivalent — it's the standard button pattern with a leading icon.

**Findings:**

| Property               | Design System              | Codebase                                                                         | Status |
| ---------------------- | -------------------------- | -------------------------------------------------------------------------------- | ------ |
| Height                 | `40px`                     | `box-sizing: content-box` + `padding: 16px 24px 16px 16px` — renders much taller | ❌     |
| Padding                | `0 16px`                   | `16px 24px 16px 16px` — overrides Button base                                    | ❌     |
| Icon + label gap       | `8px`                      | `gap: 0.5rem` (8px)                                                              | ✅     |
| Icon                   | `+` icon                   | `AddRounded` MUI icon                                                            | ✅     |
| Inherits Button styles | border-radius, font, color | yes via `Button` base                                                            | ✅     |

**Decision:** This component is thin enough to question whether it should exist. Callers could use `<Button startIcon={<AddRounded />}>Label</Button>` directly. If kept, fix the padding. If removed, find-and-replace all usages with the standard Button pattern.

**Action (if keeping):**

1. Remove `padding: 16px 24px 16px 16px` — let `Button` base handle it
2. Remove `box-sizing: content-box`

**Effort:** ~5 mins to fix, or ~15 mins to delete and replace usages.

---

### LoadingState

**Status: ⚠️ Close — correct pattern, one token fix, `minHeight` prop unconfirmed**

**Codebase files:** `src/components/LoadingState/LoadingState.styles.ts` (TSX not provided)

**Background:** Centered loading placeholder — spinner + optional message, used while data is fetched. Likely wraps `CircularLoadingProgress`. `minHeight` prop declared in the interface but not present in styles — applied inline in TSX or dead.

**Codebase verdict:** Keep — loading states are a necessary pattern and centralizing them is correct.

**Design system verdict:** Add a brief loading state note to the Empty State section — they're related patterns (both replace content) and designers need to know the loading variant exists and what it looks like.

**Findings:**

| Property      | Design System         | Codebase                                                                              | Status                     |
| ------------- | --------------------- | ------------------------------------------------------------------------------------- | -------------------------- |
| Layout        | Centered, column flex | `display: flex; flex-direction: column; align-items: center; justify-content: center` | ✅                         |
| Gap           | `--space-200` (16px)  | `theme.spacing(2)` = 16px                                                             | ✅                         |
| Message color | `--dark-gray`         | `theme.palette.text.secondary` = `#646D72` — close but not the same as `#687277`      | ⚠️                         |
| `minHeight`   | —                     | Declared in interface, not in styles                                                  | ⚠️ Unconfirmed — needs TSX |

**Action:**

1. Confirm `minHeight` usage in TSX — remove if dead, document if used
2. `theme.palette.text.secondary` → `theme.palette.customColors.neutralGray` to match `--dark-gray`

**Effort:** Minimal — single token change once TSX is confirmed.

---

### DataImportWizard

**Status: ✅ Match — third-party wrapper, no design system relevance**

**Codebase files:** `src/components/DataImportWizard/DataImportWizard.tsx`, `src/components/DataImportWizard/DataImportWizard.styles.ts`

**Background:** Full-screen CSV/XLSX import flow built on `react-spreadsheet-import`. Handles file upload, column mapping, validation, and submission. Not a UI component — it's a feature wrapper around an external library. Visual design is owned by the library, not the codebase.

**Codebase verdict:** Keep — legitimate use of a specialist library for a complex data-import feature.

**Design system verdict:** Skip — the UI is third-party. If the import wizard needs to match the design system more closely, investigate `react-spreadsheet-import`'s theme/style override API separately.

**Findings:**

- `useMemo(() => fieldDefinitions, [fieldDefinitions])` is redundant — `fieldDefinitions` is already a stable ref from `useState`. Dead memoization.
- Loading and error states correctly delegate to `LoadingState` and an inline `ErrorBox` — appropriate.
- `allowInvalidSubmit={false}` enforces that all rows must be valid before import proceeds — matches the design principle of not silently passing bad data.

**Action:** Remove the redundant `useMemo` wrapping `fieldDefinitions`. No design or visual changes needed.

**Effort:** Trivial.

---

### DateChipStrip

**Status: ⚠️ Close — smart implementation, 2 type scale issues, 1 hover token mismatch, needs design system entry**

**Codebase files:** `src/components/DateChipStrip/DateChipStrip.tsx`, `src/components/DateChipStrip/DateChipStrip.styles.ts`

**Background:** Horizontally scrollable strip of date chips for date navigation in task management / scheduling screens. Each chip shows a 3-letter day label and day number. Supports finite ranges (flex scroll) and open-ended ranges (TanStack Virtual horizontal virtualization — up to 3,650 chips). Closed/unavailable dates shown at 50% opacity, not selectable.

**Codebase verdict:** Keep — correct and well-implemented. The dual rendering mode (flex for finite, virtual for infinite) is the right call.

**Design system verdict:** Add — this is a distinct navigation pattern not covered by Filter Chip or Chip. Designers need it documented to spec scheduling screens correctly.

**Findings:**

| Property          | Design System                            | Codebase                                | Status                               |
| ----------------- | ---------------------------------------- | --------------------------------------- | ------------------------------------ |
| Selected state    | `--primary` border + `--primary-tint` bg | `primary.main` border + `barelyBlue` bg | ✅                                   |
| Unselected border | `--divider`                              | `customColors.gray` (same value)        | ✅                                   |
| Disabled bg       | `--light-gray`                           | `customColors.lightGray`                | ⚠️ Unconfirmed token                 |
| Hover border      | `--primary-hover` (`#397595`)            | `primary.dark` — MUI auto-darkened      | ⚠️ Value likely differs              |
| Border radius     | `100px` (pill)                           | `12px` — intentionally squarish         | — different shape, needs documenting |
| Day label size    | `12px` min                               | `11px`                                  | ⚠️ Below minimum                     |
| Date label size   | `14px` or `16px`                         | `15px`                                  | ⚠️ Not in type scale                 |
| Chip height       | not in spec                              | `56px`                                  | — needs documenting                  |
| Min chip width    | not in spec                              | `64px`                                  | — needs documenting                  |

**Action:**

1. `DayLabel` font-size `11px` → `12px`
2. `DateLabel` font-size `15px` → `14px` or `16px` — needs design decision
3. Hover `primary.dark` → `theme.palette.customButtons.primary.backgroundFocus` or `#397595` to match `--primary-hover`
4. Add DateChipStrip to design system

**Effort:** Low — ~30 min for type and token fixes.

---

### AddonCheckList

**Status: ❌ Wrong pattern — replace with generic SelectableList + SelectableListItem**

**Codebase files:** `src/components/AddonCheckList/AddonCheckList.tsx`, `src/components/AddonCheckList/AddonCheckList.styles.ts`

**Background:** A selectable list of add-on items — checkbox, name, optional description, and price per row. Domain logic (add-ons, pricing) is baked directly into the component, making it unusable for any other selectable list use case. Also wraps `react-hook-form` internally to manage selected state — unnecessary, since selected state is UI state that the parent can manage directly.

**Decision:** Replace with two generic components:

- **`SelectableListItem`** (primitive) — checkbox left, content slot middle (name + optional description), optional right slot (price, badge, any ReactNode). No domain knowledge.
- **`SelectableList`** (organism) — renders a list of `SelectableListItem`s, manages `selectedIds` state, fires `onChange`. No `react-hook-form` dependency.

`AddonCheckList` then becomes a thin caller that passes add-on data into `SelectableList`, or is removed entirely.

**Visual spec for SelectableListItem:**

| Property            | Value                                          |
| ------------------- | ---------------------------------------------- |
| Border radius       | `12px`                                         |
| Border unselected   | `1px solid --mid-gray`                         |
| Border selected     | `1px solid --primary`                          |
| Background selected | `--primary-tint`                               |
| Hover border        | `1px solid --primary`                          |
| Row padding         | `12px 16px`                                    |
| Gap between rows    | `8px`                                          |
| Name                | `14px / 600 / --black`                         |
| Description         | `12px / 400 / --dark-gray`                     |
| Right slot          | `14px / 600 / --black`, right-aligned, no wrap |

**Action:**

1. Build `SelectableListItem` and `SelectableList` as generic components
2. Migrate `AddonCheckList` usages to `SelectableList`
3. Delete `AddonCheckList`

**Effort:** Medium — ~half day to build + migrate.

---

### DatePickerInput

**Status: ✅ Match — correct form primitive, no visual issues, 1 fragile internal behavior to note**

**Codebase files:** `src/components/DatePickerInput/DatePickerInput.tsx`

**Background:** Base date input field. Controlled `DesktopDatePicker` wired to react-hook-form via `useController`. Renders the custom `Input` component as its text slot. Handles UTC↔local timezone conversion, default-to-today behavior, cross-field validation triggering, and read-only mode (used by `CustomStaticDatePicker` on mobile). react-hook-form is appropriate here — this is a real form field.

**Codebase verdict:** Keep — well-structured form primitive. The timezone handling is correct and the integration with `CustomStaticDatePicker` is clean.

**Design system verdict:** Already covered by the Date Picker section. No new entry needed.

**Findings:**

- UTC/timezone handling is correct — stores UTC internally, converts to local for display
- `keepInputFocused` state maintains focused appearance while the calendar popup is open — correct UX detail
- `allowsEmptyValue` clears the field when `inputString === undefined` — relies on undocumented MUI internal behavior, could silently break on MUI upgrade. Should be documented with a code comment explaining why
- `props.value` guard in `handleOnChange` silently ignores user changes when a value is passed via props — this is the intentional read-only path for `CustomStaticDatePicker`, but not obvious from the API surface

**Action:** Add a brief inline comment explaining the `inputString === undefined` clear behavior. No visual or structural changes needed.

**Effort:** Trivial.

---

### AutoCompleteSearch

**Status: ⚠️ Close — border-radius fix needed; autocomplete dropdown pattern is a design system gap**

**Codebase files:** `src/components/AutoCompleteSearch/AutoCompleteSearch.tsx`, `src/components/AutoCompleteSearch/AutoCompleteSearch.styles.ts`

**Background:** A MUI `Autocomplete` wrapper with debounced search, infinite scroll support, optional "Create new…" option, and an optional footer slot in the dropdown. More capable than the design system's simple Search Input — it's a full searchable dropdown/combobox pattern.

**Findings — Input appearance:**

| Property      | Design System                     | Codebase                                             | Status                                             |
| ------------- | --------------------------------- | ---------------------------------------------------- | -------------------------------------------------- |
| Height        | `40px`                            | `'small'` size = 40px; `'medium'` = MUI default 56px | ⚠️ `'medium'` doesn't match any design system spec |
| Border radius | `8px`                             | MUI default (~4px) — no override                     | ❌                                                 |
| Border color  | `--mid-gray`                      | MUI default                                          | ⚠️ verify renders correctly                        |
| Focus ring    | `border --primary` + `box-shadow` | MUI default                                          | ⚠️ verify                                          |
| Search icon   | Left adornment                    | `SearchIcon` in `startAdornment`                     | ✅                                                 |
| Font          | `14px` Maven Pro                  | inherits from theme                                  | ✅                                                 |

**Findings — Dropdown behavior:**

| Feature              | Design System        | Codebase                                                   | Status                        |
| -------------------- | -------------------- | ---------------------------------------------------------- | ----------------------------- |
| Option list styling  | Not specified        | `flex; align-items: center; gap: 4px`                      | 🔍 no spec to compare against |
| "Create new" option  | Not specified        | `allowCreate` prop adds footer entry                       | 🔍 no spec                    |
| Footer slot          | Not specified        | `dropdownFooter` prop                                      | 🔍 no spec                    |
| Infinite scroll      | Not specified        | supported via custom hook + sentinel                       | 🔍 no spec                    |
| Controlled selection | Not specified        | `selectedOptionId` prop                                    | ✅ good API                   |
| Form dependency      | Standalone preferred | no `react-hook-form` required — accepts `value`/`onChange` | ✅                            |

**Key gap:** The design system has a simple search input spec but no autocomplete/combobox spec. The entire dropdown surface — option list layout, "create new" entry, footer, selected state — is unspecified. AutoCompleteSearch is building on undefined ground.

**Decision:**

1. Fix border-radius in `AutoCompleteSearch.styles.ts` — add `borderRadius: '8px'` to the `OutlinedInput` override
2. Remove or rename `'medium'` size — the design system only defines `40px` inputs. If a taller variant is genuinely needed, spec it explicitly; don't silently inherit MUI's 56px default
3. Add an Autocomplete / Combobox spec to the design system — option list hover states, selected state, "create new" entry, footer slot, empty state. This should be done before new autocomplete-heavy screens are designed

**Effort:** Low for border-radius fix (~15 mins). Autocomplete spec is a design task — ~half day to spec, separate from engineering.

**Files:** `src/components/AutoCompleteSearch/AutoCompleteSearch.styles.ts`

---

### DatePickerWithActions

**Status: ❌ Delete — behavior contradicts the intended date picker interaction model; component no longer needed**

**Codebase files:** `src/components/DatePickerWithActions/DatePickerWithActions.tsx`, `src/components/DatePickerWithActions/DatePickerWithActions.styles.ts`

**Background:** Date picker variant created to solve a "clearing-on-dismiss bug" in the original `DatePickerInput`. The fix added an explicit Cancel/Save action bar and committed the temp value on outside-click. However, committing on outside-click is itself wrong behavior — outside-click should cancel, not confirm.

**Intended interaction model (confirmed):**

- Tap/click a date → commits immediately and closes
- Click outside → closes without committing
- This is the standard pattern users expect from all date pickers

**Why this component gets it wrong:**

- `handleClose` (triggered on outside-click) commits the temp value — the opposite of the intended behavior
- The Cancel/Save action bar adds an unnecessary extra step; standard date pickers don't require explicit confirmation
- The original "clearing-on-dismiss bug" in `DatePickerInput` should be fixed there, not worked around here

**Codebase verdict:** Delete — once `DatePickerInput` is fixed to match the intended interaction model, this component is redundant. Callers should migrate to `DatePickerInput`.

**Design system verdict:** No entry needed — behavior is covered by the Date Picker interaction rules.

**Additional issues:**

- `extractedFieldValue` handles `Date`, `{ date: Date }`, and `string` — three different shapes for the same field value. Signals inconsistent date storage upstream. Should be addressed as a separate data hygiene task.

**Action:**

1. Fix `DatePickerInput` click-outside behavior to cancel (not commit) — this is likely already correct; the original bug may have been a misdiagnosis
2. Audit all `DatePickerWithActions` call sites — confirm they work correctly with `DatePickerInput` behavior
3. Delete `DatePickerWithActions` and migrate call sites to `DatePickerInput`

**Effort:** Medium — behavior fix + call site audit + migration (~2–3 hours).

---

### DateRangeInputs

**Status: ❌ Replace — two-field pattern should be replaced with a single connected range calendar picker**

**Codebase files:** `src/components/DateRangeInputs/DateRangeInputs.tsx`

**Background:** Two `DatePickerInput` fields side by side (Start + End) for date range selection. Displays calculated duration as supporting text. Currently used for booking date ranges and reservation windows.

**Codebase verdict:** Replace with a `DateRangePicker` component. The two-field approach has no calendar, no range highlight, and no visual constraint preventing end-before-start entry. The infrastructure for a connected range calendar already exists in `CustomPickersDay` (range-start, range-end, in-between, and unavailable states are all built). It just needs to be assembled.

Keep `DateRangeInputs` as a `textOnly` fallback prop on the new `DateRangePicker` for edge cases (power users who type faster than they click, or asymmetric editing where start is locked).

**Design system verdict:** Add `DateRangePicker` as a new component spec — this is a build ticket.

**Findings:**

| Property                    | Design System                   | Codebase                                                | Status                   |
| --------------------------- | ------------------------------- | ------------------------------------------------------- | ------------------------ |
| Range calendar picker       | Expected                        | Does not exist                                          | ❌ gap                   |
| Calendar popup              | Should open on click            | `disableOpenPicker` on both fields — no calendar at all | ❌                       |
| Range highlight             | Start/end/in-between states     | Not shown — two independent fields                      | ❌                       |
| End-before-start prevention | Visual constraint in calendar   | Not enforced visually — validation only                 | ❌                       |
| Duration display            | Worth keeping                   | "Duration: X days" as supporting text                   | ✅ keep in new component |
| Unavailability message      | Worth keeping                   | Overrides duration: `"*Not available"`                  | ✅ keep in new component |
| Cross-field validation      | Both fields revalidate together | ✅ correct                                              | ✅                       |

**Update:** `DatesPicker` (audited separately) is essentially this component already — a full Swiper-based range calendar with `CustomPickersDay` cell rendering, single/multi-day toggle, price display, waitlist, and bottom bar. The build ticket is already done.

**Action:**

1. Migrate all `DateRangeInputs` call sites to `DatesPicker` (or a renamed/cleaned version of it)
2. Remove `DateRangeInputs` once all call sites are migrated
3. Rename `DatesPicker` → `DateRangePicker` or `BookingDatePicker` for clarity

**Effort:** Migration only — no new build needed.

---

---

### Breadcrumbs

**Status: ⚠️ Close — font size, color, and mobile behavior need fixing**

**Codebase files:** `src/components/Breadcrumbs/Breadcrumbs.tsx`, `src/components/Breadcrumbs/Breadcrumbs.styles.ts`

**Background:** On desktop, renders a breadcrumb trail (e.g. "Bookings / Marcus Webb / Booking #4821"). On mobile, renders `BackToButton` as a "back one level" shortcut. The design system now has a full breadcrumb spec.

**Findings:**

| Property            | Design System                                                 | Codebase                                         | Status                                                                                                           |
| ------------------- | ------------------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Desktop visibility  | `display: none`; `display: flex` at ≥641px (tablet + desktop) | shown when `isDesktop` hook returns true         | ⚠️ codebase hides on tablet — spec shows on tablet too                                                           |
| Font size           | `14px`                                                        | `18px`                                           | ❌                                                                                                               |
| Parent item weight  | `400`                                                         | `600`                                            | ❌                                                                                                               |
| Parent item color   | `--dark-gray`                                                 | `customText.secondary` (#646D72)                 | ⚠️ close but not the same value                                                                                  |
| Parent item hover   | `--primary` + underline                                       | no hover style defined                           | ⚠️                                                                                                               |
| Current item weight | `600`                                                         | `600`                                            | ✅                                                                                                               |
| Current item color  | `--black`                                                     | `customText.primary` (#232323)                   | ✅                                                                                                               |
| Current item        | non-interactive                                               | `pointer-events: none`                           | ✅                                                                                                               |
| Separator           | `/` in `--mid-gray`                                           | MUI default separator (also `/`)                 | ✅                                                                                                               |
| Mobile pattern      | `back-to-btn` as plain `<a>`                                  | `BackToButton` with `text=''` and `color: black` | ❌ `BackToButton` is flagged for deletion; `color: black` overrides `--primary`; icon-only is an undefined state |

**Action:**

1. Fix font size: `18px` → `14px` in `Breadcrumbs.styles.ts`
2. Fix parent item weight: `600` → `400`
3. Fix parent item color: `customText.secondary` → `customColors.neutralGray` (`--dark-gray`)
4. Add hover style: `color: primary.main` + `text-decoration: underline`
5. Replace mobile `BackToButton` with a direct `<a class="back-to-btn">` pointing at the second-to-last link — remove the `BackToButton` import entirely

**Effort:** Low — engineering, ~1 hour. All style changes + one import swap.

**Files:** `src/components/Breadcrumbs/Breadcrumbs.tsx`, `src/components/Breadcrumbs/Breadcrumbs.styles.ts`

---

### DateRangePickerWithActions

**Status: ❌ Delete — inherits all problems from `DateRangeInputs` and `DatePickerWithActions`, adds race condition**

**Codebase files:** `src/components/DateRangePickerWithActions/DateRangePickerWithActions.tsx`, `src/components/DateRangePickerWithActions/DateRangePickerWithActions.styles.ts`

**Background:** A date range picker built on two `DatePickerWithActions` fields, with sync logic to roll the two internal values up into a single `DateFilterValue` object (`{ dateRange: { start, end }, isMultiDay }`). Essentially `DateRangeInputs` composed with the wrong picker variant and extra state management.

**Codebase verdict:** Delete — this component stacks two components both marked for deletion. Once `DateRangePicker` is built, migrate call sites there. `isMultiDay` is a useful concept worth preserving in the replacement.

**Design system verdict:** Covered by the `DateRangePicker` build ticket. No separate entry needed.

**Findings:**

- Built on `DatePickerWithActions` — wrong interaction model, commit-on-outside-click, marked for deletion
- `setTimeout(50)` in sync logic — timing hack to prevent a re-trigger loop between two `useEffect`s that sync internal ↔ parent state. Race condition waiting to happen.
- `updatingRef` guard — required because the two `useEffect`s would otherwise trigger each other indefinitely. This complexity exists because state lives in too many places at once.
- Storybook story exposes `dateRange_internal_start` and `dateRange_internal_end` as top-level form fields — internal implementation details leaking into the public test surface.
- `isMultiDay` computed flag is genuinely useful — preserve in `DateRangePicker` replacement.

**Update:** `DatesPicker` (audited separately) already fulfills this role — the build ticket is done. `isMultiDay` is already preserved in `DatesPicker`'s output value.

**Action:**

1. Migrate all `DateRangePickerWithActions` call sites to `DatesPicker`
2. Delete this component and `DatePickerWithActions`

**Effort:** Migration only — no new build needed.

---

### BackToButton

**Status: ❌ Delete — fold into page header as a plain styled link**

**Codebase files:** `src/components/BackToButton/BackToButton.tsx`, `src/components/BackToButton/BackToButton.styles.ts`

**Background:** A back-navigation link rendered as a left-arrow icon + "Back to [text]" label. Used at the top of record pages. Maps to the `back-to-btn` element within the Web Page Header pattern in the design system.

**Findings:**

| Property            | Design System (`back-to-btn`)                     | Codebase                                                 | Status                                                                  |
| ------------------- | ------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------- |
| Icon                | `ArrowBackIos` filled SVG — 16×16                 | `ArrowBackIosIcon` MUI                                   | ✅ aligned (design system updated to match)                             |
| Color               | `--primary`                                       | `theme.palette.primary.main`                             | ✅                                                                      |
| Font size           | `14px`                                            | `1rem` (= 16px at default)                               | ⚠️ 2px too large                                                        |
| Font weight         | `600`                                             | `600`                                                    | ✅                                                                      |
| Text decoration     | none                                              | `text-decoration: none`                                  | ✅                                                                      |
| Gap (icon → text)   | `4px`                                             | none explicit                                            | ⚠️                                                                      |
| Responsive — mobile | hidden (mobile back nav = `mob-page-header-back`) | shows icon-only                                          | ❌ icon-only is undefined pattern — should be hidden entirely           |
| Navigation          | `<a href>`                                        | `RouterLink` when `href` present, `Typography` otherwise | ⚠️ `Typography` fallback renders non-interactive — should be `<button>` |

**Decision: delete the component.** The back link is a fixed sub-element of the page header — it doesn't appear anywhere else in isolation. The responsive show/hide logic (the only reason this was extracted) is one media query. A `BackToButton` component with six props is unnecessary complexity for what should be a styled `<a>` in the page header template.

**Action:**

1. Inline the back link directly into page header usages as `<a class="back-to-btn">`
2. Delete `BackToButton` component and its types
3. Fix font size to `14px` and add `gap: 4px` when inlining
4. Add `display: none` at the mobile breakpoint — don't show icon-only

**Effort:** Low — engineering, ~1–2 hours to find usages, inline, and delete.

**Files:** `src/components/BackToButton/BackToButton.tsx`, `src/components/BackToButton/BackToButton.styles.ts`

---

### DatesPicker (+ PickerDrawer, SwiperCalendar, SingleOrRangeDatePicker, SingleOrRangeDateInputs, DurationControl, DayOfWeekHeader, BottomBar, BookingButtons)

**Status: ⚠️ Close — this is the `DateRangePicker` that needed to be built; several issues to resolve**

**Codebase files:** `src/components/DatesPicker/` and nested subcomponents

**Background:** The full-featured booking date picker system. `DatesPicker` is the public orchestrator — it manages the open/close state and renders a text trigger (single date or range inputs) plus a `DrawerOrPopper` containing `PickerDrawer`. `SwiperCalendar` renders a Swiper-powered month-by-month calendar, 1 month vertical on mobile, 2 months horizontal on desktop. `CustomPickersDay` handles individual cell rendering with all range/holiday/unavailability states. `BottomBar` shows price, waitlist button, and Save. The single/multi-day toggle switches between single date and range selection modes.

**Codebase verdict:** Keep — this is the production date picker for booking flows. `DateRangeInputs` and `DateRangePickerWithActions` should both migrate here. Rename from `DatesPicker` → `BookingDatePicker` for clarity.

**Design system verdict:** Add to design system — this is the most complex interactive component in the product. Designers need to know its states, layout, and rules before speccing any booking or reservation screen.

**Findings:**

| Property                | Design System                            | Codebase                                                                       | Status                            |
| ----------------------- | ---------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------- |
| Range calendar          | Needed                                   | ✅ exists — Swiper, 1/2 month view, range highlight                            | ✅                                |
| Single/range toggle     | Not in spec                              | Switch: "Multi-day" label, toggles picker mode                                 | — additive, document              |
| Duration control        | Not in spec                              | +/− stepper adjusts end date by 1 day                                          | — additive, document              |
| Price display           | Not in spec                              | "From $X / total price" in bottom bar                                          | — additive, document              |
| Waitlist button         | Not in spec                              | Appears when dates unavailable, replaces Save                                  | — additive, document              |
| Save button disabled    | CTA always enabled                       | ❌ Disabled when `isUnavailable`                                               | ⚠️ justified exception — see note |
| `strongLightBlue` token | Unknown                                  | Holiday legend label in `BottomBar`                                            | ❌ same undocumented token        |
| Button widths           | Variable                                 | Hardcoded px widths (`156px`, `320px`, etc.) on `TabletButtonsWrapper`         | ❌ fragile                        |
| Interaction model       | Tap = commit, outside = cancel           | Save button required — staging pattern                                         | ⚠️ confirm intended behavior      |
| Trigger display         | `DateRangePicker` input                  | `SingleOrRangeDateInputs` → still uses `DateRangeInputs`                       | ⚠️ deprecated dependency          |
| Component name          | `BookingDatePicker` or `DateRangePicker` | `DatesPicker`                                                                  | ⚠️ rename needed                  |
| Day-of-week header      | Not in spec                              | `DayOfWeekHeader` — mobile only, hidden on desktop (built into MUI on desktop) | — document                        |

**Save button disabled — justified exception:**
The CTA-always-enabled rule exists so users can see validation errors. Unavailable dates are different — the system has already surfaced the unavailability visually (red strikethrough cells) and the waitlist button provides an alternative action. Disabling Save here is intentional and correct. This exception should be documented in the design system.

**Interaction model note:**
The current implementation uses a staging pattern — user selects dates inside the picker, then presses Save to commit. Per the agreed interaction model, tap should commit and outside-click should cancel. For range selection specifically, auto-close after end date selection (with outside-click = cancel) may be more appropriate than an explicit Save button. Needs a product decision before changing.

**Action:**

1. Rename `DatesPicker` → `BookingDatePicker` (or `DateRangePicker` if used beyond booking)
2. Replace `SingleOrRangeDateInputs` → `DateRangeInputs` dependency with a clean trigger input
3. Confirm interaction model for range selection — does the user need a Save button, or should selecting end date auto-close?
4. Confirm `strongLightBlue` token — map to correct semantic token
5. Replace hardcoded button widths in `TabletButtonsWrapper` with flex/auto sizing
6. Add to design system spec
7. Migrate `DateRangeInputs` and `DateRangePickerWithActions` call sites here

**Effort:** Medium — rename + dependency cleanup (~2 hours). Interaction model change is a product decision first.

---

### ButtonsWrapper

**Status: ✅ Match — but consider deleting**

**Codebase files:** `src/components/ButtonsWrapper/ButtonsWrapper.tsx`, `src/components/ButtonsWrapper/ButtonsWrapper.styles.ts`

**Background:** A layout utility that right-aligns a row of buttons at the bottom of their container. Used inside forms, modals, and drawers to consistently position action buttons.

**Findings:**

| Property            | Design System                               | Codebase                                             | Status                                                                                                                        |
| ------------------- | ------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Button alignment    | Right-aligned                               | `justify-content: flex-end`                          | ✅                                                                                                                            |
| Gap between buttons | `8px`                                       | `8px`                                                | ✅                                                                                                                            |
| Width               | Full container width                        | `width: 100%`                                        | ✅                                                                                                                            |
| Positioning         | Sits at bottom of container                 | `margin-top: auto` + `position: relative; bottom: 0` | ⚠️ redundant — `margin-top: auto` in a flex column already pushes to the bottom; `position: relative; bottom: 0` adds nothing |
| Bottom margin       | Contextual — modals use `0`, forms may vary | `margin-bottom: 24px` hardcoded                      | ⚠️ bakes in spacing that callers should own                                                                                   |

**Decision:** Candidate for deletion. It's 4 lines of CSS. Any container can achieve the same result with `display: flex; justify-content: flex-end; gap: 8px` on the button row directly. The hardcoded `margin-bottom: 24px` is a liability — it's wrong in at least some contexts (modal footers, for example, manage their own padding).

If kept: remove `position: relative; bottom: 0` (redundant) and remove `margin-bottom: 24px` (caller's responsibility).

**Effort:** ~15 mins to find usages + delete or patch.

**Files:** `src/components/ButtonsWrapper/ButtonsWrapper.tsx`, `src/components/ButtonsWrapper/ButtonsWrapper.styles.ts`

---

### Divider

**Status: ❌ Delete — zero-value wrapper, MUI Divider should be used directly**

**Codebase files:** `src/components/Divider/Divider.tsx`

**Background:** A pass-through wrapper around MUI's `Divider` that exposes only 4 of its props (`sx`, `orientation`, `flexItem`, `variant`). No styles, no logic, no design system enforcement.

**Codebase verdict:** Delete — this wrapper restricts the API without adding anything. Any design system defaults (color, thickness) should live in the MUI theme override (`MuiDivider.ts`), not a wrapper component. Callers should import MUI `Divider` directly.

**Design system verdict:** No change needed — the Divider is already documented. If a theme override is needed, add `MuiDivider.ts` to enforce `var(--divider)` color as the default.

**Action:**

1. Check if a `MuiDivider.ts` theme override exists — if not, add one with `borderColor: customColors.gray` as default
2. Find/replace all `import Divider from '../Divider'` → `import { Divider } from '@mui/material'`
3. Delete `src/components/Divider/Divider.tsx`

**Effort:** Low — ~30 min for search/replace + deletion.

---

### Card

**Status: ⚠️ Close — visual mismatches and undocumented tokens; structure is sound**

**Codebase files:** `src/components/Card/Card.tsx`, `src/components/Card/Card.styles.ts`

**Background:** A data-driven mobile card renderer. Accepts a `columns` config array and a `data` object and renders a shaded header row (pinned columns), a label/value grid (non-pinned columns), and optional top/bottom action rows. This is the mobile equivalent of `DesktopTable` — they share the same column config system. Maps to the **Table - Mobile** pattern in the design system.

**Findings — Visual:**

| Property          | Design System (`pt-card`)         | Codebase                                           | Status                                                                                                                                       |
| ----------------- | --------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Border            | `1px solid --divider`             | `1px solid customColors.lightGray`                 | ⚠️ `lightGray` is not a documented design system token — likely `#F9F9F9` which is too light for a border; should be `--divider` (`#E3E3E3`) |
| Border radius     | `16px`                            | `16px`                                             | ✅                                                                                                                                           |
| Box shadow        | `0px 1px 4px rgba(42,51,60,0.16)` | `0px 1px 4px rgba(42,51,60,0.5)`                   | ⚠️ opacity 0.5 vs 0.16 — noticeably darker shadow                                                                                            |
| Header background | `--light-gray`                    | `customColors.lightGray`                           | ✅ same value                                                                                                                                |
| Label color       | `14px / 500 / --black`            | `customColors.labelGray`                           | ⚠️ `labelGray` is not a documented token — unknown value                                                                                     |
| Field font size   | `14px`                            | `16px` (`FieldValueWrapper * { font-size: 16px }`) | ❌                                                                                                                                           |
| Hover interaction | none (static list)                | `scale(1.01)` transform when clickable             | ⚠️ not in design system spec — subtle but undocumented                                                                                       |

**Findings — Structure:**

| Feature            | Design System                       | Codebase                                                  | Status                                        |
| ------------------ | ----------------------------------- | --------------------------------------------------------- | --------------------------------------------- |
| Header row         | primary identifier + actions        | `pinned` columns + top actions + kebab menu               | ✅ maps well                                  |
| Body               | label/value grid                    | non-pinned columns as label/value pairs                   | ✅                                            |
| Bottom actions     | not specced                         | bottom-position actions rendered as buttons in a grid row | 🔍 no spec — appears in TaskQueue and similar |
| Expand/collapse    | chevron toggle reveals detail panel | `onToggle` prop with `Collapse` component                 | ✅ same concept, different mechanism          |
| Disabled state     | not specced                         | `card-disabled-color-active` class mutes all text         | 🔍                                            |
| Drawer for actions | not specced                         | `drawerOptions` prop opens a `DrawerListOptionWithIcon`   | 🔍 mobile-specific overflow pattern           |

**Undocumented tokens used:**

- `customColors.lightGray` — used for border and header bg. Not in the palette documentation. Need to confirm this maps to `--divider` (border) and `--light-gray` (background) respectively.
- `customColors.labelGray` — used for column header labels. Not documented anywhere. Need to confirm value and add to token map.
- `customColors.cardDisabled` — used for disabled state text color. Not documented.

**Action:**

1. Fix border: `customColors.lightGray` → `customColors.gray` / `paleGray` (`--divider`, `#E3E3E3`)
2. Fix box shadow: `rgba(42,51,60,0.5)` → `rgba(42,51,60,0.16)` to match design system
3. Fix field font size: `16px` → `14px` in `FieldValueWrapper`
4. Resolve `labelGray` and `cardDisabled` — confirm values and add to token documentation, or replace with documented equivalents (`--dark-gray` for labels)
5. Decide whether the `scale(1.01)` hover is intentional and add to design system if so

**Effort:** Low for visual fixes (~1 hour). Token resolution needs a quick engineering investigation first.

**Files:** `src/components/Card/Card.tsx`, `src/components/Card/Card.styles.ts`

---

### DoubleDataTable

**Status: ⚠️ Close — correct pattern for selection flows, 2 fixes needed, no empty states**

**Codebase files:** `src/components/DoubleDataTable/DoubleDataTable.tsx`, `src/components/DoubleDataTable/DoubleDataTable.styles.ts`

**Background:** A two-table layout for pick-from-list + review-selection flows (e.g. add accessories to a booking, assign contacts to a reservation). Top section: header with total/added count + available items table. Bottom section: subheader + already-added items table. First table supports infinite scroll; second table renders all rows expanded.

**Codebase verdict:** Keep — this is a specific, recurring interaction pattern worth having as a shared component.

**Design system verdict:** Add a brief spec — designers need to know this pattern exists and when to use it vs a simpler list approach.

**Findings:**

| Property                   | Design System          | Codebase                                                            | Status |
| -------------------------- | ---------------------- | ------------------------------------------------------------------- | ------ |
| Layout gap                 | `--space-200` (16px)   | `gap: 16px`                                                         | ✅     |
| Header weight              | `600`                  | `font-weight: 600`                                                  | ✅     |
| Count text color           | `--dark-gray`          | `theme.palette.grey[500]` — MUI grey scale, not design system token | ⚠️     |
| Empty state — first table  | `EmptyState` component | Hidden when empty and not loading — no empty state                  | ⚠️     |
| Empty state — second table | `EmptyState` component | Hidden when empty — no empty state                                  | ⚠️     |

**Additional issues:**

- `discriptionKey` prop name is a typo throughout — should be `descriptionKey`
- No empty state when neither table has data — the layout silently collapses to just headers, which could confuse users

**Action:**

1. Rename `discriptionKey` → `descriptionKey` everywhere in the component and at call sites
2. `theme.palette.grey[500]` → `theme.palette.customText.secondary`
3. Add an `EmptyState` to first table when not loading and no data
4. Consider adding an empty state to second table (e.g. "Nothing added yet")

**Effort:** Low — ~30 min for token fix and typo rename. Empty state additions are optional but recommended.

---

---

### CardForm

**Status: 🔍 Out of scope — Stripe-specific feature component, not a design primitive**

**Codebase files:** `src/components/CardForm/CardForm.tsx`, `src/components/CardForm/CardForm.styles.ts`

**Background:** A payment card entry form wrapping Stripe's hosted field elements (`StripeTextFieldNumber`, `StripeTextFieldExpiry`, `StripeTextFieldCVC`). Handles card number, expiry, and CVC input with inline validation, a "saved card" toggle that swaps in `CustomStripeTextFieldNumber` when an existing card is on file, and a check icon on completed fields. Hard-wired to `react-hook-form` via `useFormContext`.

**Why this isn't a design system audit target:** Stripe iframe fields are controlled by Stripe — their appearance is governed by Stripe's styling API, not by component CSS. The design system can spec the surrounding layout and error states, but the input chrome itself is out of our control. This is a domain-specific, third-party-dependent feature component, not a design primitive.

**Findings worth noting:**

| Issue                             | Detail                                                                                                                            |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `customColors.lightGreen`         | Used for the check icon color. Not a documented design system token. Should map to `--success` (`#0DB38C`) — confirm and replace. |
| `react-hook-form` hard dependency | Requires `useFormContext` — can only be used inside a `FormProvider`. Not reusable outside of payment flows.                      |
| `font-weight: 500` on subtitle    | Design system uses `400` for body and `600` for labels — `500` is between the two and not a documented weight.                    |

**Decision:** Do not audit against the design system — this component lives at the product layer, not the design system layer. Flag `lightGreen` token for resolution alongside other undocumented tokens found in the `Card` audit.

**Files:** `src/components/CardForm/CardForm.tsx`, `src/components/CardForm/CardForm.styles.ts`

---

### DoubleTable

**Status: ❌ Delete — duplicate of `DoubleDataTable`, worse implementation**

**Codebase files:** `src/components/DoubleTable/DoubleTable.tsx`, `src/components/DoubleTable/DoubleTable.styles.ts`, `src/components/DoubleTable/SingleTable/`, `src/components/DoubleTable/SingleTable/getActionColumn.ts`

**Background:** Same pick-from-list + review-selection pattern as `DoubleDataTable` — two tables, add/remove actions, counter header. Built on TanStack Table (`SingleTable`) instead of `DataTable`. This is a second, independent implementation of the same concept.

**Codebase verdict:** Delete — consolidate to `DoubleDataTable`. Migrate all `DoubleTable` call sites.

**Design system verdict:** No new entry — covered by the `DoubleDataTable` spec.

**Why `DoubleDataTable` wins:**

- Built on `DataTable`, which is the canonical table component
- Natural height layout vs fixed 50/50 split (less brittle on small screens)
- Proper empty state handling (even if incomplete) vs CSS `::after` hack

**Findings vs `DoubleDataTable`:**

| Issue               | DoubleTable                                      | DoubleDataTable                 |
| ------------------- | ------------------------------------------------ | ------------------------------- |
| Table engine        | TanStack `SingleTable`                           | `DataTable` (canonical)         |
| Layout              | Fixed `50% / 50%` height split                   | Natural stacked                 |
| Empty state         | `::after` CSS injection — unreliable             | Hidden — missing but fixable    |
| "All added" state   | Ghost row with `visibility: hidden`              | First table hidden              |
| Remove button color | `warning.main` (orange) — wrong for delete       | Not present                     |
| Raw values          | `1rem`, `2rem`, `grey[600]`, `font-weight: bold` | Mostly token-aligned            |
| Pagination          | `pageSize: 1000` hack                            | Infinite scroll via `DataTable` |

**Action:**

1. Audit all `DoubleTable` call sites — confirm they can be migrated to `DoubleDataTable`
2. Migrate call sites
3. Delete `DoubleTable`, `SingleTable`, and `getActionColumn`

**Effort:** Medium — depends on call site count and whether `DoubleDataTable` needs the 50/50 layout as an option.

---

---

### CardList

**Status: ✅ Match — one layout detail to verify**

**Codebase files:** `src/components/CardList/CardList.tsx`, `src/components/CardList/CardList.styles.ts`

**Background:** The organism that renders a responsive grid of `Card` components. Passes all props through to each `Card`. Handles loading state with MUI `Skeleton` placeholders that match the card shape. This is the mobile/card-view equivalent of `DesktopTable` — they're used interchangeably based on viewport or user preference.

**Findings:**

| Property                           | Design System | Codebase                                                              | Status                                                                                                            |
| ---------------------------------- | ------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Grid columns — mobile (`xs`)       | 1 column      | `xs={12}` (1 column)                                                  | ✅                                                                                                                |
| Grid columns — tablet (`sm`)       | 1 column      | `sm={12}` (1 column)                                                  | ✅                                                                                                                |
| Grid columns — tablet large (`md`) | 2 columns     | `md={6}` (2 columns)                                                  | ✅                                                                                                                |
| Grid columns — desktop (`lg`)      | 3 columns     | `lg={4}` (3 columns)                                                  | ✅                                                                                                                |
| Card gap                           | `8px`         | `padding: 8px` on `GridItem` (produces 16px visual gap between cards) | ⚠️ padding-based gutters — effective gap is 16px, not 8px. Acceptable but worth confirming against design intent. |
| Min-width                          | n/a           | `325px` on desktop, removed on mobile                                 | 🔍 prevents cards from collapsing too narrow on intermediate widths — no design spec to compare                   |
| Loading skeleton                   | n/a           | 8 `Skeleton` placeholders, `315px` height, `16px` radius              | ✅ reasonable, matches card shape                                                                                 |
| Empty state                        | n/a           | renders nothing (no empty state)                                      | ⚠️ when `data` is empty and not loading, nothing renders — callers are responsible for their own empty state      |

**Decision:** No changes needed. The responsive grid breakpoints are correct. The padding-based guttering is a minor implementation detail worth confirming (16px gap vs intended 8px) but not worth changing without a visual regression check.

**Note:** `CardList` and `DesktopTable` are the two halves of the same data display pattern — if you fix column config or action behavior in one, check the other.

**Effort:** No action needed unless the gap size is confirmed wrong.

**Files:** `src/components/CardList/CardList.tsx`, `src/components/CardList/CardList.styles.ts`

---

### DragAndDrop + DragHandle

**Status: ✅ Match — clean primitive, well-tested, add to design system**

**Codebase files:** `src/components/DragAndDrop/DragAndDrop.tsx`, `src/components/DragAndDrop/DragHandle.tsx`, `src/components/DragAndDrop/DragAndDrop.test.tsx`

**Background:** Generic drag-to-reorder primitive. `DragAndDrop` wraps `@hello-pangea/dnd` with a render-prop API — caller provides items and a `renderItem` function, the component owns all dnd wiring. `DragHandle` is the grip icon (`DragIndicatorIcon`, MUI disabled grey). No domain logic, no react-hook-form, no MUI coupling.

**Codebase verdict:** Keep — well-designed, well-tested, correct abstraction level.

**Design system verdict:** Add — drag-to-reorder is a recurring pattern (service ordering, document ordering, add-on ordering) and designers need to know how to spec it correctly, including where the drag handle sits relative to row content.

**Findings:**

| Property         | Design System | Codebase                                                                    | Status              |
| ---------------- | ------------- | --------------------------------------------------------------------------- | ------------------- |
| Drag handle icon | Not in spec   | `DragIndicatorIcon`, `color='disabled'`, `fontSize='small'`                 | — needs documenting |
| Handle color     | Not in spec   | MUI `disabled` grey — approx `--mid-gray`                                   | — confirm intended  |
| Wrapper divs     | Unstyled      | ✅ intentional — layout left to caller                                      | ✅                  |
| Test coverage    | —             | Render, order, empty list, reorder, same-position no-op, drop-outside no-op | ✅ exemplary        |

**Action:**

1. Add drag handle spec to design system — icon, color, placement rules
2. No code changes needed

**Effort:** None for code. Design system entry only.

---

---

### ChangeHistoryEntry

**Status: 🔍 Out of scope — domain-specific display component, design system gap**

**Codebase files:** `src/components/ChangeHistoryEntry/ChangeHistoryEntry.tsx`, `src/components/ChangeHistoryEntry/ChangeHistoryEntry.styles.ts`

**Background:** Renders a single row in a change/audit log — action title (bold), user (regular weight), optional description with optional label, and a localized timestamp. Rows are separated by a `Divider`. Used in the Change History tab on record pages.

**Why this isn't a direct design system match:** No design system spec exists for change history or audit log patterns. The component is domain-specific (change log rows) and unlikely to be reused outside that context.

**Findings worth noting:**

| Issue                                                            | Detail                                                                                                                                                  |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `palette.draft.main` for timestamp color                         | Confirmed `#6D787B` — nearly identical to `--dark-gray` (`#687277`), 1 value off. Replace with `--dark-gray`.                                           |
| `padding: 8px 32px`                                              | 32px horizontal padding is unusually large and not a standard spacing token. Should be `24px` to match card padding, or `16px` for a tighter list item. |
| `gap: 4px` between title row elements                            | Correct — matches design system tight spacing. ✅                                                                                                       |
| `fontWeightBold` / `fontWeightRegular`                           | Using MUI theme typography weights rather than explicit values — fine, but verify `fontWeightBold` resolves to `600` not `700`.                         |
| `descriptionTitle` + `description` in a flex row with `gap: 4px` | Label and value render inline — works for short values, may wrap badly on long descriptions.                                                            |
| Locale-aware timestamp                                           | Converts UTC → local timezone, formats as `MM/dd/yyyy \| hh:mm:a z`. Good pattern. ✅                                                                   |

**Decision:** Do not audit against design system — no spec exists. Flag as a gap: if the product surfaces change history across multiple record types, a `ChangeHistoryEntry` spec should be added to the design system. Tag for a future design pass.

**Action (if speccing):**

1. Replace `palette.draft.main` with `--dark-gray` for the timestamp
2. Reduce horizontal padding to `16px` or `24px`
3. Consider whether `descriptionTitle` + `description` should stack vertically when description is long

**Files:** `src/components/ChangeHistoryEntry/ChangeHistoryEntry.tsx`, `src/components/ChangeHistoryEntry/ChangeHistoryEntry.styles.ts`

---

### DrawerOptionList

**Status: ⚠️ Close — correct structure, 2 undocumented tokens, 1 missing design system value**

**Codebase files:** `src/components/DrawerOptionList/DrawerOptionList.tsx`, `src/components/DrawerOptionList/DrawerOptionList.styles.ts`

**Background:** The content layer inside the overflow/kebab menu — a two-section action list (`topRow` / `bottomRow`) that renders inside a `DrawerOrPopper`. On mobile this appears as a bottom sheet list; on desktop as a compact dropdown. Items support icons, tooltips, disabled states, selected highlight, and `ColorType.DANGER` for destructive actions.

**Codebase verdict:** Keep — correctly implements the overflow menu pattern. The top/bottom split matches the design system's rule about separating destructive actions.

**Design system verdict:** The overflow menu spec is already documented. Add the missing desktop width and shadow values.

**Findings:**

| Property                 | Design System         | Codebase                                                                    | Status                                              |
| ------------------------ | --------------------- | --------------------------------------------------------------------------- | --------------------------------------------------- |
| Top/bottom section split | ✅ matches spec       | `topRow` / `bottomRow` with optional divider                                | ✅                                                  |
| Danger item color        | `--error` (`#FF6060`) | `customColors.lightRed` — likely same value                                 | ⚠️ Unconfirmed token — added to undocumented tokens |
| Hover background         | `--light-gray`        | `customColors.lightGray` — already tracked                                  | ⚠️                                                  |
| Desktop width            | Not in spec           | `287px` hardcoded                                                           | — needs documenting                                 |
| Desktop shadow           | Not in spec           | `0px 2px 6px 2px rgba(0,0,0,0.24)`                                          | — needs documenting                                 |
| Mobile padding           | `16px` sides          | `padding: 16px 16px 24px`                                                   | ✅                                                  |
| Desktop item padding     | `13px 8px`            | `13px 8px`                                                                  | —                                                   |
| Disabled state           | 50% opacity           | `opacity: 0.5`, `pointer-events: none`                                      | ✅                                                  |
| Tooltip on disabled      | —                     | Wraps in `<span>` to bypass `pointer-events: none` — correct MUI workaround | ✅                                                  |

**Action:**

1. Confirm `customColors.lightRed` — map to `--error` (`#FF6060`) or document as distinct value
2. Add desktop width (`287px`) and shadow to overflow menu spec in design system
3. Confirm `customColors.lightGray` value (already in undocumented tokens tracker)

**Effort:** Low — token confirmation + design system update only.

---

### DrawerOptionListWithIcon

**Status: ⚠️ Close — keep, 2 minor bugs**

**Codebase files:** `src/components/DrawerOptionListWithIcon/DrawerOptionListWithIcon.tsx`, `src/components/DrawerOptionListWithIcon/DrawerOptionListWithIcon.styles.ts`

**Background:** Self-contained kebab trigger. Composes `DrawerOrPopper` + `DrawerOptionList` + MUI `IconButton` into one reusable unit. Handles desktop (popper) vs. mobile (bottom sheet) switching automatically via `Breakpoints.MOBILE`. Also auto-disables the icon button if `drawerOptions(data)` returns empty `topRow` and `bottomRow`.

**Codebase verdict:** Keep — this is the correct implementation of the overflow/kebab pattern. The composability is right and it covers the desktop/mobile split.

**Design system verdict:** No changes needed. This is the React implementation of the Overflow / Kebab Menu spec already documented.

**Findings:**

| Issue                               | Detail                                                                                                                                                                                | Severity |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `key={data}` on `ClickAwayListener` | `data` is typed `any` and usually an object — serializes to `[object Object]`, meaningless key                                                                                        | Low      |
| Mobile toggle inconsistency         | `handleOpenActions` always sets `isDrawerOpen = true` but only toggles `anchorEl`. On mobile, tapping the icon button a second time won't close the drawer — only ClickAway closes it | Low      |

**Action:**

1. Fix `key` — use a stable ID from `data` or remove
2. Fix mobile toggle — check `isDrawerOpen` before setting to `true`, or call `handleCloseActions` if already open

**Effort:** Low — two-line fixes.

---

### DrawerOrModal

**Status: ⚠️ Close — keep, 2 bugs**

**Codebase files:** `src/components/DrawerOrModal/DrawerOrModal.tsx`, `src/components/DrawerOrModal/DrawerOrModal.styles.ts`

**Background:** Surface router. Dispatches to one of three MUI surfaces based on context: bottom `Drawer` (mobile or `force=DRAWER`), anchored `Menu` (desktop with `anchorEl`), or centered `Modal` (desktop without `anchorEl`). The `force` prop overrides mobile detection entirely. Footer support is handled separately per surface.

**Codebase verdict:** Keep — the routing logic is correct and the three-surface dispatch is the right abstraction. Two bugs need fixing.

**Design system verdict:** No changes needed. This is a code-layer infrastructure component, not a design primitive. The surfaces it routes to are documented separately.

**Findings:**

| Issue                         | Detail                                                                                                                                                                                                                      | Severity |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `minWidth` silently dropped   | Declared in `Props` and passed to `SC.Wrapper`, but `Wrapper`'s styled type only declares `maxWidth` and `maxHeight` — `minWidth` never enters the CSS                                                                      | Medium   |
| Default drawer is full-screen | `SC.Drawer` sets `height: 100%` and `border-radius: 0`. Bottom-sheet radius (`16px 16px 0 0`) must be re-applied by each consumer via a styled override — backwards. Bottom sheet should be the default; full-screen opt-in | Low      |

**Action:**

1. Add `minWidth` to `SC.Wrapper`'s typed props and the CSS rule
2. Default `SC.Drawer` to `border-radius: 16px 16px 0 0`; add a `$fullScreen` prop for the full-screen variant

**Effort:** Low.

---

### DrawerOrPopper

**Status: ⚠️ Close — keep, 2 defaults wrong**

**Codebase files:** `src/components/DrawerOrPopper/DrawerOrPopper.tsx`

**Background:** Lower-level surface router — routes between MUI `Popper` (desktop/tablet) and `Drawer` (mobile). Used by `DrawerOptionListWithIcon`. Different from `DrawerOrModal`: uses a raw `Popper` (no backdrop, no keyboard nav, positioned relative to `anchorEl`) rather than `Menu` — correct for lightweight dropdowns. Not a duplicate.

**Codebase verdict:** Keep — correct abstraction for lightweight positioned dropdowns with a mobile drawer fallback.

**Design system verdict:** No changes needed. Infrastructure component, not a design primitive.

**Findings:**

| Issue                                | Detail                                                                                                     | Severity |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------- | -------- |
| Wrong default `drawerAnchor`         | Defaults to `'right'` (side panel) but virtually all usage passes `'bottom'`. Should default to `'bottom'` | Low      |
| `border-radius: 0` in `StyledDrawer` | Same issue as `DrawerOrModal` — bottom-sheet radius must be re-added by each consumer via styled override  | Low      |

**Action:**

1. Change `drawerAnchor` default from `'right'` to `'bottom'`
2. Default `StyledDrawer` to `border-radius: 16px 16px 0 0`

**Effort:** Trivial.

---

### Dropdown

**Status: ⚠️ Close — keep, 3 bugs**

**Codebase files:** `src/components/Dropdown/Dropdown.tsx`, `src/components/Dropdown/Dropdown.styles.ts`

**Background:** The primary select/dropdown component. MUI `Select` wrapped with react-hook-form (`useController` + `useFormContext`), with optional: multi-select with checkboxes, chip display (up to 2 chips + overflow count), deletable chips, inline search filter, infinite scroll via `@tanstack/react-query`, and a sticky footer action row. Most complex atom in the library.

**Codebase verdict:** Keep as internal implementation — but deprecate as a public-facing component. Direct use of `<Dropdown label="…" />` with a floating label doesn't match the design system. All consumer callsites should be migrated to `<DropdownWithLabel>`, and `Dropdown` should be removed from `index.ts` exports so it's no longer part of the public API. Three bugs to fix regardless.

**Design system verdict:** Dropdown is already documented. Added two undocumented visual variants: chips-with-overflow display and the sticky footer action.

**Findings:**

| Issue                                                 | Detail                                                                                                                                                                            | Severity |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| "+N more" chip renders first                          | In `renderValueAsChips`, the overflow chip is pushed to `elements` before the selected items — rendered order is `[+3, Item A, Item B]` instead of `[Item A, Item B, +3]`         | Medium   |
| `isUnavailable` + `helperText` spread onto `<Select>` | Both are destructured as `props.isUnavailable` / `props.helperText`, so they stay in `...props` and get spread onto MUI `<Select>` which doesn't accept them — React DOM warnings | Low      |
| `useFormContext()` unconditional                      | Called at the top level — throws at runtime if used outside a `FormProvider`. Consistent issue across form components; worth a library-wide fix                                   | Low      |

**Action:**

1. Audit callsites — migrate any `<Dropdown label="…" />` usage to `<DropdownWithLabel>`
2. Remove `Dropdown` from `index.ts` exports
3. Move overflow chip `push` to after the `forEach` loop — or better, use `[...itemChips, overflowChip]`
4. Destructure `isUnavailable` and `helperText` explicitly and remove from `...props`
5. (Library-wide) Add a guard or informative error message around `useFormContext()` calls

**Effort:** Low for items 3–4. Medium for items 1–2 (callsite audit). Medium for item 5 (library-wide).

---

### DropdownMulti

**Status: ❌ Delete — duplicate of `Dropdown` with `multiple={true}`**

**Codebase files:** `src/components/DropdownMulti/DropdownMulti.tsx`, `src/components/DropdownMulti/DropdownMulti.styles.ts`

**Background:** A stripped-down, always-multi-select dropdown. Subset of `Dropdown` — no infinite scroll, no search, no footer, no chip overflow, no deletable chips.

**Codebase verdict:** Delete. Every caller should be migrated to `Dropdown` with `multiple` prop. Three additional issues confirm this is unmaintained:

| Issue                         | Detail                                                                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Dead code                     | `handleOnCheckbox` is defined but never wired up — `Select` uses `handleOnChange`, which is identical                          |
| No chip overflow              | Renders all selected chips with no truncation — can overflow the trigger width on small screens                                |
| Inconsistent value comparison | `isOptionChecked` uses `isEqual`/`includes` correctly; `renderValue` uses `.toString()` coercion — will mismatch object values |

**Design system verdict:** No changes. Already covered by `Dropdown` variants documented above.

**Action:** Migrate all callers to `Dropdown multiple={true}`, then delete `DropdownMulti`.

**Effort:** Low — drop-in prop change per callsite.

---

### DropdownWithLabel

**Status: ✅ Match — keep as-is**

**Codebase files:** `src/components/DropdownWithLabel/DropdownWithLabel.tsx`

**Background:** Thin wrapper — pairs `ExternalLabel` above `Dropdown`. Suppresses the internal floating label (`label=''`) to avoid two labels rendering simultaneously.

**Codebase verdict:** Keep. Correct implementation of the external-label pattern.

**Design system verdict:** No changes. External-label pattern already documented.

---

### EmptyState

**Status: ⚠️ Close — minor type size mismatches**

**Codebase files:** `src/components/EmptyState/EmptyState.tsx`, `src/components/EmptyState/EmptyState.styles.ts`

**Background:** Centered panel shown when a list or table has no data. Icon (optional), title, subtitle (optional), CTA button (optional). Rendered inside the table/list area, not below it.

**Codebase verdict:** Keep. Fix type sizes to match design system spec.

**Design system verdict:** Added note about optional icon slot (73px wide, centered above title) — not previously documented.

**Findings:**

| Property      | Design System             | Codebase                                   | Status                             |
| ------------- | ------------------------- | ------------------------------------------ | ---------------------------------- |
| Title size    | `18px / 600`              | `20px / 600`                               | ⚠️ Too large                       |
| Subtitle size | `14px / 400`              | `16px` mobile, `18px` desktop              | ⚠️ Too large at both breakpoints   |
| Icon slot     | Not previously documented | Optional, `73px` wide                      | ✅ — added to design system        |
| Background    | `--light-gray`            | `customColors.lightGray` — already tracked | ⚠️ Token                           |
| Border radius | `12px`                    | `12px`                                     | ✅                                 |
| Padding       | `24px`                    | `48px 24px`                                | ⚠️ More vertical padding than spec |

**Action:**

1. Set title to `18px / 600`
2. Set subtitle to `14px / 400` flat (no breakpoint change)
3. Confirm padding — `48px` top/bottom may be intentional for standalone use outside tables

**Effort:** Low.

---

### ErrorTooltip

**Status: ⚠️ Close — keep, mobile gap and palette import**

**Codebase files:** `src/components/ErrorTooltip/ErrorTooltip.tsx`, `src/components/ErrorTooltip/ErrorTooltip.styles.ts`

**Background:** Info icon that opens a tooltip listing one or more error messages on click. Optional inline `infoMessage` text renders beside the icon. Wraps `ClickableTooltip` with error-specific styling (red icon, white text in tooltip body).

**Codebase verdict:** Keep — correct use case. Two issues to fix.

**Design system verdict:** Too narrow for a standalone design system entry. No changes — but mobile error visibility is a pattern-level rule worth enforcing.

**Findings:**

| Issue                   | Detail                                                                                           | Severity |
| ----------------------- | ------------------------------------------------------------------------------------------------ | -------- |
| Errors hidden on mobile | `display: none` at `down('md')` — errors silently invisible on mobile with no fallback           | High     |
| Direct palette import   | Imports from `palette` directly rather than via `theme.palette` — bypasses theme override system | Low      |

**Action:**

1. Add a mobile fallback — inline error text, banner, or require `infoMessage` to always be populated when used in a mobile context
2. Replace `import palette from '../../theme/utils/palette'` with `theme.palette` via `useTheme()` or styled-component's theme prop

**Effort:** Low for item 2. Medium for item 1 (requires per-callsite review).

---

### ExternalLabel

**Status: ✅ Match — keep as-is**

**Codebase files:** `src/components/ExternalLabel/ExternalLabel.tsx`, `src/components/ExternalLabel/ExternalLabel.styles.ts`

**Background:** Layout wrapper that stacks a `Label` above any child input. `StyledComponentContainer` hides internal MUI `InputLabel` via CSS (`.MuiInputLabel-root { display: none }`) as a belt-and-suspenders measure — works alongside the `label=''` prop approach used by `DropdownWithLabel`. Generic: works for any input type.

**Codebase verdict:** Keep. No issues.

**Design system verdict:** No changes. External label pattern already documented.

---

### FileUpload

**Status: ⚠️ Close — keep, 1 real bug, 1 library misuse**

**Codebase files:** `src/components/FileUpload/FileUpload.tsx`, `src/components/FileUpload/FileUpload.styles.ts`

**Background:** Drag-and-drop / click-to-browse file upload zone. Shows the drop area until a file is selected, then switches to an `ActionBlock` row with the filename and a delete icon. Reverts to the drop zone on error.

**Codebase verdict:** Keep. Fix the two issues below.

**Design system verdict:** Added — File Upload was not previously documented.

**Findings:**

| Issue                              | Detail                                                                                                                                                                                                                                                                                                                                                   | Severity |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `handleDrop` is broken             | Wired to `@hello-pangea/dnd` `onDragEnd` — fires for React list item drag, not browser file drops. `result.draggableId` is a string ID, not a `File`. Sets a string where a `File` is expected. Native `onDrop` on the `<div>` already handles file drops correctly — the `DragDropContext`/`Droppable` wrapper is entirely unused and should be removed | High     |
| Hardcoded `id='hidden-file-input'` | Two `FileUpload` instances on the same page will both target the first input — second upload never works                                                                                                                                                                                                                                                 | Medium   |
| `role: button` in CSS              | HTML attribute written as a CSS property — does nothing                                                                                                                                                                                                                                                                                                  | Low      |

**Action:**

1. Remove `DragDropContext`/`Droppable` — native `onDragOver` + `onDrop` already works
2. Generate or accept a unique ID prop for the hidden input instead of the hardcoded string
3. Remove `role: button` from `UploadButtonWrapper` styled component CSS; add as JSX prop instead

**Effort:** Low.

---

### FilterButton

**Status: ✅ Match — keep**

**Codebase files:** `src/components/Filters/FilterButton/FilterButton.tsx`, `src/components/Filters/FilterButton/FilterButton.styles.ts`

**Background:** The general-purpose filter trigger pill. Icon + label/value, optional selection counter badge, optional orange dot for pending/unsaved filter state, optional circle-only (icon-only) variant. Used as the trigger for `DateFilterButton`, `LocationFilterButton`, and any other filter type.

**Codebase verdict:** Keep. No issues.

**Design system verdict:** Filter Button trigger pattern needs to be documented — distinct from Filter Chip (which is the checkbox dropdown). See below.

---

### FilterOptionChip

**Status: ✅ Match — keep**

**Codebase files:** `src/components/Filters/FilterOptionChip/FilterOptionChip.tsx`, `src/components/Filters/FilterOptionChip/FilterOptionChip.styles.ts`

**Background:** Small toggleable chip used as an individual selectable option inside a filter panel. Shows a green checkmark icon when selected. Border color changes on selection (`borderFilled` vs `border`). Different from the Filter Chip in the design system — that's the toolbar trigger that opens a dropdown; this is an individual option within a filter.

**Codebase verdict:** Keep. No issues.

**Design system verdict:** Needs to be documented as a distinct pattern from Filter Chip. See below.

---

### DateFilterButton

**Status: ✅ Match — keep**

**Codebase files:** `src/components/Filters/DateFilterButton/DateFilterButton.tsx`

**Background:** Thin composition — `FilterButton` trigger + `DrawerOrPopper` + `PickerDrawer`. Opens the booking calendar picker on click. Validates the field on close.

**Codebase verdict:** Keep. Minor inconsistency: uses `react-advanced-click-away` rather than MUI's `ClickAwayListener` used elsewhere — not a bug, but worth standardizing.

**Design system verdict:** No separate entry needed — covered by FilterButton + BookingDatePicker patterns.

---

### LocationFilterButton

**Status: ✅ Match — keep**

**Codebase files:** `src/components/Filters/LocationFilterButton/LocationFilterButton.tsx`

**Background:** `FilterButton` trigger that opens a full drawer with a location list via `OptionSelectorModal`. Uses a separate local `useForm` instance for uncommitted selections inside the drawer — commits to the parent form only on "Done". Selected locations sort to the top when the drawer reopens.

**Codebase verdict:** Keep. The local form + commit-on-done pattern is correct for drawer-based multi-select. No issues.

**Design system verdict:** No separate entry needed — covered by FilterButton pattern + drawer patterns.

---

### FiltersModal

**Status: ✅ Match — keep**

**Codebase files:** `src/components/Filters/FiltersModal/FiltersModal.tsx`, `FiltersModal.styles.ts`, `Header.tsx`, `Header.styles.ts`, `Footer.tsx`, `Footer.styles.ts`

**Background:** Right-anchored filter drawer. 372px wide on desktop, full-width on mobile. Registered as a NiceModal (opened by ID). Anatomy: sticky header (title + close button), scrollable content slot, sticky footer (Clear All + Apply). Uses `backdrop: invisible` — no scrim, so the page behind remains interactive.

**Codebase verdict:** Keep. Minor CSS hack: `FooterSection` uses `transform: translateX(-5px)` + `width: calc(100% + 10px)` to compensate for `padding-inline: 5px` on the drawer paper — footer bleeds to edges. Works but fragile. Cleaner fix: remove padding from drawer, add it only to `Content`.

**Design system verdict:** Filter drawer pattern is not yet documented — needs to be added as distinct from the general Side Drawer (which is for record detail). See below.

**Effort:** No immediate action needed. CSS hack is low priority.

---

### DateFilter (filter toolbar variant)

**Status: ✅ Keep**

**Codebase files:** `src/components/Filters/FilterItems/DateFilter/DateFilter.tsx`, `DateFilter.styles.ts`

**Background:** Wraps `DatesPicker` for use inside the filter toolbar. Adds `$showMobile` visibility toggle (hidden on mobile unless explicitly shown) and a vertical `FiltersDivider`.

**Codebase verdict:** Keep. No issues.

**Design system verdict:** No changes.

---

### DatePickerWithActions (filter toolbar variant)

**Status: ❌ Delete when parent deleted**

**Codebase files:** `src/components/Filters/FilterItems/DatePickerWithActions/DatePickerWithActions.tsx`, `DatePickerWithActions.styles.ts`

**Background:** Wraps `CommonDatePickerWithActions` for use in the filter toolbar. Parent component (`DatePickerWithActions`) is already marked for deletion. This wrapper should be deleted at the same time and replaced with a `DateFilter` variant using `DatesPicker`.

**Codebase verdict:** Delete alongside `DatePickerWithActions`.

---

### DateRangePickerWithActions (filter toolbar variant)

**Status: ❌ Delete when parent deleted**

**Codebase files:** `src/components/Filters/FilterItems/DateRangePickerWithActions/DateRangePickerWithActions.tsx`, `DateRangePickerWithActions.styles.ts`

**Background:** Wraps `CommonDateRangePickerWithActions` for use in the filter toolbar. Parent component already marked for deletion. Delete at the same time.

**Codebase verdict:** Delete alongside `DateRangePickerWithActions`.

---

### SearchFilter

**Status: ✅ Keep — 1 minor note**

**Codebase files:** `src/components/Filters/FilterItems/SearchFilter/SearchFilter.tsx`, `SearchFilter.styles.ts`

**Background:** Search input wired to `SearchOptionModal` for pre-defined option matching. Shows a clear (×) button in the end adornment when a value is present. Used in the filter toolbar.

**Codebase verdict:** Keep. Minor: `min-width: 270px` is hardcoded — may squeeze adjacent filters on narrow screens. Worth reviewing with a flexible approach (e.g. `flex: 1; min-width: 0` with a reasonable natural width).

**Design system verdict:** No changes — search input already documented.

---

### OptionsList

**Status: ✅ Match — keep, 1 token to track**

**Codebase files:** `src/components/Filters/OptionsList/OptionsList.tsx`, `OptionsList.styles.ts`

**Background:** Scrollable list of filter options. Two render modes: checkboxes/radio buttons (default) or chips. Supports infinite scroll via `InfiniteScroll` wrapper. Used inside `SearchOptionModal` and similar filter surfaces. In chip mode, selected chips show a green checkmark as the delete icon — toggling deselects.

**Codebase verdict:** Keep. No issues.

**Design system verdict:** No changes. Covered by existing filter option chip documentation.

**Findings:**

| Token                      | Used for                           | Status                                                           |
| -------------------------- | ---------------------------------- | ---------------------------------------------------------------- |
| `customColors.strongGreen` | Selected chip checkmark icon color | ❌ Added to undocumented tokens — likely `--success` (`#0DB38C`) |
| `customColors.barelyBlue`  | List item hover background         | ⚠️ Already tracked — likely `--primary-tint` (`#EAF8FF`)         |

---

### Quick Filter System (QuickFilters + ContentHandler + BaseQuickFilter + type components)

**Status: ✅ Match — keep, 1 token misuse**

**Codebase files:** `QuickFilters`, `ContentHandler`, `BaseQuickFilter`, `DatesComponent`, `QuickModal`, `NumberRangeComponent`, `SelectComponent`, `MobileModal`, `OptionsModal`, `DesktopPopup`, `TimeRangeComponent`

**Background:** The horizontal scrollable filter pill toolbar. `QuickFilters` renders a row of `FilterButton` pills (one per active quick filter). Clicking a pill opens a popper/drawer with filter controls. Each filter type (date, select/checkbox/radio/dropdown, number range, time range) has its own content component; all share `BaseQuickFilter` as a wrapper that provides a local `FormProvider` with commit-on-confirm behavior (doesn't update the parent form until "Apply" is tapped).

**Codebase verdict:** Keep. Architecture is correct — local form with commit-on-confirm is the right pattern for filter popovers.

**Findings:**

| Issue                           | Detail                                                                                                                                                                                                    | Severity    |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `MobileModal` token misuse      | `InputButton` uses `customInput.borderFilled` for icon color AND placeholder text color — a border color token used for text                                                                              | Low         |
| `OpenFiltersButton` mobile-only | `QuickFilters` shows it only on mobile — but `Filters` also renders a separate `FilterIconButton` (hidden on mobile, visible on tablet+desktop). FiltersModal is reachable on all breakpoints. Not a bug. | ✅ Resolved |
| Dual internal form paths        | Dates use `useDatesInternalForm`; all other types use `useInternalFilter` — two code paths for the same pattern. Not a bug but adds maintenance surface                                                   | Low         |

**Design system verdict:** The quick filter toolbar pattern (scrollable horizontal pill row, leading filter icon on mobile) needs to be documented.

**Action:**

1. Fix `MobileModal` — replace `customInput.borderFilled` for text/icon color with the appropriate text token
2. Confirm `OpenFiltersButton` mobile-only behavior is intentional
3. Add quick filter toolbar to design system

**Effort:** Low.

---

### Sidebar Filter System (SidebarFilters + AccordionWrapper + type components)

**Status: ✅ Match — keep, 2 deprecated dependencies**

**Codebase files:** `SidebarFilters`, `ContentHandler`, `AccordionWrapper`, `Select`, `Sorting`, `Search`, `Dates`, `Dropdown`, `NumberRange`, `NumberRangeInputs`, `TimeRange`, `Location`, `DatePickerWithActionsFilter`, `DateRangePickerWithActionsFilter`, `SearchInput`, `SearchOptionModal`

**Background:** The content layer inside `FiltersModal`. `SidebarFilters` wraps everything in a local `FormProvider` with commit-on-confirm. `ContentHandler` maps `FilterTypesEnum` to type-specific components. Each filter section uses `AccordionWrapper` — collapsible, with a title row (uppercase label + clear button + chevron), an active value summary below the title, and filter controls inside the accordion body.

**Codebase verdict:** Keep. Two components should be deleted when their parents are deleted. One minor inconsistency.

**Design system verdict:** Add accordion filter section pattern to the Filter Drawer spec.

**Findings:**

| Issue                                     | Detail                                                                          | Severity |
| ----------------------------------------- | ------------------------------------------------------------------------------- | -------- |
| `DatePickerWithActionsFilter`             | Wraps deprecated `DatePickerWithActions` — delete at the same time              | —        |
| `DateRangePickerWithActionsFilter`        | Wraps deprecated `DateRangePickerWithActions` — delete at the same time         | —        |
| `Search.styles.ts` uses `@emotion/styled` | Should use `@mui/material/styled` for consistency with the rest of the codebase | Low      |

**Action:**

1. Delete `DatePickerWithActionsFilter` and `DateRangePickerWithActionsFilter` when their parents are deleted; replace with `Dates` variant using `DatesPicker`
2. Fix `Search.styles.ts` import

**Effort:** Low.

---

### SortByDropdown

**Status: ✅ Keep — 1 minor inconsistency**

**Codebase files:** `src/components/Filters/Sorting/SortByDropdown/SortByDropdown.tsx`, `SortByDropdown.styles.ts`

**Background:** Sort field selector (dropdown) + direction toggle (icon button with arrow). Direction button rotates 180° for descending. On mobile with `minimize=true`, the dropdown hides and only the toggle icon shows. Optional `showDirection` label below the button (desktop only).

**Codebase verdict:** Keep. Uses `@emotion/styled` — same inconsistency as `Search.styles.ts`. Worth standardizing across the codebase but not urgent.

**Design system verdict:** No changes needed.

---

### SortingModal

**Status: ⚠️ Close — tablet close button gap**

**Codebase files:** `src/components/Filters/Sorting/SortingModal/SortingModal.tsx`, `SortingModal.styles.ts`

**Background:** Bottom sheet modal wrapping `SortByDropdown`. Opens from a NiceModal trigger. Has Cancel + Apply buttons on desktop and a single Close button on mobile.

**Codebase verdict:** Keep. One bug: `SC.Buttons` (Cancel + Apply) hides at `down('md')`. `SC.MobileButtons` hides at `up('lg')`. At the `md` breakpoint (tablet), neither renders — the modal has no visible close action.

**Findings:**

| Issue                            | Detail                                                                                       | Severity |
| -------------------------------- | -------------------------------------------------------------------------------------------- | -------- |
| No close action at tablet (`md`) | `Buttons` hidden at `down('md')`, `MobileButtons` hidden at `up('lg')` — gap at exactly `md` | Medium   |

**Action:** Change `MobileButtons` breakpoint from `up('lg')` to `up('md')`, or change `Buttons` to hide at `down('lg')`.

**Effort:** Trivial.

---

### Filters (orchestrator)

**Status: ✅ Match — keep**

**Codebase files:** `src/components/Filters/Filters.tsx`, `Filters.styles.ts`, `ScrollableQuickFilters.tsx`, types

**Background:** Top-level filter system entry point. Wraps `FiltersDataProvider`, `FormProvider`, and `FilterHandlersProvider`. Renders main filter slots (search, sort) and the quick filter toolbar. The `FilterIconButton` (filter drawer trigger) is visible on tablet/desktop; `QuickFilters` renders a separate trigger for mobile — together they cover all breakpoints.

**Codebase verdict:** Keep. Clean orchestrator. No issues.

**Design system verdict:** No changes.

---

### Footer

**Status: ✅ Match — keep**

**Codebase files:** `src/components/Footer/Footer.tsx`, `Footer.styles.ts`, `Footer.stories.tsx`

**Background:** Generic bottom panel wrapper with configurable position and optional transparent background. Used by `DrawerOrModal` and `FiltersModal` as a sticky footer slot. Renders any children (buttons, action rows, etc.).

**Codebase verdict:** Keep. This is a container primitive — not a complete implementation of the Sticky Action Footer pattern. The pattern (Cancel + Save layout, button rules, "never disable for empty fields" behavior) lives in the consumers of this component, not here. Note: horizontal padding (`40px`) is desktop-scale — may look oversized inside a narrow mobile drawer depending on context.

**Design system verdict:** No changes. `Footer` maps to the structural layer of the Sticky Action Footer spec — the full pattern is assembled by consumers.

---

### FooterButtons

**Status: ⚠️ Close — keep, 1 rule violation, 1 logic issue**

**Codebase files:** `src/components/FooterButtons/FooterButtons.tsx`, `FooterButtons.styles.ts`

**Background:** Multi-step wizard footer. Renders inside a `Footer` wrapper, with separate `MobileFooter` and `DesktopFooter` layouts. Optional `createPortal` to render into a `footerRef` target. Includes a `Warning` slot for inline error messages adjacent to the primary button.

**Codebase verdict:** Keep. Two issues to fix.

**Design system verdict:** No changes. Wizard-specific implementation of the Sticky Action Footer pattern. The `disableNext` issue is a rule violation — the design system states the primary action should never be disabled.

**Findings:**

| Issue                                 | Detail                                                                                                                    | Severity |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------- |
| `disableNext` disables primary button | Violates design system rule: never disable the primary CTA. Let the user attempt submission and surface validation errors | Medium   |
| Left button logic in `DesktopFooter`  | Three mutually exclusive `if` blocks for the same slot — fragile, hard to extend. Should be one derived variable          | Low      |

**Action:**

1. Remove `disableNext` as a button disable prop; let form submission attempt and surface errors inline
2. Refactor left button to a single derived component/variable

**Effort:** Medium for item 1 (requires reviewing all callsites). Low for item 2.

---

### FormBox

**Status: ⚠️ Close — keep, 1 rule violation, 1 token issue**

**Codebase files:** `src/components/FormBox/FormBox.tsx`, `FormBox.styles.ts`

**Background:** Standalone form container for login-style pages. Wraps `FormProvider`, optional description text, a field slot, a primary submit button with loading spinner, and an optional footer slot (e.g. "Forgot password?" links). Border variant: `531px` max-width, rounded card, used for centered desktop form pages.

**Codebase verdict:** Keep. Two issues.

**Design system verdict:** No changes. FormBox is a form-page layout primitive. The standalone form card layout could eventually be added to Page Layout Templates as a "form page card" variant, but not blocking.

**Findings:**

| Issue                                     | Detail                                                                                | Severity |
| ----------------------------------------- | ------------------------------------------------------------------------------------- | -------- |
| `isDisabled` disables primary button      | Same violation as `FooterButtons` — design system rule: never disable the primary CTA | Medium   |
| `theme.palette.grey[200]` for card border | Not a semantic token — should be `--divider` or `--mid-gray`                          | Low      |

**Action:**

1. Remove `isDisabled` as a button disable prop; surface validation errors on submit attempt instead
2. Replace `theme.palette.grey[200]` with `theme.palette.customColors.gray` or `--divider`

**Effort:** Medium for item 1. Trivial for item 2.

---

### FormModal

**Status: ⚠️ Close — keep, 2 issues**

**Codebase files:** `src/components/FormModal/FormModal.tsx`, `FormModal.styles.ts`

**Background:** Config-driven form modal. Accepts `inputsGroups` array to build fields declaratively. Handles default values, optional validation resolver, submit, and cancel. NiceModal-registered; routes to drawer (mobile) or modal (desktop) via `DrawerOrModal`.

**Codebase verdict:** Keep. Two issues.

**Design system verdict:** No changes. Maps to the Content Modal pattern already documented.

**Findings:**

| Issue                                              | Detail                                                                                                                                                    | Severity |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `disabled={isSaveDisabled \|\| !isValid}`          | Third component with this pattern — library-wide habit of disabling primary CTA on invalid form state, violates design system rule                        | Medium   |
| `form.trigger()` on mount + every `isValid` change | Eagerly shows all validation errors before user touches anything. `useEffect` on `isValid` also risks a loop — trigger changes `isValid`, re-fires effect | Medium   |

**Action:**

1. Remove `!isValid` disable; surface errors on submit attempt only
2. Remove `useEffect` triggering validation on `isValid` changes; trigger only on submit

**Effort:** Low per component. Medium library-wide for item 1.

---

### GenericModal (+ local FooterButtons)

**Status: ⚠️ Close — keep, 2 issues**

**Codebase files:** `src/components/GenericModal/GenericModal.tsx`, `GenericModal.styles.ts`, `GenericModal/FooterButtons.tsx`, `GenericModal/FooterButtons.styles.ts`

**Background:** Flexible modal/drawer surface. Two variants: `default` (title + body + footer buttons) and `confirmation` (centered title + body, no header, centered footer buttons). NiceModal-registered. Routes to drawer (mobile) or modal (desktop) via `DrawerOrModal`. Local `FooterButtons` is scoped to this component — different from the wizard `FooterButtons` at `src/components/FooterButtons/`.

**Codebase verdict:** Keep. Three issues.

**Design system verdict:** No changes. Maps to Content Modal and Confirmation Modal patterns already documented.

**Findings:**

| Issue                                                     | Detail                                                                                                                                                                                                                                                                                                  | Severity            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `isAcceptDisabled` — 4th instance                         | Library-wide pattern of disabling primary CTA on invalid state. Should be tracked as a single library-wide fix                                                                                                                                                                                          | Medium              |
| Footer buttons don't respond to breakpoint                | `footerButtonsFullWidth` is a static boolean — no breakpoint logic. Default is `true`, so desktop modals get full-width buttons by default. Design system specifies right-justified buttons on desktop, full-width on mobile. `DrawerOrModal` already adapts the surface; `FooterButtons` should follow | Medium              |
| Naming collision                                          | Two separate `FooterButtons` components exist — wizard version at `src/components/FooterButtons/` and this one at `src/components/GenericModal/FooterButtons`. Risk of re-export collision in `index.ts`                                                                                                | Low — check exports |
| `confirmation` variant: no escape if `cancelText` is null | Header is suppressed in confirmation mode — no close icon. If `cancelText` is also null, user has no way to dismiss                                                                                                                                                                                     | Low — guard needed  |

**Action:**

1. Library-wide: remove `isAcceptDisabled`/`isDisabled`/`isSaveDisabled` patterns; surface errors on submit
2. Remove `footerButtonsFullWidth` prop; derive button layout from `useIsMobile()` inside `FooterButtons` — full-width on mobile, right-justified (`flex-end`, `minWidth: 120px`) on desktop
3. Check `index.ts` — ensure only one `FooterButtons` is exported, or rename the local one
4. Add guard: if `variant === 'confirmation'` and `cancelText` is null, fall back to showing a close icon

**Effort:** Medium (items 1–2). Low (items 3–4).

---

### GridSkeleton

**Status: ✅ Match — keep**

**Codebase files:** `src/components/GridSkeleton/GridSkeleton.tsx`

**Background:** Renders N skeleton cards in a MUI Grid layout while content loads. Defaults to 8 items at 315px height. Responsive columns: 1 on mobile, 2 on tablet, 3 on desktop. Returns an array of `<Grid item>` elements — parent must be a `<Grid container>`.

**Codebase verdict:** Keep. No issues.

**Design system verdict:** No changes.

---

### Header

**Status: ⚠️ Close — keep, 2 size mismatches, fragmentation**

**Codebase files:** `src/components/Header/Header.tsx`, `Header.styles.ts`

**Background:** Modal/drawer header. Title + optional subtitle, optional back button (left), mutually exclusive close button or custom right component (right). Discriminated union type correctly prevents passing both `onClose` and `rightComponent` simultaneously.

**Codebase verdict:** Keep. Fix sizes. Note: this is the third header component in the library — `FiltersModal/Header`, internal header in `DrawerOrModal`, and this one. Worth consolidating.

**Design system verdict:** No changes — `Header` is the implementation of the modal header pattern. Fix sizes in the component.

**Findings:**

| Property                   | Design System                    | Codebase                                                | Status                   |
| -------------------------- | -------------------------------- | ------------------------------------------------------- | ------------------------ |
| Title size                 | `20px / 600 / line-height ~26px` | `20px / 600 / line-height: 22px`                        | ⚠️ Line height too tight |
| Subtitle size              | `14px / 400`                     | `16px / 400`                                            | ⚠️ Too large             |
| Multiple header components | —                                | `Header`, `FiltersModal/Header`, internal drawer header | ⚠️ Should consolidate    |

**Action:**

1. Set `line-height` on `StyledTitle` to `1.3` (≈26px)
2. Set `StyledSubtitle` font-size to `14px`
3. (Lower priority) Consolidate the three header implementations into this one

**Effort:** Trivial for items 1–2. Medium for item 3.

---

### HeaderModalActions

**Status: ✅ Match — keep**

**Codebase files:** `src/components/HeaderModalActions/HeaderModalActions.tsx`, `HeaderModalActions.styles.ts`

**Background:** Minimal header row for the booking date picker drawer. Back arrow icon button (left) + "Reset" text button (right). Used by `PickerDrawer`.

**Codebase verdict:** Keep. No issues.

**Design system verdict:** No changes — internal navigation row for the date picker drawer, covered by the Booking Date Picker spec.

---

### IconButton

**Status: ❌ Delete — zero value wrapper**

**Codebase files:** `src/components/IconButton/IconButton.tsx`

**Background:** Transparent passthrough wrapper around MUI `IconButton` with a forwarded ref. No added behavior, no styles, no prop restrictions.

**Codebase verdict:** Delete. Replace all callsites with direct MUI `IconButton` imports.

**Design system verdict:** No changes.

**Effort:** Low — find/replace imports.

---

### InfiniteScroll

**Status: ✅ Match — keep, 1 bug, 1 minor issue**

**Codebase files:** `src/components/InfiniteScroll/InfiniteScroll.tsx`, `InfiniteScroll.styles.ts`

**Background:** `IntersectionObserver`-based infinite scroll utility. Renders children, a centered loader for subsequent-page fetches, and a 1px sentinel div that triggers `fetchData` when it enters the viewport. Observer disconnects and re-attaches each fetch cycle.

**Codebase verdict:** Keep. Two issues.

**Design system verdict:** No changes — utility component, not a design primitive.

**Findings:**

| Issue                                      | Detail                                                                                                                                    | Severity |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Loader suppressed when `children` is falsy | `isFetching && children && !isFirstPage` — if `children` is an empty array, the loader doesn't show on subsequent fetches. Intent unclear | Low      |
| `ref.current` not in `useEffect` deps      | If sentinel re-mounts before the effect re-runs, the observer may not attach to the new element                                           | Low      |

**Action:**

1. Clarify loader condition — replace `children` check with an explicit `hasMore` or `options.length > 0` guard
2. Consider using `useCallback` ref pattern instead of `useRef` to reliably observe the sentinel on mount

**Effort:** Low.

---

### InfoBox

**Status: ⚠️ Close — keep, rename needed, 2 token issues, needs design system entry**

**Codebase files:** `src/components/InfoBox/InfoBox.tsx`, `InfoBox.styles.ts`

**Background:** Read-only record panel. Card with optional border, header (title + subtitle + optional text button + edit/delete icons), horizontal divider, and a row/column of `ReadOnlyComponent` label/value pairs. On mobile, edit + delete icons collapse into a kebab (`DrawerOptionListWithIcon`).

**Codebase verdict:** Keep — correctly built. Two issues:

| Issue                                         | Detail                                                                                                          | Severity |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------- |
| Name is misleading                            | `InfoBox` sounds like an alert/callout. It's a read-only record card — rename to `RecordCard` or `ReadOnlyCard` | Medium   |
| `customColors.lightRed` on delete icon        | Already tracked in undocumented tokens                                                                          | ⚠️ Token |
| `theme.palette.grey[300]` on vertical divider | Not a semantic token — should use `--divider` or `--mid-gray`                                                   | Low      |

**Design system verdict:** Needs to be added. Distinct from existing Content Card patterns — this is a record panel with bordered header, read-only label/value body, and edit/delete actions. Add as "Record Panel" variant.

**Action:**

1. Rename to `RecordCard` (or `ReadOnlyCard`) — update all callsites
2. Replace `theme.palette.grey[300]` with semantic token
3. Add to design system as Record Panel pattern

**Effort:** Low for item 2. Medium for items 1 and 3.

---

### CircularLoadingProgress

**Status: 🔍 Utility wrapper — no design system spec; pattern worth documenting**

**Codebase files:** `src/components/CircularLoadingProgress/CircularLoadingProgress.tsx`

**Background:** A conditional rendering wrapper — renders a MUI `CircularProgress` spinner when `isLoading` is true, otherwise renders `children`. Used to swap out a button label or small content area with a spinner in-place during async operations.

**Findings:**

| Property        | Design System | Codebase                                 | Status     |
| --------------- | ------------- | ---------------------------------------- | ---------- |
| Loading spinner | Not specced   | MUI `CircularProgress`, size via prop    | 🔍 no spec |
| Color           | Not specced   | MUI default (inherits `primary.main`)    | 🔍         |
| Size            | Not specced   | passed through via `size` prop           | 🔍         |
| Usage pattern   | Not specced   | replaces children in-place while loading | 🔍         |

**Notes:**

- Common usage is loading state on buttons — e.g. a "Save" button shows a spinner while the request is in-flight, then restores the label on completion
- The component is thin and correct — no logic issues
- No design system spec exists for inline loading states or button loading states

**Decision:** No changes needed to the component. Flag as a design system gap — inline loading states (button spinner, content placeholder) are not specced anywhere. Worth adding to the design system if you're designing flows with async save/submit actions.

**Effort:** None for the component. Design spec is a separate task.

**Files:** `src/components/CircularLoadingProgress/CircularLoadingProgress.tsx`

---

---

### Collapse

**Status: ⚠️ Close — two modes conflated in one component; visual mismatches in bordered mode**

**Codebase files:** `src/components/Collapse/Collapse.tsx`, `src/components/Collapse/Collapse.styles.ts`

**Background:** A toggle/expand-collapse component with two distinct modes controlled by `isBorderedCollapse`:

- **Plain mode** (`isBorderedCollapse: false`) — either a static label (when `showToggle` is false) or a chevron + title toggle with no border. Used inside `Card` to reveal extra detail rows.
- **Bordered mode** (`isBorderedCollapse: true`) — a full bordered card with a tappable header row. Maps to the **Content Card (Collapsible Variant)** in the design system.

**Findings — Bordered mode (maps to Content Card Collapsible):**

| Property         | Design System                  | Codebase                                                                               | Status                                                                     |
| ---------------- | ------------------------------ | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Border radius    | `16px`                         | `12px`                                                                                 | ❌                                                                         |
| Border color     | `--divider` (`#E3E3E3`)        | `customColors.gray` (same value)                                                       | ✅                                                                         |
| Chevron position | left of title                  | `flex-direction: row-reverse; justify-content: space-between` — chevron right of title | ❌ wrong side                                                              |
| Chevron icon     | Material Icons `expand_more`   | `SupportedIconsEnum.CHEVRON_DOWN` / `CHEVRON_RIGHT` — swaps icons instead of rotating  | ⚠️ design system uses a single icon that rotates; codebase swaps two icons |
| Title font size  | `18px / 600`                   | `16px / 600`                                                                           | ⚠️                                                                         |
| Title color      | `--black`                      | `customText.primary` (`#232323`)                                                       | ✅                                                                         |
| Header padding   | `24px` (inherits card padding) | `10px`                                                                                 | ❌ too tight                                                               |
| Body padding     | `24px`                         | `padding: 2` (MUI spacing = `16px`)                                                    | ⚠️                                                                         |

**Findings — Plain mode:**

| Property                                 | Design System | Codebase                                     | Status                                                          |
| ---------------------------------------- | ------------- | -------------------------------------------- | --------------------------------------------------------------- |
| Plain collapsible toggle                 | No spec       | chevron + title, no border                   | 🔍 no design system equivalent                                  |
| `showToggle: false` renders static label | No spec       | renders a non-interactive `Typography` label | 🔍 unclear use case — should a "Collapse" with no toggle exist? |
| Label color                              | —             | `customColors.labelGray`                     | ⚠️ undocumented token (tracked in `undocumented-tokens.md`)     |

**Structural concern:** When `showToggle` is false, `Collapse` renders a static label with no toggle — it's just a `Typography` wrapper. This is not a collapse behavior at all. Callers using `showToggle={false}` are misusing the component; the label should be rendered directly.

**Action:**

1. Bordered mode — fix `border-radius: 12px` → `16px`
2. Bordered mode — move chevron to left of title (remove `flex-direction: row-reverse`)
3. Bordered mode — fix header padding to `24px`
4. Bordered mode — switch from icon swap to single rotating icon (matches design system pattern)
5. Bordered mode — fix title font size `16px` → `18px`
6. Plain `showToggle={false}` — remove or deprecate; callers should render a `Typography` directly
7. Resolve `labelGray` token (tracked in `undocumented-tokens.md`)

**Effort:** Low — ~1 hour for style fixes. `showToggle={false}` cleanup requires a usage audit first.

**Files:** `src/components/Collapse/Collapse.tsx`, `src/components/Collapse/Collapse.styles.ts`

---

---

### ColorPicker

**Status: 🔍 Out of scope — highly specialized utility, not a design primitive**

**Codebase files:** `src/components/ColorPicker/ColorPicker.tsx`, `src/components/ColorPicker/ColorPicker.styles.ts`

**Background:** A color selection widget built on `react-colorful` with a visual hue/saturation picker and hex + RGB text inputs below. Used for custom color selection — likely slip or unit color coding in marina management. Accepts an initial hex value and fires `onColorChange` on every change.

**Why this isn't a design system audit target:** Color pickers are a highly specialized input type that don't appear in any standard design system component library as a primitive. The visual design is almost entirely controlled by `react-colorful`'s own styles. No design system spec exists or is needed.

**Findings worth noting:**

| Issue                          | Detail                                                                                                                                                                                                            |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Input` dependency             | Uses the existing `Input` component for hex/RGB fields, which requires `react-hook-form` context — hence the `FormProvider` wrapper. If `Input` is eventually replaced with `MoloInput`, this will need updating. |
| Default color is hardcoded red | `'#ff0000'` — fine for a fallback, but callers should always pass `initialHexVal`.                                                                                                                                |
| Draft state pattern            | Correctly separates draft (in-progress typing) from committed color state — valid hex/RGB required before updating the picker. Good pattern. ✅                                                                   |

**Decision:** No audit action needed. Flag as a dependency on `Input` — when `Input` is migrated to `MoloInput`, update this component's `FormProvider` wrapper accordingly.

**Files:** `src/components/ColorPicker/ColorPicker.tsx`, `src/components/ColorPicker/ColorPicker.styles.ts`

---

---

### CommonTitle

**Status: ⚠️ Close — font size mismatch, BackToButton dependency, delete candidate**

**Codebase files:** `src/components/CommonTitle/CommonTitle.tsx`, `src/components/CommonTitle/CommonTitle.styles.ts`

**Background:** A page-level title row — back link, title, optional subtitle, and right-side action buttons. Maps directly to the title row portion of the **Web Page Header** pattern in the design system.

**Findings:**

| Property                            | Design System (`web-title`)  | Codebase                                            | Status                                                             |
| ----------------------------------- | ---------------------------- | --------------------------------------------------- | ------------------------------------------------------------------ |
| Title font size                     | `28px`                       | `32px`                                              | ❌ 4px too large                                                   |
| Title font weight                   | `600`                        | `600`                                               | ✅                                                                 |
| Title color                         | `--black`                    | not set — inherits                                  | ⚠️ verify inherits correctly                                       |
| Title line height                   | `1.2`                        | `38px` (fixed)                                      | ⚠️ fixed px line height vs relative — fine in practice but fragile |
| Subtitle font size                  | `14px / 400 / --dark-gray`   | no font size set — inherits; `text.secondary` color | ⚠️ font size uncontrolled                                          |
| Subtitle color                      | `--dark-gray` (`#687277`)    | `theme.palette.text.secondary` (`#646D72`)          | ⚠️ close but not the same value                                    |
| Back link                           | `back-to-btn` as plain `<a>` | `BackToButton` component                            | ❌ `BackToButton` is flagged for deletion                          |
| Right actions slot                  | `web-title-actions`          | `RightSection` with `gap: 12px`                     | ✅ same concept                                                    |
| Spacing between back link and title | `8px`                        | `8px`                                               | ✅                                                                 |
| Bottom margin                       | caller owns spacing          | `marginBottom: theme.spacing(2)` (16px) hardcoded   | ⚠️ same issue as `ButtonsWrapper` — caller should own this         |

**Decision: delete the component.** `CommonTitle` is a thin wrapper around the Web Page Header title row pattern — same situation as `BackToButton`. Any page using this should render the `web-title-row` markup directly, giving the page full control over spacing and back-link behavior. The `BackToButton` dependency is an additional reason to act.

**Action:**

1. Inline usages as direct `web-title-row` markup
2. Fix title font size to `28px` when inlining
3. Replace `BackToButton` with a direct `<a class="back-to-btn">` element
4. Add explicit `font-size: 14px; color: var(--dark-gray)` to subtitle when inlining
5. Remove `marginBottom` — let page layout own vertical spacing

**Effort:** Low — ~1–2 hours to find usages and inline. No visual changes beyond the font size fix.

**Files:** `src/components/CommonTitle/CommonTitle.tsx`, `src/components/CommonTitle/CommonTitle.styles.ts`

---

### InfoPage

**Status: ⚠️ Close — 3 issues (title size, required props, uncontrolled subtitle)**

**Codebase files:** `src/components/InfoPage/InfoPage.tsx`, `src/components/InfoPage/InfoPage.styles.ts`

**Background:** Page-level layout wrapper for record detail pages. Renders a header with: optional `BackToButton`, page title, optional kebab menu (`DrawerOptionListWithIcon`), optional right-action slot, and subtitle — then `children` below. On mobile/tablet (<lg), layout shifts column→row: back button left, title centered, right container hidden.

**Findings:**

| Property                       | Design System                  | Codebase                                          | Status                                            |
| ------------------------------ | ------------------------------ | ------------------------------------------------- | ------------------------------------------------- |
| Title font size                | `28px` desktop / `24px` mobile | `32px` — no mobile override                       | ❌ 4px over on desktop, 8px over on mobile        |
| Title font weight              | `600`                          | `600`                                             | ✅                                                |
| `drawerOptions` + `data` props | n/a                            | Always required even when `hasMenuButton = false` | ❌ API design issue — should be optional or gated |
| Subtitle typography            | `14px / 400 / --dark-gray`     | Bare `<Box>` — no size, weight, or color enforced | ⚠️ caller must set their own styles               |

**Actions:**

1. Fix title size: `28px` desktop, `24px` at `breakpoints.down('sm')`
2. Make `drawerOptions` and `data` optional (or use discriminated union `hasMenuButton: true` requires them)
3. Wrap subtitle in a styled element that enforces `14px / 400 / --dark-gray`

**Design system verdict:** Page template, not a primitive — no standalone design system entry needed. Should be referenced in `layout.md` as the canonical record page header pattern.

**Effort:** Low. Font size is one-line fix; prop optionality is a TypeScript change with no visual impact.

**Files:** `src/components/InfoPage/InfoPage.tsx`, `src/components/InfoPage/InfoPage.styles.ts`

---

### InitialsInput

**Status: ⚠️ Close — feature component, keep, 2 token issues + 1 design question**

**Codebase files:** `src/components/InitialsInput/InitialsInput.tsx`, `src/components/InitialsInput/InitialsInput.styles.ts`

**Background:** E-signature capture field. Two states: empty (read-only dashed input → opens `SignModal` on click) and filled (base64 image + dashed divider + formatted timestamp). Manages 3 form fields internally: base64 image, stroke points, and formatted date string. Uses a hidden `<span>` to measure placeholder text width and set `min-width` on the input so it doesn't collapse.

**Findings:**

| #   | Finding                                                                                                                          | Severity           |
| --- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| 1   | `useFormContext()` called unconditionally — crash if rendered outside `FormProvider`                                             | ⚠️ Medium          |
| 2   | `validateFields` JSDoc describes the wrong prop (copy-pasted from `isFullSignatureWidth`)                                        | Low                |
| 3   | `disabled={!!signature}` on empty-state input is dead code — that branch never renders when signature exists                     | Low                |
| 4   | `customInput.borderFilled` used as text color (date) and divider color — border token misused as text color; value unknown       | ⚠️ Token           |
| 5   | Input underline is `dashed error.main` on all states — visually indistinguishable from a validation error before any interaction | ⚠️ Design question |

**Token tracked:** `customInput.borderFilled` added to `undocumented-tokens.md`.

**Design question:** The permanently-red dashed underline may be intentional (signature required), but it looks like a pre-triggered validation error. Flag for design review — consider neutral dashed before touch, red only on submit-and-empty.

**Design system verdict:** Feature component (e-signature) — domain-specific. No design system entry needed.

**Files:** `src/components/InitialsInput/InitialsInput.tsx`, `src/components/InitialsInput/InitialsInput.styles.ts`

---

### Input

**Status: ❌ Rework needed — floating label is the wrong pattern; migrate to fixed label above field**

**Codebase files:** `src/components/Input/Input.tsx`, `src/components/Input/Input.styles.ts`

**Background:** The foundational text input. Wraps MUI `TextField` with react-hook-form (`useController`). Has a `borderless` large-text variant (32px) likely used for price/currency entry.

**Critical context:** The design system is migrating away from MUI's floating label pattern to a **fixed label above the input** (see `ExternalLabel` component, already ✅). The `shrink` state, `InputLabelProps={{ shrink }}` prop threading, and `animationstart` autofill handlers exist solely to manage floating label behavior — all become dead code once migration is complete. Adornments can be React nodes or render functions receiving `{ field, resetField, setValue, handleCallbackFunc }`.

**Findings:**

| #   | Finding                                                                                                                                                                      | Severity        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| 1   | Entire floating label machinery (`shrink` state, `animationstart` listener, `InputLabelProps` threading) — dead code post-migration                                          | ❌ Rework       |
| 2   | `useFormContext()` called unconditionally — crash outside `FormProvider`                                                                                                     | ⚠️ Medium       |
| 3   | `helperText` prop is passed as `error` to inner `HelperText` — used as fallback error text, not neutral help. `supportingText` is the actual neutral helper. Inverted naming | ⚠️ API          |
| 4   | `handleOnBlur` skips `field.onBlur()` when field is untouched — first-blur validation never fires. Intentional but undocumented                                              | ⚠️ Undocumented |
| 5   | Borderless variant uses `grey[800]` (`#424242`) — MUI default scale, not a semantic token                                                                                    | ⚠️ Token        |
| 6   | Borderless variant uses `font-size: 32px` — not in the type scale (max is 28px)                                                                                              | ❌ Token        |

**Tokens tracked:** `theme.palette.grey[800]` added to `undocumented-tokens.md`.

**Action:** When migrating to fixed labels, strip out: `shrink` state, `setShrink` calls, both `useEffect`s managing shrink, the `animationstart` listener, and the `InputLabelProps` prop thread. Replace with `ExternalLabel` wrapping the input. The `keepInputFocused` prop also only exists to prevent shrink on blur — can be removed.

**Design system verdict:** Foundational text input — maps to the design system's text field spec. No new entry needed, but needs migration work before it can be called aligned.

---

### InputComponent

**Status: ⚠️ Close — internal factory utility, keep, 1 deprecated dependency**

**Codebase files:** `src/components/InputComponent/InputComponent.tsx`, `src/components/InputComponent/InputComponent.styles.ts`

**Background:** Schema-driven form field router. Given an `InputType` enum value, renders the correct input component. Supports 14 types: text, long text, number, phone, date, email, select, radio, checkbox, single checkbox, time, read-only, password, switch. `matchDependencies` wires cross-field validation — re-triggers validation on related fields when any one in a group changes.

**Findings:**

| #   | Finding                                                                                                         | Severity  |
| --- | --------------------------------------------------------------------------------------------------------------- | --------- |
| 1   | `useFormContext()` called unconditionally — crash outside `FormProvider`                                        | ⚠️ Medium |
| 2   | `InputType.SELECT` renders `Dropdown` directly — flagged for deprecation; should migrate to `DropdownWithLabel` | ⚠️ Medium |
| 3   | `validateFields` fallback is `\|\| baseName` (a string) when no matchDependency match found — implicit, fragile | Low       |
| 4   | `eslint-disable react-hooks/exhaustive-deps` on `useMemo` — dep array likely incomplete, risk of stale renders  | Low       |

**Design system verdict:** Internal factory utility for config-driven forms. Not a primitive. No design system entry needed.

**Files:** `src/components/InputComponent/InputComponent.tsx`, `src/components/InputComponent/InputComponent.styles.ts`

---

### ReadOnlyInput

**Status: ⚠️ Close — design primitive, needs design system entry, 2 token issues**

**Codebase files:** `src/components/InputComponent/ReadOnlyInput/ReadOnlyInput.tsx`, `src/components/InputComponent/ReadOnlyInput/ReadOnlyInput.styles.ts`

**Background:** Pill-shaped read-only display field. Light-gray background (`border-radius: 4px`), optional leading icon, and a label string. Used as the `READ_ONLY` type in `InputComponent`. Represents a field value that cannot be edited — distinct from a disabled input.

**Findings:**

| #   | Finding                                                                                                                   | Severity  |
| --- | ------------------------------------------------------------------------------------------------------------------------- | --------- |
| 1   | `Typography variant='h4' fontWeight={400}` — h4 is a heading variant; this is body text and should use `body1` or `body2` | ⚠️ Misuse |
| 2   | `customColors.lightGray` — already tracked in undocumented-tokens.md                                                      | ⚠️ Token  |
| 3   | `customColors.iconGray` — new undocumented token, added to undocumented-tokens.md                                         | ⚠️ Token  |

**Design system verdict:** This is a design primitive — a read-only field display state. Should be documented in the design system as a variant of the text field spec (read-only / locked state).

**Files:** `src/components/InputComponent/ReadOnlyInput/ReadOnlyInput.tsx`, `src/components/InputComponent/ReadOnlyInput/ReadOnlyInput.styles.ts`

---

### InputGroup

**Status: ⚠️ Close — form layout utility, keep, fragile CSS trick**

**Codebase files:** `src/components/InputGroup/InputGroup.tsx`, `src/components/InputGroup/InputGroup.styles.ts`

**Background:** Schema-driven form layout. Given an array of `InputsGroup` objects, renders each group as: optional title, a row of `InputComponent` fields, and a `Divider`. Last divider is hidden with `> *:last-child { display: none }` on the wrapper — relies on every group's last rendered sibling being a `Divider`.

**Findings:**

| #   | Finding                                                                                                                                                                                        | Severity   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1   | `> *:last-child { display: none }` — fragile; hides the last direct child of the wrapper. Works only as long as each group ends with a `Divider`. Should use index-based conditional rendering | ⚠️ Fragile |
| 2   | `InputContainer` is `width: 100%` on mobile, `width: unset` on md+ — fields size to natural content width on desktop with no grid or max-width constraint                                      | ⚠️ Layout  |
| 3   | Inherits `useFormContext()` crash risk from `InputComponent` — no `FormProvider` in tree will surface as an error here                                                                         | ⚠️ Medium  |

**Design system verdict:** Form layout utility. Not a primitive. No design system entry needed.

**Files:** `src/components/InputGroup/InputGroup.tsx`, `src/components/InputGroup/InputGroup.styles.ts`

---

### InputHelper + RequiredLabel

**Status: ⚠️ Close — internal utilities, keep, 1 bug + 1 migration cleanup**

**Codebase files:** `src/components/InputHelper/InputHelper.tsx`, `src/components/InputHelper/RequiredLabel.tsx`, `src/components/InputHelper/InputHelper.styles.ts`

**Background:** `InputHelper` is the below-field helper text slot — renders exactly one of: error → required label → helper text, in that priority order. Returns null if none. `RequiredLabel` renders `* required` with the asterisk in `error.main` red, using i18next for the "required" string.

**Findings:**

| #   | Finding                                                                                                                                                                       | Severity |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `isUnavailable` colors text red but isn't included in `hasNoContent` check — if only `isUnavailable=true` with no error/required/helperText, renders an empty styled `<span>` | ⚠️ Bug   |
| 2   | `addMargin: 14px` is MUI's outlined input indentation — dead code after fixed-label migration                                                                                 | Low      |
| 3   | `RequiredLabel` hardcodes asterisk before the translated string — wrong order in languages that put the asterisk after                                                        | Low      |
| 4   | Priority order (error → required → helperText) silently hides helper text on required fields until touched — undocumented                                                     | Low      |

**Design system verdict:** Internal form utility. No design system entry needed.

**Files:** `src/components/InputHelper/InputHelper.tsx`, `src/components/InputHelper/RequiredLabel.tsx`, `src/components/InputHelper/InputHelper.styles.ts`

---

### InputInsertionModal

**Status: ⚠️ Close — feature component, keep, 1 deprecated dependency**

**Codebase files:** `src/components/InputInsertionModal/InputInsertionModal.tsx`, `src/components/InputInsertionModal/InputInsertionModal.styles.ts`

**Background:** Configuration modal for a document/form template builder. Collects input field settings (type, required, default value, permission, custom CSS, placeholder) and serializes them into a macro string like `@input("text", false, "", false, {}, "")` passed to the caller via `onInsert`. Correctly owns its own `FormProvider`.

**Findings:**

| #   | Finding                                                                                                                                              | Severity  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| 1   | Uses `Dropdown` directly — deprecated; should migrate to `DropdownWithLabel`                                                                         | ⚠️ Medium |
| 2   | Permission radio group uses `form.watch()` + manual `onChange/setValue` instead of `useController` — inconsistent with every other field in the form | Low       |
| 3   | `customStyles` field accepts a raw CSS string with no validation                                                                                     | Low       |
| 4   | `GenericModal` CTA disable issue doesn't apply here — all fields have defaults, no validation rules, form is always valid                            | ℹ️ N/A    |
| 5   | `theme.palette.text.secondary` on permission label — not a semantic token (already tracked)                                                          | Low       |

**Design system verdict:** Feature component for document template builder. Domain-specific. No design system entry needed.

**Files:** `src/components/InputInsertionModal/InputInsertionModal.tsx`, `src/components/InputInsertionModal/InputInsertionModal.styles.ts`

---

### InputPassword

**Status: ⚠️ Close — design primitive, keep, hardcoded spacing**

**Codebase files:** `src/components/InputPassword/InputPassword.tsx`

**Background:** Password input with show/hide toggle. Thin wrapper around `Input` with a MUI `Visibility`/`VisibilityOff` icon button in the end adornment.

**Findings:**

| #   | Finding                                                                                                                                                                                  | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `sx={{ mt: 2 }}` (16px top margin) hardcoded on every render — component owns its own spacing, same problem as `CommonTitle` and `FooterButtons`. Caller should control vertical spacing | ⚠️       |
| 2   | `& TextFieldProps` in props type implies full passthrough but only `onKeyDown` is threaded — all other `TextFieldProps` are silently dropped                                             | Low      |
| 3   | Inherits floating label machinery from `Input` — dead code pending fixed-label migration                                                                                                 | Low      |

**Design system verdict:** Design primitive — password field state. Should be documented as a variant under the Input Component section in the design system (not a separate entry).

**Files:** `src/components/InputPassword/InputPassword.tsx`

---

### InputWithLabel

**Status: ✅ Match — canonical fixed-label input pattern, no issues**

**Codebase files:** `src/components/InputWithLabel/InputWithLabel.tsx`

**Background:** Composes `ExternalLabel` (fixed label above) + `Input` (with `label=''` and `isRequired={false}` to suppress MUI's floating label). Generates a stable `id` from the field name and wires `htmlFor` for accessibility. This is the correct post-migration pattern for all text inputs.

**Notes:**

- `label=''` suppresses MUI's label slot cleanly without forking `Input`. The floating label machinery inside `Input` still runs — that cleanup belongs in the `Input` rework.
- This is the component pair to reach for: `ExternalLabel` + `Input` directly, or `InputWithLabel` as the convenience wrapper.

**Design system verdict:** Canonical fixed-label input assembly. No design system entry needed beyond what's already in the Input Component spec (label above, field below).

**Files:** `src/components/InputWithLabel/InputWithLabel.tsx`

---

### InvoiceLineItems

**Status: ⚠️ Close — keep, 4 token issues**

**Codebase files:** `src/components/InvoiceLineItems/InvoiceLineItems.tsx`, `src/components/InvoiceLineItems/InvoiceLineItems.styles.ts`

**Background:** Grouped invoice summary — alternating background rows of label/value pairs with optional bold and muted text. Even groups get `customColors.lightGray`, odd groups get `grey[200]`. Items with `nonCurrency: true` render the raw value; otherwise formatted via a passed `currencyFormatter` function.

**Findings:**

| #   | Finding                                                                                            | Severity |
| --- | -------------------------------------------------------------------------------------------------- | -------- |
| 1   | `customColors.lightGray` — already tracked in undocumented-tokens.md                               | ⚠️ Token |
| 2   | `grey[200]` (`#EEEEEE`) on odd groups — MUI default, not semantic                                  | ⚠️ Token |
| 3   | `grey[500]` (`#9E9E9E`) for muted text — MUI default, not semantic                                 | ⚠️ Token |
| 4   | `color: 'black'` hardcoded — should be `--black` (`#232323`)                                       | ⚠️ Token |
| 5   | Alternating background baked into group position — reordering groups silently breaks visual rhythm | Low      |

**Tokens tracked:** `grey[200]`, `grey[500]`, and `'black'` added to `undocumented-tokens.md`.

**Design system verdict:** Maps to the Pricing Rail pattern — grouped line items, label/value pairs. The alternating background variant isn't in the design system yet; should be noted under Pricing Rail.

**Files:** `src/components/InvoiceLineItems/InvoiceLineItems.tsx`, `src/components/InvoiceLineItems/InvoiceLineItems.styles.ts`

---

### InvoiceSummaryBlock

**Status: ⚠️ Close — feature component, keep, 4 token issues**

**Codebase files:** `src/components/InvoiceSummaryBlock/InvoiceSummaryBlock.tsx`, `src/components/InvoiceSummaryBlock/InvoiceSummaryBlock.styles.ts`

**Background:** Invoice status card — invoice number (clickable), total, due date, and balance with a color-coded status badge. Status derived from balance + due date: paid → success, past due → error, otherwise → primary. Uses a discriminated union correctly: `showLocationLabel: true` requires `currentMarinaLocationId`. Balance badge uses `bgcolor={palette[color].main + '1A'}` to get ~10% opacity tint.

**Findings:**

| #   | Finding                                                                                                                          | Severity   |
| --- | -------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1   | `grey[400]` (`#BDBDBD`) — second row border color, MUI default                                                                   | ⚠️ Token   |
| 2   | `grey[600]` (`#757575`) — due date text + balance label, MUI default                                                             | ⚠️ Token   |
| 3   | `theme.palette.primary.main` inline — should use semantic token                                                                  | ⚠️ Token   |
| 4   | Balance badge `bgcolor` uses hex-append opacity trick (`main + '1A'`) — works only with hex color values, invisible as a pattern | ⚠️ Fragile |
| 5   | `font-size: 13px` on mobile — below the minimum body size of 14px                                                                | ❌ Token   |
| 6   | `useMemo(() => invoice.balance, [...])` and same for `dueDate` — pointless memoization of a single prop read                     | Low        |
| 7   | `now` memoized with empty deps — captures mount time, could show stale status if component stays mounted across midnight         | Low        |

**Tokens tracked:** `grey[400]`, `grey[600]` added to `undocumented-tokens.md`.

**Design system verdict:** Feature component — billing domain-specific. No design system entry needed.

**Files:** `src/components/InvoiceSummaryBlock/InvoiceSummaryBlock.tsx`, `src/components/InvoiceSummaryBlock/InvoiceSummaryBlock.styles.ts`

---

### ItemBox

**Status: ⚠️ Close — feature component, keep, 1 bug risk + token issues**

**Codebase files:** `src/components/ItemBox/ItemBox.tsx`, `src/components/ItemBox/ItemBox.styles.ts`

**Background:** Product/line-item card for point-of-sale or order-entry. Shows item name, optional code, unit cost, expected sales price, and a quantity counter. Edit icon in header triggers `onEdit` callback.

**Findings:**

| #   | Finding                                                                                                                                                                     | Severity    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 1   | `palette.draft.main` — border + code text color. Confirmed `#6D787B`, nearly identical to `--dark-gray` (`#687277`). Replace with `--dark-gray`.                            | ⚠️ Token    |
| 2   | `border-radius: 12px` — not in the system (cards use `16px`, inputs use `8px`)                                                                                              | ⚠️ Token    |
| 3   | `{cost && ...}` falsy check skips zero — free items (`cost: 0`) silently show no unit cost row. Zero-cost items exist in marina billing (waived fees, complimentary extras) | ⚠️ Bug risk |
| 4   | `margin-bottom: 10px` on `UnitCostContainer` — outside the 8px spacing scale                                                                                                | Low         |

**Design system verdict:** Feature component — point-of-sale/order entry. No design system entry needed.

**Files:** `src/components/ItemBox/ItemBox.tsx`, `src/components/ItemBox/ItemBox.styles.ts`

---

### Label

**Status: ⚠️ Close — atomic primitive, keep, required asterisk color inconsistency**

**Codebase files:** `src/components/Label/Label.tsx`, `src/components/Label/Label.styles.ts`

**Background:** Atomic label row — `<label>` text, optional required asterisk, optional tooltip icon in a flex row. Just the label itself; no children slot. The atom that `ExternalLabel` builds on (`ExternalLabel` adds the input wrapper below).

**Findings:**

| #   | Finding                                                                                                                                                                                                  | Severity        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| 1   | Required asterisk uses `customText.primary` (body text, renders black) — `InputHelper`'s `RequiredLabel` uses `error.main` (red). Two components use opposite conventions for the same "required" signal | ❌ Inconsistent |
| 2   | Tooltip uses MUI `Tooltip` directly — different visual from the design system's custom `.tooltip-wrap` pattern                                                                                           | ⚠️              |
| 3   | `customText.primary` not confirmed as `--black` — verify during palette rename                                                                                                                           | Low             |

**Consolidation opportunity:** `ExternalLabel` duplicates this label row. It should render `<Label>` internally rather than re-implementing the same styles.

**Action:** Align required asterisk to `error.main` (red) across `Label` and `InputHelper`/`RequiredLabel`. Document as the system rule in the input spec.

**Design system verdict:** Primitive — maps to `.field-label` in the input spec. No new entry needed. Add a note to the input spec: required asterisk is always `--error` red.

**Files:** `src/components/Label/Label.tsx`, `src/components/Label/Label.styles.ts`

---

### Link

**Status: ⚠️ Close — primitive, keep but needs fix, hardcoded font size**

**Codebase files:** `src/components/Link/Link.tsx`, `src/components/Link/Link.styles.ts`

**Background:** Styled wrapper around react-router-dom `Link`. Fixed 18px/600, no underline, `primary.light` color. Thin passthrough — no logic.

**Findings:**

| #   | Finding                                                                                                                           | Severity |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `font-size: 18px` hardcoded — link text size should inherit from context. A link inside 14px body renders oversized               | ❌       |
| 2   | `primary.light` — MUI auto-generated value, may not match `--primary-light` (`#3689B2`). Needs verification during palette rename | ⚠️ Token |
| 3   | No hover or visited state                                                                                                         | Low      |

**Action:** Remove `font-size` and `line-height` so the link inherits from context. If 18px/600 is correct for a specific use case (e.g. card title links), rename the component to reflect that.

**Design system verdict:** Primitive — maps to inline link pattern. No design system entry exists yet; worth adding a note to the typography or input spec for link color and decoration rules.

**Files:** `src/components/Link/Link.tsx`, `src/components/Link/Link.styles.ts`

---

### List

**Status: ❌ Delete — stub with no implementation**

**Codebase files:** `src/components/List/List.tsx`

**Background:** Renders a hardcoded `<h1>List</h1>` and a `children` slot. No styles, props, or logic. Appears to be an abandoned placeholder.

**Action:** Delete. No callsites expected.

---

### ListView

**Status: ⚠️ Close — page template, keep, token + FAB positioning issues**

**Codebase files:** `src/components/ListView/ListView.tsx`, `src/components/ListView/ListView.style.ts`, `src/components/ListView/ViewButton/ViewButton.tsx`

**Background:** Full page-level list orchestrator. Renders title, toolbar (view name selector + card/table toggle), bulk actions slot, empty state, and either `CardList` or `DataTable`. Fixed-position `AddItem` FAB when `onAdd` provided. View configuration comes from `useViews` hook (local storage + external view definitions). Most complex component in the library — genuinely a page template.

**Findings:**

| #   | Finding                                                                                                          | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Title `fontSize: '24px'`, `padding: '15px'` — 24px not in type scale for this context; 15px not on spacing scale | ⚠️ Token |
| 2   | `margin: '10px 0'` on toolbar, `marginBottom: '10px'` in BULK_ACTION_STYLES — off spacing scale                  | Low      |
| 3   | `customColors.lightGray` on ViewButton — already tracked                                                         | ⚠️ Token |
| 4   | AddItem FAB: `position: fixed; bottom: 20px; right: 20px` hardcoded — not controllable by the page               | ⚠️       |
| 5   | View selector tooltip uses `ClickableTooltip` — audited as ⚠️, inconsistent with design system tooltip pattern   | ⚠️       |
| 6   | `drawerOptions` and format types use `any`                                                                       | Low      |

**ViewButton sub-component:** 40px circular icon toggle (card ↔ list). Same concept as `IconButton` (flagged for deletion) but with specific circular shape and toggle behavior — keep as a local sub-component of `ListView`, not for general use.

**Design system verdict:** Page template, not a primitive. No design system entry needed. Maps to the table/list page layout template in `layout.md`.

**Files:** `src/components/ListView/ListView.tsx`, `src/components/ListView/ListView.style.ts`, `src/components/ListView/ViewButton/ViewButton.tsx`

---

### Loader

**Status: ✅ Match — utility primitive, no significant issues**

**Codebase files:** `src/components/Loader/Loader.tsx`, `src/components/Loader/Loader.styles.ts`

**Background:** Centered circular spinner. Wraps MUI `CircularProgress` in a full-width flex container. `size` required; `customColor` defaults to `primary.main`.

**Findings:**

| #   | Finding                                                                                         | Severity |
| --- | ----------------------------------------------------------------------------------------------- | -------- |
| 1   | `customColor` applied via inline `style={{ color }}` — bypasses `sx` system, harder to override | Low      |
| 2   | `size` required with no default or guidance on standard sizes                                   | Low      |

**Design system verdict:** Utility primitive. No standalone design system entry needed — loading state should be noted where it appears in context (table skeleton rows, empty state, button loading).

**Files:** `src/components/Loader/Loader.tsx`, `src/components/Loader/Loader.styles.ts`

---

### LocationLabel

**Status: ⚠️ Close — design primitive, needs design system entry, 2 token issues**

**Codebase files:** `src/components/LocationLabel/LocationLabel.tsx`, `src/components/LocationLabel/LocationLabel.styles.ts`

**Background:** Pill badge showing a location name. Two states: current location (white bg + `paleGray` border, `darkerGray` text) and other location (`barelyBlue` bg, no border, black text). Used in `InvoiceSummaryBlock`.

**Findings:**

| #   | Finding                                                                  | Severity |
| --- | ------------------------------------------------------------------------ | -------- |
| 1   | `customColors.barelyBlue` → `--primary-tint` (`#EAF8FF`) — known mapping | ✅       |
| 2   | `customColors.paleGray` → `--divider` (`#E3E3E3`) — already tracked      | ✅       |
| 3   | `customColors.darkerGray` — already tracked as unknown                   | ⚠️ Token |
| 4   | `color: 'black'` hardcoded — should be `--black` (`#232323`)             | ⚠️ Token |
| 5   | `background.paper` for current location — MUI white, should be `--white` | Low      |

**Design system verdict:** Reusable design primitive — a context/location badge. Should be documented under atoms alongside the other badge types.

**Files:** `src/components/LocationLabel/LocationLabel.tsx`, `src/components/LocationLabel/LocationLabel.styles.ts`

---

### LoginForm

**Status: ⚠️ Close — feature component, keep, 1 bug + migration cleanup**

**Codebase files:** `src/components/LoginForm/LoginForm.tsx`, `src/components/LoginForm/LoginForm.styles.ts`

**Background:** Login page form — username + password, caps lock warning, forgot password link (disabled offline), error text, submit via `FormBox`. Owns its own `useForm` + yup validation. Caps lock detection via `useCapsLockStatus` hook.

**Findings:**

| #   | Finding                                                                                                                           | Severity     |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 1   | `isLoginDisabled` uses `!formState.isDirty` — blocks submit on autofilled fields. Same library-wide CTA disable pattern           | ⚠️           |
| 2   | `customStyling` patches floating label z-index — dead code after fixed-label migration                                            | ⚠️ Migration |
| 3   | `grey[200]` for desktop card border — already tracked                                                                             | ⚠️ Token     |
| 4   | `action.disabled` for offline text — MUI default, not semantic                                                                    | ⚠️ Token     |
| 5   | `CapLocksAsterisk` uses `color: red` hardcoded — should be `--error`                                                              | ⚠️ Token     |
| 6   | `CapLocksText` uses `color: black` hardcoded — should be `--black`                                                                | ⚠️ Token     |
| 7   | `StyledSignUp` link uses `grey[200]` (`#EEEEEE`) as link color — invisible on white background, almost certainly a copy-paste bug | ❌ Bug       |
| 8   | Several styled components defined in styles file but not imported in the component — dead styles                                  | Low          |

**Token tracked:** `action.disabled` added to `undocumented-tokens.md`.

**Design system verdict:** Feature component — authentication. No design system entry needed.

**Files:** `src/components/LoginForm/LoginForm.tsx`, `src/components/LoginForm/LoginForm.styles.ts`

---

### MergeTagInput

**Status: ⚠️ Close — feature component, keep, 1 token + migration cleanup**

**Codebase files:** `src/components/MergeTagInput/MergeTagInput.tsx`, `src/components/MergeTagInput/MergeTagInput.styles.ts`

**Background:** Textarea with a clickable tag palette. Clicking a tag inserts `{{tagName}}` at the cursor position using `selectionStart`/`selectionEnd` + `requestAnimationFrame` to restore cursor after React re-renders. Not react-hook-form connected — plain `value`/`onChange`.

**Findings:**

| #   | Finding                                                                                                                   | Severity       |
| --- | ------------------------------------------------------------------------------------------------------------------------- | -------------- |
| 1   | `customInput.border` — textarea outline color. Confirmed `#C1C3C4`, identical to `--mid-gray`. Replace with `--mid-gray`. | ✅             |
| 2   | `customText.secondary` — label color, already flagged                                                                     | ⚠️ Token       |
| 3   | `.MuiOutlinedInput-notchedOutline` — targets floating-label outline, dead after fixed-label migration                     | ⚠️ Migration   |
| 4   | `TagLabel` margin `4px` and `TagsContainer` gap `6px` — off spacing scale                                                 | Low            |
| 5   | Uses MUI `TextField` directly (not codebase `Input`) — correct here since it's uncontrolled by react-hook-form            | ℹ️ Intentional |

**Token tracked:** `customInput.border` added to `undocumented-tokens.md`.

**Design system verdict:** Feature component — template editor for task management. No design system entry needed.

**Files:** `src/components/MergeTagInput/MergeTagInput.tsx`, `src/components/MergeTagInput/MergeTagInput.styles.ts`

---

### ModifyModal

**Status: ✅ Match — correct implementation of Confirmation Modal pattern, keep**

**Codebase files:** `src/components/ModifyModal/ModifyModal.tsx`, `src/components/ModifyModal/ModifyModal.stories.tsx`

**Background:** Thin wrapper around `GenericModal` with opinionated defaults for destructive confirmations: `acceptButtonColor='error'`, `maxWidth/minWidth=321`, `variant='confirmation'`, `footerButtonsFullWidth={false}`. Well-covered in Storybook (7 stories: delete, archive, remove scenarios).

**Findings:**

| #   | Finding                                                                                                                               | Severity      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| 1   | `footerButtonsFullWidth={false}` is a workaround for `GenericModal`'s broken default (`true`) — becomes unnecessary when that's fixed | ℹ️ Workaround |
| 2   | `force` prop passes through a `DrawerOrModalSelector` — error button color and confirmation layout untested in drawer context         | Low           |
| 3   | Inherits `GenericModal`'s known issues (CTA disable, footer breakpoint)                                                               | ⚠️ Inherited  |

**Modal rationalization note:** Three modal variants exist — `ModifyModal` (confirmation), `FormModal` (form), `GenericModal` (base + consumer). `GenericModal` being both base and consumer-facing is the source of API confusion. `ModifyModal` is the most purposeful of the three — clear use case, right defaults.

**Design system verdict:** Maps to the Confirmation Modal pattern. No new entry needed. This is the correct implementation — keep.

**Files:** `src/components/ModifyModal/ModifyModal.tsx`

---

### NavbarHeader (+ BrandLogo, MobileMenu, MenuListDrawer, StickyHeader, DesktopHeader)

**Status: ⚠️ Close — navigation system, keep, 1 CSS bug + 1 render conflict**

**Codebase files:** `src/components/NavbarHeader/NavbarHeader.tsx`, `NavbarHeader.styles.ts`, `BrandLogo/`, `MobileMenu/`, `MobileMenu/MenuListDrawer/`, `StickyHeader/`

**Background:** Full app navigation bar system. `StickyHeader` is the scroll-shadow base (left/middle/right slots). `DesktopHeader` wraps it with logo. `NavbarHeader` orchestrates both desktop and mobile with separate slot logic. Mobile uses a full-height top-anchored drawer (`MobileMenu` + `MenuListDrawer`). This is the **Stellar/Rentals nav pattern** — distinct from the record page `Header` and `HeaderModalActions`.

**Findings:**

| #   | Finding                                                                                                                                                     | Severity |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `StyledNavMenuLink`: `pointer-events: 'initial'` and `cursor: 'pointer'` have JS string quotes inside the CSS template — invalid CSS, both props do nothing | ❌ Bug   |
| 2   | Mobile title: JS truncation at 35 chars AND `WebkitLineClamp: 2` both applied — fight each other                                                            | ⚠️       |
| 3   | `customButtons.secondary.backgroundHover` — active nav link bg, undocumented                                                                                | ⚠️ Token |
| 4   | `IconButton` (codebase) used in `MenuListDrawer` and `NavbarHeader` — flagged for deletion                                                                  | ⚠️       |
| 5   | `StyledWrapper` in StickyHeader has `$showShadow` type but never uses it — dead type                                                                        | Low      |
| 6   | Nav link `font-size: 18px` — context-appropriate (confirms 18px is nav, not body)                                                                           | ℹ️       |

**Token tracked:** `customButtons.secondary.backgroundHover` added to `undocumented-tokens.md`.

**Design system verdict:** Partially maps to Stellar/Rentals navigation in `navigation.md` — but two meaningful divergences that need design decisions before the spec can be updated:

1. **Active nav link:** Design system uses `border-bottom: 2px solid --primary` underline. Codebase uses a filled pill (`border-radius: 100px`, `customButtons.secondary.backgroundHover` background). Different visual patterns — which is correct?
2. **Mobile menu:** Design system leaves mobile hamburger behavior undefined. Codebase opens a full-height `anchor='top'` drawer with `DrawerOptionList` — a specific pattern not in `navigation.md`.

Do not update `navigation.md` to match the codebase without confirming the intended pattern for both.

**Files:** `src/components/NavbarHeader/` (multiple sub-components)

---

---

### NestedDropdown

**Status:** ⚠️ Close — needs token cleanup and minor behavioral review

**Codebase files:** `src/components/NestedDropdown/NestedDropdown.tsx`, `NestedDropdown.styles.ts`

**Background:** A recursive multi-level dropdown trigger. `NestedMenuItem` is a self-contained sub-component that manages its own submenu anchor state. Submenus open on click (not hover). Uses `hideBackdrop` + `disableEnforceFocus` + `pointerEvents: none` on the parent `Menu` with `pointerEvents: auto` on the Paper — a technique to prevent backdrop from stealing clicks away from nested menus. Trigger is a pill-shaped outlined button (border-radius 24px). `onSelect` callback returns `value`, `labelPath` (root→selected label array), and `valuePath` (root→selected value array) — clean and useful API.

| #   | Issue                                                                                                                                                      | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | All colors come from `customNestedDropdown` palette namespace — ~10 undocumented tokens, none confirmed against design system tokens                       | ⚠️       |
| 2   | Click-to-open submenu behavior: no design spec for this pattern. Hover is more conventional for nested menus — confirm click is intentional                | ⚠️       |
| 3   | Trigger button uses `border-radius: 24px` pill shape — matches pill/chip pattern, but confirm this is the right trigger style for the context it's used in | ⚠️       |
| 4   | `NestedMenuItem` renders an array `[menuItem, submenu]` — valid React but unconventional; acceptable unless it causes key warning noise                    | ℹ️       |

**Token findings:** All colors reference a `customNestedDropdown` palette namespace. Every key is undocumented — see undocumented-tokens.md for full list.

**Design system verdict:** No equivalent in `marine-design-system.md`. This is a specialized navigation/selection pattern. Once tokens are resolved, add as a documented molecule — it has a clear shape and a reusable API. Not a candidate for deletion.

**Files:** `src/components/NestedDropdown/NestedDropdown.tsx`, `NestedDropdown.styles.ts`

---

---

### NewCoastModal

**Status:** ❌ One-off — not a reusable component

**Codebase files:** `src/components/NewCoastModal/NewCoastModal.tsx`, `NewCoastModal.styles.ts`

**Background:** A branded promotional modal for "New Coast" — a specific third-party partner integration. Opens via NiceModal pattern. Uses `useMuiDrawer` for open/close state. Responsive: shows a different layout on mobile vs. desktop (different header structure, different action placement). Branded with `NewCoastLogo` SVG, custom dark navy background (`#0A2947`), custom fonts (EB Garamond, Libre Baskerville), and a gradient CTA button — none of which belong to the Marine Design System.

| #   | Issue                                                                                                                                                                                                   | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Entirely outside the design system — custom brand colors, custom fonts, gradient button. This is intentional for a partner marketing surface, but it means there's nothing to standardize here          | ℹ️       |
| 2   | Hardcoded hex colors throughout: `#0A2947` (navy bg), `#F9F9F9` (text/icon), `#00ABD2` (accent), `#198EB5` (gradient end) — all New Coast brand colors, not Molo tokens                                 | ⚠️       |
| 3   | Uses non-system fonts: `EB Garamond` and `Libre Baskerville` — not in the Marine Design System boilerplate. These are not loaded via the standard font import                                           | ⚠️       |
| 4   | `StyledButton` has duplicate `max-height: 286px` and `max-height: 74px` on consecutive lines — the first is dead                                                                                        | ℹ️       |
| 5   | Mobile/desktop conditional rendering is verbose — six separate `{isMobile &&}` / `{!isMobile &&}` blocks for what are two layout variants. Could be simplified, but low priority on a one-off component | ℹ️       |
| 6   | Close icon uses inline style with hardcoded `color: '#f9f9f9'` — minor, acceptable on a one-off                                                                                                         | ℹ️       |
| 7   | `border-radius: 0px` on the modal Paper — intentional brand choice (sharp-cornered modal) but diverges from all other modal patterns in the system                                                      | ℹ️       |

**Token findings:** No design system tokens used — all colors are hardcoded New Coast brand values. No additions needed to `undocumented-tokens.md` since none of these should become system tokens.

**Design system verdict:** Do not add to the design system. This is a brand-specific marketing surface for a single partner — its visual language is intentionally distinct. Keep as-is; the only cleanup worth doing is fixing the duplicate `max-height` line.

**Files:** `src/components/NewCoastModal/NewCoastModal.tsx`, `NewCoastModal.styles.ts`

---

---

### NewPasswordForm

**Status:** ⚠️ Close — one library-wide anti-pattern, otherwise solid

**Codebase files:** `src/components/NewPasswordForm/NewPasswordForm.tsx` (styles are imported from `LoginForm.styles.ts`)

**Background:** A self-contained password change form. Accepts a `requireCurrentPassword` flag that conditionally renders a current-password field, then always renders new password + confirm fields. Wraps everything in `FormBox` (which owns the submit button and loading state). Caps Lock warning reuses `CapLocksOnWrapper/Asterisk/Text` from `LoginForm.styles.ts` — shared styled components, not duplicated logic. Yup validation schema is injected via `yupResolver`.

| #   | Issue                                                                                                                                                                                                                                                                              | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `isActionDisabled = !formState.isDirty \|\| !formState.isValid` — primary CTA disabled on invalid state. Library-wide anti-pattern: users get no feedback on what's wrong when the button is simply not clickable                                                                  | ⚠️       |
| 2   | `onSubmitButtonClick` calls `form.getValues()` directly instead of using react-hook-form's `handleSubmit` — bypasses built-in validation trigger on submit. Should use `form.handleSubmit(values => onSubmit(e, values))`                                                          | ⚠️       |
| 3   | Borrows styled components from `LoginForm.styles.ts` for the caps lock warning — cross-component style import creates an implicit coupling. These should be in a shared location or in this component's own styles file                                                            | ⚠️       |
| 4   | The styles file pasted (`StyledLoader`) does not match this component — it appears to be `FormBox.styles.ts` or similar. Either the wrong file was included, or `NewPasswordForm` has no styles file of its own (which is fine — it relies on `FormBox` and `LoginForm.styles.ts`) | ℹ️       |

**Token findings:** No tokens used directly in `NewPasswordForm.tsx`. `StyledLoader` in the styles snippet uses `theme.palette.common.white` — correct usage of MUI semantic token, no issue.

**Design system verdict:** No direct equivalent needed — this is a form assembly, not a standalone component. The caps lock warning pattern (the asterisk + text) is worth documenting as a form helper pattern if it appears in more than `LoginForm` and `NewPasswordForm`. The main fix needed is the disabled-CTA anti-pattern.

**Files:** `src/components/NewPasswordForm/NewPasswordForm.tsx`, borrows from `LoginForm.styles.ts`

---

---

### NiceModalWrapper

**Status:** ❌ Delete — does nothing

**Codebase files:** `src/components/NiceModalWrapper/NiceModalWrapper.tsx`

**Background:** Wraps `NiceModal.create()` around arbitrary `children`. `NiceModal.create()` is designed to wrap a _specific_ self-contained modal component — one that calls `useModal()` internally to get its own open/close state. Wrapping generic children in it produces a registered NiceModal that renders whatever you pass in, but the children have no access to `useModal()`, so they can't read open state or trigger close. The wrapper adds no logic, no UI, and no props beyond passthrough. It's a no-op.

| #   | Issue                                                                                                                             | Severity |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Misuses the NiceModal API — `NiceModal.create()` is for self-contained modal components, not generic children wrappers            | ❌       |
| 2   | Children passed in have no way to call `useModal()` — they cannot respond to open/close state, animate out, or dismiss themselves | ❌       |
| 3   | No usages in the codebase confirmed — if it is used anywhere, those callsites are also suspect                                    | ⚠️       |

**Token findings:** None.

**Design system verdict:** Do not add to the design system. Delete the file and audit any callsites — if something is using this, it should be converted to a proper `NiceModal.create()` component that calls `useModal()` itself.

**Files:** `src/components/NiceModalWrapper/NiceModalWrapper.tsx`

---

---

### NoFilesFound

**Status:** ⚠️ Close — thin wrapper, consider whether it's needed

**Codebase files:** `src/components/NoFilesFound/NoFilesFound.tsx`

**Background:** A one-prop wrapper around `NoItems` that pre-selects the `FILE_NOT_FOUND` icon. Exists so callsites don't have to import `SupportedIcons` and `SupportedIconsEnum` themselves — they just pass a string.

| #   | Issue                                                                                                                                                                                           | Severity |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Provides minimal abstraction — saves callers two imports but adds a file to maintain. Acceptable if `NoItems` with this icon is used in many places; over-engineered if it's used once or twice | ℹ️       |
| 2   | `noFileFoundText` prop name is slightly awkward — callers must name the text at the callsite, but the prop name implies the text is fixed. `label` or `message` would be more generic           | ℹ️       |

**Token findings:** None.

**Design system verdict:** No addition needed — this is a callsite convenience, not a distinct pattern. If `NoItems` is documented in the design system, `NoFilesFound` is just a usage example of it.

**Files:** `src/components/NoFilesFound/NoFilesFound.tsx`

---

---

### NoItems

**Status:** ⚠️ Close — needs token cleanup and minor structural fix

**Codebase files:** `src/components/NoItems/NoItems.tsx`

**Background:** Empty state component. Shows a large icon (80px), a bold label, and an optional children slot (for CTAs or supplementary content). Used directly and via thin wrappers like `NoFilesFound`. Flexible via `sx`, `titleSx`, and `childSx` overrides.

| #   | Issue                                                                                                                                                                                                                              | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Background uses `theme.palette.grey[100]` (`#F5F5F5`) — should be `--light-gray` (`#F9F9F9`) semantic token. The values are close but not identical                                                                                | ⚠️       |
| 2   | Icon color uses `theme.palette.grey[500]` (`#9E9E9E`) — should be a semantic token (`--mid-gray` or `--dark-gray`). Same token tracked for `InvoiceLineItems`                                                                      | ⚠️       |
| 3   | `children` is always rendered inside a `Box` with `padding: '16px'` even when `children` is undefined — produces an empty padded box in every no-children render. The children `Box` should only render when `children` is present | ⚠️       |
| 4   | `gap: '16px'` and `padding: '16px'` are raw pixel values — should use spacing tokens once the spacing system is adopted                                                                                                            | ℹ️       |

**Token findings:** `theme.palette.grey[100]` (background) and `theme.palette.grey[500]` (icon) — both added to `undocumented-tokens.md`. `grey[500]` already tracked for `InvoiceLineItems`; updated that entry to note both usages.

**Design system verdict:** Worth adding to the design system as an empty state pattern — it's a reusable molecule that appears across file lists, search results, and other contexts. Document the icon size (80px), label style (bold, centered), and the optional CTA children slot.

**Files:** `src/components/NoItems/NoItems.tsx`

---

---

### NotFound

**Status:** ✅ Keep — purpose-built page, no system issues

**Codebase files:** `src/components/NotFound/NotFound.tsx`, `NotFound.styles.ts`, `NotFoundSvg.tsx`

**Background:** Full-page 404 error screen. Shows an illustration, a large "404" heading, a descriptive text line, and an optional "Go Home" button. Responsive: illustration is 128px on mobile, 188px on desktop. The SVG uses `--light-gray` (`#F9F9F9`) for the circle background, `--mid-gray` (`#C1C3C4`) for the monitor shapes, and `--error` (`#FF6060`) for the warning triangle — all correct design system values, hardcoded directly in the SVG (normal for inline SVGs).

| #   | Issue                                                                                                                                                                | Severity |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `StyledTitle` (the "404" number) uses `font-size: 48px` / `80px` — outside the design system type scale. Acceptable as a one-off display treatment for an error page | ℹ️       |
| 2   | `StyledDescription` uses `variant='h2'` via the `Text` component — confirm `h2` maps to the correct visual size for secondary body copy in context                   | ℹ️       |
| 3   | `padding-top: 122px` hardcoded on the wrapper — not a spacing token. Acceptable for a one-off page; low priority                                                     | ℹ️       |
| 4   | `margin-top: 12px` on `StyledDescription` — raw value, not a spacing token                                                                                           | ℹ️       |

**Token findings:** No undocumented tokens. SVG colors are hardcoded inline — correct practice for SVG.

**Design system verdict:** No addition needed — 404 pages are one-per-app and not a reusable pattern. Keep as-is.

**Files:** `src/components/NotFound/NotFound.tsx`, `NotFound.styles.ts`, `NotFoundSvg.tsx`

---

---

### NoteBlock

**Status:** ⚠️ Close — needs token fix, textarea swap, and a small state management issue

**Codebase files:** `src/components/NoteBlock/NoteBlock.tsx`, `NoteBlock.styles.ts`

**Background:** An inline note editor used inside record pages. Three states: Empty (add action), Adding (textarea + check-to-save), Some (displays saved text with edit/delete actions). Wraps `ActionBlock` for the title/icon/actions header. Calls `useFormContext()` unconditionally — crashes outside a `FormProvider`. State is managed via a local enum (`AddEditRemoveStateType`) alongside react-hook-form's watched field value.

| #   | Issue                                                                                                                                                                                                                                                                                                               | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Uses raw MUI `TextField` instead of the codebase `Input` component — the TODO comment in the code acknowledges this ("Input is not playing nicely as a text area"). Leaves this one field outside the component library's theming and validation wiring                                                             | ⚠️       |
| 2   | `useFormContext()` called unconditionally — crashes if `NoteBlock` is rendered outside a `FormProvider`. Same library-wide risk as other form components                                                                                                                                                            | ⚠️       |
| 3   | `SavedNotesWrapper` uses `theme.palette.grey[200]` (`#EEEEEE`) for the note bubble background — should be `--light-gray` (`#F9F9F9`) or `--divider` (`#E3E3E3`). Token already tracked for `InvoiceLineItems`; updated that entry                                                                                   | ⚠️       |
| 4   | Check icon to confirm save uses `color: 'green'` — hardcoded CSS keyword, not a design system token. Should be `--success` (`#0DB38C`)                                                                                                                                                                              | ⚠️       |
| 5   | `onClose` restores `initialNotes` from local state, but `initialNotes` is set in a `useEffect` that runs whenever the `notes` prop changes — if `notes` updates while the textarea is open, `initialNotes` will silently update and the cancel action will not restore the pre-edit value. Edge case but a real bug | ⚠️       |
| 6   | `padding: 5px` on `SavedNotesWrapper` is not a spacing token                                                                                                                                                                                                                                                        | ℹ️       |
| 7   | `key={index}` on mapped note lines — acceptable here since the list is display-only and never reordered                                                                                                                                                                                                             | ℹ️       |

**Token findings:** `theme.palette.grey[200]` (note bubble background) — updated existing entry in `undocumented-tokens.md`. `color: 'green'` (check icon) — hardcoded CSS keyword, should be `--success`.

**Design system verdict:** Worth adding as a documented pattern — inline note editing inside a record panel is a reusable interaction. The three-state model (empty/editing/saved) and the note bubble display style are the spec-worthy parts. Hold off on adding until the `TextField` → `Input` swap is resolved so the documented version uses the correct component.

**Files:** `src/components/NoteBlock/NoteBlock.tsx`, `NoteBlock.styles.ts`

---

---

### OptionSelectorModal (+ Item, Footer, BackHeader)

**Status:** ⚠️ Close — solid pattern, several issues to clean up

**Codebase files:** `src/components/OptionSelectorModal/OptionSelectorModal.tsx`, `OptionSelectorModal.styles.ts`, `Item/Item.tsx`, `Item/Item.styles.ts`, `Footer/Footer.tsx`, `Footer/Footer.styles.ts`, `BackHeader/BackHeader.tsx`, `BackHeader/BackHeader.styles.ts`

**Background:** A full-screen search-and-select modal/drawer used across the app for picking options from a list. Renders as a bottom sheet on mobile, a centered modal or right-side drawer on desktop depending on `forceDrawerOrModal`. Supports single and multi-select via the `Item` sub-component (which wraps `Checkbox` in either radio or multi-select mode). Has an optional sticky `Footer` with a "Done" CTA and optional info message. `BackHeader` is an alternate header with a back arrow for nested flows. Search is live-filtered client-side via `useMemo`.

| #   | Issue                                                                                                                                                                                                                                                                                   | Severity |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Search `Input` uses `InputProps={{ startAdornment }}` and `label` as a `Typography` node — this is the floating-label MUI pattern. Should be migrated to the fixed-label pattern with `ExternalLabel` above, same as the rest of the form fields                                        | ⚠️       |
| 2   | `Input` styled component has `& .MuiOutlinedInput-notchedOutline > legend { width: 130px }` — hardcoded notch width for the floating label. Dead code once the floating label is removed                                                                                                | ⚠️       |
| 3   | `Footer` disables the "Done" CTA when `isDisabled` — library-wide anti-pattern. User gets no feedback on why the button is inactive                                                                                                                                                     | ⚠️       |
| 4   | `customInput.border` and `customInput.borderFilled` used in `Item.styles.ts` for unselected/selected row borders — both undocumented, already tracked                                                                                                                                   | ⚠️       |
| 5   | `customColors.white` used in `Wrapper` and `StickyWrapper` backgrounds — almost certainly `#FFFFFF`, should use `theme.palette.common.white` or `--white`. Already tracked                                                                                                              | ⚠️       |
| 6   | `InfoOutlinedIcon` in `Footer` uses `customInput.borderFilled` as its color — semantically odd; an info icon shouldn't take its color from an input border token. Likely meant to be `--primary` or `--dark-gray`                                                                       | ⚠️       |
| 7   | `BackHeader.styles.ts` imports from `'../../../theme/theme'` (direct path) instead of `'../../../theme'` — inconsistent import pattern                                                                                                                                                  | ℹ️       |
| 8   | `SelectorsWrapper` uses `overflow-y: scroll` — should be `auto` so the scrollbar only appears when needed                                                                                                                                                                               | ℹ️       |
| 9   | `searchForm` creates its own internal `FormProvider` wrapping only the search input — necessary since `OptionSelectorModal` can be used outside any parent form context, but worth noting since it means two nested `FormProvider`s may exist if the modal is opened from within a form | ℹ️       |

**Token findings:** `customInput.border` and `customInput.borderFilled` (Item row borders) — both already in `undocumented-tokens.md`. `customColors.white` (Wrapper background) — already tracked.

**Design system verdict:** Not documented as a standalone organism — it's a Side Drawer + Search Input + Selectable List Items composed together. The behavioral rules are documented as a usage note under the Side Drawer section in `marine-design-system.md`: search auto-focuses on open; single-select closes on pick; multi-select stays open until Done (always enabled); no-results state shows inline text. Interactive demos are in the HTML under the Side Drawer section.

**Files:** `src/components/OptionSelectorModal/`

---

---

### OptionsSelectListWithButtons

**Status:** ⚠️ Close — a few issues, and overlaps with an existing pattern

**Codebase files:** `src/components/OptionsSelectListWithButtons/OptionsSelectListWithButtons.tsx`, `OptionsSelectListWithButtons.styles.ts`

**Background:** A compact 300px floating panel containing a radio or checkbox list (`OptionsSelector`) with Reset and Confirm action buttons below a divider. Used as an inline filter dropdown — not a full-screen sheet. Wraps its own `FormProvider` so it can be dropped anywhere without a parent form. Has a Figma reference in the story (Molo PO & VB UI, node `1-132349`).

| #   | Issue                                                                                                                                                                                                                                            | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | `forms.getValues()` called directly on Confirm instead of `handleSubmit` — bypasses react-hook-form's validation trigger. Same issue as `NewPasswordForm`                                                                                        | ⚠️       |
| 2   | Stray closing braces `}` inside styled-component template literals on `StyledReset`, `StyledRow`, and `StyledConfirm` — syntax bug, likely harmless in practice but should be cleaned up                                                         | ⚠️       |
| 3   | `box-shadow: 0 2px 6px 2px rgba(0,0,0,0.1)` — close to but not the same as `--card-shadow`. Should use the token                                                                                                                                 | ⚠️       |
| 4   | `width: 300px` hardcoded — not flexible for different contexts                                                                                                                                                                                   | ⚠️       |
| 5   | `StyledReset` uses `variant='text'` on the codebase `Button` component — correct pattern, but the label is "Reset" while the design system text button convention is typically a primary-colored action. Confirm this reads correctly in context | ℹ️       |

**Token findings:** `box-shadow` is ad hoc — should be `--card-shadow`.

**Design system verdict:** This is a distinct pattern from the full-screen search-and-pick drawer — it's a compact inline filter dropdown. Worth folding into the existing Filter Button / Filter Option Chip section as a "filter dropdown panel" variant rather than a standalone organism. The key spec elements: 300px wide, `--card-shadow`, divider separating list from actions, Reset (text button, left) + Confirm (primary, flex-grow, right).

**Files:** `src/components/OptionsSelectListWithButtons/OptionsSelectListWithButtons.tsx`, `OptionsSelectListWithButtons.styles.ts`

---

---

### OptionsSelector (+ MultipleSelector)

**Status:** ⚠️ Close — a few issues, but a solid internal building block

**Codebase files:** `src/components/OptionsSelector/OptionsSelector.tsx`, `MultipleSelector/MultipleSelector.tsx`

**Background:** The list component that lives inside `OptionSelectorModal` and `OptionsSelectListWithButtons`. Single-select mode uses `RadioGroup` + `RadioButton`; multi-select delegates to `MultipleSelector` which uses `useFieldArray` for checkbox state. Supports an optional right-side value per row (price, quantity, etc.), an optional section title, and cross-field validation triggering. Both components call `useFormContext()` unconditionally — crash risk outside `FormProvider`.

| #   | Issue                                                                                                                                                                                                                                                                                | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | `useFormContext()` called unconditionally in both `OptionsSelector` and `MultipleSelector` — crashes if rendered outside a `FormProvider`                                                                                                                                            | ⚠️       |
| 2   | `StyledTitle` uses `customText.secondary` for color and uppercases the label — this is the label/caps style (`12px / 600 / uppercase / 0.5px tracking`) but font-size isn't set here, relying on `variant='subtitle1'` from MUI. Should use the design system label style explicitly | ⚠️       |
| 3   | `StyledList` uses `overflow: scroll` — should be `overflow-y: auto` so the scrollbar only appears when needed                                                                                                                                                                        | ℹ️       |
| 4   | `StyledRightValueContainer` color uses `customText.primary` vs `customText.secondary` based on selection state — correct intent, but these are descriptive codebase tokens, not semantic design system tokens. Should be `--black` / `--dark-gray`                                   | ⚠️       |
| 5   | `MultipleSelector` hover uses `customColors.barelyBlue` (`#EAF8FF`) — correct value, maps to `--primary-tint`. No token issue, but should eventually use the semantic token                                                                                                          | ℹ️       |
| 6   | `withDivider` renders a vertical `Divider` between radio options on desktop — this is a layout variant with no documented spec. Confirm where this is used and whether it's still needed                                                                                             | ⚠️       |
| 7   | `key={`${i.toString()}-${option.id}`}` — uses array index in the key, which is fragile if the list is reordered. `option.value` would be a more stable key                                                                                                                           | ℹ️       |

**Token findings:** No new undocumented tokens. `customText.primary/secondary` and `customColors.barelyBlue` are known mapped values.

**Design system verdict:** No standalone design system entry needed — this is an internal building block used by `OptionSelectorModal` and `OptionsSelectListWithButtons`. Its visual output is fully covered by the Selectable List Item and Filter Dropdown Panel specs.

**Files:** `src/components/OptionsSelector/OptionsSelector.tsx`, `OptionsSelector/MultipleSelector/MultipleSelector.tsx`

---

---

### PaymentMethodSummary

**Status:** ✅ Keep — clean, purpose-built display component

**Codebase files:** `src/components/PaymentMethodSummary/PaymentMethodSummary.tsx`, `PaymentMethodSummary.styles.ts`

**Background:** A read-only display row showing a payment method — card/bank logo icon, four bullet dots (masking the card number), and the last 4 digits. Logo is resolved via `getPaymentMethodLogo()` which selects the correct SVG based on `cardOrBankLogo` string and `isCard` flag. No interaction, no form wiring. Figma reference in the Customer Portal UI file.

| #   | Issue                                                                                                                                                                                                                                                                                       | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | The four bullet dots (`&#8226;`) are four separate `<span>` elements with no spacing between them — the visual gap relies on whatever spacing the browser gives inline elements. Should use a single element with `letter-spacing` or a proper masked display string for reliable rendering | ℹ️       |
| 2   | `gap: 8px` is a raw value — low priority, spacing token migration                                                                                                                                                                                                                           | ℹ️       |

**Token findings:** None.

**Design system verdict:** Already partially documented as part of the Payment Card Form organism (the card row in saved-card state). No standalone entry needed — it's a display sub-component. Worth adding a note to the Payment Card Form spec that this component handles the saved-card summary row.

**Files:** `src/components/PaymentMethodSummary/PaymentMethodSummary.tsx`, `PaymentMethodSummary.styles.ts`

---

---

### PaymentMethodSummaryBlock

**Status:** ⚠️ Close — one silent bug, a few token issues

**Codebase files:** `src/components/PaymentMethodSummaryBlock/PaymentMethodSummaryBlock.tsx`, `PaymentMethodSummaryBlock.styles.ts`

**Background:** A selectable payment method row used in the Customer Portal payment flow. Composes `PaymentMethodSummary` (logo + masked digits + last 4) with a radio `Checkbox`, optional expiry or bank name, an optional `LocationLabel` for info text, a delete icon, and a `SurchargeBlock` warning that appears when the selected card has a surcharge. Has a bordered and a `borderless` variant. `isPaying` controls whether the radio selector is shown.

| #   | Issue                                                                                                                                                                                                                                                                                                                                                   | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `StyledText` in the styles file has CSS properties written as quoted JSX strings (`backgroundcolor: '#0DB38C1A'`, `borderradius: '100px'`) — these are not valid CSS-in-JS and have no effect. The success pill styling is silently broken. `StyledText` appears unused in the TSX, so this may be dead code — but it should either be fixed or deleted | ❌       |
| 2   | `theme.palette.grey[300]` used inline for the divider between card summary and expiry — should be `--divider` (`#E3E3E3`). Added to `undocumented-tokens.md`                                                                                                                                                                                            | ⚠️       |
| 3   | `customColors.lightRed` on delete icon — already tracked. Updated entry                                                                                                                                                                                                                                                                                 | ⚠️       |
| 4   | `border-radius: 16px` on the block container — larger than the standard card `8px`. Intentional for Customer Portal UI, but worth flagging as a divergence from the operator UI card style                                                                                                                                                              | ⚠️       |
| 5   | `StyledLocationLabel` is an empty styled wrapper with no styles added — `LocationLabel` can be used directly at the callsite                                                                                                                                                                                                                            | ℹ️       |
| 6   | `infoSxProps` is typed as `string` but passed to `LocationLabel`'s `customColor` prop — if `customColor` expects a color string this is fine, but the prop name `infoSxProps` implies it might have been intended for `sx`                                                                                                                              | ℹ️       |

**Token findings:** `theme.palette.grey[300]` — added to `undocumented-tokens.md`. `customColors.lightRed` — updated existing entry.

**Design system verdict:** Customer Portal UI organism — outside the scope of the Molo operator design system. No design system entry needed. The `StyledText` bug should be fixed or the dead code removed before the next release.

**Files:** `src/components/PaymentMethodSummaryBlock/PaymentMethodSummaryBlock.tsx`, `PaymentMethodSummaryBlock.styles.ts`

---

### PdfViewer

**Status:** ✅ Match — utility component, works as-is

**Codebase files:** `src/components/PdfViewer/PdfViewer.tsx`, `PdfViewer.styles.ts`

**Background:** Wraps `react-pdf`'s `Document` + `Page` to render a multi-page PDF from a URL. Measures its container width on mount and on resize (throttled to 1s) and passes that width to each `Page` so the PDF fills the container. Exposes `onLoadSuccess` / `onLoadError` callbacks and an `sx` passthrough for layout control.

| #   | Issue                                                                                                                                                                                                                                                                                                                                                                              | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | The `resize` event listener adds and removes a `throttle(setPdfSize, 1000)` call — `throttle` creates a new function reference each time, so `removeEventListener` never matches the listener that was added. The cleanup is a no-op; the listener leaks on unmount. Fix: assign the throttled function to a `ref` or `useMemo` and use the same reference for both add and remove | ❌       |
| 2   | `border-radius: 16px` is declared twice in `StyledDocument` (duplicate property) — no functional issue, just noise                                                                                                                                                                                                                                                                 | ℹ️       |
| 3   | `customColors.gray` used for the document border — maps to `--divider` (`#E3E3E3`), already tracked                                                                                                                                                                                                                                                                                | ⚠️       |
| 4   | `padding: 16px` hardcoded — should use `--space-200` once token migration is in scope                                                                                                                                                                                                                                                                                              | ℹ️       |
| 5   | `pdfjs.GlobalWorkerOptions.workerSrc` points to a CDN (`unpkg.com`) with a hardcoded version (`3.11.174`). Fine for now, but if the `react-pdf` version bumps the worker version must be updated manually or the PDF will fail to load                                                                                                                                             | ⚠️       |

**Token findings:** `customColors.gray` already tracked in `undocumented-tokens.md` (maps to `--divider`).

**Design system verdict:** Infrastructure/utility — not a UI pattern. No design system entry needed.

---

### PendingChanges + PendingActionAlert

**Status:** ❌ Gap — `PendingActionAlert` reimplements a pattern that belongs to the inline banner component, which is in the design system but not yet built in the codebase

**Codebase files:** `src/components/PendingChanges/PendingChanges.tsx`, `PendingChanges.styles.ts`

**Background:** A vessel change-approval panel used in the Customer Portal. Shows a table of pending field edits (field / new value / prior value / submitted date / row actions), plus an optional linked vessels section and creation/deletion alert banners above the table. Approve/Reject actions dispatch to a callback with an `EStatus` enum and a list of `groupId` values. `PendingActionAlert` is a co-located sub-component for the creation/deletion banners.

| #   | Issue                                                                                                                                                                                                                                                                                                                                                    | Severity |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `#FBF4CD` hardcoded in two places (`VesselStatusText` badge background, `AlertContainer` banner background) — this is a warning-tint yellow with no semantic token. Needs a `--warning-tint` token or equivalent                                                                                                                                         | ❌       |
| 2   | `theme.palette.action.hover` used as the table row bottom border color — MUI's `action.hover` is `~rgba(0,0,0,0.04)`, nearly transparent. The row dividers are essentially invisible. Should be `--divider` (`#E3E3E3`). Added to `undocumented-tokens.md`                                                                                               | ❌       |
| 3   | `theme.palette.black` used for `VesselStatusText` text and `AlertMessage` text — `black` is not defined in `palette.ts` at all. Likely a TypeScript module augmentation elsewhere or silently `undefined` at runtime, making the text invisible. Replace with `customText.primary` (`#232323`).                                                          | ❌       |
| 4   | `theme.palette.grey[200]` used for loader overlay background and linked vessel divider border — already tracked, updated entry in `undocumented-tokens.md`                                                                                                                                                                                               | ⚠️       |
| 5   | `theme.palette.grey[500]` used for the linked vessels section header label — already tracked, updated entry                                                                                                                                                                                                                                              | ⚠️       |
| 6   | `border-radius: 15px` throughout `TableContainer` — inconsistent with the standard `8px` card radius. Intentional customer portal style or drift?                                                                                                                                                                                                        | ⚠️       |
| 7   | `TableContainer` overrides `Table` internals with deeply nested CSS class selectors (`.data-table thead th`, `.data-table tbody td`, etc.) — tightly coupled to `Table`'s internal markup. Any rename of internal classes in `Table` silently breaks the layout                                                                                          | ⚠️       |
| 8   | `GrayTextButton` uses a native `<button>` styled from scratch instead of composing the existing `Button` component — duplicates text-button behavior already in the system                                                                                                                                                                               | ℹ️       |
| 9   | `eslint-disable react/no-unstable-nested-components` on the actions cell renderer — the component is defined inline in `useMemo` which is acceptable, but the eslint disable masks the real concern: if `onAction` reference changes on every render the columns will still re-render. `useCallback` on the parent's `onAction` would be the correct fix | ℹ️       |
| 10  | `eslint-disable react-hooks/exhaustive-deps` on the `columns` `useMemo` with comment "prevent unnecessary column re-renders when translation or action functions change references" — suppressing a legitimate warning. If `t` or `onAction` change, columns should update. `useCallback` upstream is the correct fix, not suppressing the dep           | ℹ️       |

**Token findings:** `#FBF4CD` (no semantic token — needs `--warning-tint`), `theme.palette.black` (not defined in palette — likely silently `undefined`, text may be invisible), `theme.palette.action.hover` (nearly-transparent border — likely bug) — all three in `undocumented-tokens.md`. `grey[200]` and `grey[500]` entries updated with new usages.

**Design system verdict:** Customer Portal / vessel management domain component — not a general-purpose Molo operator pattern. No design system entry needed. Issues 1 and 2 are functional bugs (invisible row borders, hardcoded yellow with no token) and should be fixed.

**Additional finding:** `PendingActionAlert` reimplements a pattern that belongs to the inline banner component — which is documented in the design system but not yet built in the codebase. Once the inline banner is implemented, `PendingActionAlert` should be replaced with it and deleted. This makes the inline banner a build priority for the engineering handoff.

---

### PhoneInput

**Status:** ⚠️ Close — floating label, token issues, and one odd token misuse

**Codebase files:** `src/components/PhoneInput/PhoneInput.tsx`, `PhoneInput.styles.ts`

**Background:** A phone number input with an inline country picker. Uses `react-international-phone` for flag rendering, dial code parsing, and phone value formatting. Integrates with react-hook-form via `useController` + `useFormContext`. A `$showDefaultStyles` transient prop switches the country picker divider and input border between an "empty" style (`customInput.border`) and a "filled" style (`palette.draft.main`) depending on whether the value equals just the country prefix.

| #   | Issue                                                                                                                                                                                                                                                                                                       | Severity |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Uses MUI floating label (`InputLabelProps={{ shrink: !!field.value }}`) — this is the old pattern. Should be migrated to `ExternalLabel` + `Input` with a fixed label above, consistent with the rest of the post-migration system                                                                          | ❌       |
| 2   | `useFormContext()` called unconditionally — crashes if rendered outside a `FormProvider`. Same library-wide anti-pattern seen elsewhere                                                                                                                                                                     | ❌       |
| 3   | `palette.draft.main` used for the "filled" border color on the country picker divider and hover state — confirmed `#6D787B`, nearly identical to `--dark-gray`. A "draft" palette color being used as a "filled input" state indicator is still semantically wrong. Replace with `--dark-gray` (`#687277`). | ⚠️       |
| 4   | `customInput.border` used for the "empty/default" border state — value unknown, already tracked. Updated entry                                                                                                                                                                                              | ⚠️       |
| 5   | `...restProps` is spread twice — once before `value`/`onChange`/`type`/`error`/`inputRef`/`helperText`/`InputLabelProps`/`InputProps`, and again at the very end. The second spread will silently override all of those controlled props if the caller passes any matching key                              | ❌       |
| 6   | `InputLabelProps={{ shrink: !!field.value }}` — uses `field.value` for shrink but the actual displayed value is `inputValue` (formatted by `react-international-phone`). If `field.value` is empty but `inputValue` has a dial code prefix, the label will overlap the input text                           | ⚠️       |
| 7   | `fieldset: { display: block; }` inside `&.Mui-focused:has(...)` in `Select` styles — the colon after `fieldset` is CSS-in-JS object syntax, not a valid CSS property. This rule does nothing. Likely intended to be a nested selector (`fieldset { display: block; }`) but is silently broken               | ⚠️       |

**Token findings:** `palette.draft.main` and `customInput.border` — existing entries in `undocumented-tokens.md` updated with PhoneInput usages.

**Design system verdict:** General-purpose form input — belongs in the system. Once the floating label migration is applied and the `palette.draft.main` misuse is resolved, this is a straightforward atom. No new design system entry needed beyond the existing Input / ExternalLabel pattern.

---

### PriceModal + usePriceSliderFilter

**Status:** ⚠️ Close — part of the Quick Filter system; a few minor issues

**Codebase files:** `src/components/PriceModal/PriceModal.tsx`, `PriceModal.styles.ts`, `usePriceSliderFilter.ts`

**Background:** A quick filter popper for filtering by price. Built on `QuickFiltersBaseModal` (already audited as part of the Quick Filter system). Offers two modes toggled by a `Toggle` component: a slider range (via `SliderRange`) and a direct numeric text input. Maintains a local `FormProvider` scoped to this modal, syncs back to the parent form on confirm. `usePriceSliderFilter` is a co-located hook that computes the human-readable range label and minimum percentage for the slider.

| #   | Issue                                                                                                                                                                                            | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | `usePriceSliderFilter.ts` is pasted twice in the submitted code — exact duplicate. Likely a copy-paste error in the audit submission; only one file exists in the codebase                       | ℹ️       |
| 2   | `useFormContext()` called unconditionally in `PriceModal` — crashes if rendered outside a `FormProvider`. Same library-wide anti-pattern                                                         | ❌       |
| 3   | `theme.palette.primary.main` used inline via `sx` for the clear icon button color — should use `--primary` semantic token                                                                        | ⚠️       |
| 4   | `PriceInput` uses a MUI `TextField` directly (from styles) with floating label machinery — should follow the fixed-label migration pattern if this input ever shows a label                      | ⚠️       |
| 5   | `usePriceSliderFilter` calls `useWatch({ name })` without passing `control` — relies on implicit form context. Works only inside a `FormProvider`, with no safety net if called outside          | ⚠️       |
| 6   | `handleChangeInputValue` calls `setValue(name, e.target.value)` without `shouldDirty: true` — `isDirty` check that gates the confirm button may not fire correctly for direct text input changes | ⚠️       |

**Token findings:** `theme.palette.primary.main` inline — already maps to `--primary`, no new undocumented token.

**Design system verdict:** Part of the Quick Filter system — already covered under that audit entry. No standalone design system entry needed. Issue 6 (dirty flag not set on text input) is a functional bug that could leave the confirm button disabled after typing a value.

---

### ProgressStepper

**Status:** ⚠️ Close — token issues; dot variant not reflected in the design system

**Codebase files:** `src/components/ProgressStepper/ProgressStepper.tsx`, `ProgressStepper.styles.ts`

**Background:** A horizontal progress stepper for multi-step flows. Uses MUI `Stepper` with `alternativeLabel` and a custom `StepConnector`. Each step renders a small dot (`12px` circle) rather than a numbered bubble. Labels sit below each dot. Three states per dot: upcoming (gray), active (primary), completed (success green). Story shows 4-step flows with labels like "Requested / Started / On the Water / Done" — suggests use in booking or service status flows.

| #   | Issue                                                                                                                                                                                                                                  | Severity |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `theme.palette.success.status` used for completed dot, connector, and label color — `status` is not a standard MUI palette key on the `success` object. Value unknown. Added to `undocumented-tokens.md`                               | ⚠️       |
| 2   | `theme.palette.customText.secondary` used for inactive step labels — value is `#646D72`, documented in CLAUDE.md as close-but-not-identical to `--dark-gray` (`#687277`). Should use `--dark-gray`                                     | ⚠️       |
| 3   | `theme.palette.customColors.gray` used for inactive dot/connector — maps to `--divider` (`#E3E3E3`), already tracked                                                                                                                   | ⚠️       |
| 4   | Step label font size is `11px` — smaller than the design system's `12px` small text token. Minor but inconsistent                                                                                                                      | ℹ️       |
| 5   | The design system Step Indicator uses numbered bubbles (`22px` circles with step numbers). This component uses unlabeled `12px` dots. These are two visually distinct patterns — the dot variant isn't documented in the design system | ⚠️       |

**Token findings:** `theme.palette.success.status` — new entry added to `undocumented-tokens.md`. `customText.secondary` — documented in CLAUDE.md (`#646D72`).

**Design system verdict:** The dot-style stepper is a distinct variant from the existing numbered Step Indicator. Worth adding a subsection to the Step Indicator entry documenting the dot variant — same semantic states (upcoming/active/completed), different visual treatment. No new top-level section needed.

---

### QuantityCounter

**Status:** ⚠️ Close — richer than the design system spec; a few token and behavior issues

**Codebase files:** `src/components/QuantityCounter/QuantityCounter.tsx`, `QuantityCounter.styles.ts`

**Background:** Pill-shaped +/− quantity control. More capable than the design system Quantity Stepper — supports min/max limits, an optional editable numeric input (vs. display-only), decimal values, a trash icon that replaces the `−` button when quantity is 1 and the item isn't mandatory, and a `sizeSmall` variant. Used for accessories, POS line items, guest counts.

| #   | Issue                                                                                                                                                                                                                                                                                                 | Severity |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `theme.palette.customText.primary` used for the border and subtract icon color — maps to `--black` (`#232323`), already documented in CLAUDE.md. Should use semantic token                                                                                                                            | ⚠️       |
| 2   | `eslint-disable react-hooks/exhaustive-deps` with `// TODO - Take a look at this` on `handleSubtract` — `hideTrash` is missing from the dep array. If `hideTrash` changes at runtime the callback won't update. Should be fixed, not suppressed                                                       | ⚠️       |
| 3   | `shouldShowCounter` logic is complex and partially redundant — `limits?.min === undefined` already covers `!limits` when `limits` is defined without `min`. Minor readability issue, not a bug                                                                                                        | ℹ️       |
| 4   | When `quantity === 0 && !allowZeroQuantity`, only the `+` button is shown (counter is hidden). This is the "zero state" — but the `+` button still has the full pill border from `StyledWrapper`, creating an odd floating pill with a single button. The design system doesn't document a zero state | ⚠️       |
| 5   | The `limits` object is passed directly as `inputProps` to `StyledInput` — MUI's `inputProps` expects HTML input attributes (`min`, `max`, `step`). If `limits` has additional properties (e.g. type-specific keys) they'll be spread onto the `<input>` element as invalid HTML attributes            | ⚠️       |

**Token findings:** `customText.primary` maps to `--black` — already documented, no new entry needed.

**Design system verdict:** The core pattern matches the Quantity Stepper. The additional capabilities (limits, trash icon, editable input, decimals) are legitimate product requirements not currently documented. Worth updating the design system Quantity Stepper entry to note these variants. No new top-level section needed.

---

### QuickFiltersBaseModal

**Status:** ✅ Match — shared shell for filter popovers, works as-is

**Codebase files:** `src/components/QuickFiltersBaseModal/QuickFiltersBaseModal.tsx`, `QuickFiltersBaseModal.styles.ts`

**Background:** The popover shell used by `PriceModal` and any other standalone filter modals that live outside the main Quick Filter system. Wraps `DrawerOrModal` — bottom sheet on mobile, a small floating panel (375–414px) on desktop. Provides a header (title + subtitle + optional reset button or custom header component), a content slot, and a footer with optional reset + confirm buttons. `disableConfirm` gates the confirm button.

| #   | Issue                                                                                                                                                                                                                                                           | Severity |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `customText.primary` and `customText.secondary` used for title/subtitle colors — already documented in CLAUDE.md. Should use `--black` and `--dark-gray` semantic tokens                                                                                        | ⚠️       |
| 2   | Reset button is rendered twice — once in the header (hidden when `headerComponent` is present) and once in the footer (hidden when `!showFooterReset`). The dual-render pattern is harmless but could be a single component with placement controlled by a prop | ℹ️       |
| 3   | `$hide` transient prop used to `display: none` elements rather than conditional rendering — elements are always in the DOM. Fine for simple cases, but hides intent                                                                                             | ℹ️       |

**Token findings:** `customText.primary` / `customText.secondary` — already documented, no new entries.

**Design system verdict:** Infrastructure shell for filter popovers — already covered under the Quick Filter System audit entry. No standalone design system entry needed.

---

### RadioButton

**Status:** ✅ Match — thin MUI wrapper, works as-is

**Codebase files:** `src/components/RadioButton/RadioButton.tsx`

**Background:** Wraps MUI `Radio` + `FormControlLabel`. The only added behavior is `boldLabelOnCheck` — when true, the label switches to `font-weight: 500` when selected, read via `useRadioGroup()`. Must be rendered inside a MUI `RadioGroup` for `useRadioGroup()` to return a value; outside one it silently fails (no crash, but `boldLabelOnCheck` never fires).

| #   | Issue                                                                                                                                                                                                                                        | Severity |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Uses MUI's default radio appearance — the design system documents a custom CSS-only radio circle. Visually these differ: MUI renders its own ripple, sizing, and color system. Token alignment depends on the MUI theme override for `Radio` | ⚠️       |
| 2   | `handleClick` fires on click, not on change — if a radio is already selected and clicked again, the handler fires but the value doesn't change. Should use `onChange` on the `Radio` or `FormControlLabel`                                   | ℹ️       |
| 3   | `value` is passed to both `FormControlLabel` and the inner `Radio` — MUI only needs it on `FormControlLabel` when inside a `RadioGroup`; the inner `Radio` value is redundant                                                                | ℹ️       |

**Token findings:** None — relies entirely on MUI theme for color.

**Design system verdict:** Matches the Radio Button pattern. No design system update needed — the existing entry accurately describes the visual spec. The MUI implementation details (theme overrides for the circle appearance) are an engineering concern.

---

### RadioCard

**Status:** ❌ Gap — distinct pattern not in the design system; needs a new entry

**Codebase files:** `src/components/RadioCard/RadioCard.tsx`, `RadioCard.styles.ts`

**Background:** A card-shaped radio option with an icon, title, and description. Used for task type selection (Launch / Retrieval). Three states: unselected, selected (`--primary` border + `--primary-tint` background, filled icon wrapper), disabled (gray border, `--light-gray` background, 60% opacity). Keyboard accessible — responds to Space/Enter, has `role="radio"` and `aria-checked`. Must be composed in a group by the caller; the component has no internal group awareness.

| #   | Issue                                                                                                                                                        | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | `customColors.smoothGray` for the icon wrapper background (unselected) — unknown value, added to `undocumented-tokens.md`                                    | ⚠️       |
| 2   | `theme.palette.primary.dark` for border on hover (unselected) — confirmed `#397595`, identical to `--primary-hover`. Replace with `--primary-hover`.         | ✅       |
| 3   | `customColors.lightGray`, `customColors.barelyBlue`, `customColors.white`, `customText.primary`, `customText.secondary` — all already tracked                | ⚠️       |
| 4   | `border-radius: 12px` — between the standard `8px` card radius and `16px` Customer Portal radius. Intentional? Worth confirming in design                    | ⚠️       |
| 5   | `role="radio"` without a parent `role="radiogroup"` — technically invalid ARIA. The caller is responsible for wrapping in a group, but nothing enforces this | ℹ️       |
| 6   | `font-size: 13px` on `Description` — not a documented type scale token (design system uses `12px` small or `14px` body)                                      | ℹ️       |

**Token findings:** `customColors.smoothGray` and `theme.palette.primary.dark` — new entries added to `undocumented-tokens.md`.

**Design system token mapping (used in DS entry):**
| Codebase token | DS token chosen | Reasoning |
|---|---|---|
| `customColors.smoothGray` (icon wrapper bg, unselected) | `--light-gray` (`#F9F9F9`) | Neutral background for unselected icon; closest documented equivalent |
| `theme.palette.primary.dark` (hover border) | `--primary-hover` (`#397595`) | Confirmed `#397595` — identical to `--primary-hover` |
| `customColors.barelyBlue` (selected card bg) | `--primary-tint` (`#EAF8FF`) | Direct semantic equivalent |
| `customColors.gray` (unselected border) | `--divider` (`#E3E3E3`) | Direct semantic equivalent |
| `customColors.lightGray` (disabled bg) | `--light-gray` (`#F9F9F9`) | Direct semantic equivalent |
| `customText.primary` (title) | `--black` (`#232323`) | Direct semantic equivalent |
| `customText.secondary` (description) | `--dark-gray` (`#687277`) | Closest documented equivalent |
| `font-size: 13px` (description) | `12px` small | Snapped to nearest DS type scale token |

**Design system verdict:** Genuine new pattern — added as **Radio Card** atom in both `.md` and `.html` files, after Radio Button.

---

### ReadOnlyComponent

**Status:** ⚠️ Close — display utility, no design system entry needed; a few structural issues

**Codebase files:** `src/components/ReadOnlyComponent/ReadOnlyComponent.tsx`, `ReadOnlyComponent.styles.ts`

**Background:** A read-only display row for record fields. Not a form input — renders a parsed, formatted value alongside an optional label and/or icon. Used in accordion/record views to show field values inline. Handles multiple input types via a parser map: strings are passed through, dates are formatted via `intlFormat`, checkboxes are joined with commas, singlecheck shows a check/close icon, phone is passed through, password shows bullets. Supports a `showInColumn` mode (full-width stacked) vs. inline (items separated by `1px` vertical dividers).

| #   | Issue                                                                                                                                                                                                                                                               | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `Typography variant='h4'` used for both label and value text — `h4` is a heading variant, not body text. Should use `body1` or `body2`. Same issue as `ReadOnlyInput`                                                                                               | ⚠️       |
| 2   | `customColors.gray` for the inline divider between items — maps to `--divider` (`#E3E3E3`), already tracked                                                                                                                                                         | ⚠️       |
| 3   | `stringInputTypes` is built by calling `omit(InputType, [...])` to get the complement of the special types, then cast with `as unknown` twice — fragile type gymnastics that will silently break if new `InputType` values are added without updating the omit list | ⚠️       |
| 4   | `inputValueParser` is memoized on `intlFormat` — `intlFormat` is a function returned from a hook. If the hook doesn't stabilize the reference, the parser map rebuilds on every render                                                                              | ℹ️       |
| 5   | `showLabel` is `label && !icon` — if both `label` and `icon` are provided, the label is silently suppressed with no warning                                                                                                                                         | ℹ️       |

**Token findings:** `customColors.gray` — already tracked, maps to `--divider`.

**Design system verdict:** No design system entry needed.

**Additional finding:** `ReadOnlyComponent` exists to serve `AccordionForm`'s read-only display state. `AccordionForm` is already flagged as deprecated — do not extend, migrate away from. Once `AccordionForm` is fully migrated to the `Block` + page-level edit pattern, `ReadOnlyComponent` should be deleted along with it. Do not use in new work.

---

### RichTextEditor

**Status:** ✅ Match — third-party wrapper, well-implemented

**Codebase files:** `src/components/RichTextEditor/RichTextEditor.tsx`, `BundledEditor.tsx`, `mergeTagUtils.ts`, `constants.ts`, `types.ts`, `RichTextEditor.styles.ts`

**Background:** A WYSIWYG rich text editor wrapping TinyMCE (self-hosted, bundled — no CDN dependency). Supports a configurable toolbar, merge tag insertion via a nested dropdown menu button (reuses the `NestedDropdownItem` type from `NestedDropdown`), and arbitrary custom toolbar buttons. TinyMCE is lazy-loaded via `Suspense` to keep the initial bundle small. Desktop and mobile toolbars are separate configs. The only style override is `border-radius: 8px` on the TinyMCE container and `flex-wrap: wrap` on toolbar groups.

| #   | Issue                                                                                                                                                                                                                                                                                                                              | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `key={allButtonNames}` on `BundledEditor` — forces a full remount of TinyMCE whenever the toolbar button names change. This is intentional (TinyMCE doesn't support dynamic toolbar registration after init), but it means any prop change that touches `allButtonNames` destroys and recreates the editor, losing unsaved content | ⚠️       |
| 2   | `handleEditorChange` is a `useCallback` wrapping a single `onChange(content)` call — the wrapper adds no value; `onChange` can be passed directly                                                                                                                                                                                  | ℹ️       |
| 3   | `CONTENT_STYLE` uses `Helvetica, Arial` — should use `Maven Pro` to match the design system font. Inline editor content will render in a different typeface from the rest of the UI                                                                                                                                                | ⚠️       |
| 4   | `BundledEditor.tsx` passes `licenseKey='gpl'` — correct for self-hosted open-source use, but worth confirming this matches the actual license in use                                                                                                                                                                               | ℹ️       |

**Token findings:** None — TinyMCE controls its own styling; no design system tokens are applicable.

**Design system verdict:** Infrastructure/utility — not a UI pattern to document. No design system entry needed. Issue 3 (`CONTENT_STYLE` font) is worth fixing so inline editor content matches the product's typeface.

---

### SearchNotFound

**Status:** ❌ Gap — duplicate of `NoItems`; should be replaced and deleted

**Codebase files:** `src/components/SearchNotFound/SearchNotFound.tsx`

**Background:** An empty state shown when a search returns no results. Renders a composite icon (a large `SearchIcon` with a smaller `CancelIcon` overlaid bottom-left), a bold "No results found" heading, and an optional support message. Conditionally renders based on a `show` prop.

| #   | Issue                                                                                                                                                                                                                          | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | Duplicates `NoItems` — same empty state pattern, implemented a second time. `NoItems` already handles the icon + label + optional CTA pattern. `SearchNotFound` should be replaced with `NoItems` at its callsites and deleted | ❌       |
| 2   | All styles are inline `sx` props — no styled-components, no design system tokens referenced by name                                                                                                                            | ⚠️       |
| 3   | `customColors.lightGray` (background + cancel icon backdrop) and `customInput.border` (icon colors) — already tracked in `undocumented-tokens.md`                                                                              | ⚠️       |
| 4   | The composite search+cancel icon is a custom layout (absolute positioning, layered icons) — if this visual is worth keeping, it should be the icon passed to `NoItems`, not a separate component                               | ℹ️       |
| 5   | `border-radius: 12px` on container — the `NoItems` empty state uses `--light-gray` background without a card border-radius. Minor inconsistency                                                                                | ℹ️       |
| 6   | Font sizes hardcoded (`18px`, `16px`) — should use design system type scale                                                                                                                                                    | ⚠️       |

**Token findings:** `customColors.lightGray` and `customInput.border` — already tracked, no new entries.

**Design system verdict:** No new entry needed. The `NoItems` empty state already covers this. `SearchNotFound` should be replaced with `NoItems` (passing the search+cancel composite as the `icon` prop if the visual is desired) and deleted.

---

### Row

**Status:** ❌ Gap — delete; no value over a plain `Box`

**Codebase files:** `src/components/Row/Row.tsx`, `Row.styles.ts`

**Background:** A `Box` with `display: flex`. No additional props, no defaulted values, no variants.

This component adds no abstraction over `<Box sx={{ display: 'flex' }}>` or a native `<div style={{ display: 'flex' }}>`. Any callsite using `Row` can replace it inline. Should be deleted.

**Design system verdict:** Not a design pattern — no entry needed.

---

### SelectItem

**Status:** ⚠️ Close — domain-specific card, a few token and type scale issues

**Codebase files:** `src/components/SelectItem/SelectItem.tsx`, `SelectItem.styles.ts`

**Background:** A card row for selecting a purchasable item — shows name, code, and expected price, with a text "+ Add" button. Built on `Block` with a two-column grid layout (content left, button right). The item shape is hardcoded inline (`code`, `expectedPrice`, `id`, `name`) rather than imported from a shared type.

| #   | Issue                                                                                                                                                                         | Severity |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `palette.draft.main` used for the item code color — confirmed `#6D787B`, nearly identical to `--dark-gray` (`#687277`). Replace with `--dark-gray`.                           | ⚠️       |
| 2   | `font-size: 18px` on `NameWrapper` — not a design system type scale token (closest is the `18px / 600` card heading). Hardcoded inline rather than using a typography variant | ⚠️       |
| 3   | Price is formatted as a template literal (`$${item.expectedPrice}`) — no currency formatting, no locale awareness. Will break for non-USD or decimal values                   | ⚠️       |
| 4   | Item type is defined inline as an anonymous object shape rather than imported from a shared domain type — if the item schema changes, this won't get caught at compile time   | ℹ️       |

**Token findings:** `palette.draft.main` — existing entry updated with new callsite.

**Design system verdict:** POS / inventory domain component — not a general-purpose Molo operator pattern. No design system entry needed.

**Relationship to `ItemBox`:** `SelectItem` and `ItemBox` are two halves of the same pick-from-list flow — `SelectItem` is the browse/add state (name + code + price + "+ Add" button), `ItemBox` is the selected/added state (same fields + quantity counter + edit action). They're not exact duplicates but should be considered together if this flow is ever refactored. Both share the same item shape and the same `palette.draft.main` misuse for code text color.

---

### SendLinkForm

**Status:** ⚠️ Close — auth flow form, same anti-patterns as other form components

**Codebase files:** `src/components/SendLinkForm/SendLinkForm.tsx`, `SendLink.styles.ts`

**Background:** A single-field form for sending a password reset or verification link. Used in the forgot-password and similar auth flows. Wraps `FormBox` with a `userName` input, an optional description (desktop only), and an optional "back to login" link in the footer. Figma source points to the Customer Portal UI.

| #   | Issue                                                                                                                                                                                                            | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `form.getValues().userName` passed to `onSubmit` via a plain click handler — bypasses `handleSubmit`, skipping validation and the `isSubmitting` state. Same library-wide anti-pattern                           | ❌       |
| 2   | Primary action disabled while `!isDirty \|\| !isValid` — same library-wide anti-pattern of blocking the CTA on invalid state                                                                                     | ❌       |
| 3   | Description hidden on mobile (`isDesktop && descriptionKey`) — no mobile fallback. If the description is meaningful enough to show on desktop, it should show on mobile too, or be omitted entirely              | ⚠️       |
| 4   | `margin-top: -10px` on `StyledLinkWrapper` — negative margin to visually tighten the back link below the button. Fragile; depends on `FormBox`'s internal bottom padding. Should use gap/spacing from the parent | ⚠️       |
| 5   | Link `visited` color hardcoded to `theme.palette.primary.main` — visited state should be the same as default for nav links; distinguishing visited state is not the design system convention                     | ℹ️       |

**Token findings:** `theme.palette.primary.main` via theme — already maps to `--primary`, no new entry.

**Design system verdict:** Auth flow screen — not a general-purpose pattern. No design system entry needed.

---

### SideMenu

**Status:** ⚠️ Close — secondary navigation sidebar, several token and structural issues

**Codebase files:** `src/components/SideMenu/SideMenu.tsx`, `SideMenu.styles.ts`

**Background:** A collapsible secondary navigation sidebar — 250px wide when open, 0px when closed, animated with a 200ms transition. Contains a `DrawerOptionList` for nav items and a floating toggle button (double-arrow chevron) that slides with the panel. Used for Customer Portal account navigation (Personal Data, Account Settings, etc.). `defaultOpenState` is an uncontrolled initial value; open/close state is managed internally.

| #   | Issue                                                                                                                                                                                                                                                                                                                          | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | `border: 1px solid #e0e0e0` hardcoded on the toggle button — `#e0e0e0` is MUI `grey[300]`, already tracked as `--divider` (`#E3E3E3`). Should use the semantic token                                                                                                                                                           | ⚠️       |
| 2   | All `DrawerOptionList` styles passed inline via `sx` — width, padding, border-radius, selected state, item borders, all overriding the component's own styles with `!important`. The component is being forced into a context it wasn't designed for; ideally `DrawerOptionList` would have a `variant` prop for this use case | ⚠️       |
| 3   | `theme.palette.customColors.gray` for item dividers and `theme.palette.customColors.barelyBlue` for selected state — both already tracked, map to `--divider` and `--primary-tint` respectively                                                                                                                                | ⚠️       |
| 4   | `theme.palette.common.white` for background — should use `--white`                                                                                                                                                                                                                                                             | ⚠️       |
| 5   | Toggle button `left: 231px` when open (panel is 250px wide) — the 19px offset is a magic number to place the button partially overlapping the panel edge. Fragile if the panel width changes                                                                                                                                   | ℹ️       |
| 6   | `maxHeight: 'none !important'` and `width: 'inherit !important'` — defensive overrides against `DrawerOptionList`'s own MUI styles. Sign that this is a misuse of the component                                                                                                                                                | ⚠️       |

**Token findings:** `#e0e0e0` — already tracked as `theme.palette.grey[300]`, maps to `--divider`. No new entries.

**Design system verdict:** Customer Portal secondary navigation pattern — not part of the Molo operator design system. No design system entry needed. The structural misuse of `DrawerOptionList` (overriding its styles with `!important` via `sx`) is the main thing worth flagging to engineering — a dedicated sidebar nav component or a variant prop on `DrawerOptionList` would be cleaner.

---

### SignModal

**Status:** ⚠️ Close — specialized Customer Portal component, several issues

**Codebase files:** `src/components/SignModal/SignModal.tsx`, `SignModal.styles.ts`

**Background:** A signature capture dialog opened via NiceModal. Renders a `react-signature-canvas` drawing surface inside a dashed fieldset, with an edit/delete toggle button group and a Save button. On save, writes the signature as a base64 SVG image and a formatted date string to the parent react-hook-form via `setValue`. Supports restoring a previous signature from `signaturePoints` data. Two nested confirm modals handle "discard changes" and "delete signature" flows, both opened by string ID via `NiceModal.show`.

| #   | Issue                                                                                                                                                                                                                                                                                                           | Severity |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `useFormContext()` called unconditionally — crashes if rendered outside a `FormProvider`. Same library-wide anti-pattern                                                                                                                                                                                        | ❌       |
| 2   | `setTimeout(() => signRef?.current?.fromData([...signaturePoints]), 1)` — 1ms timeout to work around a timing issue with the canvas ref. Fragile; the correct fix is to use a `useLayoutEffect` or a ref callback that waits for the canvas to be ready                                                         | ⚠️       |
| 3   | `getTrimmedCanvas().toDataURL('image/svg')` — `image/svg` is not a valid MIME type for `toDataURL`. Should be `image/svg+xml` or `image/png`. Likely always falls back to PNG silently                                                                                                                          | ❌       |
| 4   | Save button disabled when `isEmpty(signatureData)` — `signatureData` is local state set by `onEnd`, but the canvas may already have data from the restored `signaturePoints`. A user who opens the modal with an existing signature and doesn't make changes will see a permanently disabled Save button        | ❌       |
| 5   | Both confirm modals are opened by hardcoded string IDs (`'confirm-modal'`, `'delete-confirm-modal'`) — if two `SignModal` instances are mounted simultaneously, both share the same modal IDs and will interfere                                                                                                | ⚠️       |
| 6   | `customText.secondary` used for the fieldset dashed border — already documented in CLAUDE.md (`#646D72`). Should use `--dark-gray`                                                                                                                                                                              | ⚠️       |
| 7   | `customColors.white` used for the active toggle button icon color — already tracked, should use `--white`                                                                                                                                                                                                       | ⚠️       |
| 8   | `z-index: 10000` / `10001` / `10005` on the dialog and nested modals — ad hoc stacking context. Should use a consistent z-index scale                                                                                                                                                                           | ⚠️       |
| 9   | The edit/delete toggle button group is visually a segmented control (filled left button = active mode, outlined right = action) but uses MUI `ToggleButtonGroup` — the interaction model is misleading. The left "edit" button does nothing (`onClick` is absent); only the right "delete" button has an action | ⚠️       |

**Token findings:** `customText.secondary` — documented in CLAUDE.md. `customColors.white` — already tracked. No new entries.

**Design system verdict:** Customer Portal contract/signature flow — not a general-purpose Molo operator pattern. No design system entry needed. Issues 3 and 4 are functional bugs (wrong MIME type, Save always disabled for restored signatures) that should be fixed before the next release.

---

### SignableForm

**Status:** ⚠️ Close — Customer Portal contract signing engine, several logic bugs

**Codebase files:** `src/components/SignableForm/SignableForm.tsx`, `SignableForm.styles.ts`

**Background:** Renders a tagged HTML contract document with interactive form fields injected at runtime. Input placeholders in the HTML (`class="replaceInput"`) are replaced by `html-react-parser` with actual React components (signature captures, initials, text inputs, checkboxes, date pickers, phone inputs, password fields) based on a comma-separated argument string in the node's `value` attribute. An optional acknowledgement checkbox sits below the document. Loading state shows a skeleton. Tightly coupled to `SignModal`, `InitialsInput`, and the broader Customer Portal contract flow.

| #   | Issue                                                                                                                                                                                                                                                                                                                                                            | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `useFormContext()` called unconditionally — crashes outside a `FormProvider`. Same library-wide anti-pattern                                                                                                                                                                                                                                                     | ❌       |
| 2   | `element` is memoized on `[taggedFormHtml]` only, but `options` (which contains `generateComponentsFromSignableFormInputs`) is not in the dep array and is a new reference every render. The `eslint-disable react-hooks/exhaustive-deps` comment suppresses the warning — the parser options will be stale after the first render if any captured value changes | ❌       |
| 3   | `generateComponentsFromSignableFormInputs` parses input args via `value.split(',')` then patches `inputArgs[5]` by replacing semicolons back to commas — fragile CSV parsing that assumes the style JSON object has no commas in values other than at index 5. Any style value with a comma will silently corrupt the parse                                      | ⚠️       |
| 4   | `StrictMode` wraps only the parsed content, not the whole component — mixes strict and non-strict rendering in the same tree. Intentional or oversight? If intentional, should be documented                                                                                                                                                                     | ℹ️       |
| 5   | `customColors.gray` for the optional border — already tracked, maps to `--divider`                                                                                                                                                                                                                                                                               | ⚠️       |
| 6   | `handleCheckboxClick` calls `trigger()` with no field name — triggers validation for the entire form. If the form has many fields, this will surface all validation errors at once on every checkbox click                                                                                                                                                       | ⚠️       |

**Token findings:** `customColors.gray` — already tracked. No new entries.

**Design system verdict:** Customer Portal contract signing flow — not a general-purpose pattern. No design system entry needed. Issue 2 (stale `options` reference) and issue 3 (fragile CSV parsing) are the highest-priority fixes — both can cause silently incorrect behavior in production documents.

---

### SignableFormContainer

**Status:** ⚠️ Close — outer shell for the contract signing flow, several bugs

**Codebase files:** `src/components/SignableFormContainer/SignableFormContainer.tsx`, `SignableFormContainer.styles.ts`

**Background:** The page-level wrapper for the Customer Portal contract signing experience. Composes `SignableForm` (the tagged HTML renderer) + `SignModal` (the signature capture dialog) into a single printable container. Renders a description, optional children slot, the form body, a signature preview strip (image + date), and the `SignModal` mounted inline. `htmlGenerateRef` is passed in for PDF/print generation. `CLASS_HIDE_ON_PRINT` and `CLASS_REMOVE_ON_PRINT` control what's visible vs. hidden during printing.

| #   | Issue                                                                                                                                                                                                                                                                                                                                                              | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | `useFormContext()` called unconditionally — crashes outside a `FormProvider`. Same library-wide anti-pattern                                                                                                                                                                                                                                                       | ❌       |
| 2   | `useWatch()` with no arguments watches the entire form — triggers a re-render on every field change in the form, not just `signatureName`. Should be `useWatch({ name: [signatureName, ...] })`                                                                                                                                                                    | ⚠️       |
| 3   | Typo: `saveSignaure` / `setSaveSignature` — the state variable name is misspelled consistently throughout. Minor but will confuse readers                                                                                                                                                                                                                          | ℹ️       |
| 4   | `onSaveSignature` callback is triggered via a `useEffect` watching `saveSignaure` rather than called directly — a workaround to fire the callback after `setValue` has committed. The `eslint-disable react-hooks/exhaustive-deps` suppresses the missing `onSaveSignature` dep. If `onSaveSignature` changes between renders the effect will use a stale version  | ⚠️       |
| 5   | `CLASS_HIDE_ON_PRINT` is applied both to the outer wrapper (to control overflow/layout on screen) and to child elements (to hide them during printing) — the same class name does two different things depending on whether it's on the container or a child. Confusing and fragile                                                                                | ⚠️       |
| 6   | `StyledSignatureWrapper` has `className={CLASS_HIDE_ON_PRINT}` — this hides the signature preview strip during printing, but the signature preview is presumably the thing that _should_ appear in the printed contract. Likely a bug                                                                                                                              | ❌       |
| 7   | The submitted styles file contains a duplicate draft block at the top (with `StyledTitleWrapper`, `StyledTitle`, `StyledPolicies`, `StyledSignatureWrapper` — including a reference to `Policies` and `CLASS_HIDE_ON_PRINT` before they're imported). This appears to be a copy-paste artifact; the real styles are in the `SignableFormContainer.styles.ts` block | ℹ️       |
| 8   | `/* eslint-disable */` at top of both styles file variants — blanket disable, likely added to suppress the `CLASS_HIDE_ON_PRINT` reference before the constant import is resolved                                                                                                                                                                                  | ⚠️       |
| 9   | `Typography variant='h4'` for body/description text — same MUI heading-variant-as-body misuse as elsewhere                                                                                                                                                                                                                                                         | ⚠️       |

**Token findings:** None — no new design system tokens used.

**Design system verdict:** Customer Portal contract signing flow — not a general-purpose pattern. No design system entry needed. Issue 6 (signature preview hidden on print) is a functional bug that would result in a printed contract with a blank signature line.

---

### SingleCheck

**Status:** ⚠️ Close — thin checkbox wrapper, same anti-patterns

**Codebase files:** `src/components/SingleCheck/SingleCheck.tsx`

**Background:** A single checkbox with an `InputHelper` error/required message below. Wraps `CheckboxComponent` with react-hook-form integration via `useInputError` and `trigger`. The only addition over a bare `Checkbox` is the error display and the `trigger` call on click.

| #   | Issue                                                                                                                                                                                                               | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `useFormContext()` called unconditionally — crashes outside a `FormProvider`. Same library-wide anti-pattern                                                                                                        | ❌       |
| 2   | Uses `onClick` instead of `onChange` — reads `e.target.checked` from the click event rather than the change event. Works in practice but semantically wrong; `onChange` is the correct event for checkbox state     | ℹ️       |
| 3   | `trigger(baseName)` called on every click — manually fires validation after each interaction rather than relying on react-hook-form's `mode` config. Should use `mode: 'onChange'` or `'onBlur'` in the parent form | ⚠️       |
| 4   | `customColors.gray` for the focused background on the checkbox — already tracked, maps to `--divider`. An odd choice for a focus state (divider color, not a focus ring)                                            | ⚠️       |
| 5   | `Checkbox` already supports react-hook-form integration directly — `SingleCheck` adds minimal value over using `CheckboxComponent` with `InputHelper` at the callsite                                               | ℹ️       |

**Token findings:** `customColors.gray` — already tracked. No new entries.

**Design system verdict:** Thin utility wrapper — not a distinct design pattern. No design system entry needed.

---

### SliderRange + SliderRangeFilter

**Status:** ⚠️ Close — part of the Quick Filter system, no design system entry exists

**Codebase files:** `src/components/SliderRange/SliderRange.tsx`, `SliderRangeFilter.tsx`, `SliderRange.styles.ts`

**Background:** `SliderRange` is a react-hook-form-connected MUI `Slider` for selecting a numeric range (0–100, percentage-based). Supports an optional right-aligned range label above the track. `SliderRangeFilter` is a thin wrapper that adds a label and connects to the `PriceModal` filter context — it's the price range slider used inside the price quick filter popover.

| #   | Issue                                                                                                                                                                                                                                                | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------- | --- | ------------------ | --- | ---------------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| 1   | `useFormContext()` called unconditionally — crashes outside a `FormProvider`. Same library-wide anti-pattern                                                                                                                                         | ❌       |
| 2   | `SliderComponent` is wrapped in `useMemo` — memoizing JSX is not meaningful; React doesn't skip rendering based on memoized JSX values. Should just be inline JSX                                                                                    | ℹ️       |
| 3   | `handleOnChange` constructs a fake `ControllerRenderProps` object (`{ onChange: (v) => setValue(...) }`) to pass to the external `onChange` callback — this partial mock won't satisfy callers expecting a full `ControllerRenderProps`. Fragile API | ⚠️       |
| 4   | `props.value                                                                                                                                                                                                                                         |          | fieldValue |     | props.defaultValue |     | DEFAULT_RANGE_VALUE`—` |     | `will fall through when any of these is`0`or`[0, 0]`(falsy). For a range slider, zero is a valid value and should not be skipped. Should use`?? ` | ❌  |
| 5   | `customText.secondary` used for the range label color — already documented in CLAUDE.md (`#646D72`). Should use `--dark-gray`                                                                                                                        | ⚠️       |
| 6   | `SliderLabel` and `FilterLabel` in the styles file are near-identical styled components (`color: customText.secondary`, `margin-left: auto`, `text-align: end`) — could be a single shared component                                                 | ℹ️       |

**Token findings:** `customText.secondary` — already documented. No new entries.

**Design system verdict:** Part of the Quick Filter / PriceModal system — no standalone design system entry needed. Issue 4 (falsy `||` check dropping zero values) is a real bug: if a user selects a range starting at 0, the slider will reset to `DEFAULT_RANGE_VALUE`.

---

### StepIconComponent

**Status:** ⚠️ Close — matches the Step Indicator pattern, token issue

**Codebase files:** `src/components/StepIconComponent/StepIconComponent.tsx`, `StepIconComponent.styles.ts`

**Background:** A custom step icon for MUI `Stepper`. Renders a numbered circle bubble (inactive or active) or a filled check-circle icon (completed). Matches the numbered Step Indicator pattern in the design system — 25px circle, border + number, fills with primary on active, check icon on complete.

| #   | Issue                                                                                                                                                                                                                                                                   | Severity |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `theme.palette.action.disabled` for inactive bubble border and text color — confirmed value is `#667682` (solid gray, not transparent as previously assumed). Nearly identical to `--dark-gray` (`#687277`). Still the wrong token to use — replace with `--dark-gray`. | ⚠️       |
| 2   | `styled(CheckCircleIcon as ComponentClass)` — casting to `ComponentClass` to satisfy the MUI styled API. Works but suppresses TypeScript prop checking on the icon                                                                                                      | ℹ️       |

**Token findings:** `theme.palette.action.disabled` — existing entry updated with new callsite.

**Relationship to `ProgressStepper`:** Not a true duplicate — `ProgressStepper` uses 12px dots (`StepDotIcon`), `StepIconComponent` uses 25px numbered bubbles. Different visual variants for different flows (status tracking vs. wizard/booking steps). Both implement step indicator patterns already in the design system but are not interchangeable.

**Design system verdict:** Implements the existing Step Indicator pattern. No new design system entry needed. The `action.disabled` token for inactive bubble color is the main fix — confirmed value is `#667682` so the bubbles are visible, but it's still the wrong token to use semantically.

---

### StepsPage

**Status:** ⚠️ Close — layout bug with fixed footer + one dead prop

**Codebase files:** `src/components/StepsPage/StepsPage.tsx`, `Stepper.styles.ts`, `Stepper.stories.tsx`

**Background:** Full-page wizard shell. Renders a page title, MUI `Stepper` strip (using `StepIconComponent` for numbered bubbles), a step subtitle row, a scrollable content area, and a fixed bottom footer with Back/Next buttons. Step state comes from the `useSteps()` hook — components must be wrapped in `StepsProvider`. The last step is treated as a confirmation step and excluded from the stepper indicator automatically (`steps.slice(0, -1)`); when on that step, the entire stepper header is hidden.

| #   | Issue                                                                                                                                                                                                                                             | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Fixed footer (`position: fixed; bottom: 0; left: 0; right: 0`) with no `padding-bottom` on `ChildrenWrapper` — content at the bottom of the scrollable area is hidden under the ~72px footer. Users can't scroll to see the last card/form field. | ❌       |
| 2   | `$removePadding` transient prop typed on `ButtonsContainer` — applies `margin-top: 32px` when true, but is never passed from `StepsPage.tsx`. Dead prop.                                                                                          | ℹ️       |
| 3   | `customColors.white` used for footer background — existing entry in `undocumented-tokens.md`, new callsite here (`ButtonsContainer`). Should be `--white` / `theme.palette.common.white`.                                                         | ⚠️       |
| 4   | Fixed footer extends full viewport width including behind any sidebar nav. If this component is ever used on a full page (not a drawer/modal), the footer will overlap the sidebar on narrower viewports. No `z-index` set.                       | ⚠️       |

**Token findings:** `customColors.white` — existing entry in `undocumented-tokens.md`, added `Stepper.styles.ts (ButtonsContainer)` as a callsite.

**Design system verdict:** Implements the multi-step wizard page layout — the fourth layout template alongside Record, Table/List, and Focused/Form. Not currently documented. Added to `layout.md`.

---

_— Template for remaining components below —_

### StickyFooter

**Status:** ⚠️ Close — same pattern as StepsPage footer, same issues

**Codebase files:** `src/components/StickyFooter/StickyFooter.tsx`, `StickyFooter.styles.ts`

**Background:** A two-button footer bar (Cancel/Save by default) with an optional `ErrorTooltip` and loading spinner on the right button. This is the codebase implementation of the **Sticky Action Footer** documented in the design system (Templates section). The `$applyNegativeMargin` prop applies a `-24px` margin to bleed out of a 24px card padding, so the footer flush-aligns with the card edge.

**Divergence from design system spec:** The DS version is `position: fixed` with backdrop blur and a `padding-bottom` workaround on page content. The codebase uses `position: sticky` instead — a different approach that works correctly inside a scrollable card or drawer without occluding content. Whether `fixed` or `sticky` is correct depends on context (full-page edit mode vs. card/drawer form).

| #   | Issue                                                                                                                                                                                                                       | Severity |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `$applyNegativeMargin` is always passed as `true` from the component's own JSX (`<SC.Wrapper $applyNegativeMargin>`) — hardcoded on every render. The prop is pointless as a toggle; the negative margin is always applied. | ℹ️       |
| 2   | `margin: -24px` with `margin-top: auto` in the same ruleset — `margin` shorthand overrides `margin-top`, so the `auto` spacing never applies.                                                                               | ⚠️       |
| 3   | Loading spinner rendered inside the button label (`{rightLabel} {isLoading && <CircularProgress />}`) with no visual separation — spinner appears inline with the text, not replacing it.                                   | ⚠️       |
| 4   | `theme.palette.background.default` for footer background — not a documented semantic token. Should be `--white` / `theme.palette.common.white`.                                                                             | ⚠️       |
| 5   | `isDisabledRightButton` — same "disable primary CTA" anti-pattern documented elsewhere in the audit.                                                                                                                        | ⚠️       |

**Design system verdict:** Implements the Sticky Action Footer (Templates → Sticky Action Footer). No new design system entry needed. The `position: sticky` vs. `position: fixed` divergence is worth a design decision — the DS should clarify which variant applies in which context (full-page edit mode vs. embedded card/drawer form).

---

### SurchargeBlock

**Status:** ❌ Gap — should use the inline banner component (not yet built)

**Codebase files:** `src/components/SurchargeBlock/SurchargeBlock.tsx`, `SurchargeBlock.styles.ts`, `SurchargeBlock.stories.tsx`

**Background:** A small warning callout — amber icon (or bold pre-text label) + message text, on a light gray rounded background. Used to surface surcharge notices in payment forms. Figma source is the Customer Portal UI file, not the main Molo UI Kit.

**Finding:** Same situation as `PendingActionAlert` — this is a one-off implementation of the inline banner pattern. It uses `customColors.lightGray` for the background instead of an appropriate warning tint (`#FBF4CD` / `--warning-tint`), and `warning.light` for the icon color (unknown value — not a documented semantic token). The visual intent is a warning callout, but it's styled like a neutral info row.

| #   | Issue                                                                                                                                                                                                                               | Severity |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Background is `customColors.lightGray` (`#F9F9F9`) — neutral, not warning-colored. A surcharge notice should use the warning tint (`#FBF4CD`), consistent with `PendingActionAlert` and the inline banner spec.                     | ❌       |
| 2   | `warning.light` for icon color — not a documented semantic token. `--warning` (`#EBC207`) should be used.                                                                                                                           | ⚠️       |
| 3   | `warningPreText` replaces the icon entirely when provided — the icon and a bold label serving the same role creates an inconsistent pattern. The inline banner handles this with a consistent icon + optional label.                | ⚠️       |
| 4   | Storybook `CustomStyle`, `WithPreText`, and `LongWarningText` all override `backgroundColor` to `#FFF8E1` — a different yellow that's closer to correct but still not the design token. The default story uses the wrong `#F9F9F9`. | ⚠️       |

**Design system verdict:** Should be replaced by the inline banner component once it's built. Same priority as `PendingActionAlert`. Until then, at minimum the background color should be corrected to `#FBF4CD` (`--warning-tint`) and the icon color to `--warning`.

---

### Switch

**Status:** ⚠️ Close — solid implementation, one hook risk, not in design system

**Codebase files:** `src/components/Switch/Switch.tsx`, `Switch.styles.ts`, `Switch.stories.tsx`

**Background:** A react-hook-form–connected MUI `Switch` with an optional label. Wired to `FormControlLabel` for the label/placement layout. Handles cross-field validation via `validateFields` + `trigger()`. Supports a custom `onChange` callback that receives the checked state and the RHF field object, or falls back to `field.onChange` directly.

| #   | Issue                                                                                                                                                 | Severity |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `useFormContext()` called unconditionally — crashes if rendered outside a `FormProvider`. Same library-wide risk documented on other form components. | ❌       |
| 2   | `$isLoading` typed as a transient prop on `Typography` but never used — dead prop.                                                                    | ℹ️       |
| 3   | Storybook description says "checkbox component" — it's a switch/toggle, not a checkbox. Copy error.                                                   | ℹ️       |

**Design system verdict:** Switch / Toggle is not documented in the design system. Added as an atom.

---

### Tabs

**Status:** ⚠️ Close — matches the Page Tab Bar pattern with minor visual gaps

**Codebase files:** `src/components/Tabs/Tabs.tsx`, `Tabs.styles.ts`, `Tabs.stories.tsx`

**Background:** A self-contained tab bar + content panel component. Manages active tab state internally, renders a row of tab labels with an active underline indicator, and renders the active tab's content below. Accepts a `Tab[]` array (`{ title, child, onTabClick? }`). The DS equivalent is the Page Tab Bar (Organisms → Page Tab Bar, Rentals / Web).

| #   | Issue                                                                                                                                                                                                                                                                                                                               | Severity |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Active indicator is a 2px bar. Design system spec is 3px.                                                                                                                                                                                                                                                                           | ⚠️       |
| 2   | Active tab font weight is `bold` (700). DS spec is `600`.                                                                                                                                                                                                                                                                           | ⚠️       |
| 3   | Inactive tab uses `theme.palette.text.primary` — not a design system semantic token. Should be `--dark-gray`.                                                                                                                                                                                                                       | ⚠️       |
| 4   | No `font-weight: 600` on inactive tabs — DS spec has all tabs at 600 (active is just colored `--primary`).                                                                                                                                                                                                                          | ⚠️       |
| 5   | `active` passed as a raw DOM prop on `SC.TabItem` (`styled('div')`) — not using `transientOptions`. Will generate a React "unknown prop on DOM element" warning.                                                                                                                                                                    | ⚠️       |
| 6   | `gap: 24px` on the header container matches DS spec ✅. `border-bottom: 1px solid divider` matches DS spec ✅. `padding: 12px 0` on tab items is close (DS uses `8px 0 12px`) but the active bar positioning is slightly off at `bottom: 0` — no compensation for the 3px bar height like the DS spec does (`padding-bottom: 9px`). | ⚠️       |

**Design system verdict:** Implements the Page Tab Bar pattern. No new entry needed — this is already documented. Fix the 3 visual gaps (bar height, font weight, inactive color) and the DOM prop warning.

---

### Tag

**Status:** ⚠️ Close — arbitrary color API is a design system gap

**Codebase files:** `src/components/Tag/Tag.tsx`, `Tag.styles.ts`

**Background:** A dismissible chip/tag. Accepts arbitrary `backgroundColor` and `textColor` as direct props — callers choose their own colors. Supports an optional close icon (CANCEL icon, 17px) with a click handler. No Storybook stories found. No usages of the component found outside its own files — may be unused or only used in a consuming app.

| #   | Issue                                                                                                                                                                                          | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Arbitrary color props (`backgroundColor`, `textColor`) bypass design tokens entirely — callers can (and likely do) pass raw hex values. Nothing enforces design system colors.                 | ⚠️       |
| 2   | No usage found in the component library itself — if this is only used by a consuming app (e.g. Customer Portal), it may be passing hardcoded colors from that app's context. Worth confirming. | 🔍       |
| 3   | `cursor: pointer` applied to the whole tag, not just the close icon — the entire tag appears clickable even when `showCloseIcon` is false and no click handler is on the wrapper.              | ⚠️       |
| 4   | Close icon click has no `stopPropagation` — if the tag is inside a clickable row or card, the close click will bubble up.                                                                      | ⚠️       |

**Relationship to other atoms:** Distinct from Filter Chip (filter UI), Pill (status), and Status Badge (booking status) — those all have fixed design-system-defined colors. `Tag` is a user-defined label: name and color are stored as data and set by the operator via `TagEditor`. The arbitrary color API is intentional, not a token bypass.

**Design system verdict:** User-defined tags aren't documented in the design system. Needs an entry — specifically: what color palette operators can choose from (constrained set vs. freeform hex), how the tag renders at small sizes (truncation), and whether there's a max label length. The `TagEditor` component clarifies this is a feature, not a UI primitive — the design system entry should cover the rendered tag display, not the editor itself.

---

### TagEditor

**Status:** ❌ Gap — functional but missing design spec, token issues, and a hook misuse

**Codebase files:** `src/components/TagEditor/TagEditor.tsx`, `TagEditor.styles.ts`

**Background:** A mini form for editing a user-defined tag — text input for the label name (with a clear button in the end adornment) and a full color picker (`ColorPicker` component, 300×300px). Cancel/Save button row at the bottom. Likely renders inside a popover or modal — no container/positioning is defined here.

| #   | Issue                                                                                                                                                                                                                                                                                                                                                                                    | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `FormProvider` wraps only the `Input`, but the `Input` component calls `useFormContext()` unconditionally — so the `FormProvider` is there purely to avoid a crash. However, the input's `value` and `onChange` are controlled directly via props, bypassing react-hook-form entirely. The `useForm()` / `FormProvider` is dead code — the form is never submitted or validated via RHF. | ⚠️       |
| 2   | Hardcoded `#ccc` for the divider below the input — should be `--divider` (`#E3E3E3`). Not a design token.                                                                                                                                                                                                                                                                                | ⚠️       |
| 3   | Spacing via raw pixel values throughout (`padding-bottom: 10px`, `margin-top: 15px`, `margin-top: 20px`, `gap: 20px`) — none use the 8px spacing system.                                                                                                                                                                                                                                 | ⚠️       |
| 4   | Clear button (`CloseIconComponent`) in the input adornment calls `onTagEdited` with an empty name string — this clears the field content but doesn't close or reset the editor. No visual affordance distinguishes "clear field" from "close editor".                                                                                                                                    | ⚠️       |
| 5   | `ColorPicker` rendered at fixed 300×300px with no responsive handling — may overflow its container on smaller viewports or narrow popovers.                                                                                                                                                                                                                                              | ⚠️       |

**Design system verdict:** The Tag and TagEditor feature pair isn't documented. No design system entry for the editor specifically — it's a feature-level component. The open design question from `Tag` applies here too: does the color picker allow truly freeform hex, or should operators pick from a curated palette? A curated palette would be simpler to implement and more consistent in the product.

---

### TagSelector

**Status:** ⚠️ Close — functional, token issues, same dead-FormProvider pattern as TagEditor

**Codebase files:** `src/components/TagSelector/TagSelector.tsx`, `TagSelector.styles.ts`, `TagSelector.stories.tsx`

**Background:** A searchable tag multi-select with inline create. Renders a search input with selected tags shown as dismissible chips below it; a dropdown appears while typing showing matching tags and a "Create: [searchTerm]" option when there's no exact match. State is managed internally via react-hook-form `watch`/`setValue`; the parent is notified via `onTagChange` and `onSelectedTagsCleared` callbacks.

| #   | Issue                                                                                                                                                                                                                              | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Same dead `FormProvider` pattern as `TagEditor` — `Input` needs a `FormProvider` to avoid crashing, but the form is never submitted or validated via RHF. The actual state is `watch`/`setValue` on a single internal array field. | ⚠️       |
| 2   | New tag created with `theme.palette.grey[200]` background and hardcoded `'#000000'` text color — both bypass design tokens. New tags should default to a defined DS palette entry.                                                 | ⚠️       |
| 3   | Hardcoded `#ccc` border on `InputWrapper` — should be `--mid-gray` (`#C1C3C4`) or `--divider`.                                                                                                                                     | ⚠️       |
| 4   | Hover state on results uses `rgba(0,0,0,0.05)` — nearly invisible. Should be `--primary-tint` (`#EAF8FF`) consistent with other hover states in the DS.                                                                            | ⚠️       |
| 5   | `EditColorWrapper` styled component is defined but never used in `TagSelector.tsx` — dead code, likely a leftover from an inline edit color flow that was removed.                                                                 | ℹ️       |
| 6   | `ResultTagWrapper` styled component is defined but never used directly — only `ResultsWrapperWithBackground` (which extends it) is used. `ResultTagWrapper` is dead.                                                               | ℹ️       |
| 7   | `CloseButtonColumn` styled component defined but not used. Dead.                                                                                                                                                                   | ℹ️       |
| 8   | `CreateTagWrapper` styled component defined but not used. Dead.                                                                                                                                                                    | ℹ️       |
| 9   | Raw pixel spacing throughout (`padding: 10px`, `gap: 5px`, `margin-bottom: 5px`, `padding: 5px`) — none use the 8px spacing system.                                                                                                | ⚠️       |

**Design system verdict:** Tag selector / tag assignment UI isn't in the design system. As a feature-level organism (not a general-purpose atom), it doesn't need a design system entry — but it should follow DS tokens and spacing. The Tag entry in the DS should describe how selected tags render in this kind of multi-select context.

---

### TaskCard

**Status:** ⚠️ Close — solid structure, a few token issues, not in design system

**Codebase files:** `src/components/TaskCard/TaskCard.tsx`, `TaskCard.styles.ts`, `TaskCard.stories.tsx`, `types.ts`

**Background:** A card representing a single marina task (Launch, Retrieval, etc.) in the task management queue view. Shows task type, customer name, vessel name, scheduled time, assignee, a status chip, and an optional urgency chip (only shown for `overdue` and `dueSoon` — `ok` renders nothing). Status and urgency chip configs (`colorType` + `translationKey`) are defined in a `types.ts` lookup table alongside the component.

| #   | Issue                                                                                                                                                                        | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `customColors.smoothGray` used for footer divider border — unknown value, existing entry in `undocumented-tokens.md`, new callsite added. Should be `--divider` (`#E3E3E3`). | ⚠️       |
| 2   | `customColors.white` for card background — existing undocumented token, should be `--white`.                                                                                 | ⚠️       |
| 3   | `customColors.gray` for card border — existing undocumented token. Should be `--divider` (`#E3E3E3`).                                                                        | ⚠️       |
| 4   | Info row icons use `color='action'` (`theme.palette.action.active`, ~54% opacity black) — not a design system token. Should be `--dark-gray` (`#687277`) or `--mid-gray`.    | ⚠️       |
| 5   | `gap: 10px` between card sections and `gap: 6px` in rows — neither follows the 8px spacing system (`--space-100` / `--space-075`).                                           | ⚠️       |
| 6   | `font-size: 15px` on task type label — not a typography token (spec uses 14px body or 18px card heading).                                                                    | ⚠️       |
| 7   | `font-size: 13px` on value labels — not a typography token (spec uses 14px body or 12px small).                                                                              | ⚠️       |

**Token findings:** `customColors.white` and `customColors.gray` — existing entries in `undocumented-tokens.md`. `customColors.smoothGray` — callsite added.

**Design system verdict:** The task queue card view is implied by the Card Grid organism (used for task queues, booking lists, etc.) but the task card itself isn't documented. This is a sufficiently specific feature component that it doesn't need a standalone DS entry — the Chip usage, card shell, and info row pattern are all covered. Fix the token and spacing issues.

---

### Text

**Status:** ✅ Match — thin wrapper, keep as-is

**Codebase files:** `src/components/Text/Text.tsx`, `Text.stories.tsx`

**Background:** A one-line passthrough wrapper around MUI `Typography`. No added logic, no styles, no additional props. Its only purpose is to give the library a consistent import path (`../Text`) instead of importing directly from MUI everywhere.

No issues. No design system entry needed — typography scale is already documented in the DS foundations.

---

### TimeChipGrid

**Status:** ⚠️ Close — well-built, a few token issues, not in design system

**Codebase files:** `src/components/TimeChipGrid/TimeChipGrid.tsx`, `TimeChipGrid.styles.ts`, `types.ts`, `TimeChipGrid.stories.tsx`

**Background:** A grid of selectable time slot chips for booking/scheduling flows. Supports two modes: pass explicit `slots` (pre-built `TimeSlot[]`) or let it generate slots from `startTime` / `endTime` / `intervalMinutes` / `unavailableTimes`. Unavailable slots render with strikethrough, 50% opacity, and `not-allowed` cursor. Keyboard accessible — Space/Enter trigger selection, `tabIndex=-1` on unavailable slots. `role="listbox"` / `role="option"` with `aria-selected` and `aria-disabled`. 4-column grid, drops to 3 below 400px.

| #   | Issue                                                                                                                                                                                                                                                                | Severity |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `customColors.gray` for chip border — existing undocumented token. Should be `--divider` (`#E3E3E3`).                                                                                                                                                                | ⚠️       |
| 2   | `customColors.lightGray` for unavailable chip background — existing undocumented token. Should be `--light-gray` (`#F9F9F9`).                                                                                                                                        | ⚠️       |
| 3   | `customColors.barelyBlue` for selected chip background — existing undocumented token. Should be `--primary-tint` (`#EAF8FF`).                                                                                                                                        | ⚠️       |
| 4   | `customColors.white` for default chip background — existing undocumented token. Should be `--white`.                                                                                                                                                                 | ⚠️       |
| 5   | `customText.disabled` for unavailable slot text color — new undocumented token, added to `undocumented-tokens.md`.                                                                                                                                                   | ⚠️       |
| 6   | `theme.palette.primary.dark` for hover border color — confirmed `#397595`, identical to `--primary-hover`. Replace with `--primary-hover`.                                                                                                                           | ✅       |
| 7   | `font-size: 13px` on chip label — not a typography token (spec uses 12px small or 14px body). `padding: 10px 8px` — not on the 8px spacing grid.                                                                                                                     | ⚠️       |
| 8   | `generateSlots` runs `+ 1` on the count (`Math.floor((end - start) / intervalMinutes) + 1`) which includes the `endTime` slot itself. Whether that's correct depends on product intent — a 08:00–17:00 range would include a 17:00 chip. Likely a subtle off-by-one. | ⚠️       |

**Relationship to Time Picker:** The DS Time Picker is a clock/scroll-wheel input for entering arbitrary times. `TimeChipGrid` is a different pattern — discrete slot selection from a pre-defined availability set. It's used in scheduling/booking flows, not free-form time entry.

**Design system verdict:** Time slot chip grid isn't in the design system. Added as an atom — it's a general-purpose pattern reusable across any booking or scheduling flow.

---

### TimePicker (+ TimeInput, TimePickerInput, TimePeriodPicker, TimeDesktopModal, TimeMobileModal, ClockViewControl)

**Status:** ⚠️ Close — implements the DS Time Picker, but uses a deprecated MUI API and has significant complexity concerns

**Codebase files:** `TimePicker.tsx`, `TimeInput.tsx`, `TimePickerInput.tsx`, `TimePeriod/TimePeriod.tsx`, `TimeDesktopModal.tsx`, `TimeMobileModal.tsx` (+ `ClockViewControl.tsx`)

**Background:** A fully custom time picker with two separate interaction modes — desktop (Popover with two number inputs + AM/PM toggle) and mobile (full-screen Drawer with `ClockPicker` analog clock). `TimePicker` is the public API; it detects `useIsMobile()` and routes accordingly. `TimeInput` is the shared text field trigger (RHF-connected, wraps `DesktopTimePicker`). `TimePickerInput` is the custom HH / MM segment input inside the desktop popover.

| #   | Issue                                                                                                                                                                                                                                                                                                                                                                                     | Severity |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `ClockPicker` and `DesktopTimePicker` are both deprecated MUI X APIs (replaced by `TimeClock` and `TimePicker` in MUI X v6). These will break on MUI X upgrade.                                                                                                                                                                                                                           | ❌       |
| 2   | `TimeDesktopModal` hardcodes `bestTime` as the field name to read for pre-fill (`formParent.bestTime?.value`) — this is not a prop, it's a magic field name assumption. Makes the component non-reusable outside the specific form where `bestTime` exists.                                                                                                                               | ❌       |
| 3   | `TimeDesktopModal` has two nested `FormProvider`s (outer from the parent form, inner `form` for the popover's own `timeRange` field). The inner form uses `yupResolver(timeRangeSchema)` with `form.formState.isValid` to gate the Save button — the correct CTA pattern ✅ — but `formParent.bestTime` is read from the outer context directly, coupling the component to its call site. | ⚠️       |
| 4   | `TimeDesktopModal` converts the submitted time via `toUTC(new Date())` — applies a timezone conversion to the current time before setting hours. This will produce wrong results for users not in UTC. Timezone handling in a date picker is a footgun.                                                                                                                                   | ❌       |
| 5   | `TimePickerInput` has a `TimePicker` wrapper around `StyledTimeInput` but calls `onChange={noop}` on it — the picker chrome is rendered but its onChange is suppressed. The actual change handler is on the inner `TextField`. The outer `TimePicker` wrapper is dead code.                                                                                                               | ⚠️       |
| 6   | `TimePeriodPicker` uses `currentTarget.innerText` to read the selected AM/PM value — brittle, breaks if the button label is ever rendered differently (translated, wrapped in a span, etc.). Should use the `value` prop from the MUI Tab event instead.                                                                                                                                  | ⚠️       |
| 7   | `TimeInput` calls `useFormContext()` unconditionally — same library-wide crash risk.                                                                                                                                                                                                                                                                                                      | ❌       |
| 8   | `customInput.borderFilled` for label color in `TimePickerInput` — existing undocumented token (added new callsite). `customButtons.secondary.backgroundFocus` for selected segment background — new undocumented token, added to `undocumented-tokens.md`. `theme.palette.action.disabled` in `ClockViewControl` — existing entry updated.                                                | ⚠️       |
| 9   | Mobile modal uses `ClockPicker` set to `scale: 1.2` via inline CSS transform — visually overflows its container, confirmed by `overflow: hidden` on the parent wrapper.                                                                                                                                                                                                                   | ⚠️       |

**Design system verdict:** The DS Time Picker spec (scroll-column HH / MM / AM·PM, popover on desktop, bottom sheet on mobile) should replace this implementation entirely. The current codebase version diverges significantly from the spec — analog clock on mobile, number text inputs on desktop, hardcoded field coupling, deprecated APIs — and has correctness bugs. The MUI X deprecation forces a rebuild anyway; when that happens, build to the DS spec rather than replicating the current design. This is a rebuild, not a patch.

---

### TimeRangeSlider

**Status:** ⚠️ Close — filter-specific molecule, token issue, same `getValues` anti-pattern

**Codebase files:** `src/components/TimeRangeSlider/TimeRangeSlider.tsx`, `TimeRangeSlider.styles.ts`

**Background:** A pair of `SliderRange` components for filtering by a start time window and an end time window (pick-up / drop-off hours). Used inside the time range filter panel (documented as part of the Quick Filter system). The two sliders are linked: setting one will auto-populate the other if it's empty, preventing invalid filter state. Labels above each slider show the current selected range via `useTimeRangeFilter`. Optional `withHourLabel` prop adds an "Hours" section title visible only on tablet/desktop.

| #   | Issue                                                                                                                                                                                                                                        | Severity |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Uses `getValues([startName, endName])` to read sibling field values and conditionally set defaults — same `getValues` anti-pattern documented on `SliderRange` and elsewhere. Should use `watch` or handle via form `defaultValues` instead. | ⚠️       |
| 2   | `customText.secondary` for label color — existing undocumented token, used in both the component and styles file.                                                                                                                            | ⚠️       |
| 3   | `FilterTitle` is `display: none` on mobile and only shown on tablet+ — but `withHourLabel` is still passed on mobile, which means the component renders an invisible `Typography` node on mobile. Minor dead render.                         | ℹ️       |

**Design system verdict:** Filter-specific molecule — part of the Quick Filter system already documented. No standalone design system entry needed. The `getValues` anti-pattern is the main fix.

---

### ToggableInput

**Status:** ❌ Gap — conflicts with the design system's edit mode pattern

**Codebase files:** `src/components/ToggableInput/ToggableInput.tsx`, `ToggableInput.styles.ts`

**Background:** A price display that toggles into an editable `Input` on clicking a pencil icon. Shows a formatted currency value in read-only state (`currencyFormatter.format(value)`) and swaps to a standard `Input` in edit state. Each instance manages its own `isEditing` boolean — field-level edit mode.

| #   | Issue                                                                                                                                                                                                                                                                                                                                   | Severity |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Conflicts with the DS edit mode pattern. The design system specifies **page-level edit mode** — a single `isEditing` state switches all content cards simultaneously. `ToggableInput` does the opposite: per-field toggle, each field independently editable. This creates a hybrid edit state that the DS explicitly does not support. | ❌       |
| 2   | Uses `getValues(rest.name)` to read the display value — same recurring anti-pattern. In this case it's the display value in read-only mode, so it won't cause a missed update on re-render unless the value changes while `isEditing` is false. Still fragile.                                                                          | ⚠️       |
| 3   | `useFormContext()` called unconditionally.                                                                                                                                                                                                                                                                                              | ❌       |
| 4   | `ref` is destructured from props but never forwarded — it's silently dropped.                                                                                                                                                                                                                                                           | ⚠️       |
| 5   | The pencil icon is the same action in both states (edit → save). No visual distinction between "click to edit" and "click to confirm" — same icon, same position. Users won't know whether clicking saves or enters edit mode.                                                                                                          | ⚠️       |

**Design system verdict:** The per-field toggle pattern isn't in the DS and conflicts with the page-level edit model. Either align to the page-level pattern (delete `ToggableInput`, fold its use cases into the standard edit mode flow) or explicitly document per-field editing as a sanctioned exception with clear UX rules. As-is, it's a rogue pattern.

---

### Toggle

**Status:** ⚠️ Close — implements Segmented Control with a different visual style + a logic bug

**Codebase files:** `src/components/Toggle/Toggle.tsx`, `Toggle.styles.ts`, `Toggle.stories.tsx`

**Background:** A two-option mutually exclusive toggle built on MUI `ToggleButtonGroup`. Controlled — caller manages `selectedValue` and `onChange`. Used in contexts like the `PriceModal` filter (slider vs. text input). DS equivalent is the Segmented Control atom (Molecules section).

**Visual divergence from DS:**

| Property              | Design System (Segmented Control)    | Codebase (Toggle)                     |
| --------------------- | ------------------------------------ | ------------------------------------- |
| Shape                 | `border-radius: 8px` rectangular     | `border-radius: 100px` pill           |
| Background (group)    | `--white`                            | `theme.palette.grey[200]` (`#EEEEEE`) |
| Border                | `1px solid --primary` wrapping group | None                                  |
| Active tab            | `--primary-light` fill, white text   | `--primary` fill, white text          |
| Inactive tab          | `--white`, `--primary` text          | Transparent on grey background        |
| Dividers between tabs | `border-right: 1px solid --primary`  | None                                  |

The pill-shaped grey background variant is visually distinct enough from the DS spec that it reads as a different component. Whether that's intentional (two approved variants) or drift is a design decision.

| #   | Issue                                                                                                                                                                                                                                                                                                                                                                                | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | **Logic bug:** `onClick` handlers on each `ToggleButton` pass the **other** option's value — `option1` button has `onClick={e => handleChange(e, option2.value)}` and vice versa. MUI's `ToggleButtonGroup` handles selection via the `value` prop, not `onClick`, so the `onClick` override fights the group's own behavior. Likely causes incorrect selection state in some cases. | ❌       |
| 2   | `theme.palette.grey[200]` for group background — existing undocumented token. Should be a DS token (likely `--divider` or `--light-gray`, or the pill variant needs its own spec).                                                                                                                                                                                                   | ⚠️       |
| 3   | `aria-label='text alignment'` hardcoded on the group — copy-pasted from an MUI example, semantically wrong. Should describe what the toggle controls.                                                                                                                                                                                                                                | ⚠️       |
| 4   | Only supports exactly 2 options (hardcoded `option1`/`option2` props) — the DS Segmented Control supports 3+ options.                                                                                                                                                                                                                                                                | ⚠️       |

**Design system verdict:** Should use the Segmented Control pattern from the DS — rectangular, `--primary` border, `--primary-light` active fill. The pill style is drift, not an approved variant. Fix the `onClick` logic bug and update the visual style to match the DS spec. The 2-option hardcoded API should also be generalized to support N options, consistent with how the Segmented Control works.

---

### ClickableTooltip

**Status:** ⚠️ Close — implements the Tooltip pattern, interaction model is slightly off

**Codebase files:** `src/components/Tooltip/ClickableTooltip.tsx`, `ClickableTooltip.stories.tsx`

**Note on file location:** The `StyledIconButton` is imported from `QuantityCounter.styles.ts` — a cross-component style dependency. That button style belongs in a shared location or in `ClickableTooltip`'s own styles file.

**Background:** A tooltip triggered by both hover and click on an icon button. Manages `open` state manually (rather than relying on MUI's built-in hover) to support click-to-toggle on mobile where hover isn't available. Supports arbitrary icon, placement, and rich content in `title`.

| #   | Issue                                                                                                                                                                                                  | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | Imports `StyledIconButton` from `QuantityCounter.styles.ts` — a cross-component style coupling. If `QuantityCounter` is ever deleted or refactored, `ClickableTooltip` silently breaks.                | ⚠️       |
| 2   | `iconColor='secondary'` default — MUI `secondary` color is not a DS semantic color. Should default to a DS token (e.g. `--dark-gray`).                                                                 | ⚠️       |
| 3   | DS tooltip rule: "only use for disabled states or non-obvious icon buttons." This component is used as a general-purpose info tooltip — check call sites to confirm usage is aligned with the DS rule. | ⚠️       |
| 4   | `handlOnClick` typo in handler name (missing 'e'). Minor but inconsistent.                                                                                                                             | ℹ️       |

**Design system verdict:** Implements the Tooltip atom. No new entry needed. Move `StyledIconButton` out of `QuantityCounter.styles.ts` into a shared location or into `ClickableTooltip.styles.ts`.

---

### TruncatedText

**Status:** ✅ Match — clean utility, keep as-is

**Codebase files:** `src/components/TruncatedText/TruncatedText.tsx`, `TruncatedText.styles.ts`, `TruncatedText.stories.tsx`

**Background:** Renders a `Typography` node that truncates at a character count and shows the full text in a MUI `Tooltip` on hover. If the text is shorter than `length`, renders without the tooltip wrapper. Truncation is character-based (not CSS), so it works regardless of container width.

One minor note: character-based truncation doesn't account for proportional fonts — a string of 30 wide characters (`MMMM…`) will overflow a narrow container while a string of 30 narrow characters (`iiii…`) won't fill it. CSS `text-overflow: ellipsis` is more layout-aware, but requires a fixed-width container. The current approach is a reasonable tradeoff for a general-purpose utility.

No issues. No design system entry needed — this is a utility wrapper, not a design pattern.

---

### UserLogin (+ LoggedButton)

**Status:** ⚠️ Close — Customer Portal–specific user menu, one structural issue

**Codebase files:** `src/components/UserLogin/UserLogin.tsx`, `UserLogin.styles.ts`, `LoggedButton.tsx`, `UserLogin.stories.tsx`

**Background:** The user account button for the Customer Portal nav. `UserLoginButtons` is a thin wrapper around `LoggedButton` that adds a loading state via `CircularLoadingProgress`. `LoggedButton` renders a pill-shaped button showing a person icon, the user's initials, and an expand chevron. Clicking opens a `StyledMenu` (MUI `Menu`) populated by `DrawerOptionList` — the same option list used in the operator sidebar.

Figma source is the Customer Portal UI file (not the main Molo UI Kit), which confirms this is a portal-specific component, not a general Molo operator pattern.

| #   | Issue                                                                                                                                                                                                                                                                                           | Severity |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `getInitials` splits on the first space only — `name.split(' ')[1]` — so a name like "Mary Jane Watson" produces "MJ", but a name with no last name (single string) produces just the first initial with no crash. Works, but won't handle multi-word last names the way the user would expect. | ⚠️       |
| 2   | `DrawerOptionList` receives `data={undefined}` — the `data` prop is likely dead here; worth confirming that `DrawerOptionList` handles `undefined` data gracefully (it appears to based on the earlier audit).                                                                                  | ℹ️       |
| 3   | `hover` keeps `--light-gray` background (`background-color: ${theme.palette.customColors.lightGray}`) — no hover state change. The button gives no visual feedback on hover. Should change to `--divider` or slightly darker.                                                                   | ⚠️       |
| 4   | `marginRight: '32px !important'` on `DrawerOptionList` on desktop — `!important` override suggests a specificity conflict with the base component styles.                                                                                                                                       | ⚠️       |

**Relationship to NavbarHeader:** `NavbarHeader` (already audited) is the Stellar/Rentals nav. `UserLogin` is the Customer Portal equivalent user menu. Different products, different nav patterns — not a duplicate.

**Design system verdict:** Customer Portal–specific component. Not part of the documented Molo operator nav pattern. No design system entry needed for the operator DS, but the Customer Portal nav (if it has its own design system documentation) should include this.

---

### ViewField

**Status:** ⚠️ Close — implements the DS view-mode field pattern, one typography gap

**Codebase files:** `src/components/ViewField/ViewField.tsx`, `ViewField.styles.ts`, `ViewField.stories.tsx`

**Background:** A read-only label/value pair for displaying form data in view mode. Renders a label above a value, with an em-dash fallback (`—`) for empty, null, or undefined values. DS equivalent is `.view-field` / `.view-label` / `.view-value` (documented inside Content Card → Flat variant).

| #   | Issue                                                                                                                                              | Severity |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Label `font-size: 16px` — DS spec is `14px / 600` for `.view-label`. 2px larger than spec.                                                         | ⚠️       |
| 2   | Label uses `theme.palette.text.primary` — not a DS semantic token. Should be `--black` (`#232323`) / `customText.primary`.                         | ⚠️       |
| 3   | Value uses default `Text` (MUI `Typography`) with no explicit size or color — inherits body defaults, which may vary. DS spec is `14px / --black`. | ⚠️       |
| 4   | Empty value renders `—` (em-dash) in body text color — DS spec shows `.view-value.empty` in `--mid-gray` italic.                                   | ⚠️       |

**Design system verdict:** Implements the `.view-field` pattern already documented in the DS. No new entry needed. Fix the font size (16px → 14px), token references, and empty state styling to match spec.

---

### ViewHandlerBox

**Status:** ⚠️ Close — card shell with a `calc(100vh)` height hack and a sticky title that doesn't work

**Codebase files:** `src/components/ViewHandlerBox/ViewHandlerBox.tsx`, `ViewHandlerBox.styles.ts`

**Background:** A titled card section — `Block` wrapper with a sticky title, optional subtitle, optional divider, and a scrollable content area. Used for panels within drawers or sidebars where the title should stay visible while the content scrolls. On mobile the border and padding are removed (`border: none; padding: unset`), making it render as a plain flow section.

| #   | Issue                                                                                                                                                                                                                                                                                                                                                                            | Severity |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `Title` is `position: sticky; top: 0` but the scroll container is `Content` (`overflow-y: auto`), not the viewport. A sticky element requires its nearest scrolling ancestor to be the container it sticks within. Since `StyledWrapper` and `Block` don't have `overflow: hidden/scroll`, the title sticks to the viewport instead — incorrect behavior in most usage contexts. | ❌       |
| 2   | `$hasSubtitle` logic is inverted at the callsite: `$hasSubtitle={!subtitle}` — the prop is true when there is **no** subtitle. In `Title.styles`, `$hasSubtitle && 'padding-bottom: 10px'` adds bottom padding when subtitle is absent. This is confusing naming — should be `$noSubtitle` or the logic should be flipped.                                                       | ⚠️       |
| 3   | `useStickyContent` computes height as `calc(100vh - 260px)` / `calc(100vh - 240px)` — magic numbers that assume fixed offset distances from the top of the viewport. Will break if the parent layout changes (different nav height, different padding).                                                                                                                          | ⚠️       |
| 4   | `Content` hides the scrollbar entirely (`-ms-overflow-style: none; ::-webkit-scrollbar { width: 0 }`) — scrollable content with no visible scrollbar is an accessibility issue. Users won't know they can scroll.                                                                                                                                                                | ⚠️       |
| 5   | `Divider` is `display: none` on mobile — but the component has `padding: unset` on mobile too. Combined, the mobile layout removes all visual structure. Likely intentional but worth confirming with design.                                                                                                                                                                    | ℹ️       |
| 6   | `$useStickyContent` triggers `overflow-y: auto` only with a fixed height. Without the prop, `overflow-y: auto` still applies but `height: auto` makes it a no-op. The `overflow-y` should only be set when `$useStickyContent` is true.                                                                                                                                          | ⚠️       |

**Design system verdict:** Closest to the Content Card (Flat) pattern — titled section with optional divider and body. No dedicated design system entry needed; the card shell pattern is already documented. The sticky title and hidden scrollbar are the main fixes.

---

### VesselStrip

**Status:** ⚠️ Close — clean molecule, two undocumented tokens, not in design system

**Codebase files:** `src/components/VesselStrip/VesselStrip.tsx`, `VesselStrip.styles.ts`, `VesselStrip.stories.tsx`

**Background:** A compact vessel summary row — thumbnail avatar (falls back to a boat icon), vessel name, detail text, and an optional "Change" text button. Used in task management flows where the user needs to see which vessel a task is assigned to, with the option to swap it. Text fields truncate with `ellipsis` on overflow.

| #   | Issue                                                                                                                                                         | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `customColors.smoothGray` for avatar fallback background — existing undocumented token (added callsite). Should be `--light-gray` (`#F9F9F9`) once confirmed. | ⚠️       |
| 2   | `customColors.gray` for container border — existing undocumented token. Should be `--divider` (`#E3E3E3`).                                                    | ⚠️       |
| 3   | `customColors.white` for container background — existing undocumented token. Should be `--white`.                                                             | ⚠️       |

**Token findings:** `customColors.smoothGray` — callsite added to `undocumented-tokens.md`.

**Design system verdict:** Not in the design system. A general-purpose "entity summary row" pattern — vessel name + detail + optional action — is reusable beyond task management. Added as an atom.

---

### ViewManagement cluster (ViewHandler, ViewHandlerStepper, Actions, ConfirmTableSelection, ConfirmViewModal, DraggableRows, PreviewCard, Sorting, TableConfiguration, ViewData, ViewName, StepperContent, ViewAccordion, AccordionGroups, ViewItem, StatusIndicator, ViewList Header)

**Status:** ⚠️ Close — a complete "saved view" configuration system; solid architecture, several token and coupling issues

**Codebase files:** `src/components/ViewManagement/` (approximately 20 component files across multiple sub-directories)

**Background:** A full feature system for creating, editing, and managing "views" — saved table/card configurations that control which columns are visible, how they're sorted, and which row actions are exposed. `ViewHandler` is the desktop orchestrator using CSS `grid-template-areas` to lay out: an optional `Actions` panel (left), a `ViewData` (card config) or `TableConfiguration` (table config) center panel, an optional `Sorting` panel, and a footer with `StickyFooter` (cancel/save). `ViewHandlerStepper` is the mobile/create-mode equivalent — uses `StepsProvider` + `StepsPage` to walk through the same configuration in wizard steps. Shared sub-components include `DraggableRows` (column/action reordering via `@hello-pangea/dnd`), `PreviewCard`/`PreviewCardDesktop`/`PreviewCardMobile` (live preview of the configured view), `Sorting` (sort direction control per column), `ViewName`/`ViewAccordion`/`AccordionGroups`/`ViewItem`/`StatusIndicator` (view list and per-view controls), and `ConfirmTableSelection`/`ConfirmViewModal` (confirmation surfaces).

**Architecture assessment:**

- `ViewHandler` CSS Grid with named areas is the correct approach for this layout — readable and maintainable.
- `DraggableRows` is the best-tested component in the library — complete test coverage (render, order, empty list, reorder, same-position no-op, drop-outside no-op). Exemplary.
- `ViewHandlerStepper` correctly uses `StepsProvider`; `StepperContent` uses `isDisabledRightButton={!isFormValid}` — one of the few correct CTA gating patterns in the library. ✅
- `ViewHandler`'s own `StickyFooter` also uses `isDisabledRightButton={!form.formState.isValid}` — also correct. ✅

**Token findings:**

| Token                                     | Used in                                                                | Status                                                                                             |
| ----------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `palette.draft.main`                      | `Actions.styles.ts` — label color; `Sorting.styles.ts` — `Title` color | ✅ Confirmed `#6D787B` — replace all callsites with `--dark-gray` (`#687277`)                      |
| `customColors.iconGray`                   | `PreviewTable/Table.styles.ts` — icon color                            | ⚠️ Already tracked in `undocumented-tokens.md`                                                     |
| `customColors.strongGreen`                | `ViewItem.styles.ts` — selected check icon color                       | ⚠️ Already tracked                                                                                 |
| `customColors.blueTitle`                  | `ConfirmViewModal.tsx` — `StyledTitle` color                           | ⚠️ Confirmed `#2A333C` (dark charcoal) — maps to `--black` (`#232323`), not `--primary` as assumed |
| `customButtons.viewList.private`          | `StatusIndicator.styles.ts` — private view indicator background        | ✅ Confirmed `#FF6060` — identical to `--error`; direct swap                                       |
| `customButtons.viewList.standard`         | `StatusIndicator.styles.ts` — standard view indicator background       | ✅ Confirmed `#1E6286` — identical to `--primary`; direct swap                                     |
| `border: 1px solid lightgray` (hardcoded) | `Sorting.styles.ts` — `StyledButton` border                            | ❌ Hardcoded CSS color keyword — should be `--divider` (`#E3E3E3`)                                 |

**Issues:**

| #   | Issue                                                                                                                                                                                                                                                                                                                                             | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `useFormContext()` called unconditionally in `Actions`, `ViewName`, `ViewItem`, `StepperContent`, and others — crashes if any sub-component is rendered outside a `FormProvider`. Same library-wide anti-pattern.                                                                                                                                 | ❌       |
| 2   | `useWatch({ name: 'columns' })` and `useWatch({ name: 'actions' })` hardcoded in `PreviewCardDesktop` and `PreviewCardMobile` — not parameterized as props. These components will silently break if the parent form uses different field names. Couples the preview card to a specific form schema.                                               | ❌       |
| 3   | `ConfirmViewModal` uses `customColors.blueTitle` for the title color — confirmed `#2A333C` (dark charcoal). Should be `--black` (`#232323`), not `--primary` as initially assumed.                                                                                                                                                                | ⚠️       |
| 4   | `StatusIndicator` uses `customButtons.viewList.private` (`#FF6060` = `--error`) and `customButtons.viewList.standard` (`#1E6286` = `--primary`) — both confirmed as direct DS token equivalents. Direct swaps.                                                                                                                                    | ✅       |
| 5   | `Sorting.styles.ts` uses `border: 1px solid lightgray` on `StyledButton` — hardcoded CSS color keyword, not a design token. Added to `undocumented-tokens.md`.                                                                                                                                                                                    | ❌       |
| 6   | `DraggableRows` drag handle uses `color='disabled'` (`theme.palette.action.disabled`) for the `DragIndicatorIcon` — confirmed value is `#667682` (solid gray, not transparent). Visible but still the wrong semantic token. Should be `--dark-gray` (`#687277`).                                                                                  | ⚠️       |
| 7   | `ViewHandlerStepper` wraps its own `FormProvider` — correct pattern since it provides a fresh form context for the create-mode flow. But `ViewHandler` (edit mode) expects to receive the form context from a parent `FormProvider`. The two modes have different form ownership, which is correct but worth documenting for future contributors. | ℹ️       |
| 8   | `AccordionGroups` uses MUI `Accordion` — the `Collapse` component (already audited) is the codebase's own collapsible card pattern. Two collapsible implementations in the library for similar use cases.                                                                                                                                         | ⚠️       |
| 9   | `ConfirmTableSelection` renders a `StickyFooter` with `isDisabledRightButton={!isValid}` — inconsistent with the rest of this cluster (which uses `isFormValid` correctly) and the DS rule.                                                                                                                                                       | ⚠️       |

**Design system verdict:** Feature-level organism system — no standalone design system entry needed for the configuration UI. The drag-and-drop row pattern used in `DraggableRows` is general-purpose (column reordering, action reordering) and worth documenting under Molecules as a "Reorderable List" pattern. Visual primitives used (Card, Accordion, Sticky Footer) are already documented.

**Action:**

1. `customColors.blueTitle` → `--black` (`#232323`); `customButtons.viewList.private` → `--error`; `customButtons.viewList.standard` → `--primary` — all confirmed, direct swaps
2. Replace `border: 1px solid lightgray` in `Sorting.styles.ts` with `--divider` (`#E3E3E3`)
3. Parameterize `name: 'columns'` and `name: 'actions'` in `PreviewCardDesktop`/`PreviewCardMobile` as props
4. Fix `DragIndicatorIcon` color from `color='disabled'` to `--mid-gray`
5. Fix `ConfirmTableSelection` CTA disable — let the form validate on submit, remove `!isValid` gate
6. Add drag handle spec note to the design system — icon, color, placement

**Effort:** Low for items 2, 4, 5 (token + one-line fixes). Medium for item 3 (prop refactor). Item 1 is a quick engineering lookup.

**Files:** `src/components/ViewManagement/` (multiple sub-directories)

---

### VirtualizedDataTable cluster (VirtualizedDataTable, VirtualizedDesktopTable, VirtualizedMobileTable, cellFormatters, Head, Body, Row, CollapsedRow, LoadingTable ×2)

**Status:** ⚠️ Close — second table implementation that parallels `DataTable`; 1 crash bug, type mismatch, and consolidation opportunity

**Codebase files:** `src/components/VirtualizedDataTable/` (multiple files)

**Background:** A virtualized table using `@tanstack/react-virtual` for row windowing — only renders visible rows in the DOM, making it suitable for large datasets (the Storybook story tests 500 rows). `VirtualizedDataTable` orchestrates desktop/mobile routing and virtualizer setup. `VirtualizedDesktopTable` renders a sticky-header MUI `Table` with pinned columns (via recursive `getStickyLeftPosition` utility) and a sticky right actions column. `VirtualizedMobileTable` renders the same pinned-column + collapse pattern as `DataTable.MobileTable`. Both share a `cellFormatters.tsx` that is a near-copy of `DataTable`'s formatter map but with notable differences.

**Relationship to `DataTable`:** This is a second table implementation with overlapping API surface (`columns`, `data`, `actions`, `drawerOptions`, `primaryUniqueKey`). `DataTable` uses `@tanstack/react-table` for declarative table logic (sorting, column helpers); `VirtualizedDataTable` builds its own table structure using only `@tanstack/react-virtual` for windowing. They serve the same callers but have different capabilities. Callers must currently know which variant to use — there's no unified table component. Consolidation is the right long-term direction.

**Bugs:**

| #   | Bug                                                                                                                                                                                                                                                                                                                                                 | Severity |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | **`geFieldValue` typo in `ChipFormatter`** — calls `geFieldValue(row, field)` but the function is defined as `getFieldValue`. Will throw `ReferenceError: geFieldValue is not defined` at runtime whenever any Chip-type cell is rendered.                                                                                                          | ❌ Crash |
| 2   | **`primaryUniqueKey` returns `string`, `selectedRows` is `number[]`** — `Body.tsx` calls `selectedRows.includes(uniqueId)` where `uniqueId = primaryUniqueKey(row)` (type `string`) and `selectedRows: number[]`. `Array.includes` is type-strict — this comparison will always return `false`. Checkbox selection is silently broken for all rows. | ❌       |
| 3   | **`useEffect` on `JSON.stringify(defaultValue)` in `DropdownFormatter`** — serializing a dep to avoid referential equality issues. Works in practice but is a code smell; better to stabilize the `defaultValue` reference upstream with `useMemo`                                                                                                  | ⚠️       |

**Issues:**

| #   | Issue                                                                                                                                                                                                                                                                | Severity |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 4   | `CheckboxFormatter` wraps its own `FormProvider` / `useForm` — same issue as `DataTable.cellFormatters`. A single table cell checkbox doesn't need RHF.                                                                                                              | ⚠️       |
| 5   | `IFieldTypes.SWITCH` routes to `BooleanFormatter` in `formatterMap` — renders "Yes"/"No" text for a switch field. Same bug as in `DataTable`.                                                                                                                        | ⚠️       |
| 6   | Two separate `cellFormatters.tsx` files — `VirtualizedDataTable` and `DataTable` each have their own. They've already diverged (DROPDOWN is correctly handled here; it routes to `BooleanFormatter` in `DataTable`). Will continue to drift without a shared module. | ⚠️       |
| 7   | `TABLE_HEADER_FONT_SIZE = '16px'` — same wrong value as `DataTable`. DS spec is `14px / 600`.                                                                                                                                                                        | ⚠️       |
| 8   | Empty state renders an inline hardcoded string ("There is no data to show") with `fontWeight: 'bold'` and `theme.palette.grey[100]` background — should use the `EmptyState` or `NoItems` component for consistency.                                                 | ⚠️       |
| 9   | `methods` prop typed as `any` across `VirtualizedDataTable`, `VirtualizedDesktopTable`, `VirtualizedMobileTable`, and `Head` — should be `UseFormReturn<{ selectAll: boolean }>`.                                                                                    | ⚠️       |
| 10  | `setMaxHeight` uses `getBoundingClientRect().top` to compute table height — assumes the table is always in the main viewport scroll context. Will give wrong heights inside a modal, drawer, or any non-viewport scroll container.                                   | ⚠️       |
| 11  | `Typography variant='h4'` in `CollapsedRow` for column labels — same MUI heading-variant-as-body misuse seen elsewhere. Should be `body2` or `body1`.                                                                                                                | ⚠️       |

**Token findings (new callsites on already-tracked tokens):**

| Token                       | New callsite                                                                                               | Already tracked?             |
| --------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `customColors.white`        | `Head.styles.ts` — sticky header bg + action column bg; `Body.styles.ts` — sticky cell bg + action cell bg | ✅                           |
| `customColors.lightGray`    | `Row.styles.ts` — odd row background                                                                       | ✅                           |
| `customColors.gray`         | `Body.styles.ts` — action column separator `::after` border                                                | ✅                           |
| `customColors.cardDisabled` | `cellFormatters.tsx` — `ChipFormatter` fallback chip background                                            | ✅                           |
| `theme.palette.grey[100]`   | `VirtualizedDesktopTable.tsx` — empty state row background                                                 | ✅                           |
| `customText.secondary`      | `Head.styles.ts` + `Head.tsx` — header cell text color                                                     | ✅ (documented in CLAUDE.md) |

No new undocumented tokens.

**Genuine bright spots:**

- `getStickyLeftPosition` recursive utility for cumulative sticky offset calculation — clean and reusable.
- `forwardRef` pattern for exposing the scroll container to the virtualizer is correct.
- Storybook story tests 500 rows by default — good virtualization validation.
- `$isOpen` transient prop on `CollapsedRow` cell — correct `transientOptions` usage.

**Design system verdict:** Same table/list spec as `DataTable` — no new design system entries needed. The visual patterns (pinned columns, mobile collapse, loading skeleton rows, sticky actions) are already documented. The key issue is the existence of two separate table implementations in the library.

**Action:**

1. Fix `geFieldValue` typo → `getFieldValue` in `ChipFormatter` — runtime crash fix, highest priority
2. Fix `primaryUniqueKey` / `selectedRows` type mismatch — either type `selectedRows` as `string[]` or coerce to a consistent type
3. Fix `IFieldTypes.SWITCH` → replace `BooleanFormatter` with a text representation or a dedicated read-only switch formatter
4. Replace inline empty state with `EmptyState`/`NoItems` component
5. `TABLE_HEADER_FONT_SIZE` → `'14px'`
6. Type `methods` as `UseFormReturn<{ selectAll: boolean }>` — remove `any`
7. Longer term: merge `VirtualizedDataTable` and `DataTable` into a single component that supports both TanStack Table features and optional virtualization (via a `virtualize` prop or similar)
8. Consolidate the two `cellFormatters.tsx` files into a single shared module

**Effort:** Items 1–2 are one-line fixes (~15 min). Items 3–6 are low (~1 hour each). Items 7–8 are a medium-to-large engineering project.

**Files:** `src/components/VirtualizedDataTable/` (multiple sub-directories)

---

### Warning

**Status:** ⚠️ Close — correct concept, naming mismatch, 1 spacing token off

**Codebase files:** `src/components/Warning/Warning.tsx`, `Warning.styles.ts`, `Warning.stories.tsx`

**Background:** An icon + text row for inline error or validation messages. Used by `FooterButtons` as the warning slot adjacent to the primary action button in wizards. No background or border-radius — a bare inline row, not a banner. Extends `TypographyProps` so callers can pass `padding`, `sx`, etc. directly.

| #   | Issue                                                                                                                                                                                                                                                                                                              | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | `margin-right: 5px` on the SVG — not on the 8px spacing scale. Should be `4px` (`--space-050`) or `8px` (`--space-100`).                                                                                                                                                                                           | ⚠️       |
| 2   | Named "Warning" but defaults to `error.main` (red). Storybook story overrides it to `success.main` green — icon color is being used to repurpose for non-error states. If multi-purpose is intentional, a `type: 'error' \| 'warning'` prop would be clearer than callers passing `iconProps.sx.color` every time. | ⚠️       |
| 3   | `variant='body1'` hardcoded — confirmed `body1` is set to `16px` in the theme, not `14px`. This component renders 2px too large. Should use `body2` or explicit `fontSize: '14px'`.                                                                                                                                | ❌       |

**Token findings:** `error.main` maps to `--error` (`#FF6060`) — no undocumented tokens.

**Design system verdict:** Implements the "adjacent error message" slot in the Sticky Action Footer pattern — already referenced in the `FooterButtons` audit entry. No standalone DS entry needed. If warning (amber) vs. error (red) are genuinely distinct footer use cases, add a `type` prop with `error` as the default.

**Action:**

1. `margin-right: 5px` → `4px`
2. Add `type: 'error' | 'warning'` prop mapping to `error.main` / `warning.main` — remove reliance on `iconProps.sx.color`
3. `variant='body1'` → `variant='body2'` or explicit `fontSize: '14px'` — confirmed `body1` is `16px` in the theme

**Effort:** Trivial for items 1 and 3. Low for item 2.

**Files:** `src/components/Warning/Warning.tsx`, `Warning.styles.ts`

---

### WeeklyScheduleEditor

**Status:** ⚠️ Close — well-structured feature component, dual state ownership risk, several minor issues

**Codebase files:** `src/components/WeeklyScheduleEditor/WeeklyScheduleEditor.tsx`, `WeeklyScheduleEditor.styles.ts`, `WeeklyScheduleEditor.stories.tsx`

**Background:** A 7-row weekly hours editor for task management settings. Each row: day label, open time dropdown, close time dropdown, "Closed" checkbox. Shows an inline error message when close time ≤ open time. Controlled — parent owns `DaySchedule[]`, component calls `onChange` on every interaction. Wraps its own `FormProvider` because `Dropdown` crashes without one.

| #   | Issue                                                                                                                                                                                                                                                                                                                                                                                                        | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | **Dual state ownership** — `value` prop is the source of truth, but the form (`methods`) holds a parallel copy of all time values, synced via `useEffect` + `prevValueRef` diff on every render cycle. If the parent batches updates or `onChange` is async, the form display and the `value` prop can diverge. Cleaner approach: read display values directly from `value` and drop the form sync entirely. | ⚠️       |
| 2   | **Validation is visual-only** — `hasTimeError` renders a red message but the invalid state is never surfaced to the caller. A parent form can't know the schedule is invalid without re-running the same check. Should include an `isValid` flag in the `onChange` payload or expose an `onValidationChange` callback.                                                                                       | ⚠️       |
| 3   | MUI `Checkbox` used directly instead of the codebase `Checkbox` component — bypasses theme overrides for size and color. `size='small'` resolves to 18px in MUI; DS spec is 20×20px.                                                                                                                                                                                                                         | ⚠️       |
| 4   | `font-size: 13px` on `.MuiSelect-select`, `TimeSeparator`, and `ClosedLabel` label — not a type scale token (14px body or 12px small).                                                                                                                                                                                                                                                                       | ⚠️       |
| 5   | `padding-left: 112px` on `TimeError` — magic number to align error text under the time inputs (100px label + 12px gap). Breaks silently if label width or row gap changes. Should use a hidden spacer matching the `DayLabel` width instead.                                                                                                                                                                 | ⚠️       |
| 6   | `useMemo(() => buildFormDefaults(value), [])` with intentional empty deps (eslint-disabled) — captures initial values only, which is correct. Would be clearer as a `useRef` initialized on mount — `useMemo` with empty deps is semantically misleading.                                                                                                                                                    | ℹ️       |
| 7   | `QueryClientProvider` in all three Storybook stories but the component uses no `@tanstack/react-query` hooks. Copy-paste artifact — can be removed.                                                                                                                                                                                                                                                          | ℹ️       |
| 8   | `Dropdown` used with `label=''` — floating-label pattern with suppressed label. Should migrate to `DropdownWithLabel` as part of the fixed-label migration.                                                                                                                                                                                                                                                  | ⚠️       |
| 9   | `theme.palette.divider` for row borders — MUI built-in. Likely maps to `--divider` (`#E3E3E3`) if the theme override is in place; verify during token cleanup.                                                                                                                                                                                                                                               | ℹ️       |

**Token findings:** `customText.primary`, `customText.secondary`, `error.main` — all documented, no new entries.

**Design system verdict:** Feature component — task management / marina operating hours settings. No design system entry needed. The row-based weekly editor pattern could be worth documenting if it appears in other settings screens, but sufficiently domain-specific for now.

**Action:**

1. Surface validation state to the caller — add `isValid` to the `onChange` payload or add `onValidationChange` callback
2. Replace direct MUI `Checkbox` with the codebase `Checkbox` component
3. `font-size: 13px` → `12px` or `14px` on the three affected elements
4. Replace `padding-left: 112px` on `TimeError` with a structural spacer
5. Remove `QueryClientProvider` from all three Storybook stories
6. Migrate `Dropdown` → `DropdownWithLabel` when the fixed-label migration reaches this component

**Effort:** Low — ~1–2 hours for items 1–5.

**Files:** `src/components/WeeklyScheduleEditor/WeeklyScheduleEditor.tsx`, `WeeklyScheduleEditor.styles.ts`

---

### WhiteBoxWrapper

**Status:** ❌ Delete — zero-value wrapper with wrong design system values

**Codebase files:** `src/components/WhiteBoxWrapper/WhiteBoxWrapper.tsx`, `WhiteBoxWrapper.styles.ts`

**Background:** A `Box` with a white background, padding, and border-radius. No logic, no variants, no theme tokens — three hardcoded CSS values and a children passthrough.

| #   | Issue                                                                                                                | Severity |
| --- | -------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `padding: 15px` — not on the 8px spacing scale. Closest tokens are `12px` (`--space-150`) or `16px` (`--space-200`). | ⚠️       |
| 2   | `border-radius: 5px` — not a design system value (inputs use `8px`, cards use `16px`).                               | ⚠️       |
| 3   | No stories, no design system equivalent — unclear what context this was built for or whether it's still in use.      | 🔍       |

**Decision: delete.** Same situation as `Row` and `ButtonsWrapper` — a few lines of CSS with no abstraction value. Any callsite should be replaced with `Block` (if wrapping a card-shaped surface) or a direct `<Box sx={{ background: '#fff', p: 2, borderRadius: 1 }}>` with correct DS values. The wrong spacing and border-radius mean callers are already getting non-DS output.

**Action:**

1. Find all callsites — replace each with `Block` or a direct `Box` with correct DS values
2. Delete `WhiteBoxWrapper`

**Effort:** Low — ~15–30 mins depending on callsite count.

**Files:** `src/components/WhiteBoxWrapper/WhiteBoxWrapper.tsx`, `WhiteBoxWrapper.styles.ts`

---

## Views

---

### TabsView

**Status:** ⚠️ Close — minor fixes needed; dependency on deprecated component

**Codebase files:** `src/views/TabsView.tsx`

**Background:** A page-level shell for tabbed pages. Composes `CommonTitle` (flagged for deletion), `Tabs`, an optional action button, and an optional mobile `Footer`. Handles the desktop/mobile split: action button sits in the header on desktop, moves to a fixed `Footer` on mobile.

| #   | Issue                                                                                                                                                                                                                        | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Uses `CommonTitle`, which is flagged for deletion. When `CommonTitle` is removed, `TabsView` needs to be updated to use the replacement pattern.                                                                             | ⚠️       |
| 2   | `margin: '0 !important'` on `StyledActionButton` — specificity hack to override `Tabs` internal margin. This is a sign the two components are fighting each other; the fix belongs in `Tabs`, not here.                      | ⚠️       |
| 3   | `Footer` receives `position='fixed'` — works but creates a z-index dependency. Should use the wizard-footer pattern from the design system layout spec (`position: fixed; bottom: 0; border-top: 1px solid var(--divider)`). | ⚠️       |
| 4   | No stories.                                                                                                                                                                                                                  | 🔍       |

**What's right:** The desktop/mobile action button split is the correct pattern per the DS layout spec (inline in header on desktop, fixed footer on mobile). Worth keeping as an established pattern.

**Action:**

1. Update to remove `CommonTitle` dependency when that component is deleted — replace with direct title + breadcrumb markup
2. Fix the `margin: '0 !important'` hack by correcting the margin in `Tabs` instead
3. Verify the `Footer` fixed positioning matches the DS wizard-footer spec

**Effort:** Low — ~1–2 hours, mostly dependent on `CommonTitle` removal timing.

**Files:** `src/views/TabsView.tsx`

---

### RecordView

**Status:** ⚠️ Close — token issues, wrong heading size, dependency on deprecated component

**Codebase files:** `src/views/RecordView.tsx`

**Background:** A generic record detail page wrapper. Provides back button, page title, status chip + dropdown, metadata strip, action buttons, and a children area. Used as the outer shell for entity detail pages (bookings, customers, etc.).

| #   | Issue                                                                                                                                                                                                                                                                                                                                                                                                | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `font-size: 32px` on `Title` — DS spec is `28px / 600` for page headings. This is 4px too large.                                                                                                                                                                                                                                                                                                     | ⚠️       |
| 2   | `color: black` hardcoded on `StatusIconButton` — replace with `var(--black)` or `customText.primary`.                                                                                                                                                                                                                                                                                                | ⚠️       |
| 3   | `customColors.lightGray` on selected/hover status dropdown item — `#F8F8F8`, 1 value off from `--light-gray` (`#F9F9F9`). Replace with `--light-gray`.                                                                                                                                                                                                                                               | ⚠️       |
| 4   | Uses `BackToButton`, which is flagged for deletion. Two instances: one rendered on desktop (hidden on mobile via `display: none`), one on mobile (hidden on desktop). JSX conditional show/hide instead of CSS — the pattern works but duplicates the component. When `BackToButton` is removed, both should be replaced with the DS back-button pattern and a single instance using responsive CSS. | ⚠️       |
| 5   | Status dropdown is a custom implementation (styled `Box` + `MenuItem`) rather than using the DS `Dropdown` component. Inconsistent behavior and style may result.                                                                                                                                                                                                                                    | ⚠️       |
| 6   | No stories.                                                                                                                                                                                                                                                                                                                                                                                          | 🔍       |

**What's right:** The overall structure — back button, title, status, metadata, actions, content — matches the DS record page layout spec. The two-column layout responsibility (main vs. sidebar) is correctly left to the page, not baked into this wrapper.

**Action:**

1. Fix `font-size: 32px` → `28px` on `Title`
2. Replace `color: black` → `customText.primary`
3. Replace `customColors.lightGray` → `customColors.conditionGray` (`--light-gray`)
4. Replace both `BackToButton` instances with a single DS back-button pattern using responsive CSS hide/show
5. Replace custom status dropdown with `Dropdown` component

**Effort:** Low–Medium — ~2–3 hours. Item 4 (BackToButton) is blocked on that component's deletion.

**Files:** `src/views/RecordView.tsx`

---

### FilterListView

**Status:** ⚠️ Close — token issues, title variant unverified; orchestration logic is solid

**Codebase files:** `src/views/FilterListView.tsx`

**Background:** A full-page list orchestrator. Composes `Filters`, `InfiniteScroll`, and `ListView` (card or table mode) with a `FilterGenerator` class for filter config. Handles two distinct empty states: a "never had data" state (shows `emptyStateProps` content) and a "filtered to zero" state (shows the list container with no rows). This two-phase empty state logic is a good pattern worth keeping.

| #   | Issue                                                                                                                                                                                                                                                                                            | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | `customColors.darkGray` for empty state description text — this resolves to `#9E9E9E` in the palette (equivalent to MUI `grey[500]`). This is NOT `--dark-gray` (`#687277`) and is noticeably lighter. The DS spec for secondary text is `--dark-gray`. Replace with `customColors.neutralGray`. | ⚠️       |
| 2   | `customColors.lightGray` for empty state background — `#F8F8F8`, 1 value off from `--light-gray` (`#F9F9F9`). Replace with `customColors.conditionGray`.                                                                                                                                         | ⚠️       |
| 3   | `Typography variant='h1'` for the page title — needs verification. `body1` is set to `16px` in the theme (2px over DS spec), and heading variants may also be misconfigured. Audit the heading variant sizes against the DS type scale before confirming this is correct.                        | ⚠️       |
| 4   | No stories.                                                                                                                                                                                                                                                                                      | 🔍       |

**What's right:** The two-phase empty state (never-had-data vs. filtered-to-zero) is the correct pattern and should be documented in the design system. The `FilterGenerator` class cleanly separates filter config from the view layer. `InfiniteScroll` integration is the correct approach for unbounded lists.

**Design system addition:** The two-phase empty state pattern (never-had-data shows illustration + CTA; filtered-to-zero shows the list container with "no results" inline) should be added to the design system as an Empty State pattern.

**Action:**

1. Replace `customColors.darkGray` → `customColors.neutralGray` for empty state text
2. Replace `customColors.lightGray` → `customColors.conditionGray` for empty state background
3. Audit all heading `Typography` variant sizes in the theme against the DS type scale

**Effort:** Low — ~30–60 mins for token fixes. Type scale audit is a separate, broader task.

**Files:** `src/views/FilterListView.tsx`

---

## Stellar IMS — Generic Component Comparison

The Stellar IMS frontend (`apps/clients/ims-frontend`) is the customer-facing booking portal for the same product family. It lives in the same monorepo and has its own `components/Generic/` folder containing reusable UI components that parallel Molo's `react-components` library.

**Key finding: these libraries were not built independently — they were forked from each other.** The `border: 1px solid lightgray` hardcoded bug appears verbatim in both Molo's `Sorting.styles.ts` and Stellar's `Generic/Sorting/Sorting.tsx`. The `IColumn`/`IActionProps` types from `@/types/dockQueue` underpin both `DataTable` and `Card` in both codebases. The codebases have been diverging ever since.

### Stellar palette vs. Molo palette

Stellar's `src/theme/utils/palette.ts` is a subset of Molo's. Key difference: Stellar's `customColors.lightGray` is already `#F9F9F9` (correct), while Molo's is `#F8F8F8` (1 off). Stellar's palette is slightly cleaner. Both share the same primary, error, text, and input token values.

---

### Component-by-component comparison

| Component          | Stellar                                      | Molo                             | Verdict                                                                                                                                                                                         |
| ------------------ | -------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Button**         | `Generic/Button`                             | `Button`                         | Near-identical MUI wrappers. Stellar defaults `fullWidth=true`, Molo doesn't. Minor API difference — easily reconciled.                                                                         |
| **Input**          | `Generic/Input`                              | `Input`                          | Stellar uses MUI floating label with manual shrink state tracking. Molo has migrated to fixed `ExternalLabel` pattern. Different UX — not directly mergeable until Stellar adopts fixed labels. |
| **Dropdown**       | `Generic/Dropdown`                           | `Dropdown` / `DropdownWithLabel` | Same divergence as Input — Stellar uses floating label, Molo is migrating to fixed.                                                                                                             |
| **Checkbox**       | `Generic/Checkbox`                           | `Checkbox`                       | Nearly identical simplified wrappers around MUI Checkbox. Could share today.                                                                                                                    |
| **Switch**         | `Generic/Switch`                             | `Switch` (FormInputs)            | Nearly identical. Stellar adds `error` prop support. Could share today.                                                                                                                         |
| **Card**           | `Generic/Card`                               | `Card`                           | Both are data-driven mobile cards using a column config + drawer options pattern. Share `IColumn`/`IActionProps` types. Effectively the same component.                                         |
| **DataTable**      | `Generic/DataTable`                          | `DataTable`                      | Both have DesktopTable + MobileTable children, both use TanStack, both import `IColumn` from dockQueue types. Appear to be the same implementation forked at some point.                        |
| **Sorting**        | `Generic/Sorting`                            | `Sorting`                        | **Identical `border: 1px solid lightgray` bug** — confirms these were copy-pasted from the same source. Could share today once token bug is fixed.                                              |
| **ConfirmModal**   | `Generic/ConfirmModal`                       | `ConfirmModal` / `GenericModal`  | Stellar uses `NiceModal` for imperative show/hide. Molo uses prop-driven open pattern. Different modal management approaches — requires picking one system before merging.                      |
| **Stepper**        | `Generic/Stepper`                            | `Stepper`                        | Stellar's Stepper is domain-coupled — imports dock queue types, `GuestsPrint`, `SignModal`, `LaunchStepsEnum`. Not a generic stepper despite the folder name. Cannot share.                     |
| **TimePicker**     | `Generic/TimePicker` + `TimePicker24`        | `TimePicker`                     | Both wrap MUI X. Both face the same deprecated API problem flagged in the Molo audit.                                                                                                           |
| **CardList**       | `Generic/CardList`                           | `CardGrid`                       | Both render a list of Cards. Very likely shareable.                                                                                                                                             |
| **Tooltip**        | `Generic/Tooltip` (ClickableTooltip)         | `Tooltip`                        | Stellar adds click-to-open behavior. Could be merged as a variant.                                                                                                                              |
| **ViewManagement** | `Generic/ListViewMgmt` + `Generic/ViewModal` | `ViewManagement` cluster         | Same purpose — manage saved table/card view configs with column visibility and ordering. Could share with type alignment.                                                                       |
| **CrudBuilder**    | `Generic/CrudBuilder`                        | ❌ no equivalent                 | Stellar has a large filter bar orchestrator (quick filters, search, sort, date range). No Molo equivalent. Biggest Stellar-only component.                                                      |
| **Form**           | `Generic/Form`                               | ❌ (RHF used directly)           | Stellar has a `Form` wrapper component. Molo uses react-hook-form directly with no wrapper.                                                                                                     |
| **WeeklySchedule** | `Generic/FormInputs/WeeklySchedule`          | `WeeklyScheduleEditor`           | Both exist. Likely forkable — needs deeper comparison.                                                                                                                                          |

---

### Recommendation: extract to a shared package before fixing Molo in isolation

The right move is not to fix Molo's `Generic`-equivalent components in isolation. Because both codebases live in the same monorepo and share the same origin, the more valuable work is:

1. **Extract ~8 already-converged components** into a shared `packages/ui` package: `Checkbox`, `Switch`, `Button`, `Card`, `DataTable`, `Sorting`, `CardList`, `Tooltip`
2. **Reconcile the `IColumn` types** — already nearly identical, just need to move to a shared types package
3. **Pick a modal management approach** — prop-driven (Molo) vs. `NiceModal` (Stellar)
4. **Decide on label pattern** — fixed labels (Molo, in progress) vs. floating labels (Stellar, current). Molo is ahead here; Stellar should follow
5. **Then fix token issues once**, in the shared package, rather than fixing the same bugs in two places

**Effort:** Medium — ~1 week engineering to stand up the shared package and migrate the easy components. Prevents the fork from widening further.

**Risk of not doing this:** Every token fix, bug fix, or DS alignment applied to Molo will need to be manually duplicated in Stellar. The `lightgray` border bug is already in both codebases — this pattern will repeat.

---
