# `packages/ui` Component Library — Design

Status: Draft v1
Source docs: [`FRONTEND_TECHNICAL_DESIGN.md`](../../TDD/FRONTEND_TECHNICAL_DESIGN.md) §3 (Pure Component Taxonomy), [`marine-design-system.md`](../../../design-system/marine-design-system.md) (visual tokens + specs), reference implementation at `../../Marines/mono/packages/react-components/src` (proven prop contracts, out-of-repo).

## 1. Purpose & Scope

`packages/ui` currently has 6 components (`Button`, `AppShell`, `TextField`, `ConfirmDialog`, `StatusBadge`, `DataTable`) and 4 pure hooks (`useDisclosure`, `usePagination`, `useSortableColumns`, `useFormValidationState`). This document expands that into a comprehensive shared component library covering the Atoms → Molecules → Organisms tiers of the Marine Design System, grounded in the reference implementation's actual prop contracts rather than designed from scratch.

**Explicitly out of scope for this pass** (per decisions made during brainstorming):
- **Templates tier** (`SidebarNavigation`, `WebPageHeader`/`MobilePageHeader`, `RentalsNavigationBar`) — not needed right now.
- **Utilities tier** (scroll-hide behavior, animation tokens, Meta Bar) — not needed right now; Meta Bar is a design-system prototyping tool, never shippable.
- **Marina/billing-domain-specific components** — no equivalent in this project's domain model. Full exclusion list in §5.
- **`BookingDatePicker`** and the four payment/billing organisms (`PaymentCardForm`, `InvoiceSummaryCard`, `PricingRail`, `PaymentMethodSummary`) — no current consumer; `docs/BILLING_FDD.md` is a separate, unsequenced sub-project.

All components remain **pure** per this project's strict definition (`FRONTEND_TECHNICAL_DESIGN.md` §3): props in, JSX out — no context reads, no data fetching, no direct `packages/api-client` calls, no side effects beyond a callback prop.

## 2. File-Set & Export Convention (unchanged, restated)

```
ComponentName/
  ComponentName.tsx
  ComponentName.styles.ts
  ComponentName.test.tsx
  ComponentName.stories.tsx
  index.ts
```

```typescript
export { ComponentName } from './ComponentName';
export type { ComponentNameProps } from './ComponentName';
```

Hooks: same shape minus `.styles.ts`.

## 3. Atoms Tier

Self-contained primitives, each wrapping one MUI component with Marine Design System tokens (`packages/ui/src/theme`) applied.

| Component | Design-system source | Reference impl | Status |
|---|---|---|---|
| `Button` | Atoms/Button | `Button/` | ✅ exists |
| `TextField` | Atoms/Input | `Input/`, `InputComponent/` | ✅ exists (covers base Input) |
| `Checkbox` | Atoms/Checkbox | `Checkbox/`, `SingleCheck/` | New |
| `RadioButton` / `RadioCard` | Atoms/Radio Button, Radio Card | `RadioButton/`, `RadioCard/` | New |
| `Switch` | Atoms/Switch | `Switch/`, `Toggle/` | New |
| `Chip` | Atoms/Chip (status/pill/financial variants) | `Chip/`, `Tag/` | New — supersedes `StatusBadge` (becomes `variant="status"` preset) |
| `Tooltip` | Atoms/Tooltip | `Tooltip/`, `ErrorTooltip/` | New |
| `Toast` | Atoms/Toast Notification | (no direct match — build from `marine-design-system.md` §Toast Notification spec) | New |
| `Label` | Atoms/Input → ExternalLabel | `Label/`, `ExternalLabel/` | New |
| `Link` | Not in design doc; generic atom for Marine-token underline/color | `Link/` | New |
| `Loader` | Implicit (Button loading state, Table toolbar) | `Loader/`, `CircularLoadingProgress/` | New |
| `Box` | Thin themed re-export of MUI `Box` | `Box/` | New |
| `Divider` | Not explicitly called out but used throughout organisms | `Divider/` | New — small addition, needed by `Card`/`ContentCard` |
| `IconButton` | Implicit (kebab menus, drawer close) | `IconButton/` | New |
| `ColorPicker` | No visual spec in design doc | `ColorPicker/` | New — **flagged**: build against reference impl directly since no Marine spec exists; revisit tokens later if design system adds one |

## 4. Molecules Tier

Compositions of atoms — still pure, multi-part.

