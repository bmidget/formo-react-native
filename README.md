# formo-react-native

A rough starting-point port of [formo-vue](https://github.com/bmidget/formo-vue) ("forms as objects") for **React Native**, including the framework-free `formo-react-native/schema` layer (IR v1, `fromLaravel`, `fromJsonSchema`, `fromOpenApi`, `fromZod`).

**[Documentation & Live Demos →](https://bmidget.github.io/formo-react-native/)**

## Installation

```sh
bun add formo-react-native
```

## Current State (Raw Starting Point)

- **Core (`src/core/`)**: `Formo` builder (`.add()` incl. subforms, `addGroup()`, `padBlueprint()`), normalizer (recursive `fields` objects), the form tree (subforms, `namespaces: false`, blueprint rows — recursive), formo-vue option shapes (`opts`), and a rule engine with formo-vue's notations (strings, tuples, `{ rule, params, message, label }`, object notation, functions, Standard Schemas), per-rule `errorMessages` and checklist `requirements`.
- **Schema (`src/schema/`)**: Full framework-free IR v1 & model/schema adapters ported directly from `formo-vue/schema`.
- **Store & reactivity (`src/core/store.ts`, `src/hooks/`)**: The form's state lives in a framework-free store; every field subscribes to its own path (`useSyncExternalStore`), so a keystroke re-renders that field only, never the other fields or the screen. `useFormoState(form, selector)` / `useFormoValue(form, path)` / `useFormoField(handle)` subscribe your own components. See [Performance & Reactivity](docs/guide/performance.md).
- **Hooks (`src/hooks/useFormo.ts`)**: `useFormo()` returns a stable controller with `values`, `errors` / `allErrors`, `touched`, `dirty`, `validate()`, `submit()`, `val()`, `load()`, `reset()`, and outcome tracking. Also: nested handles (`form.fields.address.fields.zip`, `form.fields.phones.rows[0].fields.number`, `add()` / `remove()`, `form.field(path)`), group rules, server error keys (`phones.0.number`, `:self`), `errorDisplay` cascading from `config`, live checklists, `editable` functions, and `exclude: true`.
- **Components (`src/components/`)**: `FormoForm`, `FormoField`, `FormoGroup` (subforms), `FormoBlueprint` (repeatable rows), `FormoInput`, `FormoSelect` (modal picker: `blank`, option groups, `attr.multiple`), `FormoRadios`, `FormoCheckboxes`, `FormoCheckbox`, `FormoSwitch`, `FormoUneditable` (read-only view; custom components can provide their own via a static `readOnly`), `FormoChecklist`, `FormoErrors` (`first` / `all` / `checklist`), `FormoButton`.

## Open Tasks / Roadmap (Great for Alignerr Passes)

1. **Views & Theme System**: Port `formo-vue`'s view-based theming (`views` + style tokens) and per-field/per-form overrides (the built-in controls share internal color tokens in `src/components/palette.ts` until then), and a `FormoErrorSummary` equivalent.
2. **React Native Controls & Focus Chaining**: Add `date`, `set`, `datalist`, `file`, and automatic `returnKeyType="next"` + `ref.focus()` chaining across fields, plus `KeyboardAvoidingView` / `ScrollView` ergonomics.
3. **Full Validation & Conditional Parity**: Port `conditions.ts` (`ignore`, conditional `exclude`, `required_if`, `required_with`), the rest of formo-vue's built-in rules, dynamic `opts` functions, i18n locales/adapters, and Zod/schema validation wiring into `useFormo`.
4. **Partial Placement & Live Sync**: `<FormoRender>` / `<FormoRest>` partial placement, a live (re-rendering) builder (`subform()`, `flatten()`, `.add()` after mount), definition-inferred handle types, and dirty-aware live `initialValues` syncing.
5. **Testing**: Store invariants and a UI oracle checked over seeded random sequences, change-by-change and subform / blueprint scenarios, render budgets, StrictMode, and the API / formo-vue syntax contract. See [tests/README.md](tests/README.md). Next up: focus chaining.
6. **Device Performance**: Profile release builds (Hermes) on mid-range Android devices; a virtualized renderer for very long forms and blueprint lists.

## Scripts

```sh
bun install
bun run check       # tsc --noEmit + vitest run
bun run test:quick  # fewer random seeds
bun run test:deep   # 200 seeds per random suite
bun run build   # tsc -p tsconfig.build.json
```
