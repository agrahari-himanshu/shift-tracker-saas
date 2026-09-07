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
- **Drawer/mobile-sheet organisms, file upload, and other ungrounded generic organisms** — checked against `FEATURE_DESIGN.md`/`TECHNICAL_DESIGN.md`/`FRONTEND_TECHNICAL_DESIGN.md` and removed where no requirement exists; see the exclusion note in §5.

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
| `Checkbox` | Atoms/Checkbox | `Checkbox/`, `SingleCheck/` | New — backs `DataTable`'s multiselect variant (bulk device revoke, bulk staff actions) |
| `Switch` | Atoms/Switch | `Switch/`, `Toggle/` | New — backs `CompanyFeatureFlag.enabled` toggle (FDD §5, `web-platform`-only) |
| `Chip` | Atoms/Chip (status/pill/financial variants) | `Chip/`, `Tag/` | New — supersedes `StatusBadge` (becomes `variant="status"` preset); backs `Company.status`, `Shift.source`/`ShiftSourceBadge`, feature-flag enabled/disabled display |
| `Tooltip` | Atoms/Tooltip | `Tooltip/`, `ErrorTooltip/` | New — backs `TimeLogRow`'s tooltip over `adjustmentPolicySnapshot` (FRONTEND_TECHNICAL_DESIGN §3.2) |
| `Toast` | Atoms/Toast Notification | (no direct match — build from `marine-design-system.md` §Toast Notification spec) | New — backs the already-planned `useToast`/`ToastHost` (§4.1) |
| `Label` | Atoms/Input → ExternalLabel | `Label/`, `ExternalLabel/` | New — foundational for every labeled field |
| `Link` | Not in design doc; generic atom for Marine-token underline/color | `Link/` | New |
| `Loader` | Implicit (Button loading state, async list/table states) | `Loader/`, `CircularLoadingProgress/` | New |
| `Box` | Thin themed re-export of MUI `Box` | `Box/` | New |
| `Divider` | Not explicitly called out but used throughout organisms | `Divider/` | New — needed by `Card`/`ContentCard` |
| `IconButton` | Implicit — required to build `ContentCard`'s kebab-menu variant (Organisms/Content Card, kept in §5) and `Menu`'s trigger | `IconButton/` | New |

**Removed after checking against FDD/TDD** — no requirement anywhere in either doc: `RadioButton`/`RadioCard` (every enum-style choice cited in the docs — `PayrollAdjustmentPolicy.scope`, `roundingDirection` — is described as a "scope toggle," pointing at `ToggleButtonGroup`, not radio inputs), `ColorPicker` (no theming/color-customization feature exists anywhere in the FDD, and no Marine visual spec exists for it either — removing rather than building against an ungrounded reference).

## 4. Molecules Tier

Compositions of atoms — still pure, multi-part.