| Component | Design-system source | Reference impl | Status |
|---|---|---|---|
| `InputWithLabel` | Atoms/Input usage pattern | `InputWithLabel/` | New |
| `InputGroup` | Implicit (Quantity Stepper layout) | `InputGroup/` | New |
| `InputPassword` | Input variant w/ visibility toggle | `InputPassword/` | New |
| `InputHelper` | Atoms/Input → InputHelper | `InputHelper/` | New |
| `InputInsertionModal` | No dedicated design-doc section | `InputInsertionModal/` | New — kept as reference impl names it, rather than forcing a composition |
| `PhoneInput` | Molecules/Phone Input | `PhoneInput/` | New |
| `SearchInput` (+ autocomplete) | Molecules/Search Input with Icon, Autocomplete Search | `AutoCompleteSearch/` | New |
| `Dropdown` / `DropdownMulti` / `DropdownWithLabel` | Molecules/Dropdown | `Dropdown/`, `DropdownMulti/`, `DropdownWithLabel/`, `NestedDropdown/` | New |
| `SelectItem` | Molecules/Dropdown (item-level) | `SelectItem/` | New |
| `SelectOptionsModal` / `OptionSelectorModal` | Molecules/Filter Dropdown Panel, Option Selector Drawer | `SelectOptionsModal/`, `OptionSelectorModal/`, `OptionsSelector/` | New |
| `Accordion` | Molecules/Filter Drawer — Accordion Section (generalized) | `Accordion/`, `AccordionForm/` | New |
| `Breadcrumbs` | Molecules/Breadcrumbs | `Breadcrumbs/` | New |
| `Menu` | Molecules/Menu | (composition of MUI Menu + `IconButton`) | New |
| `Tabs` | Molecules/Tabs | `Tabs/` | New |
| `QuantityStepper` | Molecules/Quantity Stepper | `QuantityCounter/` | New |
| `TimePicker` | Molecules/Time Picker | `TimePicker/`, `TimeChipGrid/`, `TimeRangeSlider/` | New |
| `DatePickerInput` | Molecules/Date Picker Input | `DatePickerInput/`, `DatePickerWithActions/`, `CustomStaticDatePicker/`, `CustomPickersDay/`, `DateRangeInputs/`, `DateRangePickerWithActions/` | New — absorbs the previously-planned standalone `DateField` as a thin preset |
| `DateChipStrip` | Molecules/Date Chip Strip | `DateChipStrip/` | New |
| `ToggleButtonGroup` | Molecules/Toggle Button Group | (compose from `Toggle/`) | New |
| `ProgressStepper` / `StatusStepper` | Molecules/Stepper | `ProgressStepper/`, `StepIconComponent/` | New |
| `Filters` | Molecules/Filter | `Filters/` | New |
| `TagSelector` / `TagEditor` | Composition of `Chip` + `AutoCompleteSearch` | `TagSelector/`, `TagEditor/` | New |
| `Row` | Molecules/Entity Summary Row | `Row/`, `ItemBox/`, `BlockItem/` | New |
| `SliderRange` | Not in design doc explicitly; supports Filter range use case | `SliderRange/` | New |

## 5. Organisms Tier

Larger, multi-section compositions — still pure per this project's definition.

