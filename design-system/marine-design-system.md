# Marine Design System — Component Reference

All components, patterns, and rules used across Molo prototypes.
Visual style guide (HTML): `~/Storable/marine-design-system.html`
This file: `~/Storable/Marine Design System/marine-design-system.md`

For color tokens, typography, and the HTML boilerplate, see `~/.claude/CLAUDE.md`.

---

## Contents

#### Foundations

- [Color Tokens & Typography](#) — see `~/.claude/CLAUDE.md`
- [Icons](#icons)

#### Atoms

- [Button](#button-component)
- [Form Inputs](#input-component)
- [Phone Input](#phone-input)
- [Time Picker](#time-picker)
- [Time Slot Chip Grid](#time-slot-chip-grid)
- [Search Input](#search-input-with-icon)
- [Autocomplete Search](#autocomplete-search)
- [Checkbox](#checkbox)
- [Radio Button](#radio-button)
- [Radio Card](#radio-card)
- [Switch](#switch)
- [Chip](#chip)
- [Payment Method Summary](#payment-method-summary)
- [Tooltip](#tooltip)
- [Toast Notification](#toast-notification)

#### Molecules

- [Breadcrumbs](#breadcrumbs)
- [Custom Dropdown](#custom-dropdown)
- [Quantity Stepper](#quantity-stepper)
- [Selectable List Item](#selectable-list-item)
- [Selectable List](#selectable-list)
- [Toggle Button Group](#toggle-button-group-1)
- [Menu](#menu)
- [Stepper](#stepper)
- [Tabs](#tabs)
- [Entity Summary Row](#entity-summary-row)

#### Organisms

- [Card — Shaded Header](#card-component-panel--shaded-header)
- [Content Card](#content-card-flat--inline-title)
- [Pricing Rail](#pricing-rail)
- [Table — Desktop / Tablet](#table-component-desktop--tablet)
  - [Variant: Multiselect](#table-variant-multiselect)
- [Table - Mobile](#table---mobile)
- [Card Grid](#card-grid)
- [Empty State](#empty-state)
- [Change History Entry](#change-history-entry)
- [Payment Card Form](#payment-card-form)
- [Confirmation Modal](#confirmation-modal)
- [Content Modal (Desktop)](#content-modal-desktop--tablet)
- [Bottom Sheet (Mobile)](#bottom-sheet-modal-mobile)
- [Side Drawer](#side-drawer)
- [Sticky Action Footer](#sticky-action-footer-web--edit-mode)

#### Templates

- [Molo Navigation](#sidebar-navigation-operator)
- [Stellar / Rentals Navigation](#rentals-navigation-bar)
- [Mobile Page Header](#mobile-page-header)
- [Web Page Header](#web-page-header)
- [Page Layout Templates](#) — see `~/Storable/Marine Design System/layout.md`

#### Utilities

- [Responsive Breakpoints & General Rules](#responsive-breakpoints)
- [Animation Patterns](#animation-patterns)
- [Meta Bar](#meta-bar-prototype-state-switcher)

---

## Foundations

### Icons

Custom SVG icons used in place of Material Icons for consistency. Always use `fill="currentColor"` so the icon inherits color from its parent.

#### Edit (Pencil)

Used for edit buttons, card header actions, and inline edit triggers.

```html
<svg
  xmlns="http://www.w3.org/2000/svg"
  width="18"
  height="18"
  viewBox="0 0 24 24"
  fill="none"
>
  <path
    d="M14.06 9.02L14.98 9.94L5.92 19H5V18.08L14.06 9.02ZM17.66 3C17.41 3 17.15 3.1 16.96 3.29L15.13 5.12L18.88 8.87L20.71 7.04C21.1 6.65 21.1 6.02 20.71 5.63L18.37 3.29C18.17 3.09 17.92 3 17.66 3ZM14.06 6.19L3.29289 16.9571C3.10536 17.1446 3 17.399 3 17.6642V20C3 20.5523 3.44772 21 4 21H6.33579C6.601 21 6.85536 20.8946 7.04289 20.7071L17.81 9.94L14.06 6.19Z"
    fill="currentColor"
  />
</svg>
```

**Rules:**

- Default size: `18×18`
- Color is always inherited via `currentColor` — set color on the parent button/element
- Use inside `.kebab-btn` or `.icon-btn` wrappers — never place bare in a flex row without a button wrapper

---

#### Delete (Trash)

Used for destructive row actions — note deletion, accessory removal, unit removal. Always `fill="#FF6060"` (error red).

```html
<svg
  xmlns="http://www.w3.org/2000/svg"
  width="14"
  height="18"
  viewBox="0 0 14 18"
  fill="none"
>
  <path
    d="M1 16C1 17.1 1.9 18 3 18H11C12.1 18 13 17.1 13 16V6C13 4.9 12.1 4 11 4H3C1.9 4 1 4.9 1 6V16ZM4 6H10C10.55 6 11 6.45 11 7V15C11 15.55 10.55 16 10 16H4C3.45 16 3 15.55 3 15V7C3 6.45 3.45 6 4 6ZM10.5 1L9.79 0.29C9.61 0.11 9.35 0 9.09 0H4.91C4.65 0 4.39 0.11 4.21 0.29L3.5 1H1C0.45 1 0 1.45 0 2C0 2.55 0.45 3 1 3H13C13.55 3 14 2.55 14 2C14 1.45 13.55 1 13 1H10.5Z"
    fill="#FF6060"
  />
</svg>
```

**Rules:**

- Fixed color `#FF6060` — does not use `currentColor`
- Default size: `14×18`
- Always wrapped in `.icon-btn` or `.kebab-btn`

---

#### Settings (Cog)

Used in `.manage-btn` text buttons alongside "Manage" — for Accessories, Guests, POS Items, etc. Uses `currentColor` so it inherits the button's primary blue.

```html
<svg
  xmlns="http://www.w3.org/2000/svg"
  width="16"
  height="16"
  viewBox="0 0 20 20"
  fill="none"
>
  <path
    d="M16.1917 10.8166C16.225 10.55 16.25 10.2833 16.25 9.99996C16.25 9.71663 16.225 9.44996 16.1917 9.18329L17.95 7.80829C18.1083 7.68329 18.15 7.45829 18.05 7.27496L16.3833 4.39163C16.3083 4.25829 16.1667 4.18329 16.0167 4.18329C15.9667 4.18329 15.9167 4.19163 15.875 4.20829L13.8 5.04163C13.3667 4.70829 12.9 4.43329 12.3917 4.22496L12.075 2.01663C12.05 1.81663 11.875 1.66663 11.6667 1.66663H8.33332C8.12499 1.66663 7.94999 1.81663 7.92499 2.01663L7.60832 4.22496C7.09999 4.43329 6.63332 4.71663 6.19999 5.04163L4.12499 4.20829C4.07499 4.19163 4.02499 4.18329 3.97499 4.18329C3.83332 4.18329 3.69166 4.25829 3.61666 4.39163L1.94999 7.27496C1.84165 7.45829 1.89165 7.68329 2.04999 7.80829L3.80832 9.18329C3.77499 9.44996 3.74999 9.72496 3.74999 9.99996C3.74999 10.275 3.77499 10.55 3.80832 10.8166L2.04999 12.1916C1.89165 12.3166 1.84999 12.5416 1.94999 12.725L3.61666 15.6083C3.69166 15.7416 3.83332 15.8166 3.98332 15.8166C4.03332 15.8166 4.08332 15.8083 4.12499 15.7916L6.19999 14.9583C6.63332 15.2916 7.09999 15.5666 7.60832 15.775L7.92499 17.9833C7.94999 18.1833 8.12499 18.3333 8.33332 18.3333H11.6667C11.875 18.3333 12.05 18.1833 12.075 17.9833L12.3917 15.775C12.9 15.5666 13.3667 15.2833 13.8 14.9583L15.875 15.7916C15.925 15.8083 15.975 15.8166 16.025 15.8166C16.1667 15.8166 16.3083 15.7416 16.3833 15.6083L18.05 12.725C18.15 12.5416 18.1083 12.3166 17.95 12.1916L16.1917 10.8166V10.8166ZM14.5417 9.39163C14.575 9.64996 14.5833 9.82496 14.5833 9.99996C14.5833 10.175 14.5667 10.3583 14.5417 10.6083L14.425 11.55L15.1667 12.1333L16.0667 12.8333L15.4833 13.8416L14.425 13.4166L13.5583 13.0666L12.8083 13.6333C12.45 13.9 12.1083 14.1 11.7667 14.2416L10.8833 14.6L10.75 15.5416L10.5833 16.6666H9.41666L9.25832 15.5416L9.12499 14.6L8.24165 14.2416C7.88332 14.0916 7.54999 13.9 7.21665 13.65L6.45832 13.0666L5.57499 13.425L4.51666 13.85L3.93332 12.8416L4.83332 12.1416L5.57499 11.5583L5.45832 10.6166C5.43332 10.3583 5.41665 10.1666 5.41665 9.99996C5.41665 9.83329 5.43332 9.64163 5.45832 9.39163L5.57499 8.44996L4.83332 7.86663L3.93332 7.16663L4.51666 6.15829L5.57499 6.58329L6.44165 6.93329L7.19165 6.36663C7.54999 6.09996 7.89165 5.89996 8.23332 5.75829L9.11665 5.39996L9.24999 4.45829L9.41666 3.33329H10.575L10.7333 4.45829L10.8667 5.39996L11.75 5.75829C12.1083 5.90829 12.4417 6.09996 12.775 6.34996L13.5333 6.93329L14.4167 6.57496L15.475 6.14996L16.0583 7.15829L15.1667 7.86663L14.425 8.44996L14.5417 9.39163ZM9.99999 6.66663C8.15832 6.66663 6.66665 8.15829 6.66665 9.99996C6.66665 11.8416 8.15832 13.3333 9.99999 13.3333C11.8417 13.3333 13.3333 11.8416 13.3333 9.99996C13.3333 8.15829 11.8417 6.66663 9.99999 6.66663ZM9.99999 11.6666C9.08332 11.6666 8.33332 10.9166 8.33332 9.99996C8.33332 9.08329 9.08332 8.33329 9.99999 8.33329C10.9167 8.33329 11.6667 9.08329 11.6667 9.99996C11.6667 10.9166 10.9167 11.6666 9.99999 11.6666Z"
    fill="currentColor"
  />
</svg>
```

**Rules:**

- Default size: `16×16` (viewBox `0 0 20 20`)
- Always `fill="currentColor"` — inherits color from parent button
- Used inside `.manage-btn` text buttons, never standalone

---

#### Chevron

Used for dropdowns, accordions, expand/collapse controls, and navigation breadcrumbs. Default color `#646D72` (dark-gray). For animated rotation (e.g. open/close), wrap in a container and rotate the container — do not transform the SVG directly.

```html
<svg
  xmlns="http://www.w3.org/2000/svg"
  width="12"
  height="7"
  viewBox="0 0 12 7"
  fill="none"
>
  <path
    d="M9.4625 0.2925L5.5825 4.1725L1.7025 0.2925C1.3125 -0.0975 0.6825 -0.0975 0.2925 0.2925C-0.0975 0.6825 -0.0975 1.3125 0.2925 1.7025L4.8825 6.2925C5.2725 6.6825 5.9025 6.6825 6.2925 6.2925L10.8825 1.7025C11.2725 1.3125 11.2725 0.6825 10.8825 0.2925C10.4925 -0.0875 9.8525 -0.0975 9.4625 0.2925Z"
    fill="#646D72"
  />
</svg>
```

**Rules:**

- Default size: `12×7`
- Default color: `#646D72` — use `fill="currentColor"` when it needs to inherit from a parent (e.g. inside a colored button)
- Points down at rest — rotate `-90deg` for collapsed/right-pointing state
- For `background-image` use in CSS (selects, nav links), URL-encode as `%23646D72`

---

#### Search

Used inside `.search-input-wrap` for search fields. Fixed color `#6D787B` (dark-gray) — does not use `currentColor`.

```html
<svg
  xmlns="http://www.w3.org/2000/svg"
  width="15"
  height="15"
  viewBox="0 0 15 15"
  fill="none"
>
  <path
    d="M10.4172 9.16719H9.75885L9.52552 8.94219C10.5255 7.77552 11.0422 6.18385 10.7589 4.49219C10.3672 2.17552 8.43385 0.325521 6.10052 0.042188C2.57552 -0.391145 -0.391145 2.57552 0.042188 6.10052C0.325521 8.43385 2.17552 10.3672 4.49219 10.7589C6.18385 11.0422 7.77552 10.5255 8.94219 9.52552L9.16719 9.75885V10.4172L12.7089 13.9589C13.0505 14.3005 13.6089 14.3005 13.9505 13.9589C14.2922 13.6172 14.2922 13.0589 13.9505 12.7172L10.4172 9.16719ZM5.41719 9.16719C3.34219 9.16719 1.66719 7.49219 1.66719 5.41719C1.66719 3.34219 3.34219 1.66719 5.41719 1.66719C7.49219 1.66719 9.16719 3.34219 9.16719 5.41719C9.16719 7.49219 7.49219 9.16719 5.41719 9.16719Z"
    fill="#6D787B"
  />
</svg>
```

#### Person (Profile)

Used next to a selected customer's name. Fixed color `#232323` (black) — does not use `currentColor`.

```html
<svg
  xmlns="http://www.w3.org/2000/svg"
  width="20"
  height="20"
  viewBox="0 0 20 20"
  fill="none"
>
  <path
    d="M9.99998 10C11.8416 10 13.3333 8.50837 13.3333 6.66671C13.3333 4.82504 11.8416 3.33337 9.99998 3.33337C8.15831 3.33337 6.66665 4.82504 6.66665 6.66671C6.66665 8.50837 8.15831 10 9.99998 10ZM9.99998 5.00004C10.9166 5.00004 11.6666 5.75004 11.6666 6.66671C11.6666 7.58337 10.9166 8.33337 9.99998 8.33337C9.08331 8.33337 8.33331 7.58337 8.33331 6.66671C8.33331 5.75004 9.08331 5.00004 9.99998 5.00004ZM9.99998 10.8334C7.77498 10.8334 3.33331 11.95 3.33331 14.1667V15.8334C3.33331 16.2917 3.70831 16.6667 4.16665 16.6667H15.8333C16.2916 16.6667 16.6666 16.2917 16.6666 15.8334V14.1667C16.6666 11.95 12.225 10.8334 9.99998 10.8334ZM15 15H4.99998V14.175C5.16665 13.575 7.74998 12.5 9.99998 12.5C12.25 12.5 14.8333 13.575 15 14.1667V15Z"
    fill="#232323"
  />
</svg>
```

**Rules:**

- Default size: `20×20`
- Fixed color `#232323` — does not use `currentColor`

---

## Atoms

### Button

**MUI base:** `Button` (`@mui/material`)
**Import:** `import { Button } from '@storable/ui'`
**Deprecated alternatives:** none

---

#### Variants

| DS variant | MUI `variant` | MUI `color` | When to use                                                   |
| ---------- | ------------- | ----------- | ------------------------------------------------------------- |
| Primary    | `contained`   | `primary`   | Default call-to-action — one per view                         |
| Secondary  | `outlined`    | `primary`   | Secondary actions alongside a primary button                  |
| Danger     | `contained`   | `error`     | Destructive actions (delete, remove, cancel booking)          |
| Text       | `text`        | `primary`   | Low-emphasis inline actions (e.g. "Adjust Taxes", "Add Item") |

---

#### Props

| Prop        | Type                                  | Default       | Notes                                                                                                 |
| ----------- | ------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------- |
| `variant`   | `'contained' \| 'outlined' \| 'text'` | `'contained'` |                                                                                                       |
| `color`     | `'primary' \| 'error'`                | `'primary'`   | Use `'error'` for the Danger variant                                                                  |
| `disabled`  | `boolean`                             | `false`       |                                                                                                       |
| `isLoading` | `boolean`                             | `false`       | Custom prop — not native MUI. Hides label, shows centered spinner. Always sets `disabled` internally. |
| `fullWidth` | `boolean`                             | `false`       |                                                                                                       |
| `startIcon` | `ReactNode`                           | —             | Icon rendered before the label                                                                        |
| `endIcon`   | `ReactNode`                           | —             | Icon rendered after the label                                                                         |
| `onClick`   | `() => void`                          | —             | Optional — not required for `type="submit"` buttons inside forms                                      |
| `type`      | `'button' \| 'submit' \| 'reset'`     | `'button'`    |                                                                                                       |
| `children`  | `ReactNode`                           | —             | Button label                                                                                          |

---

#### Visual spec

| State    | Primary                          | Secondary                                 | Danger                      | Text                                        |
| -------- | -------------------------------- | ----------------------------------------- | --------------------------- | ------------------------------------------- |
| Default  | `--primary` bg, white text       | transparent bg, `--primary` border + text | `--error` bg, white text    | no bg/border, `--primary` text              |
| Hover    | `--primary-hover` (`#397595`) bg | `--primary-tint` (`#EAF8FF`) bg           | `#E05555` bg                | `--primary-hover` text, no underline        |
| Disabled | `opacity: 0.4`                   | `opacity: 0.4`                            | `opacity: 0.4`              | `--mid-gray` text                           |
| Loading  | white spinner, label hidden      | `--primary` spinner, label hidden         | white spinner, label hidden | — (text buttons don't have a loading state) |

All variants: `14px / 600`, `border-radius: 100px`, `min-height: 40px`, `padding: 0 16px`, `min-width: 80px`. No box shadow on any state.

---

#### Loading state

Used during async operations (save, submit, delete). The button stays the same width while loading — the label is hidden but still takes up space, and a spinner appears centered in its place.

- Always `disabled` while loading — prevents double-submit
- Use `visibility: hidden` on the label, never `display: none` — width must not change
- Spinner is `16×16px`, centered via `position: absolute`
- Spinner color: white for Primary and Danger; `--primary` for Secondary
- Text variant has no loading state

---

#### Theme overrides (`MuiButton.ts`)

```ts
MuiButton: {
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
      '&:hover': { backgroundColor: '#397595' }, // --primary-hover
    },
    outlinedPrimary: {
      '&:hover': { backgroundColor: '#EAF8FF' }, // --primary-tint
    },
    containedError: {
      '&:hover': { backgroundColor: '#E05555' },
    },
  },
},
```

- `minHeight` not `height` — allows the button to grow if a label wraps (e.g. long translated strings)
- `boxShadow: 'none'` on both root and hover — MUI adds a shadow on hover for contained buttons by default
- Secondary hover must be scoped to `outlinedPrimary` only — a root-level hover background bleeds onto contained buttons

---

#### Prototype CSS

> For use in HTML prototypes only. Not a reference for engineering.

```html
<!-- Primary -->
<button class="btn btn-primary">Label</button>

<!-- Secondary -->
<button class="btn btn-secondary">Label</button>

<!-- Danger -->
<button class="btn btn-danger">Label</button>

<!-- Text -->
<button class="text-btn">Adjust Taxes</button>
<button class="text-btn">
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
    <path
      d="M7 1v12M1 7h12"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
    />
  </svg>
  Add Item
</button>

<!-- With icon -->
<button class="btn btn-primary"><svg>…</svg> Label</button>

<!-- Disabled -->
<button class="btn btn-primary" disabled>Label</button>
<button class="text-btn" disabled>Send to Queue</button>

<!-- Loading -->
<button class="btn btn-primary btn-loading" disabled>
  <span class="btn-label">Save Changes</span>
</button>

<!-- Full-width -->
<button class="btn btn-primary" style="width:100%;justify-content:center;">
  Label
</button>
```

```css
.btn {
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  font-weight: 600;
  padding: 0 16px;
  min-height: 40px;
  min-width: 80px;
  border-radius: 100px;
  border: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
  transition: background 0.15s;
}
.btn-primary {
  background: var(--primary);
  color: white;
}
.btn-primary:hover {
  background: var(--primary-hover);
}
.btn-secondary {
  background: transparent;
  color: var(--primary);
  border: 1px solid var(--primary);
}
.btn-secondary:hover {
  background: var(--primary-tint);
}
.btn-danger {
  background: var(--error);
  color: white;
}
.btn-danger:hover {
  background: #e05555;
}
.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* Loading */
.btn-loading {
  position: relative;
  cursor: not-allowed;
}
.btn-loading .btn-label {
  visibility: hidden;
}
.btn-loading::after {
  content: '';
  position: absolute;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid transparent;
  animation: btn-spin 0.7s linear infinite;
}
.btn-primary.btn-loading::after {
  border-top-color: white;
  border-right-color: white;
}
.btn-secondary.btn-loading::after {
  border-top-color: var(--primary);
  border-right-color: var(--primary);
}
.btn-danger.btn-loading::after {
  border-top-color: white;
  border-right-color: white;
}
@keyframes btn-spin {
  to {
    transform: rotate(360deg);
  }
}

/* Text variant */
.text-btn {
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: var(--primary);
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.text-btn:hover {
  color: var(--primary-hover);
}
.text-btn:disabled {
  color: var(--mid-gray);
  cursor: not-allowed;
}
```

---

### Input

**MUI base:** `OutlinedInput` (`@mui/material`) — not `TextField`
**Import:** `import { Input, ExternalLabel } from '@storable/ui'`
**Deprecated alternatives:** `InputWithLabel` (use `Input` + `ExternalLabel` instead)

`TextField` bundles the label inside the input and uses a floating label pattern — incompatible with this design system. Always use `OutlinedInput` (wrapped as `Input`) paired with `ExternalLabel` above it. Every input in the product follows this pattern.

---

#### Usage pattern

```tsx
<ExternalLabel label="Marina name" required>
  <Input placeholder="Enter name" />
</ExternalLabel>

// With helper text
<ExternalLabel label="Notes">
  <Input multiline rows={3} placeholder="Add notes…" />
  <InputHelper helperText="Optional — visible to staff only" />
</ExternalLabel>

// With error
<ExternalLabel label="Email">
  <Input error />
  <InputHelper error errorText="Enter a valid email address" />
</ExternalLabel>
```

---

#### ExternalLabel props

| Prop       | Type        | Default | Notes                                                                        |
| ---------- | ----------- | ------- | ---------------------------------------------------------------------------- |
| `label`    | `ReactNode` | —       | Required                                                                     |
| `required` | `boolean`   | `false` | Renders a red asterisk after the label                                       |
| `disabled` | `boolean`   | `false` | Label color shifts to `--text-disabled`                                      |
| `tooltip`  | `ReactNode` | —       | Renders an info icon next to the label that reveals tooltip content on hover |
| `children` | `ReactNode` | —       | The input field(s) and any helper/error text                                 |

---

#### Input props

| Prop             | Type                                                    | Default  | Notes                                                                                   |
| ---------------- | ------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------- |
| `value`          | `string`                                                | —        |                                                                                         |
| `defaultValue`   | `string`                                                | —        |                                                                                         |
| `onChange`       | `(e: ChangeEvent) => void`                              | —        |                                                                                         |
| `placeholder`    | `string`                                                | —        |                                                                                         |
| `disabled`       | `boolean`                                               | `false`  |                                                                                         |
| `readOnly`       | `boolean`                                               | `false`  | Renders as a styled read-only display — see Read-only state below                       |
| `error`          | `boolean`                                               | `false`  | Red border; pair with `InputHelper` to show the error message                           |
| `type`           | `'text' \| 'password' \| 'email' \| 'number' \| 'date'` | `'text'` | Password type renders a show/hide toggle via `endAdornment` automatically               |
| `startAdornment` | `ReactNode`                                             | —        | Icon or text rendered inside the left edge of the input                                 |
| `endAdornment`   | `ReactNode`                                             | —        | Icon or text rendered inside the right edge; password type uses this slot automatically |
| `multiline`      | `boolean`                                               | `false`  | Renders a `textarea` instead of a single-line input                                     |
| `rows`           | `number`                                                | `3`      | Only relevant when `multiline={true}`                                                   |
| `fullWidth`      | `boolean`                                               | `false`  |                                                                                         |

---

#### InputHelper props

| Prop         | Type      | Default | Notes                                                         |
| ------------ | --------- | ------- | ------------------------------------------------------------- |
| `helperText` | `string`  | —       | Gray helper text rendered below the input                     |
| `error`      | `boolean` | `false` | When true, renders `errorText` instead of `helperText` in red |
| `errorText`  | `string`  | —       | Error message — only shown when `error={true}`                |

---

#### Visual spec

| State     | Border                                            | Background                 | Notes                                             |
| --------- | ------------------------------------------------- | -------------------------- | ------------------------------------------------- |
| Empty     | `--mid-gray` (`#C1C3C4`)                          | white                      | Placeholder text in `--dark-gray`                 |
| Filled    | `--dark-gray` (`#687277`)                         | white                      | Border darkens when field has a value             |
| Focused   | `--primary` (`#1E6286`) + `3px` primary tint ring | white                      | `box-shadow: 0 0 0 3px rgba(30,98,134,0.12)`      |
| Error     | `--error` (`#FF6060`)                             | white                      | Error message shown below via `InputHelper`       |
| Disabled  | `--mid-gray`                                      | `--light-gray` (`#F9F9F9`) | `cursor: not-allowed`                             |
| Read-only | none                                              | `--light-gray`             | Pill shape (`border-radius: 4px`), no interaction |

All states: `height: 40px`, `border-radius: 8px`, `padding: 8px 12px`, `14px / 400`.
Textarea: `min-height: 88px`, `resize: vertical`, same border and focus rules.

**Read-only vs disabled:**

- **Read-only** — value is auto-populated by the system and cannot be changed in this context. Renders as a styled `div`, not an `input`. No border, `--light-gray` background, `border-radius: 4px`.
- **Disabled** — field exists but is temporarily inactive. Retains the input border shape. Use when the field will become editable under different conditions (e.g. after toggling an option).

**Required fields:** Always mark with a red asterisk via `ExternalLabel required` — never black, never gray, never applied manually. Applies to all input types.

---

#### Theme overrides (`MuiOutlinedInput.ts`)

```ts
MuiOutlinedInput: {
  styleOverrides: {
    root: {
      fontFamily: "'Maven Pro', sans-serif",
      fontSize: '14px',
      borderRadius: '8px',
      '& .MuiOutlinedInput-notchedOutline': {
        borderColor: '#C1C3C4', // --mid-gray
      },
      '&:hover .MuiOutlinedInput-notchedOutline': {
        borderColor: '#C1C3C4',
      },
      '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
        borderColor: '#1E6286', // --primary
        borderWidth: '1px',
        boxShadow: '0 0 0 3px rgba(30,98,134,0.12)',
      },
      '&.Mui-error .MuiOutlinedInput-notchedOutline': {
        borderColor: '#FF6060', // --error
      },
      '&.Mui-disabled .MuiOutlinedInput-notchedOutline': {
        borderColor: '#C1C3C4',
      },
      '&.Mui-disabled': {
        backgroundColor: '#F9F9F9', // --light-gray
      },
    },
    input: {
      padding: '8px 12px',
      height: '24px',
      color: '#232323', // --black
      '&::placeholder': { color: '#687277', opacity: 1 }, // --dark-gray
    },
  },
},
```

The filled border state (`--dark-gray` border when the field has a value and is not focused) cannot be handled in the theme — it requires runtime value detection. The `Input` component applies a `.has-value` class when `value` is non-empty, which the theme targets via `'&.has-value .MuiOutlinedInput-notchedOutline': { borderColor: '#687277' }`.

`MuiInputLabel.ts` overrides are dead code — the floating label pattern has been removed. Delete them.

---

#### Prototype CSS

> For use in HTML prototypes only. Not a reference for engineering.

```html
<!-- Standard input -->
<div class="field">
  <label class="field-label"
    >Label <span style="color:var(--error);">*</span></label
  >
  <input class="form-input" type="text" placeholder="Placeholder" />
  <span class="field-hint">Helper text</span>
</div>

<!-- Textarea -->
<div class="field">
  <label class="field-label">Label</label>
  <textarea class="form-input form-textarea" placeholder="Notes…"></textarea>
</div>

<!-- Read-only -->
<div class="field">
  <label class="field-label">Label</label>
  <div class="form-input-readonly">Auto-populated value</div>
</div>

<!-- Disabled -->
<div class="field">
  <label class="field-label">Label</label>
  <input class="form-input" type="text" disabled value="Locked value" />
</div>

<!-- Password -->
<div class="field">
  <label class="field-label"
    >Password <span style="color:var(--error);">*</span></label
  >
  <div class="form-input-wrap">
    <input
      class="form-input form-input-icon-right"
      type="password"
      placeholder="Enter password"
    />
    <button
      type="button"
      class="form-input-icon-btn"
      onclick="togglePassword(this)"
      aria-label="Show password"
    >
      <svg
        class="pw-eye-show"
        xmlns="http://www.w3.org/2000/svg"
        height="20px"
        viewBox="0 -960 960 960"
        width="20px"
        fill="currentColor"
      >
        <path
          d="M480-320q75 0 127.5-52.5T660-500q0-75-52.5-127.5T480-680q-75 0-127.5 52.5T300-500q0 75 52.5 127.5T480-320Zm0-72q-45 0-76.5-31.5T372-500q0-45 31.5-76.5T480-608q45 0 76.5 31.5T588-500q0 45-31.5 76.5T480-392Zm0 192q-146 0-264-83T40-500q58-134 176-217t264-83q146 0 264 83t176 217q-58 134-176 217t-264 83Zm0-300Zm0 220q113 0 207.5-59.5T832-500q-50-101-144.5-160.5T480-720q-113 0-207.5 59.5T128-500q50 101 144.5 160.5T480-280Z"
        />
      </svg>
      <svg
        class="pw-eye-hide"
        xmlns="http://www.w3.org/2000/svg"
        height="20px"
        viewBox="0 -960 960 960"
        width="20px"
        fill="currentColor"
        style="display:none"
      >
        <path
          d="m644-428-58-58q9-47-27-88t-93-32l-58-58q17-8 34.5-12t37.5-4q75 0 127.5 52.5T660-500q0 20-4 37.5T644-428Zm128 126-58-56q38-29 67.5-63.5T832-500q-50-101-143.5-160.5T480-720q-29 0-57 4t-55 12l-62-62q41-17 84-25.5t90-8.5q151 0 269 83.5T940-500q-23 54-60 99t-108 99Zm20 246L56-792l56-56 736 736-56 56ZM480-280q-134 0-238.5-74T53-534l-13-34 13-34q31-69 77-120.5T227-805l169 169q-14 14-22.5 31.5T365-568q0 75 52.5 127.5T545-388q19 0 36.5-8.5T613-419l169 169q-42 22-86.5 34T480-204v-76Zm0 0"
        />
      </svg>
    </button>
  </div>
</div>

<!-- Error -->
<div class="field">
  <label class="field-label">Label</label>
  <input class="form-input form-input-error" type="text" />
  <span class="field-error-msg">Error message</span>
</div>

<!-- With tooltip on label -->
<div class="field">
  <div class="field-label-wrap">
    <label class="field-label">Label</label>
    <div class="tooltip-wrap field-tooltip-icon">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        height="16px"
        viewBox="0 -960 960 960"
        width="16px"
        fill="currentColor"
      >
        <path
          d="M440-280h80v-240h-80v240Zm68.5-331.5Q520-623 520-640t-11.5-28.5Q497-680 480-680t-28.5 11.5Q440-657 440-640t11.5 28.5Q463-600 480-600t28.5-11.5ZM480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z"
        />
      </svg>
      <div class="tooltip">Tooltip text here</div>
    </div>
  </div>
  <input class="form-input" type="text" placeholder="Placeholder" />
</div>
```

```css
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.field-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
}
.field-label-wrap {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.field-tooltip-icon {
  display: flex;
  align-items: center;
  color: var(--dark-gray);
  cursor: default;
}
.form-input {
  height: 40px;
  padding: 8px 12px;
  border: 1px solid var(--mid-gray);
  border-radius: 8px;
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  color: var(--black);
  background: white;
  outline: none;
  transition: border-color 0.15s;
}
.form-input:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(30, 98, 134, 0.12);
}
.form-input:not(select):not([type='date']):not(:placeholder-shown):not(
    :focus
  ):not(.form-input-error) {
  border-color: var(--dark-gray);
}
input[type='date'][data-has-value]:not(:focus):not(.form-input-error) {
  border-color: var(--dark-gray);
}
input[type='date']::-webkit-datetime-edit {
  text-transform: uppercase;
}
input[type='date']:not([data-has-value])::-webkit-datetime-edit {
  color: var(--dark-gray);
}
input[type='date'][data-has-value]::-webkit-datetime-edit {
  color: var(--black);
}
.form-input:disabled {
  background: var(--light-gray);
  color: var(--dark-gray);
  cursor: not-allowed;
}
.form-input-readonly {
  height: 40px;
  padding: 8px 12px;
  background: var(--light-gray);
  border-radius: 4px;
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  color: var(--black);
  display: flex;
  align-items: center;
}
.form-input-error {
  border-color: var(--error);
}
.form-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.form-input-wrap .form-input {
  flex: 1;
}
.form-input-icon-right {
  padding-right: 40px;
}
.form-input-icon-btn {
  position: absolute;
  right: 8px;
  background: none;
  border: none;
  padding: 4px;
  cursor: pointer;
  color: var(--dark-gray);
  display: flex;
  align-items: center;
  border-radius: 4px;
}
.form-input-icon-btn:hover {
  color: var(--black);
}
.form-textarea {
  height: auto;
  min-height: 88px;
  padding: 8px 12px;
  resize: vertical;
}
.field-hint {
  font-size: 12px;
  color: var(--dark-gray);
}
.field-error-msg {
  font-size: 12px;
  color: var(--error);
}
```

**Password field:** Wrap input in `.form-input-wrap`, add `.form-input-icon-right` to the `<input>` for right padding, and place a `.form-input-icon-btn` button inside the wrapper. Toggle between the show/hide eye SVG icons on click; swap `type="password"` ↔ `type="text"` on the input. Icon color is `--dark-gray`, darkens to `--black` on hover.

**iOS zoom prevention** — add to your mobile media query to prevent iOS from zooming into inputs:

```css
@media (max-width: 640px) {
  input,
  select,
  textarea {
    font-size: 16px !important;
  }
}
```

---

### Phone Input

A phone number input with an inline country picker. Uses the same fixed label + 40px input appearance as all other form fields. The country picker sits as a left adornment inside the input — a flag + dropdown chevron, separated from the number field by a vertical divider.

```html
<div class="field">
  <label class="field-label"
    >Phone Number <span style="color:var(--error);">*</span></label
  >
  <div class="phone-input-wrap">
    <div class="phone-country-picker">
      <img class="phone-flag" src="https://flagcdn.com/w20/us.png" alt="US" />
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="16"
        height="16"
        viewBox="0 0 20 20"
        fill="none"
      >
        <path
          d="M5 7.5L10 12.5L15 7.5"
          stroke="#646D72"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </div>
    <div class="phone-divider"></div>
    <input
      class="phone-number-input"
      type="tel"
      placeholder="+1 (555) 000-0000"
    />
  </div>
</div>
```

```css
.phone-input-wrap {
  display: flex;
  align-items: center;
  height: 40px;
  border: 1px solid var(--mid-gray);
  border-radius: 8px;
  background: white;
  overflow: hidden;
  transition: border-color 0.15s;
}
.phone-input-wrap:focus-within {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(30, 98, 134, 0.12);
}
.phone-input-wrap.has-value {
  border-color: var(--dark-gray);
}
.phone-input-wrap.has-value:focus-within {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(30, 98, 134, 0.12);
}
.phone-input-wrap.error {
  border-color: var(--error);
}
.phone-country-picker {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  cursor: pointer;
  height: 100%;
  flex-shrink: 0;
}
.phone-flag {
  width: 20px;
  height: auto;
  display: block;
}
.phone-divider {
  width: 1px;
  height: 24px;
  background: var(--mid-gray);
  flex-shrink: 0;
}
.phone-input-wrap.has-value .phone-divider {
  background: var(--dark-gray);
}
.phone-number-input {
  flex: 1;
  border: none;
  outline: none;
  padding: 0 12px;
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  color: var(--black);
  background: transparent;
}
```

**States:**

- **Empty/default** — `--mid-gray` border, `--mid-gray` picker divider
- **Filled** — `--dark-gray` border, `--dark-gray` picker divider
- **Focus** — `--primary` border + focus ring, regardless of filled state
- **Error** — `--error` border; use with error message below
- **Disabled** — `--light-gray` background, `--dark-gray` text, `not-allowed` cursor

**Country picker dropdown:** Opens a scrollable list of countries with flag, name, and dial code. 300px tall, 360px wide. Positioned below-left of the trigger. Each row: 40px height, 8px horizontal padding, flag (20px) + country name + dial code in `--dark-gray`.

**In React:** Use the `PhoneInput` component which wraps `react-international-phone`. Integrates with react-hook-form via `useFormContext`. Wrap with `ExternalLabel` above — the component handles the internal label suppression.

---

### Search Input with Icon

Used for toolbar search fields. Wraps the search SVG + a bare `<input>` in a styled container that mimics `form-input`.

```html
<div class="search-input-wrap">
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="15"
    height="15"
    viewBox="0 0 15 15"
    fill="none"
  >
    <path
      d="M10.4172 9.16719H9.75885L9.52552 8.94219C10.5255 7.77552 11.0422 6.18385 10.7589 4.49219C10.3672 2.17552 8.43385 0.325521 6.10052 0.042188C2.57552 -0.391145 -0.391145 2.57552 0.042188 6.10052C0.325521 8.43385 2.17552 10.3672 4.49219 10.7589C6.18385 11.0422 7.77552 10.5255 8.94219 9.52552L9.16719 9.75885V10.4172L12.7089 13.9589C13.0505 14.3005 13.6089 14.3005 13.9505 13.9589C14.2922 13.6172 14.2922 13.0589 13.9505 12.7172L10.4172 9.16719ZM5.41719 9.16719C3.34219 9.16719 1.66719 7.49219 1.66719 5.41719C1.66719 3.34219 3.34219 1.66719 5.41719 1.66719C7.49219 1.66719 9.16719 3.34219 9.16719 5.41719C9.16719 7.49219 7.49219 9.16719 5.41719 9.16719Z"
      fill="#6D787B"
    />
  </svg>
  <input type="text" placeholder="Search…" oninput="handler(this.value)" />
</div>
```

```css
.search-input-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--mid-gray);
  border-radius: 8px;
  background: white;
  flex: 1;
  max-width: 480px;
  transition: border-color 0.15s;
}
.search-input-wrap:focus-within {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(30, 98, 134, 0.12);
}
.search-input-wrap svg {
  flex-shrink: 0;
}
.search-input-wrap input {
  flex: 1;
  border: none;
  outline: none;
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  color: var(--black);
  background: transparent;
}
@media (max-width: 640px) {
  .search-input-wrap input {
    font-size: 16px;
  }
}
```

**Rules:**

- Use instead of a bare `form-input` whenever a search field needs the icon
- `flex: 1; max-width: 480px` keeps it from growing too wide in toolbar layouts
- Add `min-width: 160px` when used alongside filter chips that could push it narrow

---

### Autocomplete Search

A search input that opens a dropdown of matching results as the user types. Used when the user needs to find and select an existing record — customers, boats, units, services. Supports an optional "Create new" footer entry and an optional footer slot.

```html
<div class="ac-wrap">
  <div class="ac-input-row">
    <svg><!-- search icon --></svg>
    <input type="text" placeholder="Search…" />
  </div>
  <!-- dropdown — shown while typing -->
  <div class="ac-dropdown">
    <div class="ac-option">Result one</div>
    <div class="ac-option is-selected">Result two (selected)</div>
    <div class="ac-option">Result three</div>
    <!-- optional create new -->
    <div class="ac-option ac-create">+ Create new</div>
    <!-- optional footer slot -->
    <div class="ac-footer">Showing 3 of 12</div>
  </div>
</div>
```

```css
.ac-wrap {
  position: relative;
  flex: 1;
  max-width: 480px;
}
.ac-input-row {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--mid-gray);
  border-radius: 8px;
  background: var(--white);
  transition: border-color 0.15s;
}
.ac-input-row:focus-within {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(30, 98, 134, 0.12);
}
.ac-input-row svg {
  flex-shrink: 0;
}
.ac-input-row input {
  flex: 1;
  border: none;
  outline: none;
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  color: var(--black);
  background: transparent;
}
.ac-dropdown {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  background: var(--white);
  border: 1px solid var(--divider);
  border-radius: 8px;
  box-shadow: var(--card-shadow);
  overflow: hidden;
  z-index: 100;
}
.ac-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  font-size: 14px;
  color: var(--black);
  cursor: pointer;
  transition: background 0.1s;
}
.ac-option:hover {
  background: var(--light-gray);
}
.ac-option.is-selected {
  color: var(--primary);
  font-weight: 600;
}
.ac-create {
  border-top: 1px solid var(--divider);
  color: var(--primary);
  font-weight: 500;
}
.ac-footer {
  border-top: 1px solid var(--divider);
  padding: 8px 16px;
  font-size: 12px;
  color: var(--dark-gray);
}
```

| Property            | Value                                                            |
| ------------------- | ---------------------------------------------------------------- |
| Input height        | `40px`                                                           |
| Input border radius | `8px`                                                            |
| Input border        | `1px solid --mid-gray`                                           |
| Input focus         | `border --primary` + `box-shadow 0 0 0 3px rgba(30,98,134,0.12)` |
| Dropdown offset     | `4px` below input                                                |
| Dropdown radius     | `8px`                                                            |
| Dropdown shadow     | `--card-shadow`                                                  |
| Option padding      | `10px 16px`                                                      |
| Option hover bg     | `--light-gray`                                                   |
| Selected option     | `--primary` color, `600` weight                                  |
| "Create new" entry  | Bottom of list, separated by divider, `--primary` color          |
| Footer slot         | Below options, separated by divider, `12px / --dark-gray`        |

**Rules:**

- Input appearance is identical to Search Input — same height, radius, icon, focus ring
- Dropdown opens 4px below the input, never overlaps it
- "Create new" always appears last, separated from results by a divider
- The footer slot is for secondary info (result count, loading state) — not actions
- Show the dropdown on focus (even before the user types) — dismiss on blur
- Empty state (no results): show a single row with muted text, e.g. "No results for 'xyz'"

---

#### Implementation

**MUI primitive:** `Autocomplete` (`@mui/material`) with `renderInput` using `OutlinedInput` (not `TextField`) — must respect the external label pattern
**Codebase component:** `packages/react-components/src/components/AutoCompleteSearch/AutoCompleteSearch.tsx`
**Theme override:** none needed — visual style is applied via `renderInput` and `renderOption` props; focus ring comes from `MuiOutlinedInput.ts`

The critical constraint is that MUI's `Autocomplete` requires a `renderInput` function. The default examples use `TextField`, which bundles an internal label — incompatible with our fixed external label pattern. Instead, pass `OutlinedInput` directly:

```tsx
<Autocomplete
  options={options}
  getOptionLabel={(opt) => opt.label}
  renderInput={(params) => (
    <OutlinedInput
      ref={params.InputProps.ref}
      inputProps={params.inputProps}
      startAdornment={
        <SearchIcon sx={{ color: 'customColors.neutralGray', mr: '8px' }} />
      }
      placeholder="Search…"
      fullWidth
    />
  )}
  renderOption={(props, option, { selected }) => {
    const { key, ...optionProps } = props;
    return (
      <li
        key={key}
        {...optionProps}
        style={{ padding: '10px 16px', fontSize: 14 }}
      >
        {option.label}
      </li>
    );
  }}
/>
```

**Props (`AutoCompleteSearch`):**

```tsx
type Option<T> = {
  label: string;
  value: T;
};

type AutoCompleteSearchProps<T> = {
  options: Option<T>[];
  value?: Option<T> | null;
  onChange: (value: Option<T> | null) => void;
  onInputChange?: (value: string) => void;
  placeholder?: string;
  loading?: boolean;
  createLabel?: string; // text for "Create new" footer option; omit to hide
  onCreateClick?: () => void;
  footerContent?: React.ReactNode; // optional footer slot below results
  noOptionsText?: string; // default: "No results"
  className?: string;
};
```

**Dropdown paper override** — apply DS border and shadow to the popup:

```ts
MuiAutocomplete: {
  styleOverrides: {
    paper: {
      borderRadius: '8px',
      border: `1px solid ${customColors.gray}`,
      boxShadow: '0px 1px 3px rgba(0,0,0,0.20), 0px 2px 1px rgba(0,0,0,0.12), 0px 1px 1px rgba(0,0,0,0.14)',
      marginTop: '4px',
    },
    option: {
      padding: '10px 16px',
      fontSize: '14px',
      '&.Mui-selected': { color: palette.primary.main, fontWeight: 600 },
      '&:hover': { backgroundColor: customColors.conditionGray },
    },
    noOptions: { padding: '10px 16px', fontSize: '14px', color: customColors.neutralGray },
  },
},
```

**"Create new" entry:** Append a custom option at the end of the list using `filterOptions` to inject a sentinel, then render it specially inside `renderOption`:

```tsx
filterOptions={(options, state) => {
  const filtered = defaultFilter(options, state);
  if (createLabel) {
    filtered.push({ label: createLabel, value: '__create__' as unknown as T });
  }
  return filtered;
}}
```

**Key implementation notes:**

- `renderInput` must receive `params.InputProps.ref` and `params.inputProps` — these wire up the MUI focus/keyboard management. Skipping either breaks accessibility
- `isOptionEqualToValue` is required when options are objects — otherwise MUI uses strict equality and selected state breaks
- `openOnFocus` should be `true` — DS spec says dropdown opens on focus even before typing
- Wrap with `ExternalLabel` at the callsite (not inside the component) to stay consistent with the fixed-label pattern

---

### Checkbox

**MUI base:** `Checkbox` + `FormControlLabel` (`@mui/material`)
**Import:** `import { Checkbox } from '@storable/ui'`
**Deprecated alternatives:** `SingleCheck` (use `Checkbox` instead)

---

#### Props

| Prop            | Type                         | Default | Notes                                                           |
| --------------- | ---------------------------- | ------- | --------------------------------------------------------------- |
| `checked`       | `boolean`                    | —       | Required                                                        |
| `onChange`      | `(checked: boolean) => void` | —       | Required                                                        |
| `label`         | `ReactNode`                  | —       | Rendered to the right of the checkbox; entire row is clickable  |
| `disabled`      | `boolean`                    | `false` |                                                                 |
| `indeterminate` | `boolean`                    | `false` | Renders MUI's indeterminate icon; used for select-all in tables |

---

#### Visual spec

| State         | Appearance                                    |
| ------------- | --------------------------------------------- |
| Unchecked     | `18×18px` box, `--dark-gray` border           |
| Checked       | `--primary` (`#1E6286`) fill, white checkmark |
| Indeterminate | `--primary` fill, white dash                  |
| Disabled      | `opacity: 0.4` on any of the above            |

Label: `14px / 400 / --black`. Gap between checkbox and label: `8px`. Entire row is clickable.

---

#### Theme overrides (`MuiCheckbox.ts`)

```ts
MuiCheckbox: {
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
},
```

Size override — MUI defaults to `24×24px`. Add to `MuiSvgIcon` or wrap the `Checkbox` with `size` prop:

```ts
MuiCheckbox: {
  defaultProps: {
    size: 'small', // renders at 18×18px
    disableRipple: true,
  },
},
```

`FormControlLabel` spacing — apply via `sx` at the callsite or add a `MuiFormControlLabel` theme override:

```ts
MuiFormControlLabel: {
  styleOverrides: {
    root: { gap: '8px', margin: 0 },
    label: { fontSize: '14px', color: '#232323' },
  },
},
```

---

#### Prototype CSS

> For use in HTML prototypes only. Not a reference for engineering.

```html
<!-- Unchecked -->
<label class="check-row">
  <input type="checkbox" />
  <span>Label text</span>
</label>

<!-- Checked -->
<label class="check-row">
  <input type="checkbox" checked />
  <span>Label text</span>
</label>

<!-- Disabled -->
<label class="check-row" style="opacity:0.4; cursor:not-allowed;">
  <input type="checkbox" disabled />
  <span>Label text</span>
</label>
```

```css
.check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 400;
  color: var(--black);
  cursor: pointer;
}
.check-row input[type='checkbox'] {
  width: 18px;
  height: 18px;
  accent-color: var(--primary);
  cursor: pointer;
  flex-shrink: 0;
}
```

---

### Selectable List Item

**Molecule.** A bordered row with a checkbox, a content body, and an optional right slot. No domain knowledge — works for add-ons, services, permissions, or any selectable list.

```html
<label class="sel-item" onclick="toggleSelItem(this)">
  <input type="checkbox" />
  <div class="sel-item-body">
    <div class="sel-item-name">Shore Power</div>
    <div class="sel-item-desc">30 amp · included with slip</div>
    <!-- optional -->
  </div>
  <div class="sel-item-right">$25/mo</div>
  <!-- optional -->
</label>
```

```css
.sel-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px solid var(--mid-gray);
  background: var(--white);
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.sel-item:hover {
  border-color: var(--primary);
}
.sel-item.is-selected {
  border-color: var(--primary);
  background: var(--primary-tint);
}
.sel-item input[type='checkbox'] {
  width: 18px;
  height: 18px;
  accent-color: var(--primary);
  cursor: pointer;
  flex-shrink: 0;
  margin-top: 1px;
}
.sel-item-body {
  flex: 1;
  min-width: 0;
}
.sel-item-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
}
.sel-item-desc {
  font-size: 12px;
  font-weight: 400;
  color: var(--dark-gray);
  margin-top: 2px;
}
.sel-item-right {
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
  white-space: nowrap;
  flex-shrink: 0;
  align-self: center;
}
```

| Property             | Value                                                     |
| -------------------- | --------------------------------------------------------- |
| Border radius        | `12px`                                                    |
| Border unselected    | `1px solid --mid-gray`                                    |
| Border + bg selected | `1px solid --primary` + `--primary-tint` bg               |
| Border hover         | `1px solid --primary`                                     |
| Row padding          | `12px 16px`                                               |
| Name                 | `14px / 600 / --black`                                    |
| Description          | `12px / 400 / --dark-gray` (optional)                     |
| Right slot           | `14px / 600 / --black`, right-aligned, no wrap (optional) |

**Rules:**

- Wrap in `<label>` so the entire row is clickable — no JS needed for basic toggle
- `.is-selected` drives both the border and background — add/remove this class on click
- Description and right slot are both optional; name is required
- Do not bake domain logic (pricing, add-on IDs) into this component — pass data from the parent

---

### Selectable List

**Molecule.** A vertical stack of `SelectableListItem` rows with shared selection state. Fires `onChange(selectedIds)` to the parent. No `react-hook-form` dependency.

```html
<div class="sel-list">
  <label class="sel-item" onclick="toggleSelItem(this)">…</label>
  <label class="sel-item is-selected" onclick="toggleSelItem(this)">…</label>
  <label class="sel-item" onclick="toggleSelItem(this)">…</label>
</div>
```

```css
.sel-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
```

```js
function toggleSelItem(label) {
  label.classList.toggle('is-selected');
  const cb = label.querySelector('input[type="checkbox"]');
  if (cb) cb.checked = label.classList.contains('is-selected');
}
```

**Rules:**

- Gap between rows: `8px`
- Selection state lives at the list level — parent receives `selectedIds` array on change
- No `react-hook-form` wrapper — accept `value`/`onChange` directly
- An empty state (zero items) should show a contextual message, not a blank container

---

### Drag Handle + Drag-to-Reorder

**Molecule.** A grip icon that appears at the leading edge of a reorderable row. Used when list order is meaningful and the user can change it by dragging.

```html
<!-- Reorderable row -->
<div class="drag-row">
  <span class="drag-handle" title="Drag to reorder">
    <!-- DragIndicator SVG -->
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path
        d="M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2zm-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"
      />
    </svg>
  </span>
  <div class="drag-row-content">Row content here</div>
</div>
```

```css
.drag-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 0;
  border-bottom: 1px solid var(--divider);
}
.drag-handle {
  color: var(--mid-gray);
  cursor: grab;
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
.drag-handle:active {
  cursor: grabbing;
}
.drag-row-content {
  flex: 1;
}
```

**Rules:**

- Handle color: `--mid-gray` at rest — visible but not competing with row content
- Handle size: `20px` icon, no additional padding
- Handle placement: always leading (left) edge of the row
- Do not show a drag handle if the list cannot be reordered in the current state (e.g. filtered or sorted views) — hide the entire handle, don't disable it
- On mobile, the entire row is the drag target — the handle is a visual affordance only
- Codebase: `DragAndDrop` + `DragHandle` components, built on `@hello-pangea/dnd`

---

### Radio Button

**MUI base:** `Radio` + `RadioGroup` + `FormControlLabel` (`@mui/material`)
**Import:** `import { RadioButton } from '@storable/ui'`
**Deprecated alternatives:** none

---

#### Props

| Prop       | Type                      | Default | Notes                                                               |
| ---------- | ------------------------- | ------- | ------------------------------------------------------------------- |
| `options`  | `RadioOption[]`           | —       | Required. Each option has `label`, `value`, and optional `disabled` |
| `value`    | `string`                  | —       | Required. The currently selected value                              |
| `onChange` | `(value: string) => void` | —       | Required                                                            |
| `name`     | `string`                  | —       | Required when multiple `RadioButton` groups appear on the same page |
| `row`      | `boolean`                 | `false` | `true` renders options horizontally; default is vertical            |

```tsx
type RadioOption = {
  label: React.ReactNode;
  value: string;
  disabled?: boolean;
};
```

---

#### Visual spec

| State      | Appearance                                                                |
| ---------- | ------------------------------------------------------------------------- |
| Unselected | `20×20px` circle, `2px` border in `--dark-gray` (`#687277`)               |
| Selected   | `--primary` (`#1E6286`) border, `10×10px` filled `--primary` dot centered |
| Disabled   | `opacity: 0.4` on any of the above                                        |

Label: `14px / 400 / --black`. Gap between radio and label: `8px`. Entire row is clickable.
Vertical layout by default; `row={true}` for horizontal.

---

#### Theme overrides (`MuiRadio.ts`)

```ts
MuiRadio: {
  defaultProps: {
    disableRipple: true,
  },
  styleOverrides: {
    root: {
      color: '#687277', // --dark-gray, unchecked state
      padding: '0px',
      '&.Mui-checked': {
        color: '#1E6286', // --primary
      },
      '&.Mui-disabled': {
        opacity: 0.4,
      },
    },
  },
},
```

`FormControlLabel` spacing — shared with Checkbox, apply via `MuiFormControlLabel` theme override:

```ts
MuiFormControlLabel: {
  styleOverrides: {
    root: { gap: '8px', margin: 0 },
    label: { fontSize: '14px', color: '#232323' },
  },
},
```

---

#### Prototype CSS

> For use in HTML prototypes only. Not a reference for engineering.
> Note: prototype uses a custom CSS circle since native radio styling is browser-controlled. MUI's Radio renders the correct visual automatically — no custom CSS needed in React.

```html
<!-- Vertical group (default) -->
<div style="display:flex; flex-direction:column; gap:8px;">
  <label class="radio-row">
    <input type="radio" name="group" value="a" />
    <span class="radio-circle"></span>
    <span class="radio-label">Option A</span>
  </label>
  <label class="radio-row">
    <input type="radio" name="group" value="b" checked />
    <span class="radio-circle"></span>
    <span class="radio-label">Option B</span>
  </label>
  <label class="radio-row" style="opacity:0.4; cursor:not-allowed;">
    <input type="radio" name="group" value="c" disabled />
    <span class="radio-circle"></span>
    <span class="radio-label">Disabled option</span>
  </label>
</div>

<!-- Horizontal group -->
<div style="display:flex; flex-direction:row; gap:16px;">
  <label class="radio-row">
    <input type="radio" name="group2" value="a" checked />
    <span class="radio-circle"></span>
    <span class="radio-label">Option A</span>
  </label>
  <label class="radio-row">
    <input type="radio" name="group2" value="b" />
    <span class="radio-circle"></span>
    <span class="radio-label">Option B</span>
  </label>
</div>
```

```css
.radio-row {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
.radio-row input[type='radio'] {
  display: none;
}
.radio-circle {
  width: 20px;
  height: 20px;
  border: 2px solid var(--dark-gray);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: border-color 0.15s;
}
.radio-row input:checked + .radio-circle {
  border-color: var(--primary);
}
.radio-row input:checked + .radio-circle::after {
  content: '';
  width: 10px;
  height: 10px;
  background: var(--primary);
  border-radius: 50%;
}
.radio-label {
  font-size: 14px;
  font-weight: 400;
  color: var(--black);
}
```

---

### Radio Card

A selectable card for mutually exclusive choices. Used when each option has an icon, title, and description — e.g. task type selection (Launch / Retrieval). Compose a group of Radio Cards the same way you'd compose a group of radio buttons; the card has no internal group awareness.

```html
<!-- Unselected -->
<div class="radio-card" tabindex="0" role="radio" aria-checked="false">
  <div class="radio-card-icon">
    <!-- 24px icon SVG -->
  </div>
  <div class="radio-card-content">
    <div class="radio-card-title">Launch</div>
    <div class="radio-card-desc">Schedule a vessel launch into the water</div>
  </div>
</div>

<!-- Selected -->
<div
  class="radio-card radio-card-selected"
  tabindex="0"
  role="radio"
  aria-checked="true"
>
  <div class="radio-card-icon radio-card-icon-selected">
    <!-- 24px icon SVG -->
  </div>
  <div class="radio-card-content">
    <div class="radio-card-title">Launch</div>
    <div class="radio-card-desc">Schedule a vessel launch into the water</div>
  </div>
</div>

<!-- Disabled -->
<div
  class="radio-card radio-card-disabled"
  tabindex="-1"
  role="radio"
  aria-checked="false"
  aria-disabled="true"
>
  <div class="radio-card-icon">
    <!-- 24px icon SVG -->
  </div>
  <div class="radio-card-content">
    <div class="radio-card-title">Retrieval</div>
    <div class="radio-card-desc">
      Schedule a vessel retrieval from the water
    </div>
  </div>
</div>
```

```css
.radio-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border-radius: 12px;
  border: 2px solid var(--divider);
  background: var(--white);
  cursor: pointer;
  transition:
    border-color 0.2s,
    background 0.2s;
}
.radio-card:hover {
  border-color: var(--primary);
}
.radio-card-selected {
  border-color: var(--primary);
  background: var(--primary-tint);
}
.radio-card-selected:hover {
  border-color: var(--primary);
}
.radio-card-disabled {
  border-color: var(--divider);
  background: var(--light-gray);
  opacity: 0.6;
  cursor: not-allowed;
}
.radio-card-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  flex-shrink: 0;
  background: var(--light-gray);
  color: var(--dark-gray);
}
.radio-card-icon-selected {
  background: var(--primary);
  color: var(--white);
}
.radio-card-content {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.radio-card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
}
.radio-card-desc {
  font-size: 12px;
  color: var(--dark-gray);
  line-height: 1.4;
}
```

**States:**

- **Unselected** — `--divider` border, `--white` background, `--light-gray` icon wrapper. Hover: `--primary` border.
- **Selected** — `--primary` border, `--primary-tint` background, `--primary` icon wrapper with `--white` icon
- **Disabled** — `--divider` border, `--light-gray` background, 60% opacity, `not-allowed` cursor

**Rules:**

- Always wrap in a container with `role="radiogroup"` — the card itself only has `role="radio"`
- Space and Enter keys should trigger selection (same as click)
- Use for 2–4 options maximum; beyond that, use a standard radio list

**In React:** Use the `RadioCard` component. Caller manages selection state and passes `selected` / `onClick`. Wrap multiple cards in a container with `role="radiogroup"`.

---

### Switch

**MUI base:** `Switch` + `FormControlLabel` (`@mui/material`)
**Import:** `import { Switch } from '@storable/ui'`
**Deprecated alternatives:** none

A toggle for binary on/off settings. Always paired with a label. Use for immediately applied settings — no Save needed. If the toggle controls a form value that requires saving, use a Checkbox instead and make the Save action explicit.

---

#### Props

| Prop             | Type                                    | Default | Notes                                                                          |
| ---------------- | --------------------------------------- | ------- | ------------------------------------------------------------------------------ |
| `checked`        | `boolean`                               | —       | Required                                                                       |
| `onChange`       | `(checked: boolean) => void`            | —       | Required                                                                       |
| `label`          | `ReactNode`                             | —       | Always required — never use a switch without visible context                   |
| `labelPlacement` | `'start' \| 'end' \| 'top' \| 'bottom'` | `'end'` | `'end'` places the label to the right of the track                             |
| `disabled`       | `boolean`                               | `false` |                                                                                |
| `error`          | `boolean`                               | `false` | Switches track color to `--error`; use when the switch state itself is invalid |

---

#### Visual spec

| State    | Track                              | Thumb                 |
| -------- | ---------------------------------- | --------------------- |
| Off      | `--mid-gray` (`#C1C3C4`)           | white, left position  |
| On       | `--primary` (`#1E6286`)            | white, right position |
| Disabled | `opacity: 0.5` on any of the above | —                     |
| Error    | `--error` (`#FF6060`) when on      | white, right position |

Track: `38×22px`, `border-radius: 100px`. Thumb: `16×16px`, `top: 3px`, `left: 3px` off / `left: 19px` on.
Label: `14px / 400 / --black`, `12px` gap from track.

---

#### Theme overrides (`MuiSwitch.ts`)

```ts
MuiSwitch: {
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
},
```

`FormControlLabel` spacing — shared with Checkbox and RadioButton, apply via `MuiFormControlLabel` theme override:

```ts
MuiFormControlLabel: {
  styleOverrides: {
    root: { gap: '12px', margin: 0 },
    label: { fontSize: '14px', color: '#232323' },
  },
},
```

Note: `FormProvider` in the codebase is a react-hook-form wrapper. The base `Switch` component accepts `checked`/`onChange` directly — the form wrapper is an optional composition layer, not a requirement.

---

#### Prototype CSS

> For use in HTML prototypes only. Not a reference for engineering.

```html
<!-- Off -->
<label class="switch-row">
  <span class="switch-track">
    <input type="checkbox" class="switch-input" />
    <span class="switch-thumb"></span>
  </span>
  <span class="switch-label">Enable notifications</span>
</label>

<!-- On -->
<label class="switch-row">
  <span class="switch-track">
    <input type="checkbox" class="switch-input" checked />
    <span class="switch-thumb"></span>
  </span>
  <span class="switch-label">Enable notifications</span>
</label>

<!-- Disabled -->
<label class="switch-row" style="opacity:0.5; cursor:not-allowed;">
  <span class="switch-track">
    <input type="checkbox" class="switch-input" disabled />
    <span class="switch-thumb"></span>
  </span>
  <span class="switch-label">Enable notifications</span>
</label>
```

```css
.switch-row {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}
.switch-track {
  position: relative;
  width: 38px;
  height: 22px;
  background: var(--mid-gray);
  border-radius: 100px;
  transition: background 0.2s;
  flex-shrink: 0;
}
.switch-input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}
.switch-thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--white);
  transition: transform 0.2s;
}
.switch-input:checked ~ .switch-thumb {
  transform: translateX(16px);
}
.switch-row:has(.switch-input:checked) .switch-track {
  background: var(--primary);
}
.switch-row:has(.switch-input:disabled) {
  cursor: not-allowed;
  opacity: 0.5;
}
.switch-label {
  font-size: 14px;
  font-weight: 400;
  color: var(--black);
}
```

---

### Chip

**MUI base:** `Chip` (`@mui/material`)
**Import:** `import { Chip } from '@storable/ui'`
**Deprecated alternatives:** `StatusBadge`, `Pill`, `FilterChip` (all consolidated into `Chip`)

One component, three visual variants driven by the `variant` prop. MUI's `Chip` handles all three patterns — the differences are purely visual and driven by theme overrides and props.

> `variant='filter'` has been removed. Toolbar filter triggers are now handled by the `Filter` component (pill trigger, all variants). Existing `Chip variant='filter'` callsites should migrate to `Filter` (toolbar trigger) or `Toggle` (always-visible status row like All · Active · Inactive).

---

#### Props

| Prop      | Type                                | Default    | Notes                                                                     |
| --------- | ----------------------------------- | ---------- | ------------------------------------------------------------------------- |
| `variant` | `'status' \| 'pill' \| 'financial'` | `'status'` | Drives visual treatment — see below                                       |
| `color`   | `string`                            | —          | Semantic color key — see color tables per variant                         |
| `label`   | `string`                            | —          | Required                                                                  |
| `icon`    | `ReactNode`                         | —          | Status variant only — renders the colored dot automatically; pass nothing |

---

#### Variant: `status`

Workflow and booking states. Tinted background, colored text, colored dot. `border-radius: 100px`. `12px / 600`.

| Color       | Background     | Text          | When to use       |
| ----------- | -------------- | ------------- | ----------------- |
| `new`       | `#FEFCE8`      | `#854D0E`     | New / pending     |
| `started`   | `#EFF6FF`      | `#1D4ED8`     | In progress       |
| `hold`      | `#FFF7ED`      | `#C2410C`     | On hold           |
| `ready`     | `#ECFDF5`      | `#065F46`     | Ready             |
| `complete`  | `--light-gray` | `--dark-gray` | Complete / closed |
| `cancelled` | `#FEF2F2`      | `#991B1B`     | Cancelled         |

Always renders a `6×6px` colored dot (same color as text) to the left of the label. No interaction.

---

#### Variant: `pill`

Unit statuses (Booked, Queued, On Water, Complete). Solid filled background, white text. `border-radius: 200px`. `12px / 600`. Higher visual weight than `status` — no dot.

| Color      | Background           | When to use      |
| ---------- | -------------------- | ---------------- |
| `booked`   | `rgba(96,7,102,0.7)` | Unit is booked   |
| `queued`   | `rgba(163,43,0,0.7)` | Unit is queued   |
| `on-water` | `rgba(0,17,201,0.7)` | Unit is on water |
| `complete` | `#0DB38C`            | Unit is complete |

Always white text. No dot. Do not use for booking-level statuses — use `variant='status'` for those.

---

#### Variant: `financial`

Invoice and payment states. Tinted background, semantic text color, no dot. `border-radius: 4px` — intentionally squarish to distinguish from pill-shaped chips. `14px / 500`.

| Color      | Background              | Text        | When to use                          |
| ---------- | ----------------------- | ----------- | ------------------------------------ |
| `paid`     | `rgba(13,179,140,0.10)` | `--success` | Balance = 0                          |
| `due`      | `rgba(255,96,96,0.10)`  | `--error`   | Balance > 0, past due date           |
| `upcoming` | `rgba(30,98,134,0.10)`  | `--primary` | Balance > 0, future due date         |
| `credit`   | `rgba(30,98,134,0.10)`  | `--primary` | Invoice is a credit (negative value) |

Negative values display in parentheses: `($50.00)` not `−$50.00`. No interaction.

---

#### Theme overrides (`MuiChip.ts`)

```ts
MuiChip: {
  defaultProps: {
    disableRipple: true,
  },
  styleOverrides: {
    root: {
      fontFamily: "'Maven Pro', sans-serif",
      fontWeight: 600,
      borderRadius: '100px',
    },
  },
},
```

Per-variant styles are applied via the `sx` prop or a variant-specific styled wrapper inside the `Chip` component — the global theme only sets the shared base. Each variant's colors are passed via `sx` based on the `color` prop.

---

#### Prototype CSS

> For use in HTML prototypes only. Not a reference for engineering.

```html
<!-- Status variant -->
<span class="status-badge status-new"><span class="status-dot"></span>New</span>
<span class="status-badge status-started"
  ><span class="status-dot"></span>Started</span
>
<span class="status-badge status-hold"
  ><span class="status-dot"></span>On Hold</span
>
<span class="status-badge status-ready"
  ><span class="status-dot"></span>Ready</span
>
<span class="status-badge status-complete"
  ><span class="status-dot"></span>Complete</span
>
<span class="status-badge status-cancelled"
  ><span class="status-dot"></span>Cancelled</span
>

<!-- Pill variant -->
<span class="pill pill-booked">Booked</span>
<span class="pill pill-queued">Queued</span>
<span class="pill pill-on-water">On Water</span>
<span class="pill pill-complete">Complete</span>

<!-- Financial variant -->
<span class="fin-badge fin-badge-paid">Paid</span>
<span class="fin-badge fin-badge-due">Past Due</span>
<span class="fin-badge fin-badge-upcoming">Upcoming</span>
<span class="fin-badge fin-badge-credit">Credit Note</span>

<!-- Filter variant removed — use Filter component for toolbar triggers -->
```

```css
/* Status variant */
.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 100px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  flex-shrink: 0;
}
.status-new {
  background: #fefce8;
  color: #854d0e;
}
.status-started {
  background: #eff6ff;
  color: #1d4ed8;
}
.status-hold {
  background: #fff7ed;
  color: #c2410c;
}
.status-ready {
  background: #ecfdf5;
  color: #065f46;
}
.status-complete {
  background: var(--light-gray);
  color: var(--dark-gray);
}
.status-cancelled {
  background: #fef2f2;
  color: #991b1b;
}

/* Pill variant */
.pill {
  display: inline-flex;
  align-items: center;
  padding: 5px 12px;
  border-radius: 200px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  color: white;
}
.pill-booked {
  background: rgba(96, 7, 102, 0.7);
}
.pill-queued {
  background: rgba(163, 43, 0, 0.7);
}
.pill-on-water {
  background: rgba(0, 17, 201, 0.7);
}
.pill-complete {
  background: #0db38c;
}

/* Financial variant */
.fin-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
}
.fin-badge-paid {
  background: rgba(13, 179, 140, 0.1);
  color: var(--success);
}
.fin-badge-due {
  background: rgba(255, 96, 96, 0.1);
  color: var(--error);
}
.fin-badge-upcoming {
  background: rgba(30, 98, 134, 0.1);
  color: var(--primary);
}
.fin-badge-credit {
  background: rgba(30, 98, 134, 0.1);
  color: var(--primary);
}

/* Filter variant removed — see Filter component */
```

---

### View Toggle Button

40px circular icon button that switches a list page between table view and card view. Always present on table/list pages. Displays the icon for the _opposite_ view — clicking it switches to that view.

```html
<!-- Shows table icon → click to switch to table view (currently in card view) -->
<button
  class="view-toggle-btn"
  onclick="toggleView(this)"
  title="Switch to table view"
>
  <svg
    class="view-icon-table"
    xmlns="http://www.w3.org/2000/svg"
    height="20px"
    viewBox="0 -960 960 960"
    width="20px"
    fill="currentColor"
  >
    <path
      d="M160-160q-33 0-56.5-23.5T80-240v-480q0-33 23.5-56.5T160-800h640q33 0 56.5 23.5T880-720v480q0 33-23.5 56.5T800-160H160Zm0-400h640v-160H160v160Zm0 200h640v-120H160v120Zm0 120h640v-80H160v80Z"
    />
  </svg>
  <svg
    class="view-icon-card"
    xmlns="http://www.w3.org/2000/svg"
    height="20px"
    viewBox="0 -960 960 960"
    width="20px"
    fill="currentColor"
    style="display:none"
  >
    <path
      d="M120-520v-320h320v320H120Zm0 400v-320h320v320H120Zm400-400v-320h320v320H520Zm0 400v-320h320v320H520Z"
    />
  </svg>
</button>
```

```css
.view-toggle-btn {
  width: 40px;
  height: 40px;
  border-radius: 999px;
  border: none;
  background: var(--light-gray);
  color: var(--black);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.view-toggle-btn:hover {
  background: var(--divider);
}
```

**Rules:**

- Always 40px × 40px, circular (`border-radius: 999px`).
- Icon shows the _destination_ view, not the current view. If the user is in card view, show the table icon; if in table view, show the card icon.
- `--light-gray` background, darkens to `--divider` on hover.
- Always present on list/table pages — never conditionally hidden.

---

### Payment Method Summary

A read-only display row showing a saved payment method — card/bank logo, masked digits (four bullets), and the last 4 digits. Used in the Payment Card Form and anywhere else a saved payment method is referenced (confirmation screens, booking summaries, receipts).

```html
<div class="payment-method-summary">
  <!-- Card/bank logo SVG here -->
  <svg class="pm-logo" ...></svg>
  <span class="pm-mask">••••</span>
  <span class="pm-last4">4242</span>
</div>
```

```css
.payment-method-summary {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pm-logo {
  width: 32px;
  height: 20px;
  flex-shrink: 0;
}
.pm-mask {
  font-size: 14px;
  letter-spacing: 2px;
  color: var(--black);
  line-height: 1;
}
.pm-last4 {
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
}
```

**Rules:**

- Logo width: 32px. Height scales proportionally.
- Masked digits: a single element with `letter-spacing: 2px`, not four separate spans.
- Always displayed inline — no background, no border. The surrounding context (card, form row, summary block) provides the container.

---

### Tooltip

**MUI base:** `Tooltip` (`@mui/material`)
**Import:** `import { Tooltip } from '@storable/ui'`
**Deprecated alternatives:** `ErrorTooltip` (use `Tooltip trigger='click'` instead)

Used to explain disabled controls, non-obvious icon buttons, and label hints. Short text only — no rich content, links, or forms inside a tooltip.

---

#### Props

| Prop        | Type                                     | Default   | Notes                                                                                             |
| ----------- | ---------------------------------------- | --------- | ------------------------------------------------------------------------------------------------- |
| `title`     | `ReactNode`                              | —         | Required. Tooltip content — keep to one short phrase, no punctuation                              |
| `children`  | `ReactElement`                           | —         | Required. The trigger element                                                                     |
| `placement` | `'top' \| 'bottom' \| 'left' \| 'right'` | `'top'`   |                                                                                                   |
| `trigger`   | `'hover' \| 'click'`                     | `'hover'` | `'click'` replaces `ErrorTooltip` behavior — opens on click, closes on outside click              |
| `disabled`  | `boolean`                                | `false`   | When `true`, wraps `children` in a `<span>` automatically so disabled buttons still trigger hover |

---

#### Visual spec

| Property      | Value                                             |
| ------------- | ------------------------------------------------- |
| Background    | `--black` (`#232323`) at 85% opacity              |
| Text          | white, `12px / 500`                               |
| Border radius | `4px`                                             |
| Padding       | `6px 10px`                                        |
| Max width     | `220px`                                           |
| Arrow         | downward-pointing caret, same color as background |
| Placement     | `top` by default                                  |

---

#### Theme overrides (`MuiTooltip.ts`)

```ts
MuiTooltip: {
  defaultProps: {
    arrow: true,
    placement: 'top',
  },
  styleOverrides: {
    tooltip: {
      backgroundColor: 'rgba(35,35,35,0.85)', // --black at 85%
      color: '#fff',
      fontSize: '12px',
      fontWeight: 500,
      fontFamily: "'Maven Pro', sans-serif",
      borderRadius: '4px',
      padding: '6px 10px',
      maxWidth: 220,
    },
    arrow: {
      color: 'rgba(35,35,35,0.85)',
    },
  },
},
```

---

#### Usage notes

- **Disabled buttons** — disabled elements don't fire mouse events. Pass `disabled` prop to `Tooltip` and it wraps the child in a `<span>` automatically. Do not manually add a wrapper `<span>` at the callsite.
- **Click trigger** — replaces the old `ErrorTooltip`. Use `trigger='click'` for tooltips that should open on click and close on outside click (e.g. error explanations, info icons).
- **Label tooltips** — `ExternalLabel` handles the info icon + tooltip pattern for form fields via its `tooltip` prop. Do not use `Tooltip` directly on label icons — use `ExternalLabel`.
- Only use for text content — not for forms, links, or multi-line rich content.

---

#### Prototype CSS

> For use in HTML prototypes only. Not a reference for engineering.
> Note: the `.tooltip-wrap` div pattern is prototype-only. In React, MUI `Tooltip` wraps the trigger directly — no extra wrapper div needed.

```html
<!-- Standard — hover trigger -->
<div class="tooltip-wrap">
  <button class="btn btn-secondary">Hover me</button>
  <div class="tooltip" role="tooltip">Short explanation here</div>
</div>

<!-- On a disabled button -->
<div class="tooltip-wrap">
  <button class="btn btn-primary" disabled>Save</button>
  <div class="tooltip" role="tooltip">Permission required</div>
</div>

<!-- On an info icon (label tooltip) -->
<div class="field-label-wrap">
  <label class="field-label">Label</label>
  <div class="tooltip-wrap field-tooltip-icon">
    <svg
      xmlns="http://www.w3.org/2000/svg"
      height="16px"
      viewBox="0 -960 960 960"
      width="16px"
      fill="currentColor"
    >
      <path
        d="M440-280h80v-240h-80v240Zm68.5-331.5Q520-623 520-640t-11.5-28.5Q497-680 480-680t-28.5 11.5Q440-657 440-640t11.5 28.5Q463-600 480-600t28.5-11.5ZM480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z"
      />
    </svg>
    <div class="tooltip">Tooltip text here</div>
  </div>
</div>
```

```css
.tooltip-wrap {
  position: relative;
  display: inline-flex;
}
.tooltip {
  display: none;
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  background: rgba(35, 35, 35, 0.85);
  color: white;
  font-size: 12px;
  font-weight: 500;
  padding: 6px 10px;
  border-radius: 4px;
  white-space: nowrap;
  pointer-events: none;
  z-index: 600;
}
.tooltip::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 5px solid transparent;
  border-top-color: rgba(35, 35, 35, 0.85);
}
.tooltip-wrap:hover .tooltip {
  display: block;
}
.field-tooltip-icon {
  display: flex;
  align-items: center;
  color: var(--dark-gray);
  cursor: default;
}
```

---

### Toast Notification

**MUI base:** `Snackbar` + `Alert` (`@mui/material`)
**Import:** `import { useToast } from '@storable/ui'`
**Deprecated alternatives:** `renderSuccessToast`, `renderErrorToast` (react-hot-toast)

Transient feedback after a user action. Appears briefly and disappears automatically — it does not require user acknowledgment. For persistent in-page alerts, use InlineBanner instead.

#### Props

`useToast()` returns a `showToast` function:

| Argument  | Type                                          | Default     | Description                        |
| --------- | --------------------------------------------- | ----------- | ---------------------------------- |
| `message` | `string`                                      | required    | The message to display             |
| `variant` | `'success' \| 'error' \| 'warning' \| 'info'` | `'success'` | Controls icon and background color |

#### Visual spec

| Variant   | Background              | Text      | Icon             |
| --------- | ----------------------- | --------- | ---------------- |
| `success` | `--black` (`#232323`)   | white     | Check circle     |
| `error`   | `--error` (`#FF6060`)   | white     | X circle         |
| `warning` | `--warning` (`#EBC207`) | `--black` | Warning triangle |
| `info`    | `--primary` (`#1E6286`) | white     | Info circle      |

- **Position:** top-right on desktop/tablet; bottom-center on mobile (≤640px)
- **Duration:** auto-dismisses after 2200ms
- **Stacking:** multiple toasts queue and stack vertically with 8px gap
- **No manual dismiss:** toasts are transient only — no close button

#### Theme overrides (`MuiAlert.ts`)

```ts
MuiAlert: {
  styleOverrides: {
    root: ({ ownerState, theme }) => ({
      borderRadius: '8px',
      padding: '10px 18px',
      fontSize: '14px',
      fontWeight: 500,
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      color: ownerState.severity === 'warning'
        ? theme.palette.text.primary
        : '#ffffff',
    }),
    filledSuccess: { backgroundColor: theme.palette.text.primary },   // --black
    filledError:   { backgroundColor: theme.palette.error.main },     // --error
    filledWarning: { backgroundColor: theme.palette.warning.main },   // --warning
    filledInfo:    { backgroundColor: theme.palette.primary.main },   // --primary
  },
},
```

#### Usage

```tsx
const { showToast } = useToast();

showToast({ message: 'Changes saved' });
showToast({ message: 'Something went wrong', variant: 'error' });
showToast({ message: 'Rate change pending approval', variant: 'warning' });
showToast({ message: 'Syncing with marina network', variant: 'info' });
```

#### Rules

- Use for action confirmation (saved, deleted, sent) and transient errors only.
- Do not use for errors that require the user to take action — use InlineBanner or inline field validation instead.
- Keep messages under ~60 characters. One short sentence.

---

#### Prototype CSS

> For use in HTML prototypes only. Not representative of MUI implementation.

```html
<div id="toast-container"></div>
```

```css
#toast-container {
  position: fixed;
  top: 24px;
  right: 24px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}
.toast {
  background: var(--black);
  color: white;
  padding: 10px 18px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: auto;
  min-width: 200px;
}
.toast-error {
  background: var(--error);
}
.toast-warning {
  background: var(--warning);
  color: var(--black);
}
.toast-info {
  background: var(--primary);
}
.toast svg {
  flex-shrink: 0;
}
@media (max-width: 640px) {
  #toast-container {
    top: auto;
    bottom: 24px;
    right: 50%;
    transform: translateX(50%);
    align-items: center;
  }
}
```

```javascript
function showToast(msg, variant = 'success') {
  const container = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = 'toast' + (variant !== 'success' ? ` toast-${variant}` : '');
  t.innerHTML = '<span>' + msg + '</span>';
  container.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}
// Usage
showToast('Changes saved');
showToast('Something went wrong', 'error');
showToast('Rate change pending approval', 'warning');
showToast('Syncing with marina network', 'info');
```

---

## Molecules

### Breadcrumbs

**MUI base:** `Breadcrumbs` (`@mui/material`)
**Import:** `import { Breadcrumbs } from '@storable/ui'`

Desktop only. Shows the full navigation path to the current page as a trail of linked labels separated by `/`. Hidden on tablet and mobile — use a back button (`Button variant='text'` with left arrow icon) for those viewports instead. Use breadcrumbs only for pages buried 3+ levels deep in the navigation hierarchy. For all other pages, use the back button.

#### Props

| Prop         | Type        | Default        | Description                         |
| ------------ | ----------- | -------------- | ----------------------------------- |
| `children`   | `ReactNode` | required       | `<Link>` items + current page label |
| `separator`  | `ReactNode` | `'/'`          | Separator between items             |
| `aria-label` | `string`    | `'breadcrumb'` | Accessible label for the `<nav>`    |

Pass MUI `<Link>` or React Router `<Link>` as children for parent items; wrap the current page in a plain `<Typography>` (non-interactive).

#### Visual spec

| Property            | Value                                           |
| ------------------- | ----------------------------------------------- |
| Font size           | `14px`                                          |
| Parent item weight  | `400`                                           |
| Parent item color   | `--dark-gray` (`#687277`)                       |
| Parent item hover   | `--primary` + underline                         |
| Current item weight | `600`                                           |
| Current item color  | `--black` (`#232323`)                           |
| Current item        | non-interactive (plain `Typography`, no `href`) |
| Separator           | `/` in `--mid-gray` (`#C1C3C4`)                 |
| Visibility          | desktop only — `display: none` below `641px`    |

#### Theme overrides (`MuiBreadcrumbs.ts`)

```ts
MuiBreadcrumbs: {
  styleOverrides: {
    root: {
      fontSize: '14px',
      marginBottom: '12px',
    },
    separator: {
      color: theme.palette.colors.midGray,   // --mid-gray
    },
    ol: {
      flexWrap: 'nowrap',
      alignItems: 'center',
      gap: '4px',
    },
  },
},
MuiLink: {
  styleOverrides: {
    root: ({ ownerState }) => ({
      ...(ownerState.variant === 'breadcrumb' && {
        fontSize: '14px',
        fontWeight: 400,
        color: theme.palette.colors.darkGray,   // --dark-gray
        textDecoration: 'none',
        '&:hover': {
          color: theme.palette.primary.main,
          textDecoration: 'underline',
        },
      }),
    }),
  },
},
```

#### Usage

```tsx
<Breadcrumbs aria-label="breadcrumb">
  <Link variant="breadcrumb" href="/bookings">
    Bookings
  </Link>
  <Link variant="breadcrumb" href="/bookings/4821">
    Marcus Webb
  </Link>
  <Typography fontWeight={600} color="text.primary">
    Booking #4821
  </Typography>
</Breadcrumbs>
```

#### Rules

- The last item is always the current page — render as `Typography`, not a `Link`
- All parent items must have valid `href`s
- Do not truncate or collapse items — if the trail is too long, that's a structural UX problem
- Default to the back button (`Button variant='text'` with left arrow) for most pages — breadcrumbs are for 3+ level deep pages only
- On mobile/tablet (≤640px), always use the back button regardless of depth — breadcrumbs are desktop-only

---

#### Prototype CSS

> For use in HTML prototypes only. Not representative of MUI implementation.

```html
<nav class="breadcrumbs">
  <a class="breadcrumb-item" href="/bookings">Bookings</a>
  <span class="breadcrumbs-sep">/</span>
  <a class="breadcrumb-item" href="/bookings/4821">Marcus Webb</a>
  <span class="breadcrumbs-sep">/</span>
  <span class="breadcrumb-item is-current">Booking #4821</span>
</nav>
```

```css
.breadcrumbs {
  display: none; /* desktop only */
  align-items: center;
  gap: 4px;
  margin-bottom: 12px;
}
@media (min-width: 641px) {
  .breadcrumbs {
    display: flex;
  }
}
.breadcrumbs-sep {
  font-size: 14px;
  color: var(--mid-gray);
  user-select: none;
}
.breadcrumb-item {
  font-size: 14px;
  font-weight: 400;
  color: var(--dark-gray);
  text-decoration: none;
  cursor: pointer;
  white-space: nowrap;
}
.breadcrumb-item:hover {
  color: var(--primary);
  text-decoration: underline;
}
.breadcrumb-item.is-current {
  font-weight: 600;
  color: var(--black);
  pointer-events: none;
  cursor: default;
}
```

---

### Dropdown

**MUI base:** `Select` + `MenuItem` (`@mui/material`)
**Import:** `import { Dropdown } from '@storable/ui'`
**Deprecated alternatives:** `DropdownWithLabel` (absorbed — use `Dropdown` + `ExternalLabel`), `Dropdown` floating-label variant (deprecated — fixed label only)

A styled select field wrapping MUI `Select`. Always pair with `ExternalLabel` for the label — never use MUI's floating label pattern. For a sticky footer action (e.g. "Create new…"), pass the `actions` prop.

#### Props

| Prop           | Type                                                         | Default       | Description                                                                                                     |
| -------------- | ------------------------------------------------------------ | ------------- | --------------------------------------------------------------------------------------------------------------- |
| `value`        | `string \| string[]`                                         | required      | Selected value(s)                                                                                               |
| `onChange`     | `(value) => void`                                            | required      | Change handler                                                                                                  |
| `options`      | `{ label: string, value: string }[]`                         | required      | List of options                                                                                                 |
| `placeholder`  | `string`                                                     | `'Select...'` | Shown when no value is selected                                                                                 |
| `multiple`     | `boolean`                                                    | `false`       | Enables multi-select; trigger shows comma-separated labels by default                                           |
| `displayChips` | `boolean`                                                    | `false`       | Shows selected values as chips instead of comma-separated text (only with `multiple` or `variant='checkboxes'`) |
| `variant`      | `'default' \| 'checkboxes' \| 'radio'`                       | `'default'`   | `checkboxes` renders a Checkbox in each row (implies multiple); `radio` renders a Radio                         |
| `clearable`    | `boolean`                                                    | `false`       | Shows an × icon in the trigger when a value is selected; clicking it clears the value without opening the list  |
| `actions`      | `{ label: string, onClick: () => void, icon?: ReactNode }[]` | —             | Sticky footer rows at the bottom of the list                                                                    |
| `disabled`     | `boolean`                                                    | `false`       | —                                                                                                               |
| `error`        | `boolean`                                                    | `false`       | Shows error border state                                                                                        |

#### Visual spec

**Trigger (closed)**

| State     | Border                                            | Text color                  |
| --------- | ------------------------------------------------- | --------------------------- |
| Empty     | `--mid-gray`                                      | `--dark-gray` (placeholder) |
| Has value | `--dark-gray`                                     | `--black`                   |
| Focused   | `--primary` + focus ring (`rgba(30,98,134,0.12)`) | `--black`                   |
| Error     | `--error`                                         | `--black`                   |
| Disabled  | `--mid-gray`, `opacity: 0.4`                      | `--dark-gray`               |

- Height: `40px`, border-radius: `8px`, padding: `0 12px`
- Chevron icon rotates 180° when open

**List popover**

| Property               | Value                           |
| ---------------------- | ------------------------------- |
| Background             | white                           |
| Border                 | none                            |
| Border radius          | `8px`                           |
| Box shadow             | `0 4px 16px rgba(0,0,0,0.12)`   |
| List padding           | `8px 0`                         |
| Max height             | `220px` with `overflow-y: auto` |
| Option padding         | `8px 16px`                      |
| Option font            | `14px / 400`                    |
| Option hover bg        | `--light-gray`                  |
| Selected option bg     | `--primary-tint`                |
| Selected option color  | `--primary`                     |
| Selected option weight | `600`                           |

**Multi-select chip display**

When `multiple={true}`, the trigger shows up to 2 chips inline, then a `+N` overflow chip:

```
[Item A] [Item B] [+3 more]  ▾
```

- Chip style: `--light-gray` (`#F9F9F9`) background, `--black` text, `--dark-gray` delete icon
- Chips render in selection order; overflow chip always last
- Chips are deletable — `×` removes that value without opening the dropdown

**Sticky footer actions**

```
┌─────────────────────────┐
│ Option A                │
│ Option B                │
│ Option C                │
├─────────────────────────┤
│ + Create new customer   │  ← sticky footer
└─────────────────────────┘
```

- Always visible while the list is open — does not scroll
- Text: `--primary`, `14px / 500`
- Separated from the list by a `--divider` line
- Multiple actions supported; each gets its own row

#### Theme overrides (`MuiSelect.ts`)

```ts
MuiSelect: {
  styleOverrides: {
    root: {
      height: '40px',
      borderRadius: '8px',
      fontSize: '14px',
    },
    select: {
      padding: '0 12px',
      color: theme.palette.text.primary,
      '&[data-placeholder]': { color: theme.palette.colors.darkGray },
    },
    icon: {
      color: theme.palette.colors.darkGray,
      transition: 'transform 0.2s',
    },
  },
},
MuiOutlinedInput: {
  styleOverrides: {
    notchedOutline: {
      borderColor: theme.palette.colors.midGray,
      borderRadius: '8px',
    },
    root: {
      '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
        borderColor: theme.palette.primary.main,
        boxShadow: '0 0 0 3px rgba(30,98,134,0.12)',
      },
      '&.Mui-error .MuiOutlinedInput-notchedOutline': {
        borderColor: theme.palette.error.main,
      },
    },
  },
},
MuiMenuItem: {
  // See Menu entry — same overrides apply here
},
```

#### Usage

```tsx
// Basic
<ExternalLabel label="Slip">
  <Dropdown
    value={slip}
    onChange={setSlip}
    options={[
      { label: 'Slip A-14', value: 'A-14' },
      { label: 'Slip B-07', value: 'B-07' },
    ]}
  />
</ExternalLabel>

// With sticky footer action
<ExternalLabel label="Customer">
  <Dropdown
    value={customer}
    onChange={setCustomer}
    options={customerOptions}
    actions={[{ label: 'Create new customer', onClick: handleCreate, icon: <Add /> }]}
  />
</ExternalLabel>

// Multi-select
<ExternalLabel label="Amenities">
  <Dropdown
    multiple
    value={amenities}
    onChange={setAmenities}
    options={amenityOptions}
  />
</ExternalLabel>
```

#### Variants

**`variant='checkboxes'`** — multi-select with checkbox rendering. Each `MenuItem` renders a `Checkbox` to the left of the label. Implies `multiple`. Trigger displays a comma-separated list of selected labels by default; pass `displayChips` for chip display instead.

```tsx
<ExternalLabel label="Amenities">
  <Dropdown
    variant="checkboxes"
    value={amenities}
    onChange={setAmenities}
    options={amenityOptions}
  />
</ExternalLabel>
```

**`variant='radio'`** — single-select with radio button rendering. Each `MenuItem` renders a `Radio` to the left of the label. Mutually exclusive — selecting one deselects others.

```tsx
<ExternalLabel label="Sort by">
  <Dropdown
    variant="radio"
    value={sortBy}
    onChange={setSortBy}
    options={sortOptions}
  />
</ExternalLabel>
```

**Multi-select display modes**

When `multiple={true}` or `variant='checkboxes'`:

- Default: comma-separated label string in the trigger — `Item 1, Item 2, Item 3`
- With `displayChips`: up to 2 chips inline, then `+N` overflow. Chips use `--light-gray` background, `--black` text.

#### Rules

- Always wrap with `ExternalLabel` — never use MUI's floating label
- Use `actions` for contextual list-level actions only (e.g. "Create new"). Do not use it for form actions like Save or Cancel
- Use `clearable` on optional form fields — not on required fields
- `variant='checkboxes'` applies live on each selection — no confirm step. If queries are slow, debounce at the callsite (300–500ms), not in the component
- Multi-select chip display caps at 2 visible chips — use the `+N` pattern for overflow

---

#### Prototype CSS

> For use in HTML prototypes only. Not representative of MUI implementation.

```html
<div class="dropdown-wrap">
  <button
    class="dropdown-trigger"
    onclick="toggleDsDropdown(this)"
    type="button"
  >
    <span class="dropdown-value">Select...</span>
    <svg width="12" height="7" viewBox="0 0 12 7" fill="none">
      <path
        d="M9.46 0.29L5.58 4.17L1.70 0.29C1.31-0.10 0.68-0.10 0.29 0.29C-0.10 0.68-0.10 1.31 0.29 1.70L4.88 6.29C5.27 6.68 5.90 6.68 6.29 6.29L10.88 1.70C11.27 1.31 11.27 0.68 10.88 0.29C10.49-0.09 9.85-0.10 9.46 0.29Z"
        fill="#646D72"
      />
    </svg>
  </button>
  <div class="dropdown-list">
    <div class="dropdown-option" onclick="selectDsOption(this, 'Slip A-14')">
      Slip A-14
    </div>
    <div class="dropdown-option" onclick="selectDsOption(this, 'Slip B-07')">
      Slip B-07
    </div>
    <div
      class="dropdown-option selected"
      onclick="selectDsOption(this, 'Slip C-02')"
    >
      Slip C-02
    </div>
    <!-- Optional sticky footer -->
    <div class="dropdown-footer">
      <button class="dropdown-footer-action" onclick="handleCreate()">
        + Create new customer
      </button>
    </div>
  </div>
</div>
```

```css
.dropdown-wrap {
  position: relative;
  width: 100%;
}
.dropdown-trigger {
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--mid-gray);
  border-radius: 8px;
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  color: var(--dark-gray);
  background: white;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  transition: border-color 0.15s;
  width: 100%;
}
.dropdown-trigger.has-value {
  color: var(--black);
  border-color: var(--dark-gray);
}
.dropdown-trigger.open {
  border-color: var(--primary);
}
.dropdown-trigger.open svg {
  transform: rotate(180deg);
}
.dropdown-trigger svg {
  transition: transform 0.2s;
  flex-shrink: 0;
}
.dropdown-list {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  z-index: 300;
  max-height: 220px;
  overflow-y: auto;
  display: none;
  padding: 8px 0;
}
.dropdown-list.open {
  display: block;
}
.dropdown-option {
  padding: 8px 16px;
  font-size: 14px;
  font-weight: 400;
  color: var(--black);
  cursor: pointer;
}
.dropdown-option:hover {
  background: var(--light-gray);
}
.dropdown-option.selected {
  background: var(--primary-tint);
  color: var(--primary);
  font-weight: 600;
}
.dropdown-footer {
  border-top: 1px solid var(--divider);
  margin-top: 4px;
  padding-top: 4px;
  flex-shrink: 0;
}
.dropdown-footer-action {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 16px;
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  font-weight: 500;
  color: var(--primary);
  background: none;
  border: none;
  cursor: pointer;
  text-align: left;
}
.dropdown-footer-action:hover {
  background: var(--light-gray);
}
```

```javascript
function toggleDsDropdown(trigger) {
  const wrap = trigger.closest('.dropdown-wrap');
  trigger.classList.toggle('open');
  wrap.querySelector('.dropdown-list').classList.toggle('open');
}
function selectDsOption(el, value) {
  const wrap = el.closest('.dropdown-wrap');
  wrap
    .querySelectorAll('.dropdown-option')
    .forEach((o) => o.classList.remove('selected'));
  el.classList.add('selected');
  wrap.querySelector('.dropdown-value').textContent = value;
  const trigger = wrap.querySelector('.dropdown-trigger');
  trigger.classList.add('has-value');
  trigger.classList.remove('open');
  wrap.querySelector('.dropdown-list').classList.remove('open');
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('.custom-select-wrap')) {
    document.querySelectorAll('.custom-select-trigger.open').forEach((t) => {
      t.classList.remove('open');
      t.closest('.custom-select-wrap')
        .querySelector('.custom-dropdown')
        .classList.remove('open');
    });
  }
});
```

**Clearable variant** — the × is a sibling button positioned absolutely; do not nest it inside the trigger.

```html
<div class="custom-select-wrap" style="position:relative;">
  <button
    class="custom-select-trigger"
    onclick="ddClearableToggle(this)"
    type="button"
    id="dd-clearable-trigger"
  >
    <span
      class="custom-select-value"
      id="dd-clearable-value"
      style="color:var(--dark-gray);"
      >Select...</span
    >
    <span style="display:flex;align-items:center;flex-shrink:0;">
      <!-- chevron — hidden when a value is selected -->
      <svg
        id="dd-clearable-chevron"
        width="12"
        height="7"
        viewBox="0 0 12 7"
        fill="none"
        style="transition:transform 0.2s;"
      >
        <path
          d="M9.46 0.29L5.58 4.17L1.70 0.29C1.31-0.10 0.68-0.10 0.29 0.29C-0.10 0.68-0.10 1.31 0.29 1.70L4.88 6.29C5.27 6.68 5.90 6.68 6.29 6.29L10.88 1.70C11.27 1.31 11.27 0.68 10.88 0.29C10.49-0.09 9.85-0.10 9.46 0.29Z"
          fill="#646D72"
        />
      </svg>
      <!-- × — visible when a value is selected, replaces chevron -->
      <span
        id="dd-clearable-x"
        onclick="ddClearableReset(event)"
        style="display:none;cursor:pointer;color:var(--dark-gray);line-height:1;"
        title="Clear"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <path
            d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"
          />
        </svg>
      </span>
    </span>
  </button>
  <div class="custom-dropdown" id="dd-clearable-list">
    <div class="dropdown-option" onclick="ddClearableSelect(this,'Slip A-14')">
      Slip A-14
    </div>
    <div class="dropdown-option" onclick="ddClearableSelect(this,'Slip B-07')">
      Slip B-07
    </div>
  </div>
</div>
```

```javascript
function ddClearableToggle(trigger) {
  const wrap = trigger.closest('.custom-select-wrap');
  trigger.classList.toggle('open');
  wrap.querySelector('.custom-dropdown').classList.toggle('open');
}
function ddClearableSelect(el, value) {
  const wrap = el.closest('.custom-select-wrap');
  wrap
    .querySelectorAll('.dropdown-option')
    .forEach((o) => o.classList.remove('selected'));
  el.classList.add('selected');
  document.getElementById('dd-clearable-value').textContent = value;
  document.getElementById('dd-clearable-value').style.color = 'var(--black)';
  document.getElementById('dd-clearable-chevron').style.display = 'none';
  document.getElementById('dd-clearable-x').style.display = 'flex';
  const trigger = document.getElementById('dd-clearable-trigger');
  trigger.classList.add('has-value');
  trigger.classList.remove('open');
  wrap.querySelector('.custom-dropdown').classList.remove('open');
}
function ddClearableReset(event) {
  event.stopPropagation();
  document.getElementById('dd-clearable-value').textContent = 'Select...';
  document.getElementById('dd-clearable-value').style.color =
    'var(--dark-gray)';
  document.getElementById('dd-clearable-x').style.display = 'none';
  document.getElementById('dd-clearable-chevron').style.display = '';
  const trigger = document.getElementById('dd-clearable-trigger');
  trigger.classList.remove('has-value');
  document
    .querySelectorAll('#dd-clearable-list .dropdown-option')
    .forEach((o) => o.classList.remove('selected'));
}
```

---

### Quantity Stepper

**MUI base:** `OutlinedInput` + `IconButton` (`@mui/material`) — custom composition
**Import:** `import { QuantityStepper } from '@storable/ui'`
**Deprecated alternatives:** `QuantityCounter` (rename only — same component)

Pill-shaped +/− control for integer quantities. Used for accessories, POS items, and guest counts. Not a general-purpose number input — keyboard scroll-to-increment and arrow key behavior are intentionally absent to avoid accidental changes in form contexts.

> **Why not Base UI `NumberField`?** Base UI's spinner field is the closest MUI primitive, but it adds scroll-to-increment and full keyboard behavior that is unwanted in booking/quantity contexts. The narrow use case (small integer ranges, always-visible buttons) is simple enough to compose from `OutlinedInput` + `IconButton` without the dependency.

---

#### Props

| Prop            | Type                      | Default | Notes                                                                                          |
| --------------- | ------------------------- | ------- | ---------------------------------------------------------------------------------------------- |
| `value`         | `number`                  | —       | Required                                                                                       |
| `onChange`      | `(value: number) => void` | —       | Required                                                                                       |
| `min`           | `number`                  | `0`     | Disables `−` at this value                                                                     |
| `max`           | `number`                  | —       | Disables `+` at this value                                                                     |
| `allowDecimals` | `boolean`                 | `false` | Enables decimal input; rounds to 2 places                                                      |
| `editable`      | `boolean`                 | `false` | Replaces the display value with a typeable input                                               |
| `hideTrash`     | `boolean`                 | `false` | Suppresses the trash icon; `−` stays visible at `min`                                          |
| `onRemove`      | `() => void`              | —       | Called when the trash icon is tapped; required when `hideTrash={false}` and `min=0` or `min=1` |

---

#### Visual spec

| State       | Left button                   | Value                  | Right button                  |
| ----------- | ----------------------------- | ---------------------- | ----------------------------- |
| Default     | `−` in `--black`              | `14px / 600 / --black` | `+` in `--primary`            |
| At minimum  | `−` disabled (`opacity: 0.4`) | —                      | `+` active                    |
| At maximum  | `−` active                    | —                      | `+` disabled (`opacity: 0.4`) |
| Trash state | Trash icon in `--error`       | `1`                    | `+` active                    |
| Zero state  | Hidden                        | `0` or hidden          | `+` only, full pill           |

Container: `height: 36px`, `border: 1px solid --black`, `border-radius: 200px`, `overflow: hidden`.
Button size: `40×36px`. Active press: `--light-gray` background.

**Trash state** — when `value === 1`, `min === 0` or `min === 1`, and `hideTrash={false}`, the `−` button is replaced with a trash icon. Tapping it calls `onRemove` and removes the item entirely. When `min > 1`, the trash icon never appears — `−` is simply disabled at the minimum.

**Zero state** — when `value === 0`, only the `+` button is shown in the pill. Used when an item is optional and currently unselected.

---

#### Theme overrides

No `MuiOutlinedInput` or `MuiIconButton` theme changes needed — this component applies its own styles directly since the pill shape and sizing differ from standard form inputs. Do not use the global `Input` component inside `QuantityStepper`.

---

#### Prototype CSS

> For use in HTML prototypes only. Not a reference for engineering.

```html
<!-- Default -->
<div class="stepper">
  <button class="stepper-btn stepper-btn-left" type="button">−</button>
  <span class="stepper-val">2</span>
  <button class="stepper-btn stepper-btn-right stepper-btn-add" type="button">
    +
  </button>
</div>

<!-- Editable input -->
<div class="stepper">
  <button class="stepper-btn stepper-btn-left" type="button">−</button>
  <input class="stepper-input" type="number" value="2" />
  <button class="stepper-btn stepper-btn-right stepper-btn-add" type="button">
    +
  </button>
</div>

<!-- Trash state -->
<div class="stepper">
  <button class="stepper-btn stepper-btn-left stepper-btn-trash" type="button">
    <svg
      xmlns="http://www.w3.org/2000/svg"
      height="18px"
      viewBox="0 -960 960 960"
      width="18px"
      fill="currentColor"
    >
      <path
        d="M280-120q-33 0-56.5-23.5T200-200v-520h-40v-80h200v-40h240v40h200v80h-40v520q0 33-23.5 56.5T680-120H280Zm400-600H280v520h400v-520ZM360-280h80v-360h-80v360Zm160 0h80v-360h-80v360ZM280-720v520-520Z"
      />
    </svg>
  </button>
  <span class="stepper-val">1</span>
  <button class="stepper-btn stepper-btn-right stepper-btn-add" type="button">
    +
  </button>
</div>

<!-- At minimum -->
<div class="stepper">
  <button class="stepper-btn stepper-btn-left" type="button" disabled>−</button>
  <span class="stepper-val">1</span>
  <button class="stepper-btn stepper-btn-right stepper-btn-add" type="button">
    +
  </button>
</div>

<!-- At maximum -->
<div class="stepper">
  <button class="stepper-btn stepper-btn-left" type="button">−</button>
  <span class="stepper-val">10</span>
  <button
    class="stepper-btn stepper-btn-right stepper-btn-add"
    type="button"
    disabled
  >
    +
  </button>
</div>

<!-- Zero state -->
<div class="stepper stepper-zero">
  <button class="stepper-btn stepper-btn-right stepper-btn-add" type="button">
    +
  </button>
</div>
```

```css
.stepper {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--black);
  border-radius: 200px;
  overflow: hidden;
  height: 36px;
  width: fit-content;
}
.stepper-btn {
  background: none;
  border: none;
  cursor: pointer;
  width: 40px;
  height: 36px;
  font-size: 18px;
  color: var(--black);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Maven Pro', sans-serif;
  font-weight: 600;
}
.stepper-btn:active {
  background: var(--light-gray);
}
.stepper-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.stepper-btn-left {
  margin: 3px 0 3px 10px;
  width: auto;
  padding: 0 4px;
}
.stepper-btn-right {
  margin: 3px 10px 3px 0;
  width: auto;
  padding: 0 4px;
}
.stepper-btn-add {
  color: var(--primary);
}
.stepper-btn-trash {
  color: var(--error);
}
.stepper-val {
  min-width: 32px;
  text-align: center;
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
  padding: 0 4px;
}
.stepper-input {
  border: none;
  outline: none;
  width: 40px;
  min-width: 25px;
  text-align: center;
  font-size: 14px;
  font-weight: 600;
  font-family: 'Maven Pro', sans-serif;
  color: var(--black);
  padding: 1px;
}
.stepper-zero {
  border-color: var(--black);
}
```

---

### Time Picker

Fixed-label time input. Trigger input matches all other form fields — fixed label above, 40px height, 8px border-radius. Opens a popup with scrollable hour/minute columns and an AM/PM toggle.

**In React:** Use MUI `TimePicker` from `@mui/x-date-pickers`. Pass `label=""` via `slotProps.textField` to suppress the floating label. Wrap with `ExternalLabel` above. `LocalizationProvider` with `AdapterDayjs` must be mounted at app or form level.

```html
<div class="field">
  <label class="field-label"
    >Start Time <span style="color:var(--error);">*</span></label
  >
  <div class="tp-wrap">
    <div class="tp-input">
      <span class="tp-placeholder">HH:MM</span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          stroke-width="1.5"
        />
        <path
          d="M12 7v5l3 3"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
        />
      </svg>
    </div>
    <div class="tp-popup">
      <div class="tp-popup-header">
        <span class="tp-popup-title">Select time</span>
        <!-- close button -->
      </div>
      <div class="tp-clock-area">
        <div class="tp-time-display">
          <div class="tp-segment active">09</div>
          <span class="tp-colon">:</span>
          <div class="tp-segment">00</div>
          <div class="tp-ampm">
            <button class="tp-ampm-btn active">AM</button>
            <button class="tp-ampm-btn">PM</button>
          </div>
        </div>
        <div class="tp-scroll-area">
          <div>
            <div class="tp-scroll-label">Hour</div>
            <div class="tp-scroll-col">…</div>
          </div>
          <div>
            <div class="tp-scroll-label">Minute</div>
            <div class="tp-scroll-col">…</div>
          </div>
        </div>
      </div>
      <div class="tp-popup-footer">
        <button class="btn btn-text">Cancel</button>
        <button class="btn btn-primary">OK</button>
      </div>
    </div>
  </div>
</div>
```

| Property                      | Value                                             |
| ----------------------------- | ------------------------------------------------- |
| Trigger height                | `40px`                                            |
| Trigger border-radius         | `8px`                                             |
| Trigger border (empty)        | `1px solid --mid-gray`                            |
| Trigger border (filled)       | `1px solid --dark-gray`                           |
| Trigger border (focused/open) | `--primary` + focus ring                          |
| Trigger border (error)        | `--error`                                         |
| Popup width                   | `200px`                                           |
| Popup border-radius           | `12px`                                            |
| Popup shadow                  | `0px 4px 16px rgba(0,0,0,0.14)`                   |
| Segment display (HH:MM)       | `64px × 48px`, `font-size: 24px / 600`            |
| Active segment                | `--primary` border + focus ring, `--primary` text |
| AM/PM button active           | `--primary` background, white text                |
| Scroll item active            | `--primary` background, white text                |
| Clock icon                    | `--dark-gray`                                     |
| Minute increments             | 5-minute steps                                    |

**States:** Empty (placeholder), Filled (dark-gray border), Disabled (light-gray background, not clickable), Error (error border + helper text below).

**Usage notes:**

- Always use with a fixed label above — never pass a label to the MUI `TimePicker` itself.
- Save commits the selection and closes the picker. Cancel dismisses without committing. Clicking outside the picker does not close it — the user must explicitly choose Save or Cancel. Both buttons are right-justified in the footer.
- Minute column scrolls in 5-minute increments by default. Adjust via `minutesStep` prop if needed.
- Confirm AM/PM toggle and clock-hand highlight color resolve to `--primary` (`#1E6286`) after theme is applied — these use `primary.main` from the MUI theme.

---

### Time Slot Chip Grid

A grid of selectable time chips for booking and scheduling flows. Used when the user must pick from a set of discrete available time slots — not for free-form time entry (use Time Picker for that).

**Layout:** 4 columns on tablet/desktop, 3 columns below 400px. `gap: 8px`.

```html
<div class="timeslot-grid" role="listbox" aria-label="Available times">
  <!-- Available, unselected -->
  <div class="timeslot-chip" role="option" aria-selected="false" tabindex="0">
    9:00 AM
  </div>
  <!-- Available, selected -->
  <div
    class="timeslot-chip timeslot-chip--selected"
    role="option"
    aria-selected="true"
    tabindex="0"
  >
    9:30 AM
  </div>
  <!-- Unavailable -->
  <div
    class="timeslot-chip timeslot-chip--unavailable"
    role="option"
    aria-selected="false"
    aria-disabled="true"
    tabindex="-1"
  >
    10:00 AM
  </div>
</div>
```

```css
.timeslot-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
@media (max-width: 400px) {
  .timeslot-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
.timeslot-chip {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 500;
  border: 2px solid var(--divider);
  background: var(--white);
  color: var(--black);
  cursor: pointer;
  transition: border-color 0.15s;
}
.timeslot-chip:hover {
  border-color: var(--primary);
}
.timeslot-chip--selected {
  border-color: var(--primary);
  background: var(--primary-tint);
  color: var(--primary);
}
.timeslot-chip--unavailable {
  background: var(--light-gray);
  border-color: var(--divider);
  color: var(--mid-gray);
  opacity: 0.5;
  cursor: not-allowed;
  text-decoration: line-through;
}
```

**States:**

- **Available** — `--divider` border, `--white` background, `--black` text. Hover: `--primary` border.
- **Selected** — `--primary` border, `--primary-tint` background, `--primary` text.
- **Unavailable** — `--divider` border, `--light-gray` background, `--mid-gray` text, 50% opacity, strikethrough.

**Rules:**

- Use for discrete slot selection only — if the user needs to enter any time, use Time Picker instead.
- Unavailable slots must be visually distinct but still visible — they communicate that the slot exists but is taken.
- Space and Enter keys trigger selection (keyboard accessibility).
- Unavailable slots must have `tabindex="-1"` and `aria-disabled="true"`.

**In React:** Use the `TimeChipGrid` component. Pass explicit `slots` or use `startTime` / `endTime` / `intervalMinutes` / `unavailableTimes` to generate them automatically.

---

### Date Picker Input

**MUI base:** `DesktopDatePicker` from `@mui/x-date-pickers`
**Codebase component:** `DatePickerInput`
**Import:** `import { DatePickerInput } from '@storable/ui'`

Standard date field for desktop and tablet. Clicking the input opens a floating calendar popup; selecting a date commits immediately and closes the popup. Always pair with `ExternalLabel` above the field. On mobile, use `CustomStaticDatePicker` (full-screen drawer) instead.

Integrates with `react-hook-form` via `useController`. Handles UTC ↔ local timezone conversion internally — pass and receive UTC `Date` values.

#### Props

| Prop                   | Type                                             | Default  | Description                                                            |
| ---------------------- | ------------------------------------------------ | -------- | ---------------------------------------------------------------------- |
| `name`                 | `string`                                         | required | Field name — used by `react-hook-form` `useController`                 |
| `label`                | `string`                                         | —        | Passed to `ExternalLabel` wrapper, not to MUI directly                 |
| `value`                | `Date \| null`                                   | —        | Controlled value (UTC). If omitted, reads from form context via `name` |
| `onChange`             | `(v: Date \| null, field, inputString?) => void` | —        | Override handler. If omitted, writes to form context                   |
| `defaultToCurrentDate` | `boolean`                                        | `false`  | Pre-fills with today's date on mount if field is empty                 |
| `allowsEmptyValue`     | `boolean`                                        | `false`  | Allows the field to be cleared to null                                 |
| `isRequired`           | `boolean`                                        | `false`  | Marks field as required (visual indicator via `Input`)                 |
| `isUnavailable`        | `boolean`                                        | `false`  | Renders the field in an unavailable state                              |
| `showError`            | `boolean`                                        | `false`  | Surfaces form validation error below the field                         |
| `supportingText`       | `string`                                         | —        | Helper text shown below the field when no error is present             |
| `validateFields`       | `string \| string[]`                             | —        | Additional field names to re-validate when this field changes          |
| `renderInputProps`     | `TextFieldProps`                                 | —        | Props forwarded to the underlying `Input` component                    |
| `sx`                   | `SxProps<Theme>`                                 | —        | MUI sx override for the root element                                   |
| `controllerProps`      | `ControllerProps`                                | —        | Extra props forwarded to `useController` (e.g. `rules`)                |

#### Visual spec

**Input (trigger)**

| State          | Border                                            | Text color                  | Background     |
| -------------- | ------------------------------------------------- | --------------------------- | -------------- |
| Empty          | `--mid-gray`                                      | `--dark-gray` (placeholder) | white          |
| Has value      | `--dark-gray`                                     | `--black`                   | white          |
| Focused / open | `--primary` + focus ring (`rgba(30,98,134,0.12)`) | `--black`                   | white          |
| Error          | `--error`                                         | `--black`                   | white          |
| Disabled       | `--mid-gray`, `opacity: 0.4`                      | `--dark-gray`               | `--light-gray` |
| Unavailable    | same as disabled                                  | —                           | —              |

- Height: `40px`, border-radius: `8px`, padding: `0 12px`
- Calendar icon: `--dark-gray`, `18×18px`, right-aligned

**Calendar popup**

| Property            | Value                                                  |
| ------------------- | ------------------------------------------------------ |
| Border radius       | `12px`                                                 |
| Box shadow          | `0px 4px 16px rgba(0,0,0,0.14)`                        |
| Offset from trigger | `4px` below                                            |
| Positioned          | `bottom-end` of trigger                                |
| Month nav           | prev/next chevron buttons, month + year label centered |
| Day cell size       | `38px × 38px`, `border-radius: 50%`                    |
| Today               | circle border `--mid-gray`                             |
| Selected            | `--primary` background, white text, `font-weight: 500` |
| Hover               | `--light-gray` background                              |

#### MUI implementation notes

```tsx
<DesktopDatePicker
  views={['year', 'month', 'day']}
  PopperProps={{ placement: 'bottom-end' }}
  renderInput={({ ref, inputProps, ...params }) => (
    <Input
      {...params}
      {...field}
      showError={showError}
      error={!!error}
      helperText={error || params.helperText}
      supportingText={supportingText}
      fullWidth
      isRequired={isRequired}
      isUnavailable={isUnavailable}
    />
  )}
/>
```

- Wrap with `<LocalizationProvider dateAdapter={AdapterDateFns}>` at app or form level — not inside the component itself
- Pass `label=""` via `renderInput` — label is always `ExternalLabel`, never MUI's floating label
- Do not use `DatePickerWithActions` — it commits on outside-click, which contradicts the DS interaction model. Migrate all call sites to `DatePickerInput`

#### Usage

```tsx
// Basic
<ExternalLabel label="Check-in date" required>
  <DatePickerInput name="checkInDate" isRequired showError />
</ExternalLabel>

// Controlled with default
<ExternalLabel label="Start date">
  <DatePickerInput
    name="startDate"
    defaultToCurrentDate
    onChange={(date, field) => {
      field.onChange(date);
      // also update endDate minimum
    }}
    validateFields="endDate"
  />
</ExternalLabel>
```

#### Rules

- Always use `ExternalLabel` for the label — never pass a `label` prop directly to MUI's `DesktopDatePicker`
- Values are UTC internally — the component handles local timezone display automatically
- Use `showError` on all required fields — it surfaces the `react-hook-form` validation message below the input
- Desktop/tablet only — on mobile, use `CustomStaticDatePicker` which opens a full-screen drawer

---

### Date Picker — Calendar Day States

Used as a custom day renderer (`renderDay` slot) inside MUI's `DatePicker` or `DateRangePicker`. Extends the standard calendar cell with marina-specific states.

**Day cell size:** 48 × 48px.

**States:**

| State                    | Visual                                                          | Rules                                              |
| ------------------------ | --------------------------------------------------------------- | -------------------------------------------------- |
| Default                  | `--black` text, no background                                   | —                                                  |
| Today                    | MUI default underline                                           | —                                                  |
| Selected (single)        | `--primary` background, white text, `font-weight: 500`          | —                                                  |
| Selected hover           | `--primary` — no visible change (likely a bug — should lighten) | Needs fix                                          |
| Range — in-between       | `--primary-tint` background fill, full cell width               | `border-radius: 0` on in-between cells             |
| Range — start            | `--primary` circle left, `--primary-tint` fill extends right    | Right corners squared                              |
| Range — end              | `--primary` circle right, `--primary-tint` fill extends left    | Left corners squared                               |
| Range — month boundary   | Tint fill is clipped and re-rounded at row edges                | MUI injects `Mui-selected-month-start/end` classes |
| Holiday                  | `--primary-light` text color, asterisk appended                 | Only shown when not also unavailable               |
| Unavailable              | `--error` text, strikethrough                                   | Takes priority over holiday                        |
| Unavailable inside range | `--light-gray` fill (not primary-tint), `--dark-gray` text      | Selection still shows but cell is visually muted   |
| Disabled                 | MUI default (muted, non-interactive)                            | —                                                  |
| With price               | Small `10px` price label below day number                       | Shown only when not unavailable or disabled        |

**Rules:**

- Holiday and unavailable are mutually exclusive in display — unavailable always wins
- Price line always reserves its minimum height (`1em`) even when empty, to prevent cell height shifting
- Range selection CSS depends on MUI injected class names (`Mui-selected-range`, `Mui-selected-start`, `Mui-selected-end`) — do not attempt to replicate in prototypes; use static state snapshots instead

**Interaction model — all date pickers must follow this pattern:**

- **Tap/click a date** → commits immediately and closes the picker
- **Click/tap outside** → closes without committing — previous value is preserved
- No explicit Cancel/Save action bar — selection is the confirmation

**Variants:**

- **`DatePickerInput`** — standard single date. Use for all desktop/tablet date fields.
- **`CustomStaticDatePicker`** — mobile only. Tapping the field opens a full-screen drawer instead of a floating popup. Tap a date to select; press Save to confirm; press Back to cancel (restore previous value).
- **`DatesPicker`** (rename to `BookingDatePicker`) — the full booking date picker. Swiper-based month calendar, single/range toggle, duration control, price display, waitlist. Use for all booking and reservation date selection. Trigger input renders as a read-only date field; the calendar opens in a drawer (mobile) or popper (desktop).
- **`DatePickerWithActions`** — ⚠️ deprecated. Commits on outside-click, which contradicts the interaction model. Migrate call sites to `DatePickerInput`.

**Mobile behavior — full-screen drawer picker**

On mobile, tapping a date field does not open a floating popup. Instead it opens a full-screen `Drawer` (`CustomStaticDateModal`) containing a static inline calendar. Layout:

- **Header** — back button + text input mirror of the selected date (read-only display)
- **Body** — scrollable full-width `StaticDatePicker`, same custom day cells as desktop
- **Bottom bar** — selected date label left, Save button right. `min-height: 80px`, `padding: 20px 16px`, `border-top: 1px solid --divider`. Matches the mobile sticky footer pattern.

Rules:

- Bottom bar Save button is always enabled — follows the same CTA rule as the sticky action footer
- Full-screen `z-index: 9999` — intentional, clears all other layers on mobile
- Do not design floating calendar popovers for mobile screens — use this drawer pattern instead

---

### Date Chip Strip

A horizontally scrollable strip of date chips for date navigation in scheduling and task management screens. Each chip shows a 3-letter day abbreviation and day number. Used when the user needs to browse or select a specific date along a timeline.

```html
<div class="date-chip-strip">
  <div class="date-chip">
    <span class="date-chip-day">MON</span>
    <span class="date-chip-num">12</span>
  </div>
  <div class="date-chip date-chip--selected">
    <span class="date-chip-day">TUE</span>
    <span class="date-chip-num">13</span>
  </div>
  <div class="date-chip date-chip--disabled">
    <span class="date-chip-day">WED</span>
    <span class="date-chip-num">14</span>
  </div>
  <div class="date-chip">
    <span class="date-chip-day">THU</span>
    <span class="date-chip-num">15</span>
  </div>
</div>
```

```css
.date-chip-strip {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 4px 0;
  scrollbar-width: none;
}
.date-chip-strip::-webkit-scrollbar {
  display: none;
}
.date-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 14px;
  border-radius: 12px;
  min-width: 64px;
  height: 56px;
  flex-shrink: 0;
  cursor: pointer;
  border: 2px solid var(--divider);
  background: var(--white);
  transition: border-color 0.15s ease;
}
.date-chip:hover {
  border-color: var(--primary-hover);
}
.date-chip--selected {
  border-color: var(--primary);
  background: var(--primary-tint);
}
.date-chip--disabled {
  border-color: var(--divider);
  background: var(--light-gray);
  opacity: 0.5;
  cursor: not-allowed;
}
.date-chip-day {
  font-size: 12px;
  font-weight: 500;
  color: var(--dark-gray);
  text-transform: uppercase;
}
.date-chip--selected .date-chip-day {
  color: var(--primary);
}
.date-chip-num {
  font-size: 16px;
  font-weight: 600;
  color: var(--black);
}
.date-chip--selected .date-chip-num {
  color: var(--primary);
}
.date-chip--disabled .date-chip-day,
.date-chip--disabled .date-chip-num {
  color: var(--dark-gray);
}
```

**Rules:**

- Border radius is `12px` — intentionally squarish, not a pill. Chips need to read as calendar cells, not filter chips
- Chip size: `min-width: 64px`, `height: 56px`. Do not resize — the strip relies on consistent chip width for virtualization
- Disabled chips are non-interactive (50% opacity, `not-allowed` cursor) — do not show a tooltip explaining why
- Strip hides scrollbar on all browsers — horizontal scroll still works via touch/trackpad swipe
- For open-ended date ranges (e.g. no end date), the codebase uses virtual rendering — do not attempt to render all chips statically in prototypes; show a representative window only

---

### Toggle Button Group

**MUI base:** `ToggleButtonGroup` + `ToggleButton` (`@mui/material`)
**Import:** `import { Toggle } from '@storable/ui'`
**Codebase component name:** `Toggle` (file: `packages/react-components/src/components/Toggle/Toggle.tsx`)

Switches between mutually exclusive options inline. The DS name is "Toggle Button Group"; the React component is named `Toggle` — both names refer to the same thing.

Use for 2–4 options where all choices need to be visible simultaneously (e.g. Online / Terminal / Offline on Take Payment). For longer option lists, use Dropdown instead.

#### Props

```tsx
type ToggleOption = {
  label: ReactNode;
  value: string;
  disabled?: boolean;
};

type Props = {
  options: ToggleOption[];
  selectedValue: string;
  onChange: (value: string) => void;
  className?: string;
};
```

#### Visual spec

| State          | Background                    | Text color  |
| -------------- | ----------------------------- | ----------- |
| Inactive       | white                         | `--primary` |
| Inactive hover | `--primary-tint`              | `--primary` |
| Active         | `--primary-light` (`#3689B2`) | white       |
| Disabled       | white, `opacity: 0.4`         | `--primary` |

- Group border: `1px solid --primary`, `border-radius: 8px`, `overflow: hidden`
- Divider between buttons: `1px solid --primary` via `border-right` (last button has none)
- Button padding: `10px 16px`
- Font: `14px / 600`
- No ripple

#### Theme overrides (`MuiToggleButtonGroup.ts`)

```ts
// Toggle.styles.ts
import {
  styled,
  ToggleButtonGroup as MuiToggleButtonGroup,
  ToggleButton as MuiToggleButton,
  toggleButtonGroupClasses,
} from '@mui/material';

export const StyledToggleButtonGroup = styled(MuiToggleButtonGroup)`
  display: inline-flex;
  border: 1px solid ${theme.palette.primary.main};
  border-radius: 8px;
  overflow: hidden;
  background: white;

  & .${toggleButtonGroupClasses.grouped} {
    border: none;
    border-right: 1px solid ${theme.palette.primary.main};
    border-radius: 0;
    margin: 0;
  }
  & .${toggleButtonGroupClasses.lastButton} {
    border-right: none;
  }
`;

export const StyledToggleButton = styled(MuiToggleButton)`
  padding: 10px 16px;
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: ${theme.palette.primary.main};
  background: white;
  border: none !important;
  border-radius: 0 !important;
  text-transform: none;
  white-space: nowrap;

  &:hover {
    background: ${theme.palette.colors.primaryTint};
  }

  &.Mui-selected {
    background-color: ${theme.palette.primary.light};
    color: white;
    &:hover {
      background-color: ${theme.palette.primary.light};
    }
  }

  &.Mui-disabled {
    opacity: 0.4;
    color: ${theme.palette.primary.main};
  }
`;
```

#### Usage

```tsx
<Toggle
  options={[
    { label: 'Online', value: 'online' },
    { label: 'Terminal', value: 'terminal' },
    { label: 'Offline', value: 'offline' },
  ]}
  selectedValue={paymentMethod}
  onChange={setPaymentMethod}
/>
```

#### Rules

- Single-select only — always pass `exclusive` to the underlying `ToggleButtonGroup`
- Always enforce a value: `if (newValue !== null) onChange(newValue)` — never allow deselection to `null`
- Do not add `onClick` to individual `ToggleButton` elements — `ToggleButtonGroup.onChange` handles selection; extra `onClick` handlers cause an inverted selection bug
- Use for 2–4 options maximum; use Dropdown for longer lists

---

#### Prototype CSS

> For use in HTML prototypes only. Not representative of MUI implementation.

```html
<div class="seg-tabs">
  <button class="seg-tab active" onclick="switchSeg('a', this)">Online</button>
  <button class="seg-tab" onclick="switchSeg('b', this)">Terminal</button>
  <button class="seg-tab" onclick="switchSeg('c', this)">Offline</button>
</div>
```

```css
.seg-tabs {
  display: inline-flex;
  border: 1px solid var(--primary);
  border-radius: 8px;
  overflow: hidden;
}
.seg-tab {
  padding: 10px 16px;
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: var(--primary);
  background: white;
  border: none;
  border-right: 1px solid var(--primary);
  cursor: pointer;
  transition:
    background 0.15s,
    color 0.15s;
  white-space: nowrap;
}
.seg-tab:last-child {
  border-right: none;
}
.seg-tab:hover {
  background: var(--primary-tint);
}
.seg-tab.active {
  background: var(--primary-light);
  color: white;
}
```

```javascript
function switchSeg(val, btn) {
  btn
    .closest('.seg-tabs')
    .querySelectorAll('.seg-tab')
    .forEach((t) => t.classList.remove('active'));
  btn.classList.add('active');
}
```

---

### Menu

**MUI base:** `Menu` + `MenuItem` (`@mui/material`)
**Import:** `import { Menu } from '@storable/ui'`

A contextual action menu anchored to a trigger element. The trigger is either an icon button (kebab/ellipsis — the default) or a labeled button. The component owns its own open/close state — callers only provide the items and their handlers.

On desktop/tablet the menu appears as a positioned popover. On mobile (≤640px) it renders as a bottom sheet instead.

#### Props

| Prop         | Type                  | Default           | Description                                                                                               |
| ------------ | --------------------- | ----------------- | --------------------------------------------------------------------------------------------------------- |
| `items`      | `MenuItem[]`          | required          | Menu items — see type below                                                                               |
| `trigger`    | `ReactNode`           | kebab icon button | Custom trigger element. Use when a labeled button should open the menu instead of the default icon button |
| `aria-label` | `string`              | `'More options'`  | Accessible label for the default icon button trigger                                                      |
| `size`       | `'small' \| 'medium'` | `'medium'`        | Size of the default icon button trigger                                                                   |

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

#### Visual spec

**Menu popover**

| Property             | Value                                   |
| -------------------- | --------------------------------------- |
| Background           | white                                   |
| Border radius        | `8px`                                   |
| Box shadow           | `0px 2px 6px 2px rgba(0,0,0,0.24)`      |
| List padding         | `8px 0` (MUI default — top/bottom only) |
| Min width            | `287px`                                 |
| Item padding         | `8px 16px`                              |
| Item font            | `14px / 500`                            |
| Item color           | `--black`                               |
| Item hover bg        | `--light-gray`                          |
| Danger item color    | `--error`                               |
| Danger item hover bg | `#FEF2F2`                               |
| Disabled item        | `opacity: 0.4`, not interactive         |
| Divider              | `1px --divider`                         |

**Default icon button trigger**

| Property        | Value                                                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Size            | `36×36px`, `border-radius: 50%`                                                                                                                  |
| Icon            | Three-dot vertical ellipsis (`MoreVert`)                                                                                                         |
| Icon color      | `--black`                                                                                                                                        |
| Hover           | `rgba(0,0,0,0.06)` circle via `::before` pseudo-element (not background on the button — the button has no fixed height and would render an oval) |
| `disableRipple` | `true`                                                                                                                                           |

#### Theme overrides (`MuiMenu.ts`)

```ts
MuiMenu: {
  styleOverrides: {
    paper: {
      borderRadius: '8px',
      boxShadow: '0px 2px 6px 2px rgba(0,0,0,0.24)',
      minWidth: '287px',
      // padding intentionally omitted — MUI default (8px 0 on the list) is correct
    },
  },
},
MuiMenuItem: {
  styleOverrides: {
    root: ({ ownerState, theme }) => ({
      padding: '8px 16px',
      fontSize: '14px',
      fontWeight: 500,
      gap: '8px',
      color: theme.palette.text.primary,
      '&:hover': { backgroundColor: theme.palette.colors.lightGray },
      ...(ownerState.className?.includes('danger') && {
        color: theme.palette.error.main,
        '&:hover': { backgroundColor: '#FEF2F2' },
      }),
      '&.Mui-disabled': { opacity: 0.4 },
    }),
  },
},
```

#### Usage

```tsx
// Default — icon button trigger
<Menu
  items={[
    { label: 'Edit booking', onClick: handleEdit },
    { label: 'Duplicate', onClick: handleDuplicate },
    { divider: true },
    { label: 'Cancel booking', onClick: handleCancel, danger: true },
  ]}
/>

// Custom trigger — labeled button
<Menu
  trigger={<Button variant="outlined" endIcon={<ArrowDropDown />}>Actions</Button>}
  items={[
    { label: 'Export CSV', onClick: handleExport },
    { label: 'Print', onClick: handlePrint },
  ]}
/>
```

#### Rules

- Use the default icon button trigger in table rows, cards, and list items where space is tight
- Use a labeled button trigger on record pages or toolbars where context benefits from a visible label
- Separate destructive actions from non-destructive ones with a divider
- On mobile (≤640px), always render as a bottom sheet — the component handles this automatically

---

#### Prototype CSS

> For use in HTML prototypes only. Not representative of MUI implementation.

```css
.kebab-btn {
  width: 36px;
  border-radius: 50%;
  background: none;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--black);
  flex-shrink: 0;
  position: relative;
}
/*
 * HOVER CIRCLE — DEV NOTE:
 * Do NOT use background on the button itself — it has no fixed height in flex
 * rows so it renders as an oval. Use ::before instead.
 */
.kebab-btn::before {
  content: '';
  position: absolute;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  transition: background 0.15s;
}
.kebab-btn:hover::before {
  background: rgba(0, 0, 0, 0.06);
}
.overflow-menu {
  display: none;
  position: fixed;
  background: white;
  border-radius: 8px;
  box-shadow: 0px 2px 6px 2px rgba(0, 0, 0, 0.24);
  padding: 8px 0;
  min-width: 287px;
  z-index: 500;
}
.overflow-menu.open {
  display: block;
}
.overflow-item {
  padding: 8px 16px;
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  font-weight: 500;
  color: var(--black);
  cursor: pointer;
  background: none;
  border: none;
  width: 100%;
  text-align: left;
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.overflow-item:hover {
  background: var(--light-gray);
}
.overflow-item-danger {
  color: var(--error);
}
.overflow-item-danger:hover {
  background: #fef2f2;
}
.overflow-item-disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.overflow-item-disabled:hover {
  background: none;
}
.overflow-item-divider {
  height: 1px;
  background: var(--divider);
  margin: 4px 0;
}
```

Menu is positioned via JS and appended to `document.body` to avoid clipping by scrollable ancestors:

```javascript
let _myMenuOpen = false;
let _myMenuEl = null;

function toggleMyMenu(btn) {
  if (_myMenuOpen && _myMenuEl) {
    _closeMyMenu();
    return;
  }
  if (window.innerWidth <= 640) {
    openSheet('my-sheet');
    return;
  }
  const menu = document.createElement('div');
  menu.className = 'overflow-menu open';
  const items = [
    { label: 'Action One', action: () => {} },
    { label: 'Action Two', action: () => {} },
    { divider: true },
    { label: 'Danger Action', action: () => {}, danger: true },
    { label: 'Disabled Action', action: null, disabled: true },
  ];
  items.forEach((item) => {
    if (item.divider) {
      const d = document.createElement('div');
      d.className = 'overflow-item-divider';
      menu.appendChild(d);
      return;
    }
    const el = document.createElement('button');
    el.className =
      'overflow-item' +
      (item.danger ? ' overflow-item-danger' : '') +
      (item.disabled ? ' overflow-item-disabled' : '');
    el.textContent = item.label;
    el.disabled = !!item.disabled;
    if (item.action)
      el.onclick = () => {
        _closeMyMenu();
        item.action();
      };
    menu.appendChild(el);
  });
  document.body.appendChild(menu);
  _myMenuEl = menu;
  _myMenuOpen = true;
  const rect = btn.getBoundingClientRect();
  menu.style.top = rect.bottom + 4 + 'px';
  menu.style.right = window.innerWidth - rect.right + 'px';
  setTimeout(() => document.addEventListener('click', _myMenuOutside), 0);
}
function _closeMyMenu() {
  if (_myMenuEl) {
    _myMenuEl.remove();
    _myMenuEl = null;
  }
  _myMenuOpen = false;
  document.removeEventListener('click', _myMenuOutside);
}
function _myMenuOutside(e) {
  if (_myMenuEl && !_myMenuEl.contains(e.target)) _closeMyMenu();
}
window.addEventListener('scroll', _closeMyMenu, { passive: true });
```

**Mobile variant — Bottom Sheet**

On mobile (≤640px), the menu opens as a bottom sheet instead. The JS toggle function branches on `window.innerWidth`. Uses the shared `.drawer.drawer--bottom` shell — drag handle only, no header, no footer.

```css
/* Item classes — shared with bottom sheet */
.sheet-item {
  display: flex;
  align-items: center;
  padding: 12px 24px;
  cursor: pointer;
}
.sheet-item:hover {
  background: var(--light-gray);
}
.sheet-item-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--black);
}
.sheet-item-label.danger {
  color: var(--error);
}
.sheet-item-label.disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.sheet-item.disabled {
  cursor: not-allowed;
}
.sheet-divider {
  height: 1px;
  background: var(--divider);
  margin: 8px 0;
}
```

```html
<div
  class="sheet-backdrop"
  id="my-menu-backdrop"
  onclick="closeSheet('my-menu')"
></div>
<div class="drawer drawer--bottom" id="my-menu">
  <div class="drawer-handle"><div class="drawer-handle-pill"></div></div>
  <div class="drawer-body" style="padding: 8px 0 16px;">
    <div class="sheet-item" onclick="closeSheet('my-menu'); handleAction()">
      <span class="sheet-item-label">Action One</span>
    </div>
    <div class="sheet-item disabled">
      <span class="sheet-item-label disabled">Disabled Action</span>
    </div>
    <div class="sheet-divider"></div>
    <div class="sheet-item" onclick="closeSheet('my-menu'); handleDanger()">
      <span class="sheet-item-label danger">Danger Action</span>
    </div>
  </div>
</div>
```

Toggle function branches on viewport width — desktop renders the popover, mobile opens the sheet:

```javascript
function toggleMyMenu(btn) {
  if (window.innerWidth <= 640) {
    openSheet('my-menu');
    return;
  }
  // … desktop popover logic
}
```

> See [Bottom Sheet](#bottom-sheet) for the full shared shell CSS and `openSheet` / `closeSheet` JS.

### Filter Dropdown Panel

> **Removed.** Filter behavior is now handled by `Dropdown variant='checkboxes'` (multi-select) and `Dropdown variant='radio'` (single-select), both with live filtering. There is no separate filter panel component.

---

### Filter

**MUI base:** `FilterButton` (existing codebase component — rename + variant expansion)
**Import:** `import { Filter } from '@storable/ui'`
**Codebase names:** `FilterButton` (rename to `Filter` — T40) · `FilterOptionChip` (deprecated — absorbed into `variant='list'`)
**Deprecated alternatives:** `Chip variant='filter'` (migrate to `Filter` or `Toggle` — see below)

The standard toolbar filter trigger. Always pill-shaped — this shape signals "this controls what you're seeing" and visually distinguishes filter controls from form fields (which use rectangular `Dropdown`). All variants share the same pill trigger, counter badge, and pending dot behavior.

**Migration from `Chip variant='filter'`:**

- If it's a pill trigger that opens a list or picker → `Filter`
- If it's an always-visible status row (All · Active · Inactive) → `Toggle`

---

#### Props

| Prop       | Type                                       | Default  | Notes                                               |
| ---------- | ------------------------------------------ | -------- | --------------------------------------------------- |
| `variant`  | `'list' \| 'search' \| 'date' \| 'custom'` | `'list'` | Controls what opens when triggered                  |
| `label`    | `string`                                   | —        | Required — trigger label                            |
| `value`    | `string \| string[]`                       | —        | Active value(s) — replaces label when set           |
| `count`    | `number`                                   | —        | Shows counter badge when > 0                        |
| `pending`  | `boolean`                                  | `false`  | Shows orange dot — unsaved filter state             |
| `options`  | `FilterOption[]`                           | —        | `variant='list'` and `variant='search'` only        |
| `multiple` | `boolean`                                  | `false`  | `variant='list'` and `variant='search'` only        |
| `onClear`  | `() => void`                               | —        | Called when counter badge is cleared                |
| `children` | `ReactNode`                                | —        | `variant='custom'` only — arbitrary surface content |

---

#### Toolbar filter rules

Choose variant based on what opens when the user taps the trigger:

| If the filter surface is…                             | Use                       |
| ----------------------------------------------------- | ------------------------- |
| A list of options (≤ ~20, no search needed)           | `Filter variant='list'`   |
| A long or dynamic list (search to narrow)             | `Filter variant='search'` |
| A date or date range picker                           | `Filter variant='date'`   |
| Any other custom surface (map, location drawer, etc.) | `Filter variant='custom'` |

`Dropdown` (rectangular trigger) is for **form fields only** — never use it in a table toolbar.

---

#### Visual spec

| State     | Border       | Background | Text                    |
| --------- | ------------ | ---------- | ----------------------- |
| Default   | `--mid-gray` | white      | `--dark-gray`           |
| Hover     | `--black`    | white      | `--black`               |
| Has value | `--black`    | white      | `--black`, `500` weight |

Counter badge: black pill, white text, `13px / 500`, `20px` height. Sits at right edge of trigger.
Pending dot: `12px` circle, `--orange`, top-right corner. Cleared on save or reset.

---

#### Prototype CSS

> For use in HTML prototypes only. Not representative of MUI implementation.

```html
<!-- Default -->
<button class="filter-btn">
  Pier
  <svg width="12" height="7" viewBox="0 0 12 7" fill="none">
    <path
      d="M9.46 0.29L5.58 4.17L1.70 0.29C1.31-0.10 0.68-0.10 0.29 0.29C-0.10 0.68-0.10 1.31 0.29 1.70L4.88 6.29C5.27 6.68 5.90 6.68 6.29 6.29L10.88 1.70C11.27 1.31 11.27 0.68 10.88 0.29C10.49-0.09 9.85-0.10 9.46 0.29Z"
      fill="#687277"
    />
  </svg>
</button>

<!-- Has value with counter -->
<button class="filter-btn has-value">
  Pier
  <span class="filter-btn-counter">3</span>
</button>

<!-- Pending (unsaved) -->
<button class="filter-btn">
  Date Range
  <svg width="12" height="7" viewBox="0 0 12 7" fill="none">
    <path
      d="M9.46 0.29L5.58 4.17L1.70 0.29C1.31-0.10 0.68-0.10 0.29 0.29C-0.10 0.68-0.10 1.31 0.29 1.70L4.88 6.29C5.27 6.68 5.90 6.68 6.29 6.29L10.88 1.70C11.27 1.31 11.27 0.68 10.88 0.29C10.49-0.09 9.85-0.10 9.46 0.29Z"
      fill="#687277"
    />
  </svg>
  <span class="filter-btn-pending"></span>
</button>
```

```css
.filter-btn {
  height: 40px;
  padding: 4px 16px;
  border: 1px solid var(--mid-gray);
  border-radius: 200px;
  background: var(--white);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  font-weight: 500;
  color: var(--dark-gray);
  cursor: pointer;
  white-space: nowrap;
  position: relative;
  box-shadow: 0px 1px 2px 0px rgba(42, 51, 60, 0.16);
  transition:
    border-color 0.15s,
    color 0.15s;
}
.filter-btn:hover {
  border-color: var(--black);
  color: var(--black);
}
.filter-btn.has-value {
  border-color: var(--black);
  color: var(--black);
}
.filter-btn-counter {
  min-width: 20px;
  height: 20px;
  padding: 0 7px;
  background: var(--black);
  border-radius: 10px;
  font-size: 13px;
  font-weight: 500;
  color: var(--white);
  display: flex;
  align-items: center;
  justify-content: center;
}
.filter-btn-pending {
  position: absolute;
  top: 0;
  right: 0;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--orange);
}
```

---

- Use in a wrapping flex row — chips wrap to multiple lines if needed
- Disabled state: 50% opacity, `cursor: not-allowed`

---

### Stepper

**MUI base:** `Stepper` + `Step` + `StepLabel` + `StepConnector` (`@mui/material`)
**Import:** `import { Stepper, StatusStepper } from '@storable/ui'`
**Codebase names:** `StepIconComponent` (rename to `Stepper` — T8) · `ProgressStepper` (rename to `StatusStepper` — T8)

Single DS entry covering two variants, each mapping to a named MUI pattern:

- **`Stepper`** — numbered bubbles for multi-step forms. MUI pattern: **Horizontal Stepper with Alternative Label**. Codebase: `StepIconComponent` (rename to `Stepper`).
- **`StatusStepper`** — dot-based stepper for status-tracking flows (e.g. Requested → Started → On the Water → Done). MUI pattern: **Customized Horizontal Stepper**. Codebase: `ProgressStepper` (rename to `StatusStepper`).

`StepsPage` is the full page layout wrapper for multi-step forms — it composes `Stepper` + nav buttons + content area. It maps to `FormPageLayout` + `Stepper` in the final DS architecture (T0a) and is not a standalone DS component.

---

#### Stepper — Props

| Prop        | Type      | Notes                                                |
| ----------- | --------- | ---------------------------------------------------- |
| `icon`      | `number`  | Step number (passed by MUI `Stepper` automatically)  |
| `active`    | `boolean` | Current step                                         |
| `completed` | `boolean` | Completed step — renders checkmark instead of number |

Consumed via MUI's `StepIconComponent` prop on `StepLabel`:

```tsx
<StepLabel StepIconComponent={Stepper} />
```

---

#### Stepper — Visual spec

MUI pattern: **Horizontal Stepper with Alternative Label** (`alternativeLabel` prop on `MuiStepper`).

| State    | Border              | Background  | Color             | Size            |
| -------- | ------------------- | ----------- | ----------------- | --------------- |
| Upcoming | `1px` `--dark-gray` | transparent | `--dark-gray`     | `22px` × `22px` |
| Active   | `1px` `--primary`   | transparent | `--primary`       | `22px` × `22px` |
| Done     | `1px` `--primary`   | `--primary` | white (checkmark) | `22px` × `22px` |

Font: `12px / 600`. Connector line: `1px` `--divider`. Labels sit below bubbles via `alternativeLabel`.

**T8 token fixes needed in codebase (`StepIconComponent.styles.ts`):**

- Bubble size: `25px` → `22px`
- Inactive border/color: `action.disabled` (`#667682`) → `customColors.neutralGray` (`#687277` = `--dark-gray`)

---

#### StatusStepper — Props

| Prop         | Type         | Notes                            |
| ------------ | ------------ | -------------------------------- |
| `steps`      | `StepItem[]` | Each item has `label: string`    |
| `activeStep` | `number`     | Zero-based index of current step |

---

#### StatusStepper — Visual spec

MUI pattern: **Customized Horizontal Stepper** (custom `StepIconComponent` + custom `StepConnector`).

| State     | Dot              | Connector                | Label color   | Label weight |
| --------- | ---------------- | ------------------------ | ------------- | ------------ |
| Upcoming  | `--divider` fill | `--divider`              | `--dark-gray` | `400`        |
| Active    | `--primary` fill | `--primary` (leading in) | `--primary`   | `600`        |
| Completed | `--success` fill | `--primary`              | `--success`   | `500`        |

Dot size: `12px`. Connector height: `2px`. Label font: `11px`.

**T8 token fix needed in codebase (`ProgressStepper.styles.ts`):**

- Completed dot color: `success.status` (`#22C782`) → `customColors.teal` (`#0DB38C` = `--success`)

---

#### Theme overrides

```typescript
MuiStepper: {
  defaultProps: { alternativeLabel: true },
},
MuiStepLabel: {
  styleOverrides: {
    label: {
      fontFamily: 'Maven Pro, sans-serif',
      fontSize: 11,
      color: palette.customColors.neutralGray,   // --dark-gray
      marginTop: 4,
      '&.Mui-active':    { color: palette.primary.main, fontWeight: 600 },
      '&.Mui-completed': { color: palette.customColors.teal, fontWeight: 500 },
    },
  },
},
```

---

#### Usage

```tsx
// Multi-step form
<StepsPage title="Create Booking" onNext={handleNext} onBack={handleBack}>
  {/* step content */}
</StepsPage>

// Status tracking
<StatusStepper
  steps={[
    { label: 'Requested' },
    { label: 'Started' },
    { label: 'On the Water' },
    { label: 'Done' },
  ]}
  activeStep={1}
/>
```

---

#### Rules

- `Stepper` is always rendered by MUI `Stepper` — never instantiated directly in product code
- Labels sit below bubbles via MUI's `alternativeLabel` prop — do not build a separate label row
- On mobile, replace the full `Stepper` with a compact "Step 2 of 4" text label
- `StatusStepper` completed connector is `--primary` (blue) — it shows progress, not completion state

---

#### Prototype CSS

> For use in HTML prototypes only. Not representative of MUI implementation.

**Stepper (numbered bubbles — Horizontal Stepper with Alternative Label):**

Each step is a `flex: 1` column — bubble centered above its label. Connector lines are CSS `::before`/`::after` pseudo-elements positioned absolutely at `top: 11px` (half the 22px bubble height), running from the step's edge to its center and center to the next edge. This mirrors MUI's `alternativeLabel` implementation exactly and keeps labels perfectly centered under their bubbles regardless of label length.

On mobile (`≤640px`), hide `.stepper-indicator` and show a compact `"Step 2 of 5 — Step Name"` text fallback instead.

```html
<div class="stepper-indicator">
  <div class="stepper-step">
    <div class="stepper-bubble done">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        height="14px"
        viewBox="0 -960 960 960"
        width="14px"
        fill="white"
      >
        <path d="M382-240 154-468l57-57 171 171 367-367 57 57-424 424Z" />
      </svg>
    </div>
    <span class="stepper-name" style="color:var(--dark-gray)">Details</span>
  </div>
  <div class="stepper-step">
    <div class="stepper-bubble active">2</div>
    <span class="stepper-name" style="color:var(--primary)">Extras</span>
  </div>
  <div class="stepper-step">
    <div class="stepper-bubble">3</div>
    <span class="stepper-name" style="color:var(--mid-gray)">Customer</span>
  </div>
  <div class="stepper-step">
    <div class="stepper-bubble">4</div>
    <span class="stepper-name" style="color:var(--mid-gray)">Review</span>
  </div>
</div>

<!-- Mobile fallback -->
<div class="stepper-compact">Step 2 of 4 — Extras</div>
```

```css
.stepper-indicator {
  display: flex;
  align-items: flex-start;
  width: 100%;
}
.stepper-step {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  position: relative;
}
/* Connector lines at bubble center — mirrors MUI alternativeLabel */
.stepper-step:not(:first-child)::before {
  content: '';
  position: absolute;
  top: 11px;
  right: 50%;
  left: 0;
  height: 1px;
  background: var(--divider);
}
.stepper-step:not(:last-child)::after {
  content: '';
  position: absolute;
  top: 11px;
  left: 50%;
  right: 0;
  height: 1px;
  background: var(--divider);
}
.stepper-bubble {
  width: 22px;
  height: 22px;
  border-radius: 100px;
  border: 1px solid var(--dark-gray);
  background: var(--white);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--dark-gray);
  transition:
    border-color 0.2s,
    color 0.2s;
  position: relative;
  z-index: 1;
}
.stepper-bubble.active {
  border-color: var(--primary);
  color: var(--primary);
}
.stepper-bubble.done {
  border-color: var(--primary);
  background: var(--primary);
  color: white;
}
.stepper-name {
  font-size: 13px;
  font-weight: 600;
  text-align: center;
  line-height: 1.3;
}

/* Mobile compact fallback */
.stepper-compact {
  display: none;
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
}
@media (max-width: 640px) {
  .stepper-indicator {
    display: none;
  }
  .stepper-compact {
    display: block;
  }
}
```

**Label colors by state** — applied via inline `style="color:…"` on `.stepper-name`:

- Done: `var(--dark-gray)`
- Active: `var(--primary)`
- Upcoming: `var(--mid-gray)`

**StatusStepper (dot variant — Customized Horizontal Stepper):**

```html
<div class="dot-stepper">
  <div class="dot-step">
    <div class="dot-node completed"></div>
    <span class="dot-label completed">Requested</span>
  </div>
  <div class="dot-connector completed"></div>
  <div class="dot-step">
    <div class="dot-node active"></div>
    <span class="dot-label active">Started</span>
  </div>
  <div class="dot-connector"></div>
  <div class="dot-step">
    <div class="dot-node"></div>
    <span class="dot-label">On the Water</span>
  </div>
  <div class="dot-connector"></div>
  <div class="dot-step">
    <div class="dot-node"></div>
    <span class="dot-label">Done</span>
  </div>
</div>
```

```css
.dot-stepper {
  display: flex;
  align-items: flex-start;
  width: 100%;
}
.dot-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.dot-connector {
  flex: 1;
  height: 2px;
  background: var(--divider);
  margin-top: 5px;
  border-radius: 1px;
}
.dot-connector.completed {
  background: var(--primary);
}
.dot-node {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--divider);
  border: 2px solid var(--divider);
  flex-shrink: 0;
}
.dot-node.active {
  background: var(--primary);
  border-color: var(--primary);
}
.dot-node.completed {
  background: var(--success);
  border-color: var(--success);
}
.dot-label {
  font-size: 11px;
  color: var(--dark-gray);
  text-align: center;
  white-space: nowrap;
}
.dot-label.active {
  color: var(--primary);
  font-weight: 600;
}
.dot-label.completed {
  color: var(--success);
  font-weight: 500;
}
```

---

### Tabs

**MUI base:** `Tabs` + `Tab` (`@mui/material`)
**Import:** `import { Tabs } from '@storable/ui'`
**Codebase name:** `Tabs` — currently a custom-built component; T6 migrates it to MUI `Tabs` + `Tab`

Horizontal tab bar for switching between sections of a page — typically used below the page title on record detail pages (e.g. Details / Payment History / Change History). Sits flush with the bottom of the page header, with a full-width divider line that the active tab's indicator sits on top of.

---

#### Props

| Prop           | Type     | Default | Notes                                                                                      |
| -------------- | -------- | ------- | ------------------------------------------------------------------------------------------ |
| `tabs`         | `Tab[]`  | —       | Required. Each tab has `title: string`, `child: ReactNode`, `onTabClick?: (index) => void` |
| `initialIndex` | `number` | `0`     | Zero-based index of the initially active tab                                               |

The `Tab` type is defined in `packages/react-components/src/types/common.ts`.

---

#### Visual spec

| Property         | Value                                                             |
| ---------------- | ----------------------------------------------------------------- |
| Tab gap          | `24px`                                                            |
| Tab padding      | `8px 0 12px`                                                      |
| Font             | `14px / 600`                                                      |
| Inactive color   | `--dark-gray` (`#687277`)                                         |
| Active color     | `--primary` (`#1E6286`)                                           |
| Hover color      | `--black` (`#232323`)                                             |
| Active indicator | `3px` solid `--primary`, bottom-aligned                           |
| Row divider      | `1px` solid `--divider` on the container — not on individual tabs |

The active indicator sits on top of the row divider. Individual tabs use `padding-bottom: 9px` when active (vs `12px` default) to keep all tab heights visually identical despite the 3px border.

**T6 token fixes needed in codebase:**

- Active bar height: `2px` → `3px`
- Active font weight: `bold` (700) → `600`
- Inactive color: `text.primary` (black) → `--dark-gray`

---

#### Theme overrides

```typescript
MuiTabs: {
  styleOverrides: {
    root: {
      minHeight: 'unset',
      borderBottom: `1px solid ${palette.divider}`,
    },
    indicator: {
      height: 3,
      backgroundColor: palette.primary.main,
    },
  },
},
MuiTab: {
  styleOverrides: {
    root: {
      fontFamily: 'Maven Pro, sans-serif',
      fontSize: 14,
      fontWeight: 600,
      color: palette.customColors.neutralGray,   // --dark-gray
      textTransform: 'none',
      minHeight: 'unset',
      padding: '8px 0 12px',
      minWidth: 'unset',
      '&.Mui-selected': {
        color: palette.primary.main,
      },
      '&:hover:not(.Mui-selected)': {
        color: palette.customText.primary,        // --black
      },
    },
  },
},
```

---

#### Usage

```tsx
import { Tabs } from '@storable/ui';

const tabs = [
  { title: 'Details', child: <DetailsPanel /> },
  { title: 'Payment History', child: <PaymentHistory /> },
  { title: 'Change History', child: <ChangeHistory /> },
];

<Tabs tabs={tabs} initialIndex={0} />;
```

---

#### Rules

- Web only (≥641px) — on mobile use the sticky top-tab pattern instead
- The divider line is a `border-bottom` on the container — never on individual tabs
- Tab labels are sentence case, not all-caps
- Do not use tabs for primary page navigation — use the sidebar nav for that
- Tabs live inside the page header area and inherit its max-width and horizontal padding

---

#### Prototype CSS

> For use in HTML prototypes only. Not representative of MUI implementation.

```html
<div class="web-tabs">
  <button class="web-tab active" onclick="switchTab('details', this)">
    Details
  </button>
  <button class="web-tab" onclick="switchTab('payment-history', this)">
    Payment History
  </button>
  <button class="web-tab" onclick="switchTab('change-history', this)">
    Change History
  </button>
</div>
```

```css
.web-tabs {
  display: flex;
  gap: 24px;
  border-bottom: 1px solid var(--divider);
}
.web-tab {
  padding: 8px 0 12px;
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: var(--dark-gray);
  background: none;
  border: none;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.15s;
  border-bottom: 3px solid transparent; /* reserves space so height never shifts */
  margin-bottom: -1px; /* sits on top of container divider */
}
.web-tab.active {
  color: var(--primary);
  border-bottom-color: var(--primary);
}
.web-tab:hover:not(.active) {
  color: var(--black);
}
```

```javascript
function switchTab(id, btn) {
  document
    .querySelectorAll('.tab-pane')
    .forEach((p) => (p.style.display = 'none'));
  document
    .querySelectorAll('.web-tab')
    .forEach((b) => b.classList.remove('active'));
  document.getElementById('tab-' + id).style.display = '';
  btn.classList.add('active');
}
```

---

### Entity Summary Row

A compact row showing an entity (vessel, customer, etc.) with a thumbnail avatar, primary name, secondary detail text, and an optional action button. Used in flows where the user needs to see which entity is selected and optionally swap it.

```html
<!-- With thumbnail -->
<div class="entity-row">
  <img class="entity-row-avatar" src="boat.jpg" alt="Sea Breeze" />
  <div class="entity-row-content">
    <div class="entity-row-name">Sea Breeze</div>
    <div class="entity-row-detail">32ft Bayliner · Slip A-14</div>
  </div>
  <button class="btn btn-text btn-sm">Change</button>
</div>

<!-- Without thumbnail (icon fallback) -->
<div class="entity-row">
  <div class="entity-row-avatar entity-row-avatar-fallback">
    <!-- 20px entity icon SVG -->
  </div>
  <div class="entity-row-content">
    <div class="entity-row-name">Sea Breeze</div>
    <div class="entity-row-detail">32ft Bayliner · Slip A-14</div>
  </div>
</div>
```

```css
.entity-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 10px;
  border: 1px solid var(--divider);
  background: var(--white);
  min-width: 0;
}
.entity-row-avatar {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
}
.entity-row-avatar-fallback {
  background: var(--light-gray);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--dark-gray);
}
.entity-row-content {
  flex: 1;
  min-width: 0;
}
.entity-row-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.entity-row-detail {
  font-size: 12px;
  color: var(--dark-gray);
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

**Rules:**

- Always truncate name and detail with `text-overflow: ellipsis` — content length is unpredictable.
- Action button (e.g. "Change") is optional — omit when the selection is not changeable in this context.
- Avatar fallback (icon on `--light-gray`) is used when no thumbnail URL is available.

**In React:** Use the `VesselStrip` component. Currently vessel-specific in naming but the pattern is general-purpose.

---

## Organisms

### Card (Shaded Header)

A contained surface with a visually distinct shaded header band. Used for modals, drawers, settings panels, and any context where the header needs to stand apart from the body.

**MUI primitive:** `Paper` with `elevation={0}` — never use MUI `Card` (it carries a default shadow that conflicts with the border-only spec). Header area is a `Box` child with background token applied directly.

**Codebase component:** ⚠️ Name TBD — the name `Card` is currently occupied by the mobile table row renderer used inside `DataTable`. Once that component is made internal to `DataTable`, `Card` becomes available for this component. Until then, new usage should reference the DS spec and flag the naming conflict.

**Replaces:** Nothing — this pattern is currently built inline per feature.

---

#### Props

```tsx
type CardProps = {
  title: string;
  actions?: React.ReactNode; // renders top-right of header: text button, kebab
  footer?: React.ReactNode; // renders a bordered footer row below the body
  className?: string;
  children: React.ReactNode;
};
```

---

#### Visual spec

| Property             | Value                                     |
| -------------------- | ----------------------------------------- |
| Border radius        | `16px`                                    |
| Border               | `1px solid var(--divider)` (`#E3E3E3`)    |
| Shadow               | `var(--card-shadow)`                      |
| `overflow`           | `hidden` (so header corners stay clipped) |
| Header background    | `var(--light-gray)` (`#F9F9F9`)           |
| Header padding       | `12px 16px`                               |
| Header border-bottom | `1px solid var(--divider)`                |
| Title                | `16px / 600 / var(--black)`               |
| Body padding         | `12px 16px 16px`                          |
| Footer padding       | `12px 16px`                               |
| Footer border-top    | `1px solid var(--divider)`                |

---

#### Styled-components (`Card.styles.ts`)

```ts
export const CardShell = styled(Paper)`
  border-radius: 16px;
  border: 1px solid ${customColors.gray}; /* --divider #E3E3E3 */
  box-shadow: ${cardShadow};
  overflow: hidden;
`;

export const CardHeader = styled(Box)`
  background: ${customColors.conditionGray}; /* --light-gray #F9F9F9 */
  padding: 12px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid ${customColors.gray};
`;

export const CardTitle = styled(Typography)`
  font-size: 16px;
  font-weight: 600;
  color: ${customText.primary};
`;

export const CardBody = styled(Box)`
  padding: 12px 16px 16px;
`;

export const CardFooter = styled(Box)`
  padding: 12px 16px;
  border-top: 1px solid ${customColors.gray};
  display: flex;
  gap: 8px;
`;
```

#### Component (`Card.tsx`)

```tsx
const Card = ({ title, actions, footer, className, children }: CardProps) => (
  <SC.CardShell elevation={0} className={className}>
    <SC.CardHeader>
      <SC.CardTitle>{title}</SC.CardTitle>
      {actions && <Box>{actions}</Box>}
    </SC.CardHeader>
    <SC.CardBody>{children}</SC.CardBody>
    {footer && <SC.CardFooter>{footer}</SC.CardFooter>}
  </SC.CardShell>
);
```

---

#### Prototype CSS

```css
.card {
  background: white;
  border-radius: 16px;
  box-shadow: var(--card-shadow);
  border: 1px solid var(--divider);
  overflow: hidden;
}
.card-header {
  background: var(--light-gray);
  padding: 12px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--divider);
}
.card-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--black);
}
.card-body {
  padding: 12px 16px 16px;
}
.card-footer {
  padding: 12px 16px;
  border-top: 1px solid var(--divider);
  display: flex;
  gap: 8px;
}
```

**Rules:**

- Use `Paper elevation={0}` — not MUI `Card`
- `overflow: hidden` is required on the shell so the shaded header respects the border radius
- Footer is optional — only render the `CardFooter` when action buttons are present
- Do not use this component for record-page content sections — use `ContentCard` instead

---

### Content Card (Flat / Inline Title)

Used for detail page sections — Customer, Units, Notes, etc. Flat bordered card with no shadow, title inline with content.

Figma source: `gtmvsIduMAUns9M1iSJ20a` node `2:36746`

#### Variant 1: No kebab menu

```html
<div class="content-card">
  <div class="content-card-hdr">
    <span class="content-card-title">Section Title</span>
  </div>
  <div class="content-card-divider"></div>
  <div class="content-card-body">
    <!-- content -->
  </div>
</div>
```

#### Variant 2: With kebab menu

```html
<div class="content-card">
  <div class="content-card-hdr">
    <span class="content-card-title">Section Title</span>
    <div style="position:relative;">
      <button class="kebab-btn" onclick="toggleMyMenu(this)">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="4" r="1.5" fill="#2A333C" />
          <circle cx="10" cy="10" r="1.5" fill="#2A333C" />
          <circle cx="10" cy="16" r="1.5" fill="#2A333C" />
        </svg>
      </button>
    </div>
  </div>
  <div class="content-card-divider"></div>
  <div class="content-card-body">
    <!-- content -->
  </div>
</div>
```

```css
.content-card {
  background: white;
  border: 1px solid var(--divider);
  border-radius: 12px; /* --radius-lg */
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.content-card-hdr {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-150);
}
.content-card-title {
  font-size: 18px;
  font-weight: 600;
  color: #232323;
  line-height: 1.3;
}
.content-card-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.content-card-subtitle {
  font-size: 14px;
  font-weight: 400;
  color: var(--dark-gray);
}
.content-card-divider {
  height: 1px;
  background: var(--divider);
  flex-shrink: 0;
}
.content-card-body {
  /* no extra padding — 24px from parent handles it */
}

/* View mode: read-only field layout inside a card */
.field-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
@media (max-width: 640px) {
  .field-grid {
    grid-template-columns: 1fr;
  }
}

.view-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.view-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
}
.view-value {
  font-size: 14px;
  color: var(--black);
}
.view-value.empty {
  color: var(--mid-gray);
  font-style: italic;
}
```

```css
/* Mobile variant — applied at ≤640px */
@media (max-width: 640px) {
  .content-card {
    padding: 16px;
  }
  .content-card-title {
    font-size: 16px;
  }
}
```

**Rules:**

- No `box-shadow` — border only
- Title is `18px / 600` on desktop/tablet; `16px / 600` on mobile (`≤640px`)
- Padding is `24px` on desktop/tablet; `16px` on mobile
- `gap: 16px` between header, divider, and body — do not add extra padding to `.content-card-body`
- Stack multiple content cards in a flex column with `gap: 16px`
- When using the kebab variant, the button must be wrapped in `position:relative` so the overflow menu can position itself off it
- Subtitle, divider, and body content padding are unchanged on mobile

#### With subheading

Wrap the title and subtitle in `.content-card-title-wrap` to stack them. Works on all card variants (default, mobile, collapsible).

```html
<div class="content-card-hdr">
  <div class="content-card-title-wrap">
    <span class="content-card-title">Vessel</span>
    <span class="content-card-subtitle">Sea Ray 270 SLX · Slip A-14</span>
  </div>
  <!-- optional kebab -->
</div>
```

- Use `.field-grid` inside `.content-card-body` (or directly in the card) for read-only view layouts — two columns on desktop, one on mobile
- Full-width fields (e.g. notes, addresses): add `style="grid-column: 1 / -1"` to the `.view-field`

---

### Content Card (Collapsible Variant)

Same base as Content Card (Flat) but the header is tappable to expand/collapse the body. Chevron sits **left of the title**. Used in manage-booking detail sections.

#### Desktop / Tablet (`24px` padding, `18px` title)

```html
<div class="content-card">
  <div class="content-card-hdr collapsible-hdr" onclick="toggleCard(this)">
    <div style="display:flex;align-items:flex-start;gap:8px;">
      <span class="material-icons chev-icon">expand_more</span>
      <span class="content-card-title">Section Title</span>
    </div>
    <!-- right-side actions: optional text button + kebab, always far right -->
    <div style="display:flex;align-items:center;gap:4px;">
      <!-- optional: <button class="text-btn">Edit</button> -->
      <button class="kebab-btn">…</button>
    </div>
  </div>
  <div class="content-card-divider"></div>
  <div class="content-card-body collapsible-body">
    <!-- content -->
  </div>
</div>
```

#### Mobile (`16px` padding, `16px` title)

```html
<div class="content-card-sm">
  <div class="content-card-hdr collapsible-hdr" onclick="toggleCard(this)">
    <div style="display:flex;align-items:flex-start;gap:8px;">
      <span class="material-icons chev-icon">expand_more</span>
      <span class="content-card-title">Section Title</span>
    </div>
    <!-- right-side actions: optional text button + kebab, always far right -->
    <div style="display:flex;align-items:center;gap:4px;">
      <!-- optional: <button class="text-btn">Edit</button> -->
      <button class="kebab-btn">…</button>
    </div>
  </div>
  <div class="content-card-divider"></div>
  <div class="content-card-body collapsible-body">
    <!-- content -->
  </div>
</div>
```

```css
.collapsible-hdr {
  cursor: pointer;
  user-select: none;
}
.chev-icon {
  font-size: 20px;
  color: var(--dark-gray);
  transition: transform 0.2s;
  flex-shrink: 0;
}
.collapsible-hdr.collapsed .chev-icon {
  transform: rotate(-90deg);
}
.collapsible-body.collapsed {
  display: none;
}
.content-card-divider.collapsed {
  display: none;
}

/* Mobile variant */
.content-card-sm {
  background: white;
  border: 1px solid var(--divider);
  border-radius: 12px; /* --radius-lg */
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.content-card-sm .content-card-title {
  font-size: 16px;
}
```

```javascript
function toggleCard(hdr) {
  hdr.classList.toggle('collapsed');
  hdr.nextElementSibling.classList.toggle('collapsed'); // divider
  hdr.nextElementSibling.nextElementSibling.classList.toggle('collapsed'); // body
}
```

**Rules:**

- Chevron is the first child in the header — left of the title, not right
- Open by default; `.collapsed` rotates the chevron −90° (pointing right) and hides the divider + body
- Use `.content-card` (24px padding, 18px title) on desktop/tablet
- Use `.content-card-sm` (16px padding, 16px title) on mobile
- No `box-shadow` on either variant — border only

---

#### Implementation

**MUI primitive:** `Paper` or `Box` (no single MUI card maps cleanly — `Card` has a default shadow that conflicts)
**Codebase component:** `packages/react-components/src/components/ContentCard/ContentCard.tsx` _(new build — T18b)_
**Replaces:** `Block` (card shell, no divider), `Collapse` (collapsible, wrong tokens)

**Props:**

```tsx
type ContentCardProps = {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode; // renders top-right of header: text buttons, kebab menu
  collapsible?: boolean; // default false — header is tappable, body animates
  defaultOpen?: boolean; // only when collapsible=true; default true
  className?: string;
  children: React.ReactNode;
};
```

**Styled-components (`ContentCard.styles.ts`):**

```ts
export const CardShell = styled(Box)`
  background: white;
  border: 1px solid ${customColors.gray}; /* --divider #E3E3E3 */
  border-radius: 12px; /* --radius-lg */
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;

  ${theme.breakpoints.down('sm')} {
    padding: 16px;
  }
`;

export const CardHeader = styled(Box)<{ $collapsible?: boolean }>`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  ${({ $collapsible }) => $collapsible && 'cursor: pointer; user-select: none;'}
`;

export const TitleWrap = styled(Box)`
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

export const CardTitle = styled(Typography)`
  font-size: 18px;
  font-weight: 600;
  color: ${customText.primary};

  ${theme.breakpoints.down('sm')} {
    font-size: 16px;
  }
`;

export const CardSubtitle = styled(Typography)`
  font-size: 14px;
  font-weight: 400;
  color: ${customColors.neutralGray};
`;

export const CardDivider = styled(Box)`
  height: 1px;
  background: ${customColors.gray};
  flex-shrink: 0;
`;

export const ChevronIcon = styled(Box)`
  color: ${customColors.neutralGray};
  font-size: 20px;
  flex-shrink: 0;
  transition: transform 0.2s;
`;
```

**Component (`ContentCard.tsx`):**

```tsx
const ContentCard = ({
  title,
  subtitle,
  actions,
  collapsible = false,
  defaultOpen = true,
  className,
  children,
}: ContentCardProps) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <SC.CardShell className={className}>
      <SC.CardHeader
        $collapsible={collapsible}
        onClick={collapsible ? () => setOpen((o) => !o) : undefined}
      >
        <Box display="flex" alignItems="flex-start" gap="8px">
          {collapsible && (
            <SC.ChevronIcon
              style={{ transform: open ? 'rotate(0deg)' : 'rotate(-90deg)' }}
            >
              <ExpandMoreIcon fontSize="inherit" />
            </SC.ChevronIcon>
          )}
          <SC.TitleWrap>
            <SC.CardTitle>{title}</SC.CardTitle>
            {subtitle && <SC.CardSubtitle>{subtitle}</SC.CardSubtitle>}
          </SC.TitleWrap>
        </Box>
        {actions && <Box>{actions}</Box>}
      </SC.CardHeader>

      <MuiCollapse in={collapsible ? open : true} unmountOnExit={false}>
        <SC.CardDivider />
        <Box>{children}</Box>
      </MuiCollapse>
    </SC.CardShell>
  );
};
```

**Key implementation notes:**

- MUI `Collapse` animates the body (and divider). Both are inside the `Collapse` wrapper — when collapsed, both hide
- `unmountOnExit={false}` keeps content mounted for forms that need to preserve state; `unmountOnExit={true}` is fine for display-only sections
- `ExpandMoreIcon` from `@mui/icons-material` for the chevron — rotate via inline style so MUI's transition class isn't needed
- MUI `Card` has a default `box-shadow` — do not use it as the base; use `Box` or `Paper` with `elevation={0}` and override the border

---

### Expandable Card

Collapsible surface with a shaded header, a primary body content section, and an optional subsection. Used for reservation cards (Molo) and booking unit blocks (Stellar/Rentals) — anywhere a record needs a summary header that reveals structured content on expand.

**MUI primitives:** `Accordion` + `AccordionSummary` + `AccordionDetails`
**Codebase component:** `packages/react-components/src/components/ExpandableCard/ExpandableCard.tsx` _(new build — T-TBD)_
**Replaces:** `AccordionForm` for pure display use cases; inline `Accordion` usage in feature files

---

#### Three-slot structure

| Slot         | Element                                 | Notes                                                                                                               |
| ------------ | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Header       | `AccordionSummary`                      | Always shaded, always clickable; collapses the whole card; chevron left of title                                    |
| Body         | `AccordionDetails`                      | Primary content — form fields, read-only label/value pairs, totals row, etc.                                        |
| Sub-sections | `Accordion[]` inside `AccordionDetails` | Optional repeatable mini-accordions stacked below the body; each has its own header + body; collapses independently |

Sub-sections are **separate MUI `Accordion` components rendered inside `AccordionDetails`**, not nested accordions. The outer card provides the border and radius — sub-section accordions strip their own borders and shadow. The number of sub-sections and their content are fully determined by the consumer — pass in as many as needed (Accessories, Guests, Meters, Notes, etc.).

---

#### Props

```tsx
type ExpandableCardProps = {
  title: string;
  subtitle?: string; // secondary line below title in the header
  summary?: React.ReactNode; // right-aligned header value (e.g. unit price, total)
  actionButton?: React.ReactNode; // optional text button left of the kebab (e.g. "Edit")
  actions?: React.ReactNode; // far-right header actions: kebab menu, delete icon, etc.
  defaultExpanded?: boolean; // default true
  subSections?: React.ReactNode; // optional slot — one or more ExpandableCardSection nodes
  className?: string;
  children: React.ReactNode; // primary body content
};

// Sub-section component — rendered inside the subSections slot
type ExpandableCardSectionProps = {
  title: string;
  headerActions?: React.ReactNode; // e.g. "+ Add" button, right-aligned in sub-header
  defaultExpanded?: boolean; // default false
  children: React.ReactNode;
};
```

---

#### Visual spec

| Property                   | Value                                         |
| -------------------------- | --------------------------------------------- |
| Border radius              | `16px`                                        |
| Border                     | `1px solid var(--divider)` (`#E3E3E3`)        |
| `overflow`                 | `hidden`                                      |
| Shadow                     | none — border only                            |
| Header background          | `var(--light-gray)` (`#F9F9F9`)               |
| Header padding             | `12px 16px`                                   |
| Header border-bottom       | `1px solid var(--divider)`                    |
| Chevron position           | Left of title                                 |
| Chevron color              | `var(--dark-gray)`                            |
| Title                      | `16px / 600 / var(--black)`                   |
| Body padding               | `16px`, `flex-direction: column`, `gap: 16px` |
| Sub-section border-top     | `1px solid var(--divider)`                    |
| Sub-section header padding | `16px`                                        |
| Sub-section header font    | `14px / 600 / var(--black)`                   |
| Sub-section body padding   | `0 16px 16px`                                 |
| Sub-section chevron color  | `var(--dark-gray)`                            |
| Sub-section default state  | Collapsed (`defaultExpanded={false}`)         |

---

#### Styled-components (`ExpandableCard.styles.ts`)

```ts
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Typography,
  styled,
} from '@mui/material';
import theme from '../../theme';

// ── Outer card ──
export const StyledAccordion = styled(Accordion)`
  border: 1px solid ${theme.palette.customColors.gray}; /* --divider */
  border-radius: 16px !important;
  overflow: hidden;
  box-shadow: none;
  &:before {
    display: none;
  } /* remove MUI's default top-border between accordions */
`;

export const StyledSummary = styled(AccordionSummary)`
  background: ${theme.palette.customColors.conditionGray}; /* --light-gray */
  border-bottom: 1px solid ${theme.palette.customColors.gray};
  padding: 0 16px;
  min-height: 48px;
  flex-direction: row; /* moves expand icon to left */
  align-items: flex-start;

  /* hide border when collapsed so it doesn't double up with the card border */
  &:not(.Mui-expanded) {
    border-bottom-color: transparent;
  }

  & .MuiAccordionSummary-expandIconWrapper {
    margin-right: 8px;
    margin-top: 14px; /* aligns chevron to title baseline, not vertical center of full header */
    color: ${theme.palette.customText.secondary};
  }
  & .MuiAccordionSummary-content {
    margin: 12px 0;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }
`;

export const Title = styled(Typography)`
  font-size: 16px;
  font-weight: 600;
  color: ${theme.palette.customText.primary};
`;

export const Subtitle = styled(Typography)`
  font-size: 14px;
  color: ${theme.palette.customText.secondary};
  margin-top: 2px;
`;

export const HeaderRight = styled(Box)`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  padding-top: 1px; /* aligns right-side items to the title baseline */
`;

export const StyledDetails = styled(AccordionDetails)`
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

// ── Sub-section (rendered inside StyledDetails) ──
export const SubAccordion = styled(Accordion)`
  border: none;
  border-top: 1px solid ${theme.palette.customColors.gray};
  border-radius: 0 !important;
  box-shadow: none;
  margin: 0 -16px; /* bleed to card edges, cancels StyledDetails padding */
  &:before {
    display: none;
  }
`;

export const SubSummary = styled(AccordionSummary)`
  padding: 0 16px;
  min-height: 48px;
  flex-direction: row;

  & .MuiAccordionSummary-expandIconWrapper {
    margin-right: 4px;
    color: ${theme.palette.customText.secondary};
  }
  & .MuiAccordionSummary-content {
    margin: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
`;

export const SubTitle = styled(Typography)`
  font-size: 14px;
  font-weight: 600;
  color: ${theme.palette.customText.primary};
`;

export const SubDetails = styled(AccordionDetails)`
  padding: 0 16px 16px;
`;
```

---

#### Components (`ExpandableCard.tsx` + `ExpandableCardSection.tsx`)

```tsx
// ExpandableCard.tsx
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import * as SC from './ExpandableCard.styles';

const ExpandableCard = ({
  title,
  summary,
  actions,
  defaultExpanded = true,
  subSections,
  className,
  children,
}: ExpandableCardProps) => (
  <SC.StyledAccordion
    disableGutters
    elevation={0}
    square
    defaultExpanded={defaultExpanded}
    className={className}
  >
    <SC.StyledSummary expandIcon={<ExpandMoreIcon />}>
      <Box>
        <SC.Title>{title}</SC.Title>
        {subtitle && <SC.Subtitle>{subtitle}</SC.Subtitle>}
      </Box>
      <SC.HeaderRight onClick={(e) => e.stopPropagation()}>
        {summary}
        {actionButton}
        {actions}
      </SC.HeaderRight>
    </SC.StyledSummary>

    <SC.StyledDetails>
      {children}
      {subSections}
    </SC.StyledDetails>
  </SC.StyledAccordion>
);

export default ExpandableCard;
```

```tsx
// ExpandableCardSection.tsx — sub-accordion rendered inside ExpandableCard's subSections slot
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import * as SC from './ExpandableCard.styles';

const ExpandableCardSection = ({
  title,
  headerActions,
  defaultExpanded = false,
  children,
}: ExpandableCardSectionProps) => (
  <SC.SubAccordion
    disableGutters
    elevation={0}
    square
    defaultExpanded={defaultExpanded}
  >
    <SC.SubSummary expandIcon={<ExpandMoreIcon />}>
      <SC.SubTitle>{title}</SC.SubTitle>
      {headerActions && (
        <Box onClick={(e) => e.stopPropagation()}>{headerActions}</Box>
      )}
    </SC.SubSummary>
    <SC.SubDetails>{children}</SC.SubDetails>
  </SC.SubAccordion>
);

export default ExpandableCardSection;
```

**Usage example:**

```tsx
<ExpandableCard
  title="Unit 1 — Pontoon Boat"
  summary={<Typography fontWeight={600}>$420.00</Typography>}
  actions={
    <Button variant="text" size="small">
      Edit
    </Button>
  }
  subSections={
    <>
      <ExpandableCardSection
        title="Accessories"
        headerActions={<Button size="small">+ Add</Button>}
      >
        <LineItem label="Life jackets × 2" value="$20.00" />
      </ExpandableCardSection>
      <ExpandableCardSection
        title="Guests"
        headerActions={<Button size="small">+ Add</Button>}
      >
        <GuestList guests={guests} />
      </ExpandableCardSection>
    </>
  }
>
  <UnitFormFields unit={unit} />
</ExpandableCard>
```

---

#### Implementation notes

- `disableGutters`, `elevation={0}`, `square` on both accordions strips MUI's default gutters, shadow, and `border-radius`. The outer card re-applies `border-radius: 16px !important`.
- `&:before { display: none }` removes the thin MUI border injected above non-first accordions — required on both the outer and sub accordions.
- `flex-direction: row` on both `StyledSummary` and `SubSummary` moves the chevron to the left. MUI defaults to `row-reverse`.
- `SubAccordion` uses `margin: 0 -16px` to bleed to the card edges and cancel the `StyledDetails` 16px side padding, keeping sub-section borders flush with the card border.
- `HeaderRight` and `headerActions` slots both wrap their content in `onClick={e => e.stopPropagation()}` to prevent clicks from toggling the accordion.
- The divider between `summary` and `actionButton` is a conditional left border — only apply it when both props are present: `borderLeft: summary && actionButton ? '1px solid var(--divider)' : 'none'` on the `actionButton` wrapper.
- The header `border-bottom` hides itself when collapsed via `&:not(.Mui-expanded) { border-bottom-color: transparent }` — MUI adds `Mui-expanded` to `AccordionSummary` automatically, so no state tracking needed.
- Sub-sections default to collapsed (`defaultExpanded={false}`). Each collapses independently — they do not affect the outer card's state.
- The `subSections` prop is fully open: pass `<Tabs>`, `<AccordionForm>`, or any component. `ExpandableCard` does not care what's inside — it just provides the containing structure.

---

#### Prototype CSS

```css
.ec-shell {
  border: 1px solid var(--divider);
  border-radius: 16px;
  overflow: hidden;
  background: white;
}
.ec-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: var(--light-gray);
  border-bottom: 1px solid var(--divider);
  padding: 12px 16px;
  cursor: pointer;
  user-select: none;
}
.ec-header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.ec-chevron {
  flex-shrink: 0;
  transition: transform 0.2s;
  color: var(--dark-gray);
}
.ec-shell.ec-collapsed .ec-chevron {
  transform: rotate(-90deg);
}
.ec-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--black);
}
.ec-header-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.ec-summary {
  font-size: 16px;
  font-weight: 600;
  color: var(--black);
}
.ec-body {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.ec-shell.ec-collapsed .ec-body {
  display: none;
}
.ec-shell.ec-collapsed .ec-sub {
  display: none;
}
/* Sub-sections */
.ec-sub {
  border-top: 1px solid var(--divider);
}
.ec-sub-hdr {
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  padding: 16px;
}
.ec-sub-hdr-left {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
}
.ec-sub-chev {
  display: flex;
  align-items: center;
  transition: transform 0.2s;
  flex-shrink: 0;
}
.ec-sub-chev.closed {
  transform: rotate(-90deg);
}
.ec-sub-hdr-right {
  display: flex;
  align-items: center;
}
.ec-sub-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0 16px 16px;
}
.ec-sub-body.hidden {
  display: none;
}
```

---

### Page-Level Edit Pattern

The product uses **page-level edit mode** — a single Edit action at the page level switches all content cards on the page from read-only to editable simultaneously. Individual cards do not manage their own edit state.

**How it works:**

- Page has a single `isEditing` boolean in state
- An "Edit" button in the page header (or a sticky footer) sets `isEditing: true`
- All cards on the page receive `isEditing` as a prop
- Each card renders either its read-only body (label/value pairs) or its edit body (form inputs) based on `isEditing`
- "Save" and "Cancel" actions live at the page level, not per-card

**Read-only body:** Use `.field-grid` with label/value pairs (see Field Grid pattern)

**Edit body:** Use form inputs (see Form Inputs) inside the same card

**Do not** build cards that manage their own edit/read-only toggle — edit state belongs at the page level, not the card level.

---

### Pricing Rail

Sticky order-summary sidebar used in multi-step booking flows. Shows grouped line items, subtotals, total, and optional coupon chip. Visible on desktop/tablet; collapses to a footer panel on mobile.

```html
<div class="pricing-rail-card">
  <div class="pricing-rail-title">Booking Summary</div>
  <div class="pricing-rail-divider"></div>
  <div class="pricing-rail-items">
    <div class="pri-group">
      <div class="pri-row pri-cat">
        <span>Unit</span><span class="pri-amt">$150.00</span>
      </div>
      <div class="pri-row pri-sub">
        <span>Sea Breeze III · 3 nights</span
        ><span class="pri-amt">$150.00</span>
      </div>
    </div>
    <div class="pri-row pri-cat">
      <span>Extras</span><span class="pri-amt">$25.00</span>
    </div>
  </div>
  <div class="pricing-rail-divider"></div>
  <!-- Optional coupon row -->
  <div class="pri-row">
    <span class="coupon-chip"
      >SUMMER10
      <button class="coupon-chip-x" onclick="removeCoupon()">×</button></span
    >
    <span class="coupon-amount">−$17.50</span>
  </div>
  <div class="pricing-rail-divider"></div>
  <div class="pri-row">
    <span class="pri-total">Total</span>
    <span class="pri-total">$157.50</span>
  </div>
</div>
```

```css
.pricing-rail-card {
  background: var(--white);
  border: 1px solid var(--divider);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.pricing-rail-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--black);
}
.pricing-rail-divider {
  height: 1px;
  background: var(--divider);
}
.pricing-rail-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pri-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pri-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  font-weight: 400;
  color: var(--black);
}
.pri-row.pri-sub {
  padding-left: 16px;
  color: var(--dark-gray);
}
.pri-cat {
  font-weight: 500;
}
.pri-amt {
  flex-shrink: 0;
}
.pri-total {
  font-size: 18px;
  font-weight: 600;
  color: var(--black);
}
.coupon-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 600;
  color: var(--black);
  background: var(--light-gray);
  border: 1px solid var(--mid-gray);
  border-radius: 100px;
  padding: 2px 6px 2px 8px;
  white-space: nowrap;
}
.coupon-chip-x {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--mid-gray);
  border: none;
  cursor: pointer;
  color: var(--black);
  padding: 0;
  flex-shrink: 0;
  font-size: 10px;
  line-height: 1;
}
.coupon-chip-x:hover {
  background: var(--dark-gray);
  color: white;
}
.coupon-amount {
  font-size: 14px;
  font-weight: 500;
  color: var(--success);
  flex-shrink: 0;
}
```

**Rules:**

- Use `position: sticky; top: [nav height + gap]` on the sidebar column wrapping this card
- On mobile: hide the rail; surface the total + a tappable expand trigger in the sticky footer instead
- Coupon chip is optional — only show when a discount has been applied
- Sub-rows (`.pri-sub`) indent with `padding-left: 16px` and use `--dark-gray`

---

### Invoice Summary Card

Two-row card for displaying an invoice at a glance. Used in invoice lists, customer portals, and billing detail pages.

```html
<div class="invoice-card">
  <!-- Row 1: invoice number + total -->
  <div class="invoice-row">
    <span class="invoice-title">Invoice #1042</span>
    <span class="invoice-total">$350.00</span>
  </div>
  <!-- Row 2: due date + balance badge -->
  <div class="invoice-row invoice-row-bottom">
    <span class="invoice-meta">Due: Mar 1, 2025</span>
    <div class="invoice-balance-wrap">
      <span class="invoice-balance-label">Balance:</span>
      <span class="fin-badge fin-badge-paid">$0.00</span>
    </div>
  </div>
</div>
```

```css
.invoice-card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--divider);
  border-radius: 16px;
  overflow: hidden;
}
.invoice-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  gap: 8px;
}
.invoice-row-bottom {
  border-top: 1px solid var(--divider);
  background: var(--light-gray);
}
.invoice-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--primary);
  cursor: pointer;
}
.invoice-title:hover {
  text-decoration: underline;
}
.invoice-total {
  font-size: 14px;
  font-weight: 500;
  color: var(--black);
}
.invoice-meta {
  font-size: 13px;
  color: var(--dark-gray);
}
.invoice-balance-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}
.invoice-balance-label {
  font-size: 13px;
  color: var(--dark-gray);
}
```

**Rules:**

- Top row: white background. Bottom row: `--light-gray` background, separated by `1px --divider` border.
- Invoice title is always a clickable link — `--primary` color, underline on hover.
- Balance badge uses the Financial Status Badge atom — derive state from balance + due date (see Financial Status Badge for rules).
- Negative values (credit notes) display in parentheses: `($50.00)`.
- Null balance or date: display `—` or `Unavailable`.
- `border-radius: 16px`, no box-shadow — border only.

---

### Table Page Toolbar

The toolbar row that sits above any table or list page. Contains: search (optional), quick filter chips (optional), bulk actions slot (optional), and the view toggle button (always). On mobile, the view toggle and bulk actions stack or collapse as needed.

```html
<div class="table-toolbar">
  <!-- Left: search + filter chips -->
  <div class="table-toolbar-left">
    <div class="search-input-wrap" style="min-width:200px;">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="15"
        height="15"
        viewBox="0 0 15 15"
        fill="none"
      >
        <path
          d="M10.4172 9.16719H9.75885L9.52552 8.94219C10.5255 7.77552 11.0422 6.18385 10.7589 4.49219C10.3672 2.17552 8.43385 0.325521 6.10052 0.042188C2.57552 -0.391145 -0.391145 2.57552 0.042188 6.10052C0.325521 8.43385 2.17552 10.3672 4.49219 10.7589C6.18385 11.0422 7.77552 10.5255 8.94219 9.52552L9.16719 9.75885V10.4172L12.7089 13.9589C13.0505 14.3005 13.6089 14.3005 13.9505 13.9589C14.2922 13.6172 14.2922 13.0589 13.9505 12.7172L10.4172 9.16719ZM5.41719 9.16719C3.34219 9.16719 1.66719 7.49219 1.66719 5.41719C1.66719 3.34219 3.34219 1.66719 5.41719 1.66719C7.49219 1.66719 9.16719 3.34219 9.16719 5.41719C9.16719 7.49219 7.49219 9.16719 5.41719 9.16719Z"
          fill="#6D787B"
        />
      </svg>
      <input type="text" placeholder="Search…" />
    </div>
    <!-- optional: filter chips go here -->
  </div>
  <!-- Right: view toggle (always) + optional overflow menu -->
  <div class="table-toolbar-right">
    <button class="view-toggle-btn" title="Switch to card view">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        height="20px"
        viewBox="0 -960 960 960"
        width="20px"
        fill="currentColor"
      >
        <path
          d="M120-520v-320h320v320H120Zm0 400v-320h320v320H120Zm400-400v-320h320v320H520Zm0 400v-320h320v320H520Z"
        />
      </svg>
    </button>
  </div>
</div>
```

```css
.table-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.table-toolbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  flex-wrap: wrap;
  min-width: 0;
}
.table-toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
```

**Rules:**

- Toolbar always includes the view toggle button on the right — never omit it on a table/list page.
- Search and filter chips are optional — not every list page has them.
- Bulk actions slot appears between the left group and the right group when rows are selected.
- On mobile, the toolbar collapses to a single row of the most essential controls; the view toggle stays visible.

---

### DataTable

The scrollable data table for operator-facing views. Switches automatically between a desktop table layout and a mobile card list based on breakpoint — callers use one component for both views.

```html
<div class="tt-table-wrap">
  <table>
    <thead>
      <tr>
        <th>Column A</th>
        <th>Column B</th>
        <th class="tt-col-actions">Actions</th>
      </tr>
    </thead>
    <tbody id="table-body">
      <!-- rows injected by JS -->
    </tbody>
  </table>
</div>
```

```css
.tt-table-wrap {
  border-radius: 16px;
  border: 1px solid var(--divider);
  overflow-x: auto;
  background: white;
  scrollbar-width: thin;
}
.tt-table-wrap table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  white-space: nowrap;
}
.tt-table-wrap thead th {
  padding: 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--dark-gray);
  text-align: left;
  background: var(--light-gray);
}
.tt-table-wrap thead th:first-child {
  padding-left: 24px;
}
.tt-table-wrap tbody tr {
  cursor: pointer;
  transition: background 0.1s;
}
.tt-table-wrap tbody tr:hover {
  background: #f7fafc;
}
.tt-table-wrap tbody td {
  padding: 16px 12px;
  font-size: 14px;
  color: var(--black);
  text-align: left;
  border-top: 1px solid var(--divider);
}
.tt-table-wrap tbody td:first-child {
  padding-left: 24px;
}
.tt-table-wrap th.tt-col-actions,
.tt-table-wrap td.tt-col-actions {
  position: sticky;
  right: 0;
  background: white;
  border-left: 1px solid var(--divider);
  width: 72px;
  padding: 0 24px;
  text-align: center;
}
.tt-table-wrap thead th.tt-col-actions {
  background: var(--light-gray);
}
.tt-table-wrap tbody tr:hover td.tt-col-actions {
  background: #f7fafc;
}

/* Sticky left column variant */
.tt-table-wrap th.tt-col-sticky-left,
.tt-table-wrap td.tt-col-sticky-left {
  position: sticky;
  left: 0;
  background: white;
  border-right: 1px solid var(--divider);
  padding-left: 24px;
}
.tt-table-wrap thead th.tt-col-sticky-left {
  background: var(--light-gray);
}
.tt-table-wrap tbody tr:hover td.tt-col-sticky-left {
  background: #f7fafc;
}
```

JS render pattern — inject `<tr>` rows into `<tbody>`:

```javascript
document.getElementById('table-body').innerHTML = rows
  .map(
    (row) => `
  <tr onclick="openDetail('${row.id}')">
    <td>${row.colA}</td>
    <td>${row.colB}</td>
    <td class="tt-col-actions" onclick="event.stopPropagation()">
      <div style="position:relative;">
        <button class="kebab-btn" onclick="toggleMenu(this, '${row.id}', '${row.name}')">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <circle cx="10" cy="4"  r="1.5" fill="#2A333C"/>
            <circle cx="10" cy="10" r="1.5" fill="#2A333C"/>
            <circle cx="10" cy="16" r="1.5" fill="#2A333C"/>
          </svg>
        </button>
      </div>
    </td>
  </tr>
`,
  )
  .join('');
```

**Props / variants:**

| Variant                    | How to apply                                                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Sticky right (actions)     | Add `tt-col-actions` to the `<th>` and each `<td>` in the actions column                                         |
| Sticky left (first column) | Add `tt-col-sticky-left` to the `<th>` and each `<td>` in the first column                                       |
| Both sticky                | Apply both classes to their respective columns — they compose independently                                      |
| Neither                    | No sticky classes; table scrolls freely                                                                          |
| Multiselect (checkboxes)   | Add a `.tt-col-check` column as the first column + a `.bulk-bar` above the table — see Multiselect variant below |

**Actions column content:**

The sticky right column supports three patterns — use whichever fits the row's available actions:

| Pattern                     | When to use                                   | How                                                            |
| --------------------------- | --------------------------------------------- | -------------------------------------------------------------- |
| Kebab only                  | 4+ actions, or actions vary by row            | `<button class="kebab-btn">` inside `.tt-col-actions`          |
| Text buttons (up to 3)      | 1–3 fixed actions, labels needed for clarity  | `<button class="tt-action-btn">` inside `.tt-col-actions`      |
| Icon buttons (up to 3)      | 1–3 fixed actions, icons are self-explanatory | `<button class="tt-action-icon-btn">` inside `.tt-col-actions` |
| Combo (text + icon + kebab) | Mix of primary labeled actions + overflow     | Combine as needed, max 3 visible items before kebab            |

```css
.tt-col-actions .tt-action-btn {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  color: var(--primary);
  padding: 4px 8px;
  border-radius: 4px;
}
.tt-col-actions .tt-action-btn:hover {
  background: var(--primary-tint);
}
.tt-col-actions .tt-action-btn + .tt-action-btn {
  border-left: 1px solid var(--divider);
  margin-left: 4px;
}
.tt-col-actions .tt-action-icon-btn {
  background: none;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 4px;
  color: var(--primary);
}
.tt-col-actions .tt-action-icon-btn:hover {
  background: var(--primary-tint);
}
```

**Rules:**

- Use `border-collapse: separate; border-spacing: 0` — required for `box-shadow` to render on sticky cells (collapsed tables suppress it in Chrome/Safari).
- Row dividers go on `<td>` via `border-top`, not on `<tr>` — they don't render on rows with `border-collapse: separate`.
- First column: `padding-left: 24px`, `color: var(--black)` — all other body cells default to `--dark-gray`.
- Sticky columns must match row background state (white → hover gray → selected tint) to avoid a ghost strip when scrolling.
- Overflow menus inside the table must use `position: fixed` appended to `document.body`.
- Actions column: max 3 visible items. If more actions exist, use a kebab.

---

#### Table Variant: Multiselect

Adds a checkbox column and a bulk action bar above the table. Use when the user needs to act on multiple rows at once (e.g. bulk delete, bulk print).

**Bulk action bar** — sits between the search toolbar and the table. Always visible; actions are grayed out until at least one row is selected.

```html
<!-- Bulk action bar — place between toolbar and table -->
<div class="bulk-bar" id="bulk-bar">
  <span class="bulk-count" id="bulk-count"></span>
  <div class="bulk-divider"></div>
  <button class="bulk-action danger" id="bulk-delete" onclick="bulkDelete()">
    Delete Selection
  </button>
  <div class="bulk-divider"></div>
  <button class="bulk-action" id="bulk-print" onclick="bulkPrint()">
    Print Selection
  </button>
</div>

<!-- Table — add checkbox column before first data column -->
<div class="tt-table-wrap">
  <table>
    <thead>
      <tr>
        <!-- Select-all checkbox -->
        <th class="tt-col-check">
          <input
            type="checkbox"
            class="row-check"
            id="check-all"
            onchange="toggleSelectAll(this)"
          />
        </th>
        <th>Column A</th>
        <th>Column B</th>
        <th class="tt-col-actions">Actions</th>
      </tr>
    </thead>
    <tbody id="table-body">
      <!-- rows injected by JS — see render pattern below -->
    </tbody>
  </table>
</div>
```

```css
/* Bulk action bar */
.bulk-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  min-height: 36px;
}
.bulk-count {
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
  white-space: nowrap;
}
.bulk-divider {
  width: 1px;
  height: 16px;
  background: var(--divider);
  flex-shrink: 0;
}
.bulk-action {
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: var(--mid-gray);
  background: none;
  border: none;
  cursor: default;
  padding: 0;
  white-space: nowrap;
  transition: color 0.15s;
}
.bulk-action.active {
  color: var(--primary);
  cursor: pointer;
}
.bulk-action.active:hover {
  color: var(--primary-hover);
}
.bulk-action.danger.active {
  color: var(--error);
  cursor: pointer;
}
.bulk-action.danger.active:hover {
  color: #e04f4f;
}

/* Checkbox column */
.tt-col-check {
  width: 48px;
  padding: 0 0 0 24px !important;
  vertical-align: middle;
}
.tt-table-wrap thead th.tt-col-check {
  background: var(--light-gray);
  vertical-align: middle;
}
.tt-table-wrap tbody tr:hover td.tt-col-check {
  background: #f7fafc;
}
input[type='checkbox'].row-check {
  width: 16px;
  height: 16px;
  accent-color: var(--primary);
  cursor: pointer;
}

/* Selected row */
.tt-table-wrap tbody tr.selected {
  background: var(--primary-tint);
}
.tt-table-wrap tbody tr.selected td.tt-col-actions {
  background: var(--primary-tint);
}
.tt-table-wrap tbody tr.selected:hover {
  background: #ddf1fc;
}
.tt-table-wrap tbody tr.selected:hover td.tt-col-actions {
  background: #ddf1fc;
}
```

JS render pattern — add `data-id` to `<tr>` and a checkbox cell:

```javascript
// Selection state
const selectedIds = new Set();

// Render rows
document.getElementById('table-body').innerHTML = rows
  .map(
    (row) => `
  <tr data-id="${row.id}" class="${selectedIds.has(row.id) ? 'selected' : ''}" onclick="openDetail('${row.id}')">
    <td class="tt-col-check" onclick="event.stopPropagation()">
      <input type="checkbox" class="row-check" data-id="${row.id}"
        ${selectedIds.has(row.id) ? 'checked' : ''} onchange="toggleRowSelect(this)">
    </td>
    <td>${row.colA}</td>
    <td>${row.colB}</td>
    <td class="tt-col-actions" onclick="event.stopPropagation()">
      <button class="kebab-btn" onclick="toggleMenu(this, '${row.id}', '${row.name}')">…</button>
    </td>
  </tr>
`,
  )
  .join('');

// Toggle a single row
function toggleRowSelect(cb) {
  const id = cb.dataset.id;
  if (cb.checked) selectedIds.add(id);
  else selectedIds.delete(id);
  document
    .querySelectorAll(`input.row-check[data-id="${id}"]`)
    .forEach((el) => (el.checked = cb.checked));
  document
    .querySelectorAll(`tr[data-id="${id}"]`)
    .forEach((el) => el.classList.toggle('selected', cb.checked));
  updateBulkBar();
}

// Select / deselect all
function toggleSelectAll(cb) {
  rows.forEach((row) =>
    cb.checked ? selectedIds.add(row.id) : selectedIds.delete(row.id),
  );
  document.getElementById('check-all').checked = cb.checked;
  renderTable(); // re-render to sync checkboxes and highlights
}

// Update bar state
function updateBulkBar() {
  const n = selectedIds.size;
  const countEl = document.getElementById('bulk-count');
  countEl.textContent = n > 0 ? `${n} Item${n !== 1 ? 's' : ''} Selected` : '';
  countEl.style.display = n > 0 ? '' : 'none';
  document.getElementById('bulk-delete').classList.toggle('active', n > 0);
  document.getElementById('bulk-print').classList.toggle('active', n > 0);

  // Indeterminate state on select-all
  const allSelected =
    rows.length > 0 && rows.every((r) => selectedIds.has(r.id));
  const someSelected = rows.some((r) => selectedIds.has(r.id));
  const el = document.getElementById('check-all');
  el.checked = allSelected;
  el.indeterminate = someSelected && !allSelected;
}
```

**Rules:**

- Bulk bar is always visible — this surfaces available actions so users know multiselect is possible
- The count label (`bulk-count`) is hidden when 0 rows are selected and appears as soon as a row is checked
- Actions are grayed out (`.bulk-action` without `.active`) when nothing is selected; they activate on first selection
- `data-id` on `<tr>` is required for highlight sync when toggling via the select-all
- Select-all uses the indeterminate state (`el.indeterminate = true`) when some but not all rows are checked
- Selected row background is `--primary-tint`; the sticky actions cell must match to avoid the ghost white strip
- Add the same checkbox pattern to the mobile list header and rows if multiselect is needed on mobile too

---

#### Implementation

**MUI primitive:** `Table` + `TableHead` + `TableBody` + `TableRow` + `TableCell` (`@mui/material`)
**Codebase component:** `packages/react-components/src/components/DataTable/DataTable.tsx`
**Internal sub-components (not exported):** `DesktopTable/`, `MobileTable/` — both already private inside `DataTable/`
**Deprecated:** `VirtualizedDataTable` — separate component using TanStack Virtual; to be collapsed into `DataTable` via a `virtualize` prop (T16c)
**Theme override:** `packages/react-components/src/theme/components/MuiTableCell.ts` _(missing — needed)_

**Current props (`DataTable`):**

```tsx
type IDataTableProps<TId extends string | number = string> = {
  columns?: IColumn[];
  data?: ITableData; // { list: Record<TId, any>[]; totalSize: number }
  actions?: IActionProps[];
  isLoading?: boolean;
  drawerOptions?: (options: object | string | number) => DrawerOptions;
  onRowClick?: (data: ITableListData) => void;
  onRowToggle?: CardViewToggledTableDataFunction;
  treatTabletAsMobile?: boolean; // default false — treats tablet breakpoint as mobile
  keepRowsExpanded?: boolean; // default false — mobile rows start collapsed
  tableMaxHeight?: number;
  infiniteScrollProps?: InfiniteScrollProps;
  externalSelectedRows?: TId[];
  onSelectionChange?: (state: CheckboxState<TId>) => void;
  primaryUniqueKey?: (row?: ITableListData) => TId;
};
```

**Target props — after T16 consolidation:**

```tsx
type DataTableProps<T> = {
  columns: IColumn[];
  data: ITableData;
  onRowClick?: (row: T) => void;
  multiselect?: boolean;
  bulkActions?: BulkAction[]; // rendered above table; actions disabled until selection > 0
  virtualize?: boolean; // default false; true uses TanStack Virtual windowing
  isLoading?: boolean;
  treatTabletAsMobile?: boolean;
  keepRowsExpanded?: boolean;
  tableMaxHeight?: number;
  emptyState?: React.ReactNode;
  infiniteScrollProps?: InfiniteScrollProps;
  onSelectionChange?: (state: CheckboxState<TId>) => void;
  primaryUniqueKey?: (row?: ITableListData) => TId;
};
```

**Theme override (`MuiTableCell.ts`):**

```ts
MuiTableCell: {
  styleOverrides: {
    root: {
      fontFamily: "'Maven Pro', sans-serif",
      fontSize: '14px',
      padding: '16px 12px',
      borderBottom: `1px solid ${customColors.gray}`,
    },
    head: {
      backgroundColor: customColors.conditionGray,   // --light-gray #F9F9F9
      color: customColors.neutralGray,               // --dark-gray #687277
      fontWeight: 600,
      fontSize: '14px',
      padding: '12px',
      '&:first-of-type': { paddingLeft: '24px' },
    },
    body: {
      height: '56px',
      '&:first-of-type': { paddingLeft: '24px' },
    },
  },
},
```

**Wrapper styles (DesktopTable.styles.ts):**

```ts
export const TableWrapper = styled(Paper)`
  border-radius: 16px;
  border: 1px solid ${customColors.gray};
  overflow: hidden;
  box-shadow: none;
`;
```

**Hover and selection:**

```ts
// Row.styles.ts
export const StyledTableRow = styled(TableRow)`
  &:hover {
    background-color: #f7fafc;
  }
  &.selected {
    background-color: ${customColors.barelyBlue};
  } /* --primary-tint */
  &.selected td.actions-cell {
    background-color: ${customColors.barelyBlue};
  }
`;
```

**Implementation notes:**

- `DataTable` is the single public API. `DesktopTable` and `MobileTable` are already internal — never import them directly.
- `DataTable` already switches between `DesktopTable` and `MobileTable` based on `useIsMobile()` / `useIsTablet()` — the mobile view is not a separate component at the callsite.
- `VirtualizedDataTable` is a separate component today (T16c deprecates it). Target: `<DataTable virtualize>` — the `virtualize` prop swaps in TanStack Virtual windowing inside `DesktopTable` with no callsite change.
- `BulkActionBar` is a new sub-component (`DataTable/BulkActionBar/`) — rendered above the table when `multiselect={true}`, always visible, actions visually disabled until selection count > 0.
- `MuiTableCell.ts` theme override fixes the `body1` (16px) font-size bleed that currently makes table cells render at 16px instead of 14px.

---

### DataTable — Mobile View

The mobile rendering of `DataTable`. Not a separate component — `DataTable` switches to the mobile card list automatically when `useIsMobile()` returns true (or when `treatTabletAsMobile={true}` is set). `MobileTable` is internal to `DataTable/` and is not exported.

Two-column header (primary | actions), expand/collapse chevron, label/value detail grid in the expanded row.

Requires Material Icons in `<head>`:

```html
<link
  href="https://fonts.googleapis.com/icon?family=Material+Icons"
  rel="stylesheet"
/>
```

```html
<div class="pt-card">
  <div class="pt-head">
    <div class="pt-head-id-col"><span class="pt-head-lbl">Booking</span></div>
    <div class="pt-head-actions-col">
      <span class="pt-head-lbl">Actions</span>
    </div>
  </div>
  <div class="pt-row" id="pt-row-1">
    <div class="pt-row-id-col" onclick="togglePtRow('pt-row-1')">
      <div class="pt-row-id">
        <span class="material-icons mi">chevron_right</span>
        Vessel Name — Task Type
      </div>
    </div>
    <div class="pt-row-actions-col">
      <button class="pt-btn" onclick="doAction()">Start</button>
    </div>
    <div class="pt-detail" id="pt-detail-1">
      <div class="pt-detail-grid">
        <div class="pt-detail-row">
          <div class="pt-detail-item">
            <label>Booking #</label><span>#T-1001</span>
          </div>
          <div class="pt-detail-item">
            <label>Status</label><span><!-- status badge --></span>
          </div>
        </div>
        <div class="pt-detail-row">
          <div class="pt-detail-item">
            <label>Assigned</label><span>Name</span>
          </div>
          <div class="pt-detail-item">
            <label>Due</label><span>Today, 10:00 AM</span>
          </div>
        </div>
      </div>
    </div>
  </div>
  <!-- Alternating row: add .alt to .pt-row -->
  <div class="pt-row alt" id="pt-row-2">
    <!-- same structure -->
  </div>
</div>
```

```css
.pt-card {
  border: 1px solid var(--divider);
  border-radius: 16px;
  box-shadow: 0px 1px 4px 0px rgba(42, 51, 60, 0.16);
  overflow: hidden;
}
.pt-head {
  display: flex;
  border-bottom: 1px solid var(--divider);
  background: var(--white);
}
.pt-head-id-col {
  flex: 1;
  display: flex;
  align-items: center;
  padding: 4px 16px;
  height: 56px;
  border-right: 1px solid var(--divider);
}
.pt-head-actions-col {
  width: 88px;
  display: flex;
  align-items: center;
  padding: 4px 16px;
}
.pt-head-lbl {
  font-size: 14px;
  font-weight: 500;
  color: var(--black);
}
.pt-row {
  display: flex;
  flex-wrap: wrap;
  border-bottom: 1px solid var(--divider);
}
.pt-row:last-child {
  border-bottom: none;
}
.pt-row.alt .pt-row-id-col,
.pt-row.alt .pt-row-actions-col {
  background: var(--light-gray);
}
.pt-row-id-col {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 16px 4px 8px;
  height: 56px;
  cursor: pointer;
  border-right: 1px solid var(--divider);
  background: var(--white);
}
.pt-row-actions-col {
  width: 88px;
  display: flex;
  align-items: center;
  padding: 4px 16px;
  background: var(--white);
}
.pt-row-id {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  color: var(--black);
  font-weight: 400;
}
.pt-row-id .mi {
  font-size: 20px;
  transition: transform 0.2s;
  transform: rotate(0deg);
}
.pt-row-id .mi.open {
  transform: rotate(90deg);
}
.pt-btn {
  font-size: 14px;
  font-weight: 600;
  color: var(--primary);
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
}
.pt-btn:hover {
  color: var(--primary-hover);
}
.pt-btn:disabled {
  color: var(--mid-gray);
  cursor: not-allowed;
}
.pt-detail {
  display: none;
  width: 100%;
  padding: 12px 16px 16px;
  border-top: 1px solid var(--divider);
  background: white;
}
.pt-detail.open {
  display: block;
}
.pt-detail-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.pt-detail-row {
  display: flex;
  gap: 16px;
}
.pt-detail-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0;
}
.pt-detail-item label {
  font-size: 14px;
  font-weight: 500;
  color: var(--black);
  line-height: 20px;
}
.pt-detail-item span {
  font-size: 14px;
  font-weight: 400;
  color: var(--black);
  line-height: 20px;
}
```

```javascript
function togglePtRow(rowId) {
  const row = document.getElementById(rowId);
  const chevron = row.querySelector('.mi');
  const detail = row.querySelector('.pt-detail');
  const isOpen = detail.classList.contains('open');
  detail.classList.toggle('open');
  chevron.classList.toggle('open', !isOpen);
}
```

**Rules:**

- Chevron starts at `rotate(0deg)` (pointing right); adding `.open` rotates it to `rotate(90deg)` (pointing down)
- Detail panel is a full-width child via `flex-wrap: wrap; width: 100%` on `.pt-row` — no need for absolute positioning
- Alternating rows: add `.alt` to every other `.pt-row`
- `.pt-btn` in the actions column: text-style, primary blue — use `disabled` attribute for unavailable actions
- Always wrap in a container that restricts width to the mobile viewport; on desktop, hide with `display: none` and show the `<table>` instead

---

### Card Grid

A responsive grid of `Card` components. Used when a list page displays data in card view instead of a table — task queues, booking lists, customer lists. Switches between 1, 2, and 3 columns at defined breakpoints.

```html
<div class="card-grid">
  <div class="card-grid-item"><!-- Card --></div>
  <div class="card-grid-item"><!-- Card --></div>
  <div class="card-grid-item"><!-- Card --></div>
</div>
```

```css
.card-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  width: 100%;
}
@media (min-width: 641px) {
  .card-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (min-width: 1025px) {
  .card-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
```

| Breakpoint              | Columns |
| ----------------------- | ------- |
| Mobile (`≤640px`)       | 1       |
| Tablet (`641px–1024px`) | 2       |
| Desktop (`≥1025px`)     | 3       |

**Loading state:** Render skeleton placeholders in the same grid — same card dimensions, `border-radius: 16px`, matching the card height for the data set. 8 skeletons is a reasonable default.

**Empty state:** When data is empty and not loading, render the [`Empty State`](#empty-state) component in place of the grid — do not show a blank container.

**Rules:**

- Gap between cards: `16px` in both directions
- Cards stretch to fill their grid cell (`width: 100%`)
- Always pair with an Empty State — never leave the grid blank

---

### Empty State

Replaces the table header and bulk actions row when a list has no data. Fills the full width of the page content area.

**Props (via data attributes or JS-toggled classes):**

- `data-show-subheader="false"` — hides the subheading paragraph
- `data-show-button="false"` — hides the CTA button

```html
<div class="empty-state">
  <div class="empty-state-content">
    <div class="empty-state-text">
      <p class="empty-state-title">No customers yet</p>
      <p class="empty-state-subheader">
        Add your first customer to get started.
      </p>
    </div>
    <button
      class="btn btn-primary empty-state-btn"
      onclick="handleEmptyAction()"
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path
          d="M8 3v10M3 8h10"
          stroke="white"
          stroke-width="2"
          stroke-linecap="round"
        />
      </svg>
      Add Customer
    </button>
  </div>
</div>
```

```css
.empty-state {
  width: 100%;
  background: var(--light-gray);
  border-radius: 12px;
  flex: 1;
  min-height: 0;
  padding: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.empty-state-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  width: 295px;
}
.empty-state-text {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
}
.empty-state-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--black);
}
.empty-state-subheader {
  font-size: 14px;
  font-weight: 400;
  color: var(--dark-gray);
  line-height: 1.5;
}
/* Hide props */
.empty-state[data-show-subheader='false'] .empty-state-subheader {
  display: none;
}
.empty-state[data-show-button='false'] .empty-state-btn {
  display: none;
}
```

**Usage notes:**

- When a table/list page has no results, render the empty state in place of the table header row and bulk actions bar — not below them.
- The empty state uses `flex: 1` to fill the remaining viewport height. For this to work, the full layout chain must be flex columns with `flex: 1`: `html { height: 100% }`, `body { min-height: 100%; display: flex; flex-direction: column }`, and each wrapper down to `.table-page` must have `flex: 1; display: flex; flex-direction: column`.
- Customize `empty-state-title`, `empty-state-subheader`, and the button label per context.
- An optional icon can appear above the title — 73px wide, centered. Use sparingly; only when an illustration meaningfully reinforces the empty context.

---

#### Empty State — Icon Variant

Used inside panels, cards, and file lists where a full-page empty state would be too heavy. Icon-forward: large centered icon, bold label, optional CTA children slot.

```html
<div class="empty-state-icon-variant">
  <div class="empty-state-icon">
    <!-- SVG icon, rendered at 80px -->
  </div>
  <p class="empty-state-icon-label">No files found</p>
  <!-- optional CTA -->
  <div class="empty-state-icon-actions">
    <button class="btn btn-primary">Upload File</button>
  </div>
</div>
```

```css
.empty-state-icon-variant {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 16px;
  width: 100%;
  height: 100%;
  background: var(--light-gray);
  border-radius: 8px;
}
.empty-state-icon {
  color: var(--mid-gray);
  font-size: 80px; /* controls SVG size via SvgIcon */
  display: flex;
}
.empty-state-icon-label {
  font-size: 14px;
  font-weight: 700;
  color: var(--black);
  text-align: center;
}
.empty-state-icon-actions {
  padding: 0 16px;
}
```

**Usage notes:**

- Use the icon variant inside cards and panels; use the full empty state for table/list pages.
- Icon size is 80px. Icon color is `--mid-gray`.
- The actions slot is optional — omit if no CTA is needed.

---

#### Empty State — Two-Phase Pattern (Filtered vs. Never-Had-Data)

List pages have two distinct empty states that require different responses. Always distinguish between them — using the same UI for both is a UX mistake.

| Phase                | Condition                                                      | What to show                                                                             |
| -------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **Never-had-data**   | Entity list has zero records (no filters applied, truly empty) | Full empty state: illustration/icon, descriptive title, primary CTA ("Add your first X") |
| **Filtered-to-zero** | List has data but active filters exclude all of it             | List container with table headers visible, inline "no results" message below — no CTA    |

**Why they're different:** "Never had data" means the user hasn't started yet — give them a path forward. "Filtered to zero" means the data exists but they can't see it — help them adjust filters, not create new records.

**Implementation:**

```html
<!-- Never-had-data: full empty state -->
<div class="empty-state" data-show-button="true">
  <div class="empty-state-content">
    <div class="empty-state-text">
      <p class="empty-state-title">No bookings yet</p>
      <p class="empty-state-subheader">
        Create your first booking to get started.
      </p>
    </div>
    <button class="btn btn-primary">Add Booking</button>
  </div>
</div>

<!-- Filtered-to-zero: list container + inline no-results -->
<div class="table-container">
  <!-- table headers remain visible -->
  <div class="no-results-row">No results match your filters.</div>
</div>
```

```css
.no-results-row {
  padding: 24px;
  text-align: center;
  font-size: 14px;
  color: var(--dark-gray);
}
```

**Usage notes:**

- Track the two states separately in logic: `hasAnyData` (ever had records) vs. `hasVisibleResults` (current query returned data).
- Never show a primary "Add X" CTA in the filtered-to-zero state — the data exists, the user just can't see it.
- Filters and search bar remain visible and active in both states.

---

### File Upload

Drop zone for single-file uploads. Accepts drag-and-drop or click-to-browse. Switches to a selected-file row once a file is chosen; reverts to the drop zone on delete or error.

#### States

| State     | Description                                                                    |
| --------- | ------------------------------------------------------------------------------ |
| Empty     | Dashed border zone with upload icon, description text, and "browse" link       |
| Drag-over | Border turns `--primary`; background turns `--primary-tint`                    |
| Selected  | Drop zone replaced by a filename row with a delete icon                        |
| Error     | Drop zone shown again with error text below the link; selected file is cleared |

```css
.file-upload-zone {
  border: 2px dashed var(--divider);
  border-radius: 16px;
  padding: 32px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  background: var(--white);
  cursor: default;
}
.file-upload-zone.drag-over {
  border-color: var(--primary);
  background: var(--primary-tint);
}
.file-upload-desc {
  font-size: 14px;
  color: var(--dark-gray);
  text-align: center;
}
.file-upload-link {
  font-size: 14px;
  font-weight: 600;
  color: var(--primary);
  cursor: pointer;
}
.file-upload-error {
  font-size: 13px;
  color: var(--error);
  text-align: center;
}
.file-upload-selected {
  display: flex;
  align-items: center;
  gap: 12px;
  border: 1px solid var(--divider);
  border-radius: 8px;
  padding: 10px 12px;
  background: var(--white);
}
.file-upload-selected-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--black);
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.file-upload-delete {
  background: none;
  border: none;
  cursor: pointer;
  color: var(--error);
  padding: 4px;
  border-radius: 4px;
}
.file-upload-delete:hover {
  background: #fef2f2;
}
```

**Rules:**

- Single file only — no multi-file queue
- On error, always clear the selected file and return to the drop zone
- "Browse" link triggers the hidden `<input type="file">` — never show the native file input
- Constrain accepted types via the `accept` attribute; surface allowed types in the description text or error message
- The selected-file row replaces the drop zone entirely — do not show both simultaneously

---

### Booking Date Picker

The full-featured date selection component for booking and reservation flows. Combines a read-only trigger input with a calendar panel that opens in a popper (desktop) or full-screen drawer (mobile). Supports single date and multi-day range selection, with availability states, pricing, duration control, and waitlist.

**Codebase component:** `DatesPicker` — rename to `BookingDatePicker` pending.

---

#### Layout anatomy

**Trigger (always visible):**

- Read-only date input(s) — clicking opens the calendar panel
- In multi-day mode: two read-only inputs (start / end)
- Label optional — shows above in uppercase `12px / 600` when `withDateLabel` is true

**Calendar panel:**

| Zone          | Content                                                                             |
| ------------- | ----------------------------------------------------------------------------------- |
| Header        | Back/reset actions (mobile) or Reset button + date inputs (desktop)                 |
| Options bar   | Single/multi-day toggle switch (when enabled) + Duration control (multi-day only)   |
| Calendar body | Swiper-based month grid, 1 month vertical on mobile, 2 months horizontal on desktop |
| Divider       | Separates calendar from bottom bar                                                  |
| Bottom bar    | Price (optional) left/center, Save/Waitlist buttons right                           |

---

#### Modes

**Single date:**

- One calendar, one selected day
- Bottom bar: Save button only
- Close behavior: ⚠️ open question — should auto-close on tap (confirm with product)

**Multi-day range:**

- Two-month calendar, start + end selection with range highlight
- Duration control (+/− days) appears in options bar
- Close behavior: ⚠️ open question — should auto-close after end date is tapped (confirm with product)

**Toggle (multi-day switch):**

- Switches between single and range mode
- When switching from range → single: carries over start date
- When switching from single → range: pre-fills start date, clears end

---

#### Bottom bar states

| State                       | Left                       | Right                           |
| --------------------------- | -------------------------- | ------------------------------- |
| No date selected            | —                          | Save (enabled)                  |
| Date(s) selected, available | Price (if enabled)         | Save (enabled)                  |
| Date(s) unavailable         | Holiday/unavailable legend | Waitlist button + Save disabled |
| Loading calendar info       | —                          | Save (enabled)                  |

**Save button disabled exception:** Save is disabled when selected dates are unavailable. This is the only justified exception to the CTA-always-enabled rule — unavailability is visually surfaced by the calendar cells (red strikethrough), and the Waitlist button provides an alternative action. Do not disable Save for any other reason.

---

#### Calendar cell states

See [Date Picker — Calendar Day States](#date-picker) for full cell spec (selected, range, holiday, unavailable, with price).

---

#### Mobile vs desktop

|                    | Mobile                        | Desktop                           |
| ------------------ | ----------------------------- | --------------------------------- |
| Panel container    | Full-screen drawer            | Popper anchored to trigger input  |
| Months shown       | 1 at a time, vertical scroll  | 2 side by side, arrow navigation  |
| Header             | Back button + reset (top bar) | Reset button + date inputs inline |
| Day-of-week labels | Custom `DayOfWeekHeader` row  | Built into MUI calendar header    |
| Options bar        | Visible                       | Visible                           |

---

#### Rules

- Trigger inputs are always read-only — typing is disabled, calendar is the only input method
- On mobile, the calendar panel uses the same `z-index: 9999` full-screen takeover as `CustomStaticDateModal`
- Duration control minimum: 2 days (cannot shrink below a 1-night stay by subtracting)
- Price displays "From $X / total price" — shown only when `withPrices` is true and a price is available
- Always pair with an unavailability legend when `showFooterHelperText` is true: holiday asterisk + unavailable strikethrough key

---

### Inline Banner

Persistent contextual alert used inside page content or cards. Not a toast — it stays visible until dismissed. Four variants: info, warning, error, success.

```html
<!-- Info (default) -->
<div class="inline-banner">
  <div class="inline-banner-icon"><!-- 20px icon svg --></div>
  <div class="inline-banner-body">
    <div class="inline-banner-title">Title (optional)</div>
    <div class="inline-banner-text">Message text goes here.</div>
  </div>
  <div class="inline-banner-actions">
    <button class="inline-banner-dismiss">Action label</button>
    <button class="inline-banner-close" aria-label="Close">
      <svg viewBox="0 0 14 14" fill="none" width="16" height="16">
        <path
          d="M1 1l12 12M13 1L1 13"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
        />
      </svg>
    </button>
  </div>
</div>

<!-- Warning -->
<div class="inline-banner banner-warning">…</div>

<!-- Error -->
<div class="inline-banner banner-error">…</div>

<!-- Success -->
<div class="inline-banner banner-success">…</div>
```

```css
.inline-banner {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border-radius: 12px;
  background: var(--primary-tint);
  border: 1px solid #b3d9ef;
}
.inline-banner-icon {
  flex-shrink: 0;
  color: var(--primary);
  display: flex;
  align-items: flex-start;
  padding-top: 1px;
}
.inline-banner-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.inline-banner-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
}
.inline-banner-text {
  font-size: 14px;
  font-weight: 400;
  color: var(--black);
}
.inline-banner-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.inline-banner-dismiss {
  font-size: 14px;
  font-weight: 600;
  color: var(--primary);
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  white-space: nowrap;
}
.inline-banner-dismiss:hover {
  color: var(--primary-hover);
}
.inline-banner-close {
  display: flex;
  align-items: center;
  background: none;
  border: none;
  cursor: pointer;
  color: var(--dark-gray);
  padding: 0;
}
.inline-banner-close:hover {
  color: var(--black);
}

/* Warning */
.inline-banner.banner-warning {
  background: #fffbeb;
  border-color: #f5d86a;
}
.inline-banner.banner-warning .inline-banner-icon {
  color: var(--warning);
}
.inline-banner.banner-warning .inline-banner-dismiss {
  color: #b38f00;
}
.inline-banner.banner-warning .inline-banner-dismiss:hover {
  color: #8a6d00;
}

/* Error */
.inline-banner.banner-error {
  background: #fef2f2;
  border-color: #fca5a5;
}
.inline-banner.banner-error .inline-banner-icon {
  color: var(--error);
}
.inline-banner.banner-error .inline-banner-dismiss {
  color: var(--error);
}
.inline-banner.banner-error .inline-banner-dismiss:hover {
  color: #e04f4f;
}

/* Success */
.inline-banner.banner-success {
  background: #ecfdf5;
  border-color: #6ee7b7;
}
.inline-banner.banner-success .inline-banner-icon {
  color: var(--success);
}
.inline-banner.banner-success .inline-banner-dismiss {
  color: var(--success);
}
.inline-banner.banner-success .inline-banner-dismiss:hover {
  color: #0a9073;
}
```

**Rules:**

- Title is optional — omit `.inline-banner-title` if no title needed
- The actions slot has two separate controls: `inline-banner-dismiss` (a labeled text action, e.g. "Learn more", "Convert now") and `inline-banner-close` (an X icon, dismisses without taking action) — use one or both or neither
- Use inside cards or page sections where the alert is contextual to nearby content. Use Toast for transient feedback after an action.
- Do not use for field-level validation errors — those belong below the specific field

---

### Change History Entry

A single row in a change/audit log. Shows the action type, user, optional description, and a localized timestamp. Rows stack in a `.che-list` container separated by inset dividers.

```html
<div class="che-list">
  <div class="che-item">
    <div class="che-title-row">
      <span class="che-action">Status updated</span>
      <span class="che-user">by Marcus Webb</span>
    </div>
    <!-- description — optional -->
    <div class="che-desc-row">
      <span class="che-desc-label">New status:</span>
      <span class="che-desc">On Water</span>
    </div>
    <span class="che-timestamp">05/07/2026 | 09:14:am EDT</span>
  </div>
  <div class="che-divider"></div>
  <!-- repeat for each entry -->
</div>
```

```css
.che-list {
  display: flex;
  flex-direction: column;
}
.che-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 24px;
  background: var(--white);
}
.che-title-row {
  display: flex;
  gap: 4px;
  align-items: baseline;
  flex-wrap: wrap;
}
.che-action {
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
}
.che-user {
  font-size: 14px;
  font-weight: 400;
  color: var(--black);
}
.che-desc-row {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.che-desc-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
}
.che-desc {
  font-size: 14px;
  font-weight: 400;
  color: var(--black);
}
.che-timestamp {
  font-size: 12px;
  font-weight: 400;
  color: var(--dark-gray);
}
.che-divider {
  height: 1px;
  background: var(--divider);
  margin: 0 24px;
}
```

| Property             | Value                                       |
| -------------------- | ------------------------------------------- |
| Row padding          | `12px 24px`                                 |
| Gap between elements | `4px`                                       |
| Action (title)       | `14px / 600 / --black`                      |
| User                 | `14px / 400 / --black`, same line as action |
| Description label    | `14px / 600 / --black` (optional)           |
| Description value    | `14px / 400 / --black`, inline after label  |
| Timestamp            | `12px / 400 / --dark-gray`                  |
| Row divider          | `1px / --divider`, inset `24px` each side   |

**Rules:**

- Action and user always on the same line — action bold, user regular weight
- Description is optional — omit both `.che-desc-label` and `.che-desc` when not needed
- Timestamp format: `MM/DD/YYYY | hh:mm:a TZ` — always show timezone
- Divider sits between rows, not after the last row
- List is read top-to-bottom with most recent entry first

---

### Payment Card Form

Used on "Add payment method" and checkout pages. Stripe controls the actual input fields (they're iframes) — this spec covers everything around them: layout, labels, completion state, error state, and the saved card pattern.

**Note for prototyping:** Stripe fields cannot be replicated in HTML prototypes. Render the field container and label as a visual stand-in using `.pcf-input-mock`. In Figma, annotate these as "Stripe field." The interaction states (complete, error) can still be spec'd and prototyped.

#### New card entry

```html
<div class="pcf-wrap">
  <!-- Card number — full width -->
  <div class="pcf-field pcf-field-full">
    <label class="pcf-label">Card number</label>
    <div class="pcf-input-mock"><!-- Stripe CardNumberElement --></div>
  </div>

  <!-- Expiry + CVC — two columns -->
  <div class="pcf-row">
    <div class="pcf-field">
      <label class="pcf-label">Expiry date</label>
      <div class="pcf-input-mock is-complete">
        <!-- Stripe CardExpiryElement -->
        <span class="pcf-check"><!-- checkmark SVG --></span>
      </div>
    </div>
    <div class="pcf-field">
      <label class="pcf-label">CVC</label>
      <div class="pcf-input-mock is-error"><!-- Stripe CardCvcElement --></div>
      <span class="pcf-error-msg"
        >Your card's security code is incomplete.</span
      >
    </div>
  </div>
</div>
```

#### Saved card on file

```html
<div class="pcf-saved-card">
  <div class="pcf-saved-card-info">
    <span class="pcf-saved-card-label">Visa on file</span>
    <span class="pcf-saved-card-number">···· ···· ···· 4242</span>
    <span class="pcf-saved-card-expiry">Expires 12/27</span>
  </div>
  <button class="btn-text">Use a different card</button>
</div>
```

```css
.pcf-wrap {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.pcf-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.pcf-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.pcf-field-full {
  grid-column: 1 / -1;
}
.pcf-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
}
.pcf-input-mock {
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--mid-gray);
  border-radius: 8px;
  background: var(--white);
  display: flex;
  align-items: center;
  font-size: 14px;
  color: var(--dark-gray);
}
.pcf-input-mock.is-complete {
  border-color: var(--success);
  justify-content: space-between;
}
.pcf-input-mock.is-error {
  border-color: var(--error);
}
.pcf-check {
  color: var(--success);
  display: flex;
  align-items: center;
}
.pcf-error-msg {
  font-size: 12px;
  color: var(--error);
}
.pcf-saved-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border: 1px solid var(--divider);
  border-radius: 8px;
  background: var(--light-gray);
}
.pcf-saved-card-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.pcf-saved-card-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--dark-gray);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.pcf-saved-card-number {
  font-size: 14px;
  font-weight: 600;
  color: var(--black);
}
.pcf-saved-card-expiry {
  font-size: 12px;
  font-weight: 400;
  color: var(--dark-gray);
}
```

| Property               | Value                                                     |
| ---------------------- | --------------------------------------------------------- |
| Field layout           | Card number full width; expiry + CVC in a `1fr 1fr` grid  |
| Input height           | `40px`                                                    |
| Input border radius    | `8px`                                                     |
| Complete state         | `--success` border + check icon as end adornment          |
| Error state            | `--error` border + `12px` error message below the field   |
| Error message          | `12px / 400 / --error`, directly below the relevant field |
| Saved card bg          | `--light-gray` with `--divider` border, `8px` radius      |
| "Use a different card" | `btn-text` (text button, primary color)                   |

**Rules:**

- Always show card number full-width; expiry and CVC always side-by-side in one row
- Show the check icon end adornment only when Stripe reports the field as `complete`
- Error messages appear below the specific field that failed — not as a banner
- When a saved card is on file, show the saved card view by default with a "Use a different card" text button to switch to new card entry
- Do not attempt to style Stripe iframe fields directly — use Stripe's `style` API for font, color, and placeholder text only

---

### Confirmation Modal

Used for destructive or important confirmations. Same visual pattern as the content modal — left-aligned title, X close in the header row, divider above footer, right-aligned buttons. No scroll area, no subheader.

```html
<div
  class="modal-backdrop"
  id="my-modal-backdrop"
  onclick="if(event.target===this)closeModal()"
>
  <div class="modal-confirm">
    <div class="modal-confirm-header">
      <div class="modal-confirm-header-row">
        <div class="modal-confirm-title">Are you sure?</div>
        <button class="modal-confirm-close" onclick="closeModal()">
          <svg viewBox="0 0 14 14" fill="none" width="14" height="14">
            <path
              d="M1 1l12 12M13 1L1 13"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </div>
      <div class="modal-confirm-body">This action cannot be undone.</div>
    </div>
    <div class="modal-confirm-footer">
      <div></div>
      <div class="modal-confirm-footer-actions">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn btn-danger" onclick="confirm()">Delete</button>
      </div>
    </div>
  </div>
</div>
```

```css
.modal-backdrop {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 1000;
  align-items: center;
  justify-content: center;
}
.modal-backdrop.open {
  display: flex;
}
.modal-confirm {
  background: white;
  border-radius: 16px;
  padding: 24px;
  width: 360px;
  max-width: calc(100vw - 32px);
  display: flex;
  flex-direction: column;
  gap: 20px;
  box-shadow: var(--card-shadow);
}
.modal-confirm-close {
  background: none;
  border: none;
  cursor: pointer;
  color: var(--dark-gray);
  display: flex;
  padding: 4px;
  flex-shrink: 0;
  margin-top: 2px;
}
.modal-confirm-close:hover {
  color: var(--black);
}
.modal-confirm-header {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.modal-confirm-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.modal-confirm-title {
  font-size: 20px;
  font-weight: 600;
  color: var(--black);
  line-height: 1.3;
}
.modal-confirm-body {
  font-size: 14px;
  color: var(--dark-gray);
  line-height: 1.5;
}
.modal-confirm-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.modal-confirm-footer-actions {
  display: flex;
  gap: 8px;
}
```

**Rules:**

- Always require a confirmation step for destructive actions
- Cancel/keep on the left, destructive action on the right
- Left slot in footer is empty for confirmation modals — no meta needed
- Backdrop click closes the modal

---

#### Implementation

**MUI primitive:** `Dialog` (`@mui/material`)
**Codebase:** `ActionModal` uses `NiceModal.create` wrapping MUI `Dialog` directly — already on the correct primitive. `ConfirmModal` is a thin prop-rename wrapper over `ActionModal` (maps `onConfirm` → `onPrimaryAction`, `confirmBtnColor` → `primaryBtnColor`, etc.) with no added logic.
**Deprecated:** `ActionModal` and `ConfirmModal` — replace with `ConfirmationModal` (T19B). API alignment and visual token fixes only; the underlying `Dialog` usage stays.
**Theme override:** `packages/react-components/src/theme/components/MuiDialog.ts` _(missing — needed)_

**Target props (`ConfirmationModal`):**

```tsx
type ConfirmationModalProps = {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  body?: string;
  confirmLabel?: string; // default: "Confirm"
  cancelLabel?: string; // default: "Cancel"
  danger?: boolean; // true: confirm button uses color="error"
  isLoading?: boolean;
};
```

**Component sketch:**

```tsx
const ConfirmationModal = ({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  isLoading,
}: ConfirmationModalProps) => (
  <Dialog open={open} onClose={onClose} maxWidth={false}>
    <Box
      sx={{
        width: 360,
        maxWidth: 'calc(100vw - 32px)',
        p: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
      }}
    >
      <Box>
        <Box
          display="flex"
          alignItems="flex-start"
          justifyContent="space-between"
          gap="16px"
        >
          <Typography sx={{ fontSize: 20, fontWeight: 600, lineHeight: 1.3 }}>
            {title}
          </Typography>
          <IconButton onClick={onClose} size="small">
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
        {body && (
          <Typography
            sx={{ fontSize: 14, color: 'customColors.neutralGray', mt: '8px' }}
          >
            {body}
          </Typography>
        )}
      </Box>
      <Box display="flex" justifyContent="flex-end" gap="8px">
        <Button variant="outlined" onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button
          variant="contained"
          color={danger ? 'error' : 'primary'}
          onClick={onConfirm}
          isLoading={isLoading}
        >
          {confirmLabel}
        </Button>
      </Box>
    </Box>
  </Dialog>
);
```

**Theme override (`MuiDialog.ts`):**

```ts
MuiDialog: {
  styleOverrides: {
    paper: {
      borderRadius: '16px',
      boxShadow: '0px 1px 3px 0px rgba(0,0,0,0.20), 0px 2px 1px 0px rgba(0,0,0,0.12), 0px 1px 1px 0px rgba(0,0,0,0.14)',
      margin: '16px',
    },
  },
},
```

**Key implementation notes:**

- `ActionModal` and `ConfirmModal` already use `Dialog` correctly — migration is visual token alignment and API rename only
- `maxWidth={false}` disables MUI's built-in size constraints; width is set via the inner container
- `danger` prop switches the confirm button to `color="error"` — no separate "DangerModal" component needed
- Both `ActionModal` and `ConfirmModal` are wrapped with `NiceModal.create` — `ConfirmationModal` should also be NiceModal-compatible (T19B)

---

### Content Modal

Three sizes for different use cases. All share the same structure and CSS classes — only the size modifier changes.

| Size   | Class    | Max width | Max height           | Use when                                                          |
| ------ | -------- | --------- | -------------------- | ----------------------------------------------------------------- |
| Small  | `.cm-sm` | `360px`   | `calc(100vh - 48px)` | Single-field actions, notes, simple confirmations with form input |
| Medium | `.cm-md` | `480px`   | `calc(100vh - 64px)` | Standard edit flows, 1–4 fields, single-column or 2-column        |
| Large  | `.cm-lg` | `620px`   | `calc(100vh - 64px)` | Complex forms, 5+ fields, 2-column grid                           |

```html
<div
  class="cm-backdrop"
  id="my-modal"
  onclick="if(event.target===this)closeMyModal()"
>
  <div class="cm cm-md">
    <!-- swap cm-sm / cm-md / cm-lg -->
    <div class="cm-header">
      <div class="cm-header-row">
        <div class="cm-title">Modal Title</div>
        <button class="cm-close" onclick="closeMyModal()">
          <svg viewBox="0 0 14 14" fill="none" width="14" height="14">
            <path
              d="M1 1l12 12M13 1L1 13"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </div>
      <!-- subheader is optional — remove to hide -->
      <div class="cm-subheader">
        Descriptive text to help the user understand what to do.
      </div>
    </div>
    <div class="cm-scroll">
      <div class="cm-grid">
        <!-- form fields — cm-grid is 2-col on md/lg, 1-col on sm -->
        <!-- span full width: style="grid-column: 1 / -1" -->
      </div>
    </div>
    <div class="cm-footer">
      <div class="cm-meta">
        <!-- optional: * Required fields, total, count, etc. -->
      </div>
      <div class="cm-footer-actions">
        <button class="btn btn-secondary" onclick="closeMyModal()">
          Cancel
        </button>
        <button class="btn btn-primary" onclick="closeMyModal()">Save</button>
      </div>
    </div>
  </div>
</div>
```

```css
.cm-backdrop {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 1000;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.cm-backdrop.open {
  display: flex;
}
.cm {
  background: white;
  border-radius: 16px;
  width: 100%;
  max-width: calc(100vw - 32px);
  display: flex;
  flex-direction: column;
  position: relative;
  box-shadow: var(--card-shadow);
  overflow: hidden;
}
.cm-sm {
  max-width: 360px;
  max-height: calc(100vh - 48px);
}
.cm-md {
  max-width: 480px;
  max-height: calc(100vh - 64px);
}
.cm-lg {
  max-width: 620px;
  max-height: calc(100vh - 64px);
}
.cm-header {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 24px 24px 16px;
  flex-shrink: 0;
}
.cm-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.cm-title {
  font-size: 20px;
  font-weight: 600;
  color: var(--black);
  line-height: 1.3;
}
.cm-subheader {
  font-size: 14px;
  font-weight: 400;
  color: var(--black);
  line-height: 1.5;
}
.cm-close {
  background: none;
  border: none;
  cursor: pointer;
  color: var(--dark-gray);
  display: flex;
  padding: 4px;
  flex-shrink: 0;
  margin-top: 2px;
}
.cm-close:hover {
  color: var(--black);
}
.cm-scroll {
  overflow-y: auto;
  flex: 1;
  padding: 0 24px 16px;
}
.cm-scroll::-webkit-scrollbar {
  display: none;
}
.cm-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.cm-sm .cm-grid {
  grid-template-columns: 1fr;
}
@media (max-width: 480px) {
  .cm-grid {
    grid-template-columns: 1fr;
  }
}
.cm-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px 24px;
  border-top: 1px solid var(--divider);
  flex-shrink: 0;
}
.cm-footer-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}
.cm-meta {
  font-size: 14px;
  color: var(--dark-gray);
}
```

**Rules:**

- Content always scrolls inside `.cm-scroll` — header and footer are fixed
- Backdrop click closes the modal
- Subheader (`.cm-subheader`) is optional — remove the element to hide it
- `.cm-grid` is 2-column on medium/large, always 1-column on small and on viewports ≤480px
- Full-width fields inside `.cm-grid`: add `style="grid-column: 1 / -1"`
- Footer left slot (`.cm-meta`): use for required field notes, totals, counts — leave empty if not needed
- On mobile (≤640px): use small modal, full-screen page, or bottom sheet — avoid medium/large

---

#### Implementation

**MUI primitive:** `Dialog` (`@mui/material`) — desktop/tablet. `Drawer` (anchor=bottom) for mobile bottom sheet.
**Codebase:** `GenericModal` (also exported as `Modal`) wraps `DrawerOrModal`, which on desktop uses low-level MUI `Modal` — not `Dialog`. This loses focus trap and scroll lock. `FormModal` also routes through `DrawerOrModal` via NiceModal. `ModifyModal` is a thin wrapper over `GenericModal` with a narrowed prop set and `acceptButtonColor` defaulting to `'error'`.
**Deprecated:** `GenericModal`, `FormModal`, `ModifyModal`, and `DrawerOrModal` (desktop path) — all replaced by `ContentModal` (T19A). `DrawerOrModal` mobile path (bottom drawer) becomes a private implementation detail of `ContentModal`.
**Theme override:** `MuiDialog.ts` (shared with ConfirmationModal above)

```tsx
type ContentModalSize = 'sm' | 'md' | 'lg';

type ContentModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  subheader?: string;
  size?: ContentModalSize; // default: 'md'
  meta?: React.ReactNode; // footer left slot: "* Required fields", totals, etc.
  primaryLabel?: string;
  secondaryLabel?: string;
  onPrimaryClick?: () => void;
  onSecondaryClick?: () => void;
  isPrimaryLoading?: boolean;
  children: React.ReactNode;
};
```

**Size → max-width mapping:**

| Prop `size` | `maxWidth` CSS | When to use                        |
| ----------- | -------------- | ---------------------------------- |
| `sm`        | `360px`        | Single-field actions, simple notes |
| `md`        | `480px`        | Standard edit flows, 1–4 fields    |
| `lg`        | `620px`        | Complex forms, 5+ fields           |

```tsx
const sizeMaxWidth: Record<ContentModalSize, string> = {
  sm: '360px',
  md: '480px',
  lg: '620px',
};

const ContentModal = ({
  open,
  onClose,
  title,
  subheader,
  size = 'md',
  meta,
  primaryLabel = 'Save',
  secondaryLabel = 'Cancel',
  onPrimaryClick,
  onSecondaryClick,
  isPrimaryLoading,
  children,
}: ContentModalProps) => (
  <Dialog
    open={open}
    onClose={onClose}
    maxWidth={false}
    PaperProps={{
      sx: {
        width: '100%',
        maxWidth: sizeMaxWidth[size],
        maxHeight: size === 'sm' ? 'calc(100vh - 48px)' : 'calc(100vh - 64px)',
      },
    }}
  >
    <Box display="flex" flexDirection="column" height="100%">
      <Box sx={{ p: '24px 24px 16px', flexShrink: 0 }}>
        <Box
          display="flex"
          alignItems="flex-start"
          justifyContent="space-between"
          gap="16px"
        >
          <Typography sx={{ fontSize: 20, fontWeight: 600, lineHeight: 1.3 }}>
            {title}
          </Typography>
          <IconButton onClick={onClose} size="small">
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
        {subheader && (
          <Typography sx={{ fontSize: 14, mt: '8px' }}>{subheader}</Typography>
        )}
      </Box>
      <Box
        sx={{
          overflowY: 'auto',
          flex: 1,
          p: '0 24px 16px',
          '&::-webkit-scrollbar': { display: 'none' },
        }}
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: size === 'sm' ? '1fr' : '1fr 1fr',
            gap: '16px',
          }}
        >
          {children}
        </Box>
      </Box>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          p: '16px 24px 24px',
          borderTop: '1px solid',
          borderColor: 'customColors.gray',
          flexShrink: 0,
        }}
      >
        <Box sx={{ fontSize: 14, color: 'customColors.neutralGray' }}>
          {meta}
        </Box>
        <Box display="flex" gap="8px">
          {secondaryLabel && (
            <Button variant="outlined" onClick={onSecondaryClick ?? onClose}>
              {secondaryLabel}
            </Button>
          )}
          {primaryLabel && (
            <Button
              variant="contained"
              onClick={onPrimaryClick}
              isLoading={isPrimaryLoading}
            >
              {primaryLabel}
            </Button>
          )}
        </Box>
      </Box>
    </Box>
  </Dialog>
);
```

**Mobile — Bottom Sheet:** On mobile (`≤640px`), `ContentModal` renders as a `Drawer` anchored to the bottom instead of a `Dialog`. `DrawerOrModal` already implements this breakpoint swap — `ContentModal` should use that same logic internally but swap `Modal` for `Dialog` on the desktop path.

**Key implementation notes:**

- `GenericModal` / `FormModal` / `ModifyModal` all route through `DrawerOrModal`, which uses low-level MUI `Modal` on desktop — no focus trap, no scroll lock. Replacing with `Dialog` fixes both without changing the visual output.
- `PaperProps.sx` sets the size constraints; `maxWidth={false}` prevents MUI's preset sizes from conflicting
- The 2-column grid collapses to 1-column for `size='sm'` and on viewports ≤480px — wrap the grid collapse in a `useMediaQuery` or CSS media query
- `FormModal` embeds a full RHF `FormProvider` — that form wiring belongs at the callsite, not inside the modal shell. `ContentModal` is layout only; form state is the caller's responsibility.

---

### Bottom Sheet (Mobile)

Mobile counterpart to the side drawer. Slides up from the bottom and uses the same shared drawer shell — `.drawer--bottom` modifier for positioning, animation, and rounded top corners.

**Anatomy:**

- Optional drag handle — pill at the top center, indicates the sheet is dismissable
- Optional header — title (left) + close icon (right); omit for bare action lists
- Scrollable body — `flex: 1; overflow-y: auto`
- Optional footer — same pattern as side drawer; footer bottom padding respects `env(safe-area-inset-bottom)`

**Variants:**

1. **With header + footer** — forms, detail views, confirmation flows
2. **Bare (mobile menu)** — drag handle + body only, no header or footer; this is the mobile variant of the overflow/kebab [Menu](#menu). See Menu for item classes, disabled/danger states, and the JS branching pattern.
3. **Handle only** — drag handle present, title optional; used when drawer context is implied

**Dimensions:**

- Full viewport width
- Top edge: `48px` from the top of the screen (leaves a visible gap above)
- No explicit max-height — fills from `top: 48px` to bottom

**Rules:**

- Always lock body scroll on iOS when opening (`position: fixed` + preserve scrollY)
- `border-radius: 16px 16px 0 0` on the sheet container
- Animation: `translateY(100%) → translateY(0)`, `cubic-bezier(0.32, 0.72, 0, 1)` for iOS-native feel
- Footer bottom padding: `max(24px, env(safe-area-inset-bottom))` to clear the home indicator
- Footer buttons are full-width and side-by-side by default (`flex: 1` on each button)

```html
<!-- With header, drag handle + footer -->
<div
  class="sheet-backdrop"
  id="my-sheet-backdrop"
  onclick="closeSheet('my-sheet')"
></div>
<div class="drawer drawer--bottom" id="my-sheet">
  <div class="drawer-handle"><div class="drawer-handle-pill"></div></div>
  <div class="drawer-header">
    <div class="drawer-title">Sheet Title</div>
    <button class="drawer-close" onclick="closeSheet('my-sheet')">
      <svg viewBox="0 0 14 14" fill="none" width="14" height="14">
        <path
          d="M1 1l12 12M13 1L1 13"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
        />
      </svg>
    </button>
  </div>
  <div class="drawer-body"><!-- scrollable content --></div>
  <div class="drawer-footer">
    <div class="drawer-footer-actions">
      <button class="btn btn-secondary" onclick="closeSheet('my-sheet')">
        Cancel
      </button>
      <button class="btn btn-primary" onclick="closeSheet('my-sheet')">
        Confirm
      </button>
    </div>
  </div>
</div>

<!-- Bare (no header/footer) — mobile menu variant -->
<!-- See Menu section for full HTML structure and item classes -->
```

```css
/* Bottom sheet modifier — added to .drawer */
.drawer--bottom {
  top: 48px;
  right: 0;
  left: 0;
  bottom: 0;
  width: 100%;
  max-width: 100%;
  min-height: 30vh;
  max-height: 80vh;
  border-radius: 16px 16px 0 0;
  transform: translateY(100%);
  transition: transform 0.3s cubic-bezier(0.32, 0.72, 0, 1);
  z-index: 9999;
}
.drawer--bottom.open {
  transform: translateY(0);
}
.drawer--bottom .drawer-header {
  padding-top: 16px;
}
.drawer--bottom .drawer-footer {
  padding-bottom: max(24px, env(safe-area-inset-bottom));
}
.drawer--bottom .drawer-footer-actions {
  flex: 1;
}
.drawer--bottom .drawer-footer-actions .btn {
  flex: 1;
}

/* Drag handle */
.drawer-handle {
  display: flex;
  justify-content: center;
  padding: 12px 0 0;
  flex-shrink: 0;
}
.drawer-handle-pill {
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: var(--mid-gray);
}

/* Backdrop */
.sheet-backdrop {
  display: none;
  position: fixed;
  inset: 0;
  z-index: 9998;
}
.sheet-backdrop.open {
  display: block;
  background: rgba(0, 0, 0, 0.3);
}
```

```javascript
function openSheet(id) {
  const scrollY = window.scrollY;
  document.body.style.overflow = 'hidden';
  document.body.style.position = 'fixed';
  document.body.style.top = `-${scrollY}px`;
  document.body.style.width = '100%';
  document.body._sheetScrollY = scrollY;
  document.getElementById(id + '-backdrop').classList.add('open');
  document.getElementById(id).classList.add('open');
}
function closeSheet(id) {
  document.getElementById(id + '-backdrop').classList.remove('open');
  document.getElementById(id).classList.remove('open');
  const scrollY = document.body._sheetScrollY || 0;
  document.body.style.overflow = '';
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.width = '';
  window.scrollTo(0, scrollY);
}
```

#### Implementation

**Not a standalone component** — the bottom sheet is the mobile rendering path of `ContentModal`. When `ContentModal` detects a mobile viewport (`useIsMobile()`), it renders a `Drawer` with `anchor="bottom"` and `border-radius: 16px 16px 0 0` on the Paper instead of a `Dialog`. Do not build or import a separate `BottomSheet` component — use `ContentModal` and let it handle the swap.

**Codebase:** `DrawerOrModal` already implements the mobile/desktop swap (`Drawer` on mobile, `Modal` on desktop). `ContentModal` (T19A) will adopt the same logic but correct the desktop path from `Modal` to `Dialog`.

**MUI:** `Drawer anchor="bottom"` with `PaperProps={{ sx: { borderRadius: '16px 16px 0 0', top: 48 } }}`. The drag handle, header, body, and footer use the same `DrawerHandle`, `DrawerHeader`, `DrawerBody`, `DrawerFooter` styled-components as `SideDrawer`.

---

### Filter Drawer

Right-anchored drawer for advanced filter panels. Distinct from the Side Drawer (record detail) — always contains filter controls in the content area and a sticky footer with Clear All + Apply actions.

**Anatomy:**

- Header — title (left, `20px / 600`) + close icon button (right). Padding `16px 24px`. No border below.
- Scrollable content slot — accordion rows, each with an uppercase label (left) and chevron (right); divider between rows
- Footer — Row 1: result count (left) + "Clear All" text button (right). Row 2: "Cancel" secondary + "Apply Filters" primary, right-justified

**Dimensions:**

- Mobile: full width, anchors from right
- Desktop (≥768px): 421px wide, full viewport height
- No backdrop scrim — page behind remains visible and interactive

**Footer behavior:**

- "Cancel" closes the drawer and discards any uncommitted filter changes
- "Apply Filters" commits the current filter state and closes the drawer; disable it only when no changes have been made since the drawer opened
- "Clear All" appears only when at least one filter is active; clicking it resets all filters but keeps the drawer open
- Result count (e.g. "125 Results") is optional — show when the count can be computed without a full page reload
- Footer has `border-top: 1px solid var(--divider)` and `padding: 16px 24px` — same as Side Drawer

**Rules:**

- Open via NiceModal ID (or equivalent) — never import and render conditionally
- Header and footer are `flex-shrink: 0`; content area is `flex: 1; overflow-y: auto`
- On mobile, the drawer should be full-screen (no rounded corners); on desktop, no rounded corners either — it is a panel, not a sheet

#### Implementation

**MUI primitive:** `Drawer` (`@mui/material`), `anchor="right"`
**Codebase component:** `packages/react-components/src/components/Filters/FiltersModal/FiltersModal.tsx`
**Deprecated after T41:** `FiltersModal` — migrates to use `SideDrawer` as its shell

**Shell structure:**

All four drawer types share the same shell pattern — sticky header, scrollable body, full-width footer border.

```tsx
<Drawer anchor="right" open={open} onClose={onClose}>
  <DrawerInner>
    <DrawerTopRow>
      <Typography variant="h6">{title}</Typography>
      <IconButton onClick={onClose} size="small">
        <CloseIcon />
      </IconButton>
    </DrawerTopRow>
    <DrawerBody>{children /* accordion sections */}</DrawerBody>
  </DrawerInner>
  <DrawerFooter>
    {hasActiveFilters && (
      <Button variant="text" onClick={onClearAll}>
        Clear All
      </Button>
    )}
    {resultCount != null && (
      <Typography variant="body2" color="text.secondary">
        {resultCount} results
      </Typography>
    )}
    <Button variant="contained" onClick={onApply} disabled={!hasChanges}>
      Apply Filters
    </Button>
  </DrawerFooter>
</Drawer>
```

**Visual spec:**

| Token           | Value                                                                                           |
| --------------- | ----------------------------------------------------------------------------------------------- |
| Width (desktop) | 421px                                                                                           |
| Width (mobile)  | 100vw                                                                                           |
| Header padding  | `24px 24px 16px`                                                                                |
| Header title    | `20px / 600 / --black`                                                                          |
| Body padding    | `0 24px 16px`                                                                                   |
| Footer padding  | `16px 24px 24px`                                                                                |
| Footer border   | `1px solid var(--divider)`                                                                      |
| Footer layout   | Row 1: result count (left) + Clear All (right); Row 2: Cancel + Apply Filters (right-justified) |
| Backdrop        | None — page stays interactive                                                                   |

**Key difference from Side Drawer:** Filter Drawer is 421px wide and has no backdrop scrim. Header, footer border, and padding are otherwise identical.

#### Filter Drawer — Accordion Section

Each filter dimension inside the drawer is a collapsible accordion section.

**Anatomy:**

```
▼  DATES                           [Clear]  ▾      ← title row (uppercase label, optional clear, chevron)
   Jun 15 – Jun 20                                  ← active value summary (hidden when open)
   ┌────────────────────────────────────────┐
   │  [filter controls — date picker, etc.] │       ← accordion body
   └────────────────────────────────────────┘
─────────────────────────────────────────────       ← divider
```

- Title: `12px / 600 / uppercase / --dark-gray`
- Active value summary: `14px / 400 / --dark-gray` — visible only when the section is collapsed
- "Clear" button: text-only, primary color — only shown when the section has an active value and is collapsed
- Chevron rotates 180° when open
- Divider between sections: `--divider` line, full width
- `unmountOnExit: true` — filter controls are destroyed when collapsed (not just hidden)

---

### Quick Filter Toolbar

A horizontally scrollable row of `FilterButton` pills, one per active filter dimension. Sits below the page header / search bar, above the results list. On mobile, a leading icon button opens the full `FilterDrawer`; on desktop the icon button is hidden and filters are fully accessible via the pills.

**Anatomy:**

```
[⚙ icon]  [Select Date ▾]  [Location (3)]  [Club Tier ▾]  [Status ▾]
  └── mobile only          └── pills visible on all breakpoints
```

**CSS:**

```css
.quick-filter-bar {
  display: flex;
  gap: 8px;
  align-items: center;
}
.quick-filter-scroll {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 10px;
  scrollbar-width: none; /* hide scrollbar */
}
.quick-filter-scroll::-webkit-scrollbar {
  display: none;
}
/* Mobile: settings icon visible; desktop: hidden */
.quick-filter-settings-btn {
  display: flex;
}
@media (min-width: 768px) {
  .quick-filter-settings-btn {
    display: none;
  }
  .quick-filter-scroll {
    overflow-x: visible;
    flex-wrap: wrap;
    padding-bottom: 0;
  }
}
```

**Interaction:**

- Tapping a pill opens a popper (desktop) or bottom sheet (mobile) with filter controls
- Popper/sheet contains a local uncommitted form — changes apply only on "Confirm/Apply"
- Closing without confirming discards changes (same model as filter drawer)
- When a filter has an active value, the pill label updates to show the selected value or a count badge

**Rules:**

- The settings icon (leading button) is mobile-only — desktop users see all filter dimensions as pills
- On mobile with more filters than fit in the viewport, the pill row scrolls horizontally (no wrap)
- On desktop, pills wrap to a second line if needed
- Each filter type gets its own pill — do not merge multiple filter types into one pill

---

### Side Drawer

Used for detail views, invoice previews, etc. Slides in from the right.

```html
<div class="drawer-backdrop" id="drawer-backdrop" onclick="closeDrawer()"></div>
<div class="drawer" id="drawer">
  <div class="drawer-header">
    <div>
      <div class="drawer-title">Drawer Title</div>
      <!-- optional subheader -->
      <div class="drawer-subheader">
        Secondary context or instructional text
      </div>
    </div>
    <button class="drawer-close" onclick="closeDrawer()">
      <svg viewBox="0 0 14 14" fill="none" width="14" height="14">
        <path
          d="M1 1l12 12M13 1L1 13"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
        />
      </svg>
    </button>
  </div>
  <div class="drawer-body">
    <!-- scrollable content -->
  </div>
  <div class="drawer-footer">
    <div class="drawer-footer-actions">
      <button class="btn btn-secondary" onclick="closeDrawer()">Cancel</button>
      <button class="btn btn-primary" onclick="closeDrawer()">Done</button>
    </div>
  </div>
</div>
```

```css
/* Shared across all drawer types */
.drawer-backdrop {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.3);
  z-index: 400;
}
.drawer-backdrop.open {
  display: block;
}
.drawer {
  position: fixed;
  top: 0;
  right: 0;
  height: 100vh;
  width: 460px;
  max-width: 95vw;
  background: white;
  z-index: 401;
  display: flex;
  flex-direction: column;
  box-shadow: var(--card-shadow);
  transform: translateX(100%);
  transition: transform 0.25s ease;
}
.drawer.open {
  transform: translateX(0);
}
.drawer--filter {
  width: 421px;
  max-width: 100%;
}
.drawer-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-shrink: 0;
  padding: 24px 24px 16px;
}
.drawer-title {
  font-size: 20px;
  font-weight: 600;
  color: var(--black);
}
.drawer-subheader {
  font-size: 14px;
  font-weight: 400;
  color: var(--black);
  margin-top: 4px;
}
.drawer-close {
  background: none;
  border: none;
  cursor: pointer;
  color: var(--dark-gray);
  display: flex;
  align-items: center;
  padding: 4px;
}
.drawer-close:hover {
  color: var(--black);
}
.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 0 24px 16px;
}
.drawer-footer {
  flex-shrink: 0;
  border-top: 1px solid var(--divider);
  padding: 16px 24px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.drawer-footer-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
```

**iOS scroll lock** — same pattern as bottom sheet, use when opening the drawer.

**Search-and-pick variant:** See [Option Selector Drawer](#option-selector-drawer) below — it uses this same shell.

#### Implementation

**MUI primitive:** `Drawer` (`@mui/material`), `anchor="right"`
**Codebase component:** `packages/react-components/src/components/SideDrawer/SideDrawer.tsx` (**new — T41**)
**Theme override:** `packages/react-components/src/theme/components/MuiDrawer.ts` (**missing — needs to be created**)

**Props:**

```tsx
type SideDrawerProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  subheader?: string; // optional — secondary context or instructional text
  children: React.ReactNode;
  footer?: React.ReactNode; // rendered in drawer-footer slot
  width?: number | string; // default: 460
};
```

**Theme override (`MuiDrawer.ts`):**

```ts
MuiDrawer: {
  styleOverrides: {
    paper: {
      width: 460,
      maxWidth: '95vw',
      display: 'flex',
      flexDirection: 'column',
      boxShadow: '0px 1px 3px 0px rgba(0,0,0,0.20), 0px 2px 1px 0px rgba(0,0,0,0.12), 0px 1px 1px 0px rgba(0,0,0,0.14)', // --card-shadow
      // Bottom sheet (anchor=bottom) gets rounded top corners — scoped in ContentModal
    },
  },
},
```

**Styled structure:**

```tsx
<Drawer anchor="right" open={open} onClose={onClose}>
  <DrawerHeader>
    <Box>
      <Typography variant="h6">{title}</Typography>
      {subheader && <Typography variant="body2">{subheader}</Typography>}
    </Box>
    <IconButton onClick={onClose} size="small">
      <CloseIcon />
    </IconButton>
  </DrawerHeader>
  <DrawerBody>{children}</DrawerBody>
  {footer && <DrawerFooter>{footer}</DrawerFooter>}
</Drawer>
```

```ts
// SideDrawer.styles.ts
export const DrawerHeader = styled(Box)`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-shrink: 0;
  padding: 24px 24px 16px;
`;
export const DrawerBody = styled(Box)`
  flex: 1;
  overflow-y: auto;
  padding: 0 24px 16px;
`;
export const DrawerFooter = styled(Box)`
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex-shrink: 0;
  border-top: 1px solid ${customColors.gray};
  padding: 16px 24px 24px;
`;
```

**Key implementation notes:**

- `DrawerOrModal` in the codebase switches between `Drawer` (mobile) and `Modal` (desktop) based on viewport — the `SideDrawer` is the desktop-only side panel, which always uses `Drawer anchor="right"` regardless of viewport
- Filter drawer uses the same shell; filter-specific content is passed as `children`
- Bottom sheet (mobile modal) uses `anchor="bottom"` with `border-radius: 16px 16px 0 0` on the Paper — scoped in `ContentModal`, not this theme override

---

### Option Selector Drawer

Right-anchored drawer for selecting one or more options from a searchable list. Used for single-select and multi-select scenarios (e.g. "Choose a location", "Assign amenities"). Uses the same shell as `SideDrawer`.

**Anatomy:**

- Sticky header — title (left) + close icon button (right)
- Search input — auto-focuses on open; filters the list in real time
- Scrollable list — `SelectableListItem` rows, one per option
- Sticky footer — **multi-select only**: full-width Done button + optional info message above it
- No-results state — inline text "No [term] found" in `--dark-gray` replaces the list

**Behavioral rules:**

- Search input auto-focuses when the drawer opens
- **Single-select:** selecting a row immediately closes the drawer and applies the selection — no footer needed
- **Multi-select:** rows remain open after selection; Done button appears in the footer and is always enabled — never disable it based on selection state
- Optional info line above Done button: left-aligned, info icon + `--dark-gray` text (e.g. "Select up to 5")
- No-results state: replace the list with centered or left-aligned text "No [term] found" in `--dark-gray`

**Dimensions:**

- Desktop: 460px wide (same as Side Drawer)
- Mobile: full width, anchors from right
- Backdrop scrim present — same as Side Drawer

#### Implementation

**MUI primitive:** `Drawer` (`@mui/material`), `anchor="right"`
**Codebase component:** `packages/react-components/src/components/OptionSelectorModal/OptionSelectorModal.tsx`
**Deprecated after T41:** `OptionSelectorModal` — migrates to use `SideDrawer` as its shell

**Shell structure:**

```tsx
<Drawer anchor="right" open={open} onClose={onClose}>
  <DrawerInner>
    <DrawerTopRow>
      <Typography variant="h6">{title}</Typography>
      <IconButton onClick={onClose} size="small">
        <CloseIcon />
      </IconButton>
    </DrawerTopRow>
    <SearchInput
      autoFocus
      placeholder={searchPlaceholder}
      value={query}
      onChange={setQuery}
    />
    <DrawerBody>
      {filteredOptions.length === 0 ? (
        <Typography color="text.secondary">No {entityLabel} found</Typography>
      ) : (
        filteredOptions.map((opt) => (
          <SelectableListItem
            key={opt.id}
            label={opt.label}
            selected={selected.includes(opt.id)}
            onClick={() => handleSelect(opt.id)}
          />
        ))
      )}
    </DrawerBody>
  </DrawerInner>
  {isMultiSelect && (
    <DrawerFooter>
      {infoMessage && (
        <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
          <InfoIcon fontSize="small" color="action" />
          <Typography variant="body2" color="text.secondary">
            {infoMessage}
          </Typography>
        </Box>
      )}
      <Button variant="contained" fullWidth onClick={onClose}>
        Done
      </Button>
    </DrawerFooter>
  )}
</Drawer>
```

**Visual spec (shared with all drawers):**

| Token               | Value                                                        |
| ------------------- | ------------------------------------------------------------ |
| Width (desktop)     | 460px                                                        |
| Width (mobile)      | 100vw                                                        |
| Header padding      | `24px 24px 16px`                                             |
| Body padding        | `0 24px 16px`                                                |
| Footer padding      | `16px 24px 24px`                                             |
| Footer border       | `1px solid var(--divider)` — full width, spans entire drawer |
| Footer button order | Info message above (if present), then full-width Done button |
| Backdrop            | Present — `rgba(0,0,0,0.3)`                                  |

---

### StickyFooter

Used on record pages when the user enters an edit state. Sits fixed at the bottom of the viewport, spanning full width.

**Desktop/tablet variants:**

1. **With summary label** — shows a label + value (e.g. booking total) on the left, buttons on the right
2. **Buttons only** — no left-side content, buttons right-aligned
3. **With inline error** — error message appears above the buttons when validation fails

Figma source: node `2:37966` (with total); error state node `2:14467`

#### Variant 1: With summary label (e.g. booking total)

```html
<div class="web-edit-bar" id="web-edit-bar">
  <div class="web-edit-bar-inner">
    <div class="web-edit-bar-total">
      <span class="web-edit-bar-label">Booking Total:</span>
      <span class="web-edit-bar-amount" id="edit-total-display">$1,920.00</span>
    </div>
    <div class="web-edit-bar-right">
      <div class="web-edit-bar-error" id="web-edit-bar-error">
        <span class="material-icons mi">error_outline</span> Complete required
        fields
      </div>
      <div class="web-edit-bar-actions">
        <button class="btn btn-secondary" onclick="cancelEdit()">Cancel</button>
        <button class="btn btn-primary" onclick="saveEdit()">
          Save Changes
        </button>
      </div>
    </div>
  </div>
</div>
```

#### Variant 2: Buttons only (no left-side label)

```html
<div class="web-edit-bar" id="web-edit-bar">
  <div class="web-edit-bar-inner" style="justify-content:flex-end;">
    <div class="web-edit-bar-right">
      <div class="web-edit-bar-error" id="web-edit-bar-error">
        <span class="material-icons mi">error_outline</span> Complete required
        fields
      </div>
      <div class="web-edit-bar-actions">
        <button class="btn btn-secondary" onclick="cancelEdit()">Cancel</button>
        <button class="btn btn-primary" onclick="saveEdit()">
          Save Changes
        </button>
      </div>
    </div>
  </div>
</div>
```

```css
/* Hidden by default; shown when a .booking-edit-mode class is on <body> or wrapper */
.web-edit-bar {
  display: none;
}
.booking-edit-mode .web-edit-bar {
  display: block;
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 50;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
  box-shadow: 0px -2px 4px rgba(35, 35, 35, 0.1);
  padding: 24px 0; /* horizontal padding lives on the inner wrapper so content aligns with the page */
}
/* Add bottom padding to page content so it isn't hidden behind the bar */
.booking-edit-mode .web-content-wrap {
  padding-bottom: 100px;
}

.web-edit-bar-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 24px; /* match page content horizontal padding */
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

@media (min-width: 1025px) {
  .booking-edit-mode .web-edit-bar {
    padding: 24px 0;
  }
  .web-edit-bar-inner {
    padding: 0 40px;
  }
}
.web-edit-bar-total {
  display: flex;
  align-items: baseline;
  gap: 16px;
}
.web-edit-bar-label {
  font-size: 18px;
  font-weight: 600;
  color: var(--black);
  white-space: nowrap;
}
.web-edit-bar-amount {
  font-size: 18px;
  font-weight: 600;
  color: var(--black);
}
.edit-footer-delta {
  font-size: 16px;
  font-weight: 400;
  color: var(--black);
}

/* Right side: stacks error above buttons */
.web-edit-bar-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}
.web-edit-bar-actions {
  display: flex;
  gap: 12px;
}

/* Inline error — hidden by default, shown via .visible class */
.web-edit-bar-error {
  display: none;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  color: var(--black);
}
.web-edit-bar-error.visible {
  display: flex;
}
.web-edit-bar-error .mi {
  font-size: 20px;
  color: var(--error);
}
```

**Delta display** — update `#edit-total-display` with `innerHTML` when the total changes:

```javascript
const fmt = (n) =>
  '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2 });
const html =
  delta === 0
    ? fmt(newTotal)
    : fmt(newTotal) +
      ' <span class="edit-footer-delta">(' +
      (delta > 0 ? '+' : '') +
      fmt(Math.abs(delta)) +
      ')</span>';
document.getElementById('edit-total-display').innerHTML = html;
```

**Error state** — show on validation failure, clear when all errors are resolved:

```javascript
// Show
document.getElementById('web-edit-bar-error').classList.add('visible');
// Hide
document.getElementById('web-edit-bar-error').classList.remove('visible');
```

#### Mobile variant

Total row stacked above full-width Cancel / Save buttons.

```html
<div class="mob-edit-bar">
  <div class="mob-edit-bar-total">
    <span class="mob-edit-bar-label">Booking Total:</span>
    <span class="mob-edit-bar-amount">$1,920.00</span>
  </div>
  <!-- error row: hidden by default, add .visible to show -->
  <div class="mob-edit-bar-error" id="mob-edit-bar-error">
    <span class="material-icons mi">error_outline</span> Complete required
    fields
  </div>
  <div class="mob-edit-bar-btns">
    <button class="btn btn-secondary" onclick="cancelEdit()">Cancel</button>
    <button class="btn btn-primary" onclick="saveEdit()">Save</button>
  </div>
</div>
```

```css
.mob-edit-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 50;
  background: var(--white);
  padding: 16px;
  box-shadow: 0px -2px 8px 0px rgba(21, 68, 92, 0.16);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.mob-edit-bar-total {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
}
.mob-edit-bar-label {
  font-size: 18px;
  font-weight: 600;
  color: var(--black);
  white-space: nowrap;
}
.mob-edit-bar-amount {
  flex: 1;
  font-size: 18px;
  font-weight: 600;
  color: var(--black);
  text-align: right;
}
.mob-edit-bar-error {
  display: none;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  color: var(--black);
}
.mob-edit-bar-error.visible {
  display: flex;
}
.mob-edit-bar-error .mi {
  font-size: 20px;
  color: var(--error);
}
.mob-edit-bar-btns {
  display: flex;
  gap: 16px;
  width: 100%;
}
.mob-edit-bar-btns .btn {
  flex: 1;
  justify-content: center;
}
```

**Rules:**

- Footer is only visible in edit mode — toggled by adding/removing a class on the page wrapper, not by JS show/hide on the element itself
- `z-index: 50` keeps the footer above page content but below modals/drawers (z-index 400+) and the meta bar (9000+)
- Cancel should always revert unsaved changes, not just exit edit mode
- Desktop/tablet: use `.web-edit-bar` — **alignment rule:** `padding: 24px 0` on outer bar, horizontal padding on `.web-edit-bar-inner` (`0 24px` tablet, `0 40px` desktop) so content aligns with the page above
- Mobile: use `.mob-edit-bar` — flat `padding: 16px`, stronger shadow (`rgba(21,68,92,0.16)`), amount right-aligned
- **CTA button is always enabled** — never disable the primary action button because required fields are empty. Let the user attempt to submit; surface validation errors in the error slot above the buttons. Users should be able to see exactly what they missed, not be blocked from trying.

---

#### Implementation

**MUI primitive:** `Box` + `Slide` (for mount animation, optional)
**Codebase component:** `packages/react-components/src/components/StickyFooter/StickyFooter.tsx`
**Deprecated:** `Footer` (layout shell only, no buttons — no DS backing) and `FooterButtons` (stepper/wizard footer; hardcodes Cancel/Back/Continue Later step logic that belongs in the stepper, not the footer). Both should be deprecated in favour of `StickyFooter` once T17 ships.
**Styles:** `packages/react-components/src/components/StickyFooter/StickyFooter.styles.ts`

**Props:**

```tsx
type StickyFooterProps = {
  leftContent?: React.ReactNode; // summary label + value; switches layout to space-between
  errorMessage?: string; // renders error row above buttons when provided
  leftLabel?: string; // secondary left button label (e.g. "Cancel")
  rightLabel?: string; // primary right button label (e.g. "Save Changes")
  onLeftButtonClick?: () => void;
  onRightButtonClick?: () => void;
  isLoading?: boolean; // applies loading state to right button
  className?: string;
};
```

**Styled-components (`StickyFooter.styles.ts`):**

```ts
export const Wrapper = styled(Box)`
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 50;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
  box-shadow: 0px -2px 4px rgba(35, 35, 35, 0.1);
  padding: 24px 0;

  ${theme.breakpoints.down('sm')} {
    background: white;
    box-shadow: 0px -2px 8px 0px rgba(21, 68, 92, 0.16);
    padding: 16px;
  }
`;

export const Inner = styled(Box)`
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;

  ${theme.breakpoints.up('lg')} {
    padding: 0 40px;
  }
  ${theme.breakpoints.down('sm')} {
    flex-direction: column;
    padding: 0;
    gap: 12px;
  }
`;

export const RightStack = styled(Box)`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;

  ${theme.breakpoints.down('sm')} {
    align-items: stretch;
    width: 100%;
  }
`;

export const Actions = styled(Box)`
  display: flex;
  gap: 12px;

  ${theme.breakpoints.down('sm')} {
    gap: 16px;
    & > button {
      flex: 1;
      justify-content: center;
    }
  }
`;

export const ErrorRow = styled(Box)`
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  color: ${customText.primary};
  & svg {
    color: ${palette.error.main};
    font-size: 20px;
  }
`;

export const SummaryLabel = styled(Typography)`
  font-size: 18px;
  font-weight: 600;
  color: ${customText.primary};
  white-space: nowrap;
`;
```

**Key implementation notes:**

- `position: fixed` (not `sticky`) — must always be visible at the viewport bottom regardless of scroll position
- Remove `$applyNegativeMargin` — layout padding is owned by the page layout system (T0a)
- Add `padding-bottom: ~88px` to `document.body` via `useEffect` when mounted, remove on unmount — prevents content hiding behind the footer
- `leftContent` is a `ReactNode`, not just a string, to support the delta display pattern (total + delta span)
- `errorMessage` replaces `errorMessages: string[]` + `ErrorTooltip` — single inline string, no tooltip
- `isDisabledRightButton` prop removed — per always-enabled CTA rule (ticket: `ticket-always-enabled-cta.md`)

---

## Templates

### Sidebar Navigation (Operator)

```html
<div class="sidebar" id="sidebar" onclick="handleSidebarClick(event)">
  <div class="sidebar-logo">
    <div class="sidebar-logo-wordmark">Mo<span>lo</span></div>
  </div>
  <nav class="sidebar-nav">
    <div class="nav-item active">
      <div class="nav-item-left">
        <span class="nav-icon"><!-- SVG --></span>
        <span>Queue</span>
      </div>
    </div>
  </nav>
</div>
<div
  class="sidebar-backdrop"
  id="sidebar-backdrop"
  onclick="closeTabletNav()"
></div>
```

```css
.sidebar {
  width: 290px;
  background: var(--primary);
  position: fixed;
  top: 0;
  left: 0;
  height: 100vh;
  z-index: 100;
  display: flex;
  flex-direction: column;
  padding: 32px 24px;
  overflow: hidden;
  transition:
    width 0.25s ease,
    padding 0.25s ease;
}
/* Tablet: collapsed rail */
@media (max-width: 1024px) {
  .sidebar {
    width: 66px;
    padding: 32px 12px;
    cursor: pointer;
  }
}
/* Mobile: hidden */
@media (max-width: 640px) {
  .sidebar {
    display: none;
  }
}
/* Tablet overlay when open */
.sidebar-backdrop {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.3);
  z-index: 250;
}
.sidebar-backdrop.open {
  display: block;
}
.sidebar.tablet-open {
  width: 290px !important;
  padding: 32px 24px !important;
  z-index: 300;
}
```

---

### Rentals Navigation Bar

> **Note:** This is the navigation bar for the **Rentals product** (booking grid, unit management). It is distinct from the Sidebar Navigation used in the Molo operator app. Do not use the sidebar pattern for Rentals pages — use this top-bar pattern instead.

The Rentals nav is a single horizontal top bar: logo/brand on the left, nav links in the center, user account on the right (desktop/tablet). On mobile, links and user are hidden and replaced with a hamburger button.

```html
<nav class="global-nav">
  <div class="nav-brand">
    <svg><!-- logo icon --></svg>
    Rentals
  </div>
  <div class="nav-links">
    <a class="nav-link" href="#">
      <svg><!-- icon --></svg> Bookings
    </a>
    <a class="nav-link" href="#">Units</a>
    <!-- more links -->
  </div>
  <button class="nav-user">
    <svg><!-- user icon --></svg> Sarah Hall
  </button>
  <!-- Mobile only -->
  <button class="nav-hamburger">
    <svg><!-- hamburger icon --></svg>
  </button>
</nav>
```

```css
.global-nav {
  height: 50px;
  flex-shrink: 0;
  background: white;
  border-bottom: 1px solid var(--divider);
  display: flex;
  align-items: center;
  padding: 0 24px;
  gap: 0;
}
.nav-brand {
  font-size: 15px;
  font-weight: 700;
  color: var(--black);
  display: flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  margin-right: auto;
}
.nav-links {
  display: flex;
  align-items: center;
  gap: 4px;
}
.nav-link {
  height: 50px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 500;
  color: var(--black);
  background: none;
  border: none;
  cursor: pointer;
  white-space: nowrap;
  text-decoration: none;
}
.nav-link:hover {
  background: var(--light-gray);
}
.nav-user {
  height: 50px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 500;
  color: var(--black);
  background: none;
  border: none;
  cursor: pointer;
  margin-left: 8px;
  border-left: 1px solid var(--divider);
}
.nav-user:hover {
  background: var(--light-gray);
}
/* Mobile: show hamburger, hide links + user */
.nav-hamburger {
  display: none;
  width: 40px;
  height: 40px;
  border: 1px solid var(--divider);
  border-radius: 8px;
  background: none;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--black);
  flex-shrink: 0;
}
@media (max-width: 640px) {
  .global-nav {
    padding: 0 16px;
  }
  .nav-links,
  .nav-user {
    display: none;
  }
  .nav-hamburger {
    display: flex;
  }
}
```

**Rules:**

- Desktop/tablet (`≥641px`): full links + user account visible
- Mobile (`≤640px`): hamburger only — links and user are hidden

---

### Mobile Page Header

Used at the top of focused mobile flows (e.g. Create Booking, sub-screens). Sits below the sticky Stellar nav. Back arrow left, page title centered, optional right icon slot for visual balance.

```html
<!-- Without right icon -->
<header class="mob-page-header">
  <button class="mob-page-header-back" onclick="goBack()" aria-label="Back">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path
        d="M15 18l-6-6 6-6"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  </button>
  <span class="mob-page-header-title">New Booking</span>
  <div class="mob-page-header-right"><!-- empty = invisible --></div>
</header>

<!-- With kebab menu -->
<header class="mob-page-header">
  <button class="mob-page-header-back" onclick="goBack()" aria-label="Back">
    ...
  </button>
  <span class="mob-page-header-title">New Booking</span>
  <div class="mob-page-header-right">
    <button
      class="kebab-btn"
      onclick="toggleMenu(this)"
      aria-label="More options"
    >
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="4" r="1.5" fill="#232323" />
        <circle cx="10" cy="10" r="1.5" fill="#232323" />
        <circle cx="10" cy="16" r="1.5" fill="#232323" />
      </svg>
    </button>
  </div>
</header>
```

```css
.mob-page-header {
  display: none;
  background: var(--white);
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  padding: 20px 16px;
}
.mob-page-header-back {
  width: 24px;
  height: 24px;
  background: none;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--black);
  flex-shrink: 0;
  padding: 0;
}
.mob-page-header-title {
  font-size: 24px;
  font-weight: 600;
  line-height: 30px;
  color: var(--black);
  text-align: center;
  flex: 1;
}
.mob-page-header-right {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.mob-page-header-right:empty {
  visibility: hidden;
}
@media (max-width: 640px) {
  .mob-page-header {
    display: flex;
  }
}
```

**Rules:**

- Hidden on desktop/tablet — mobile only (`≤640px`)
- The right slot is always 24×24 even when empty, so the title stays centered
- Title: `24px / 600`
- Use `visibility: hidden` on the empty right slot (not `display: none`) to preserve centering

---

### Web Page Header

The full-width page header used on Stellar/Rentals desktop record and list pages. Contains up to five elements stacked vertically, each optional except the title row:

1. **Back navigation** — either `<a class="back-to-btn">` (single parent level) or `<nav class="breadcrumbs">` (two or more levels) — never both at once
2. **Title row** — page title (`<h1 class="web-title">`) + optional kebab menu + right-side action buttons
3. **Subheader** — a single line of secondary text below the title (e.g. status, ID, or contextual label)
4. **Tab bar** — `<div class="web-tabs">` — switches between content panels
5. **Divider** — provided automatically by `border-bottom` on `.web-tabs`; omit the tab bar if no tabs needed

Figma source: `gtmvsIduMAUns9M1iSJ20a` node `2:37633`

#### Full example (all elements on)

```html
<!-- WEB PAGE HEADER
     Toggle elements by adding/removing them:
     - Back link:    remove <a class="back-to-btn"> to hide
     - Subheader:    remove <p class="web-subheader"> to hide
     - Kebab:        remove <div class="web-title-kebab"> to hide
     - Action btns:  remove <div class="web-title-actions"> to hide
     - Tab bar:      remove <div class="web-tabs"> to hide
-->
<div class="web-page-header">
  <div class="web-page-header-inner">
    <!-- Back link (optional) -->
    <a class="back-to-btn" href="#">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M11.67 3.87L9.9 2.1 0 12l9.9 9.9 1.77-1.77L3.54 12z" />
      </svg>
      Back to Booking List
    </a>

    <!-- Title row -->
    <div class="web-title-row">
      <div style="display:flex;align-items:center;gap:4px;">
        <h1 class="web-title">Page Title</h1>

        <!-- Kebab menu (optional) -->
        <div style="position:relative;">
          <button class="kebab-btn" onclick="toggleMenu(this)">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <circle cx="10" cy="4" r="1.5" fill="#232323" />
              <circle cx="10" cy="10" r="1.5" fill="#232323" />
              <circle cx="10" cy="16" r="1.5" fill="#232323" />
            </svg>
          </button>
        </div>
      </div>

      <!-- Action buttons (optional) -->
      <div class="web-title-actions">
        <button class="btn btn-secondary" onclick="">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M14.06 9.02L14.98 9.94L5.92 19H5V18.08L14.06 9.02ZM17.66 3C17.41 3 17.15 3.1 16.96 3.29L15.13 5.12L18.88 8.87L20.71 7.04C21.1 6.65 21.1 6.02 20.71 5.63L18.37 3.29C18.17 3.09 17.92 3 17.66 3ZM14.06 6.19L3.29289 16.9571C3.10536 17.1446 3 17.399 3 17.6642V20C3 20.5523 3.44772 21 4 21H6.33579C6.601 21 6.85536 20.8946 7.04289 20.7071L17.81 9.94L14.06 6.19Z"
              fill="currentColor"
            />
          </svg>
          Secondary Action
        </button>
        <button class="btn btn-primary" onclick="">Primary Action</button>
      </div>
    </div>

    <!-- Subheader (optional) -->
    <p class="web-subheader">Secondary line of text — status, ID, or context</p>

    <!-- Tab bar (optional) -->
    <div class="web-tabs">
      <button class="web-tab active" onclick="switchTab('tab-a', this)">
        Tab One
      </button>
      <button class="web-tab" onclick="switchTab('tab-b', this)">
        Tab Two
      </button>
      <button class="web-tab" onclick="switchTab('tab-c', this)">
        Tab Three
      </button>
    </div>
  </div>
</div>
```

```css
/* Full-width container — background matches page */
.web-page-header {
  background: var(--white);
}

/* Centered inner wrapper — horizontal padding matches page content below */
.web-page-header-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px 24px 0; /* tablet */
}
@media (min-width: 1025px) {
  .web-page-header-inner {
    padding: 24px 40px 0;
  } /* desktop */
}

/* Back link */
.back-to-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 600;
  color: var(--primary);
  text-decoration: none;
  margin-bottom: 12px;
}
.back-to-btn:hover {
  text-decoration: underline;
}
.back-to-btn svg {
  flex-shrink: 0;
}

/* Title row: title + optional kebab left, action buttons right */
.web-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 8px;
}
.web-title {
  font-size: 28px;
  font-weight: 600;
  color: var(--black);
  line-height: 1.2;
}
/* Subheader sits on its own line between the title row and tab bar */
.web-subheader {
  font-size: 14px;
  font-weight: 400;
  color: var(--dark-gray);
  margin-bottom: 16px;
}
.web-title-actions {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-shrink: 0;
}

/* Tab bar — border-bottom acts as the divider */
.web-tabs {
  display: flex;
  gap: 24px;
  border-bottom: 1px solid var(--divider);
}
.web-tab {
  padding: 8px 0 12px;
  font-family: 'Maven Pro', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: var(--dark-gray);
  background: none;
  border: none;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.15s;
}
.web-tab.active {
  color: var(--primary);
  border-bottom: 3px solid var(--primary);
  padding-bottom: 9px;
}
.web-tab:hover:not(.active) {
  color: var(--black);
}
```

**Rules:**

- `.web-page-header-inner` padding must match the page content wrapper below it so all elements align on the same column grid (`24px` tablet, `40px` desktop)
- Back link `margin-bottom: 12px` provides breathing room above the title row
- Title row `margin-bottom: 16px` separates it from the tab bar (or from page content if no tabs)
- Subheader is a direct child of `.web-page-header-inner`, sitting between `.web-title-row` and `.web-tabs` — this keeps the title row vertically centered with the action buttons regardless of whether a subheader is present
- `margin-bottom: 8px` on `.web-title-row` + `margin-bottom: 16px` on `.web-subheader` maintains consistent spacing to the tab bar whether or not the subheader is shown
- The kebab sits inline with the title via a wrapping flex div with `gap: 4px` — it does not affect the vertical centering of the title row
- `.web-title-actions` is right-aligned via `justify-content: space-between` on `.web-title-row`
- When action buttons must be conditionally hidden (e.g. an Edit button that doesn't apply on a particular tab), use `visibility: hidden` rather than `display: none` — this keeps the title row at a consistent height and prevents the header from jumping
- Tab bar `border-bottom` is on `.web-tabs`, not individual tabs — this is the only divider line needed
- `padding-bottom: 9px` on active tab compensates for the `3px` border so all tabs stay the same total height
- No bottom padding on `.web-page-header-inner` — the tab bar's border flush-aligns with the page content below

---

## Utilities

### Responsive Breakpoints

| Breakpoint | Width      | Behavior                                            |
| ---------- | ---------- | --------------------------------------------------- |
| Desktop    | > 1024px   | Full sidebar, data tables                           |
| Tablet     | 641–1024px | Collapsed sidebar rail (click to expand as overlay) |
| Mobile     | ≤ 640px    | No sidebar, card/list views, bottom sheet modals    |

**Standard mobile overrides:**

```css
@media (max-width: 640px) {
  /* Typography */
  h1 {
    font-size: 24px;
  }

  /* Layout */
  .page {
    padding: 16px;
  }

  /* Hide desktop table, show mobile list */
  .desktop-table {
    display: none !important;
  }
  .mobile-list {
    display: block !important;
  }

  /* Single column grids */
  .two-col-grid {
    grid-template-columns: 1fr;
  }

  /* iOS input zoom prevention */
  input,
  select,
  textarea {
    font-size: 16px !important;
  }

  /* Floating action button scroll-hide */
  .fab.scroll-hidden {
    transform: translateY(100%);
  }
}
```

---

### Scroll-Hide Floating Button (Mobile)

The add/action button hides on scroll down and reappears on scroll up.

```css
.fab {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  transition: transform 0.25s ease;
  z-index: 100;
}
.fab.scroll-hidden {
  transform: translateX(-50%) translateY(calc(100% + 24px));
}
```

```javascript
let _lastScrollY = 0;
window.addEventListener(
  'scroll',
  function () {
    const fab = document.getElementById('my-fab');
    if (!fab) return;
    const y = window.scrollY;
    if (y > _lastScrollY && y > 60) {
      fab.classList.add('scroll-hidden');
    } else {
      fab.classList.remove('scroll-hidden');
    }
    _lastScrollY = y;
  },
  { passive: true },
);
```

---

### Animation Patterns

```css
/* Slide up (bottom sheet / drawer) */
@keyframes slideUp {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

/* Fade in backdrop */
@keyframes fadeInBackdrop {
  from {
    background: transparent;
  }
  to {
    background: rgba(0, 0, 0, 0.5);
  }
}

/* Toast fade in */
@keyframes fadein {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
```

**Easing:**

- Slide-up sheets: `cubic-bezier(0.32, 0.72, 0, 1)` — matches iOS native sheet feel
- General transitions: `0.15s ease` for hover states, `0.25s ease` for panels

---

### General Rules

1. Labels always sit above inputs — never floating or inline
2. Error messages always appear below the field
3. Destructive actions always require a confirmation step
4. Minimum tap target: 44px height/width on mobile
5. Never hardcode hex values — always use CSS custom properties
6. Overflow menus inside scrollable containers must use `position: fixed` appended to `document.body`
7. Modals/sheets must lock body scroll on iOS (see scroll lock pattern above)
8. On mobile, stack confirmation modal buttons vertically with destructive action on the bottom

### Meta Bar (Prototype State Switcher)

Used at the top of prototypes to switch between states for demo purposes.

```html
<div class="meta-bar">
  <span class="meta-label">State:</span>
  <button class="meta-btn active" onclick="showState('empty', this)">
    Empty
  </button>
  <button class="meta-btn" onclick="showState('filled', this)">Filled</button>
</div>
```

```css
.meta-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 9000;
  background: #0f1f28;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  height: 48px;
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  flex-wrap: nowrap;
}
.meta-bar::-webkit-scrollbar {
  display: none;
}
.meta-label {
  color: rgba(255, 255, 255, 0.5);
  font-size: 12px;
  font-weight: 600;
  margin-right: 4px;
  white-space: nowrap;
}
.meta-btn {
  padding: 5px 16px;
  border-radius: 20px;
  border: 1.5px solid rgba(255, 255, 255, 0.2);
  background: transparent;
  color: rgba(255, 255, 255, 0.6);
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s;
}
.meta-btn.active {
  background: var(--primary);
  border-color: var(--primary);
  color: white;
}
```

**Rule:** Modals and overlays must have `z-index` higher than `9000` to cover the meta bar.

---