| Component | Design-system source | Reference impl | Status |
|---|---|---|---|
| `InputWithLabel` | Atoms/Input usage pattern | `InputWithLabel/` | New — generic labeled-field wrapper for non-text inputs (`Dropdown`, `Checkbox` groups) |
| `InputPassword` | Input variant w/ visibility toggle | `InputPassword/` | New — backs signup/login/reset-password forms (FDD §7.1) |
| `InputHelper` | Atoms/Input → InputHelper | `InputHelper/` | New — foundational, backs every field's helper/error text |
| `SearchInput` | Molecules/Search Input with Icon | `AutoCompleteSearch/` (basic icon-search only; see removal note) | New — backs `useDebouncedValue`'s stated purpose (FRONTEND_TECHNICAL_DESIGN §4.1: "Search inputs") |
| `Dropdown` / `DropdownWithLabel` | Molecules/Dropdown | `Dropdown/`, `DropdownWithLabel/` | New — backs role selection (invites), restaurant/company selection, `RoundingDirection` selection |
| `SelectItem` | Molecules/Dropdown (item-level) | `SelectItem/` | New |
| `Menu` | Molecules/Menu | (composition of MUI Menu + `IconButton`) | New — backs `ContentCard`'s kebab-menu variant, `DeviceCard`/`TeamMemberRow` revoke actions |
| `DatePickerInput` | Molecules/Date Picker Input | `DatePickerInput/`, `DatePickerWithActions/`, `CustomStaticDatePicker/`, `CustomPickersDay/`, `DateRangeInputs/`, `DateRangePickerWithActions/` | New — backs `ReportDateRangePicker` (FRONTEND_TECHNICAL_DESIGN §11, explicit); absorbs the previously-planned standalone `DateField` as a thin preset |
| `TimePicker` | Molecules/Time Picker | `TimePicker/` | New — backs manual `Shift.startTime`/`endTime` entry (`useShiftManagement`'s "Manual shift CRUD") |
| `ToggleButtonGroup` | Molecules/Toggle Button Group | (compose from `Toggle/`) | New — backs `PayrollPolicyForm`'s explicit "company/restaurant scope toggle" (FRONTEND_TECHNICAL_DESIGN §3.2) |
| `Filters` | Molecules/Filter | `Filters/` | New — backs the filterable audit-log/company list requirement (TDD §5: "Paginated, filterable by `companyId`/`entityType`") |
| `Row` | Molecules/Entity Summary Row | `Row/`, `ItemBox/`, `BlockItem/` | New — shared primitive underneath the app-specific row components already scoped in FRONTEND_TECHNICAL_DESIGN §3.2-3.4 (`StaffCard`, `DeviceCard`, `TeamMemberRow`, `CompanyRow`, `FeatureFlagRow`, `AuditLogEntryRow`, `TimeLogRow`) |

**Removed after checking against FDD/TDD** — no requirement anywhere in either doc: `InputGroup` (only cited use was `QuantityStepper`'s layout, itself removed below), `InputInsertionModal` (no dedicated requirement, and no other kept component needs it), `PhoneInput` (no phone-number field anywhere in the domain model — `User`/`Staff`/`Restaurant` schemas carry none), autocomplete-select variant of `SearchInput` (kept as plain icon-search only; no autocomplete/multi-entity-search feature is described), `DropdownMulti`/`NestedDropdown` (no multiselect-dropdown or hierarchical-selection requirement — bulk actions go through `DataTable`'s multiselect row-checkboxes, not a dropdown), `SelectOptionsModal`/`OptionSelectorModal`/`OptionsSelector` (companions to the removed drawer/mobile organisms, no other cited consumer), `Accordion`/`AccordionForm` (only cited use was the removed `FilterDrawer`'s accordion section; `ExpandableCard` already covers the one collapsible-section need this project has), `Breadcrumbs` (no requirement — `AppShell`'s `NavRail`/`TopBar` is the nav pattern actually specified), `Tabs` (no multi-tab UI described anywhere), `QuantityStepper` (no quantity-of-items concept in this domain — it's a booking/rental pattern), `DateChipStrip` (no day-selector-chip UI required; `ReportDateRangePicker` covers the one date-range need), `ProgressStepper`/`StatusStepper` (no multi-step wizard flow described — signup, invites, and every admin form are single-step), `TagSelector`/`TagEditor` (no tag concept anywhere in the domain model), `SliderRange` (payroll policy's numeric fields — `roundingIncrementMinutes`, `gracePeriodMinutes`, etc. — are explicitly built "from the shared `FormField` family," i.e. text inputs, not sliders).

## 5. Organisms Tier

Larger, multi-section compositions — still pure per this project's definition.

| Component | Design-system source | Reference impl | Status |
|---|---|---|---|
| `Card` (shaded header) | Organisms/Card (Shaded Header) | `Card/` | New |
| `ContentCard` (flat/inline, kebab menu, collapsible variants via props) | Organisms/Content Card variants | `Collapse/`, `CardList/`, `CardForm/` | New |
| `ExpandableCard` | Organisms/Expandable Card | (compose `Card` + `Collapse`) | New |
| `CardGrid` | Organisms/Card Grid | (layout wrapper) | New |
| `DataTable` (+ multiselect variant, toolbar) | Organisms/DataTable, Table Page Toolbar | `DataTable/`, `DoubleDataTable/`, `DoubleTable/`, `VirtualizedDataTable/`, `Table/`, `GridSkeleton/` | 🔶 **exists but needs extension** — add multiselect variant (bulk device revoke, bulk staff actions) and a paired toolbar (backs the filterable audit-log/company lists, TDD §5). Mobile-responsive view dropped — no mobile requirement beyond kiosk-tablet exists in the FDD, and kiosk never renders `DataTable` |
| `EmptyState` (+ icon variant, two-phase filtered/never-had-data) | Organisms/Empty State | `EmptyState/`, `NoItems/`, `NotFound/` | New |
| `SearchNotFound` | Preset of `EmptyState` | `SearchNotFound/`, `NoFilesFound/` | Composition, not a new component |
| `InlineBanner` | Organisms/Inline Banner | `InfoBox/`, `Warning/` | New |
| `ChangeHistoryEntry` | Organisms/Change History Entry | `ChangeHistoryEntry/` | New |
| `ConfirmationModal` | Organisms/Confirmation Modal | `ConfirmModal/` | 🔶 **exists as `ConfirmDialog`** — keep existing name, treat as equivalent, no forced rename |
| `ContentModal` / `FormModal` / `GenericModal` / `ActionModal` / `ModifyModal` | Organisms/Content Modal | `ContentModal` (via `FormModal/`, `GenericModal/`, `ActionModal/`, `ModifyModal/`) | New — one base `Modal` + named presets |
| `InitialsInput` | Avatar-style initials display — backs `StaffPickerTile`'s avatar (FRONTEND_TECHNICAL_DESIGN §3.3); no photo-upload feature exists anywhere in the FDD, so initials-based is the only grounded option | `InitialsInput/` | New |

**Removed after checking against FDD/TDD** — no requirement anywhere in either doc, and each is a mono/booking/rental or generic-mobile pattern with no actual consumer in this project: `FileUpload`/`FileUploadModal` (no upload feature exists anywhere in the FDD), `BottomSheet` (no mobile requirement beyond kiosk-tablet, which uses its own dedicated components per §3.3, not a generic mobile sheet), `FilterDrawer`/`QuickFilterToolbar`/`OptionSelectorDrawer`/`SideDrawer` (simple filtering is already covered by the Molecules-tier `Filters`/`Dropdown`; no drawer-based mobile filter UI is needed), `StickyFooter`, `Footer` (admin/platform apps have no marketing-style page footer requirement), `InfoPage`, `PendingChanges` (no unsaved-changes-indicator requirement), `AddItem` (covered by a plain `Button` triggering a `Modal`), `ViewField`/`ReadOnlyComponent`/`ToggableInput` (no read-only/editable-toggle field pattern in either doc), `TruncatedText`/`Text`/`CommonTitle` (MUI `Typography`, already a peer dependency, covers this), `WhiteBoxWrapper`/`FormBox` (redundant with `Card`/`Box`), `InfiniteScroll` (this project's `DataTable` is paginated via the existing `usePagination` hook, never infinite-scrolled), `AddonCheckList` (marina addon-specific, no equivalent domain concept here).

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
| `useInputError` / `useValidateField` | Pairs with `useFormValidationState` for field-level error state | `useInputError.ts`, `useValidateField.tsx` |
| `useFilterLogic` / `useHandleSearchFilters` / `useHandleSelectFilters` | Backs `Filters` state management | `useFilterLogic.ts`, `useHandleSearchFilters.ts`, `useHandleSelectFilters.ts` |
| `useSingleDatePicker` | Backs `DatePickerInput` | `useSingleDatePicker.tsx` |

**Not carried over** (marina/domain-specific, app-layer concerns that don't belong in a pure-hook package, or backing a component removed in §3/§4/§5): `useNavigationBlocker`, `useWarnOnBackNavigation`, `useCapsLockStatus`, `useGenerateFormHTML`, `useGetViewData`, `useMockPagination`, `useViews`, `useIntlFormat`, `usePathError`, `useCalculateDaysDifference`, stripe hooks, `useMuiDrawer` (only backed the removed drawer/bottom-sheet organisms), `useInfiniteScroll` (only backed the removed `InfiniteScroll`; this project's `DataTable` is paginated), `useSteps` (only backed the removed `ProgressStepper`/`StatusStepper`), `useAccordionForm` (only backed the removed `Accordion`/`AccordionForm`), `useSliderFilter`/`useTimeRangeFilter` (only backed the removed `SliderRange`/`TimeRangeSlider`).

## 8. Naming Decisions (deviations from reference repo)

- `ConfirmModal` (reference) stays `ConfirmDialog` (existing name in this repo) — no forced rename.
- `StatusBadge` (existing) is retired as a standalone component in favor of `Chip` with `variant="status"`.
- `DateField` (previously planned in an earlier design pass) is retired in favor of `DatePickerInput` with a thin preset.
- `Toggle` (reference) is exposed as `Switch` to match the design-system doc's Atom naming; no separate `Toggle` export.
- Modal family (`FormModal`, `GenericModal`, `ActionModal`, `ModifyModal`) collapses to one `Modal`/`ContentModal` base component with variant props, not four separate exports — avoids four components with overlapping visual specs (same principle applied to `Chip`/`DateField` above).

## 9. Build Order (for the implementation plan)

Not all ~55 components need to land in one plan. Suggested sequencing for `writing-plans`, favoring components that unblock the widest set of others:

1. **Foundation atoms** — `Box`, `Divider`, `Label`, `Link`, `Loader`, `IconButton`, `Tooltip` (no dependencies, everything else composes from these)
2. **Form atoms** — `Checkbox`, `Switch`, `Chip` (absorbs `StatusBadge`)
3. **Form molecules** — `InputWithLabel`, `InputPassword`, `InputHelper`, `SearchInput`, `Dropdown` family, `DatePickerInput` family, `TimePicker`
4. **Feedback & structure** — `Toast`/`ToastHost`, `EmptyState` (+ `SearchNotFound` preset), `InlineBanner`
5. **Navigation & selection molecules** — `Menu`, `ToggleButtonGroup`, `Filters`
6. **Card organisms** — `Card`, `ContentCard`, `ExpandableCard`, `CardGrid`
7. **Modal organisms** — `Modal`/`ContentModal` base + presets
8. **DataTable extension** — multiselect variant, `TablePageToolbar`
9. **Remaining organisms & molecules** — `ChangeHistoryEntry`, `InitialsInput`, `Row`

Each numbered group is a reasonable single implementation-plan unit — small enough to review, large enough to be coherent.