| Component | Design-system source | Reference impl | Status |
|---|---|---|---|
| `Card` (shaded header) | Organisms/Card (Shaded Header) | `Card/` | New |
| `ContentCard` (flat/inline, kebab menu, collapsible variants via props) | Organisms/Content Card variants | `Collapse/`, `CardList/`, `CardForm/` | New |
| `ExpandableCard` | Organisms/Expandable Card | (compose `Card` + `Collapse`) | New |
| `CardGrid` | Organisms/Card Grid | (layout wrapper) | New |
| `DataTable` (+ mobile view, multiselect, toolbar) | Organisms/DataTable, DataTable — Mobile View, Table Page Toolbar | `DataTable/`, `DoubleDataTable/`, `DoubleTable/`, `VirtualizedDataTable/`, `Table/`, `GridSkeleton/` | 🔶 **exists but needs extension** — add multiselect variant, mobile responsive view, paired toolbar |
| `EmptyState` (+ icon variant, two-phase filtered/never-had-data) | Organisms/Empty State | `EmptyState/`, `NoItems/`, `NotFound/` | New |
| `SearchNotFound` | Preset of `EmptyState` | `SearchNotFound/`, `NoFilesFound/` | Composition, not a new component |
| `FileUpload` | Organisms/File Upload | `FileUpload/`, `FileUploadModal/`, `DragAndDrop/` | New |
| `InlineBanner` | Organisms/Inline Banner | `InfoBox/`, `Warning/` | New |
| `ChangeHistoryEntry` | Organisms/Change History Entry | `ChangeHistoryEntry/` | New |
| `ConfirmationModal` | Organisms/Confirmation Modal | `ConfirmModal/` | 🔶 **exists as `ConfirmDialog`** — keep existing name, treat as equivalent, no forced rename |
| `ContentModal` / `FormModal` / `GenericModal` / `ActionModal` / `ModifyModal` | Organisms/Content Modal | `ContentModal` (via `FormModal/`, `GenericModal/`, `ActionModal/`, `ModifyModal/`) | New — one base `Modal` + named presets |
| `BottomSheet` (mobile) | Organisms/Bottom Sheet | `DrawerOrModal/`, `DrawerOrPopper/` | New |
| `FilterDrawer` (+ Accordion Section) | Organisms/Filter Drawer | `DrawerOptionList/`, `DrawerOptionListWithIcon/`, `QuickFiltersBaseModal/` | New |
| `QuickFilterToolbar` | Organisms/Quick Filter Toolbar | (compose `Filters` + toolbar layout) | New |
| `SideDrawer` | Organisms/Side Drawer | `SideMenu/` | New |
| `OptionSelectorDrawer` | Organisms/Option Selector Drawer | `OptionsSelectListWithButtons/` | New |
| `StickyFooter` (+ variants) | Organisms/StickyFooter | `StickyFooter/`, `FooterButtons/`, `ButtonsWrapper/` | New |
| `Footer` | Not a distinct design-doc organism but present in reference impl | `Footer/` | New |
| `InfoPage` | Generic full-page info/error state | `InfoPage/` | New |
| `PendingChanges` | Not in design doc; generic unsaved-changes indicator | `PendingChanges/` | New |
| `AddItem` | Generic "add new row" affordance used across list organisms | `AddItem/` | New |
| `ViewField` / `ReadOnlyComponent` / `ToggableInput` | Read-only/editable-toggle field display pattern | `ViewField/`, `ReadOnlyComponent/`, `ToggableInput/` | New |
| `TruncatedText` / `Text` / `CommonTitle` | Text primitives with overflow/truncation handling | `TruncatedText/`, `Text/`, `CommonTitle/` | New |
| `WhiteBoxWrapper` / `FormBox` | Generic layout wrappers | `WhiteBoxWrapper/`, `FormBox/` | New |
| `InfiniteScroll` | List-loading pattern | `InfiniteScroll/` (component wrapper around the hook of the same purpose) | New |
| `InitialsInput` | Avatar-style initials display | `InitialsInput/` | New |
| `AddonCheckList` | Checklist pattern (generic, not marina-specific) | `AddonCheckList/` | New |

## 6. Excluded Components (marina/billing-domain-specific)

No equivalent in this project's domain model (`Company → Restaurant → Staff/Shift/TimeLog/Device`); excluded rather than built speculatively:

`VesselStrip`, `SurchargeBlock`, `StripeInput`, `StripeAddCard`, `StripeAddBankAccount`, `LocationLabel`, `InvoiceLineItems`, `InvoiceSummaryBlock`, `PaymentMethodSummary`, `PaymentMethodSummaryBlock`, `PriceModal`, `SignableForm`, `SignableFormContainer`, `SignModal`, `CreateAccount`, `UserLogin`, `LoginForm`, `NewPasswordForm`, `SendLinkForm`, `DataImportWizard`, `WeeklyScheduleEditor`, `TaskCard`, `ContactList`, `NewCoastModal`, `PdfViewer`, `MergeTagInput`, `RichTextEditor`, `MiniNotes`, `NoteBlock`, `ActiveRequestCard`, `NavbarHeader` (marina-specific; this project's `AppShell`/`TopBar` already covers the equivalent need), `HeaderModalActions` (couples to marina modal flows).

## 7. Pure Hooks

Additions to the 4 existing hooks (`useDisclosure`, `usePagination`, `useSortableColumns`, `useFormValidationState`), consolidating reference-repo hooks with the hook taxonomy already planned in `FRONTEND_TECHNICAL_DESIGN.md` §4.1:

| Hook | Purpose | Reference impl / plan source |
|---|---|---|
| `useBreakpoint` | Already planned; consolidates `useIsDesktop`/`useIsMobile`/`useIsTablet` into one hook returning `'mobile' \| 'tablet' \| 'desktop'` | `useIsDesktop.tsx`, `useIsMobile.tsx`, `useIsTablet.ts` |
| `useDebouncedValue` | Already planned | `useDebounce.ts` |
| `useCountdown` | Already planned | — |
| `useToast` | Already planned; backs `Toast`/`ToastHost` | — |
| `useMuiDrawer` | Backs `SideDrawer`/`FilterDrawer`/`BottomSheet` open/close + responsive variant switching | `useMuiDrawer.tsx` |
| `useSteps` | Backs `ProgressStepper`/`StatusStepper` | `useSteps.tsx` |
| `useAccordionForm` | Backs `AccordionForm` | `useAccordionForm.tsx` |
| `useInputError` / `useValidateField` | Pairs with `useFormValidationState` for field-level error state | `useInputError.ts`, `useValidateField.tsx` |
| `useFilterLogic` / `useHandleSearchFilters` / `useHandleSelectFilters` | Backs `Filters`/`FilterDrawer` state management | `useFilterLogic.ts`, `useHandleSearchFilters.ts`, `useHandleSelectFilters.ts` |
| `useSingleDatePicker` | Backs `DatePickerInput` | `useSingleDatePicker.tsx` |
| `useSliderFilter` / `useTimeRangeFilter` | Backs `SliderRange`/`TimeRangeSlider` | `useSliderFilter.tsx`, `useTimeRangeFilter.tsx` |
| `useInfiniteScroll` | Backs `InfiniteScroll` | `useInfiniteScroll.ts` |

**Not carried over** (marina/domain-specific, or app-layer concerns that don't belong in a pure-hook package): `useNavigationBlocker`, `useWarnOnBackNavigation`, `useCapsLockStatus`, `useGenerateFormHTML`, `useGetViewData`, `useMockPagination`, `useViews`, `useIntlFormat`, `usePathError`, `useCalculateDaysDifference`, stripe hooks.

## 8. Naming Decisions (deviations from reference repo)

- `ConfirmModal` (reference) stays `ConfirmDialog` (existing name in this repo) — no forced rename.
- `StatusBadge` (existing) is retired as a standalone component in favor of `Chip` with `variant="status"`.
- `DateField` (previously planned in an earlier design pass) is retired in favor of `DatePickerInput` with a thin preset.
- `Toggle` (reference) is exposed as `Switch` to match the design-system doc's Atom naming; no separate `Toggle` export.
- Modal family (`FormModal`, `GenericModal`, `ActionModal`, `ModifyModal`) collapses to one `Modal`/`ContentModal` base component with variant props, not four separate exports — avoids four components with overlapping visual specs (same principle applied to `Chip`/`DateField` above).

## 9. Build Order (for the implementation plan)

Not all ~95 components need to land in one plan. Suggested sequencing for `writing-plans`, favoring components that unblock the widest set of others:

1. **Foundation atoms** — `Box`, `Divider`, `Label`, `Link`, `Loader`, `IconButton`, `Tooltip` (no dependencies, everything else composes from these)
2. **Form atoms** — `Checkbox`, `RadioButton`/`RadioCard`, `Switch`, `Chip` (absorbs `StatusBadge`)
3. **Form molecules** — `InputWithLabel`, `InputGroup`, `InputPassword`, `InputHelper`, `PhoneInput`, `SearchInput`, `Dropdown` family, `DatePickerInput` family, `TimePicker`
4. **Feedback & structure** — `Toast`/`ToastHost`, `EmptyState` (+ `SearchNotFound` preset), `InlineBanner`, `Accordion`
5. **Navigation & selection molecules** — `Breadcrumbs`, `Menu`, `Tabs`, `ToggleButtonGroup`, `Filters`, `TagSelector`/`TagEditor`
6. **Card organisms** — `Card`, `ContentCard`, `ExpandableCard`, `CardGrid`
7. **Modal/drawer organisms** — `Modal`/`ContentModal` base + presets, `BottomSheet`, `SideDrawer`, `FilterDrawer`, `OptionSelectorDrawer`
8. **DataTable extension** — multiselect variant, mobile view, `TablePageToolbar`
9. **Remaining organisms** — `FileUpload`, `ChangeHistoryEntry`, `StickyFooter`, `Footer`, `InfoPage`, `ViewField`/`ReadOnlyComponent`/`ToggableInput`, text primitives, `AddItem`, `InfiniteScroll`, `InitialsInput`, `AddonCheckList`, `PendingChanges`, `WhiteBoxWrapper`/`FormBox`, `QuantityStepper`, `ProgressStepper`/`StatusStepper`, `Row`, `SliderRange`, `DateChipStrip`, `ColorPicker`

Each numbered group is a reasonable single implementation-plan unit — small enough to review, large enough to be coherent.
