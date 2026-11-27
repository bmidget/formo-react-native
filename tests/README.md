# Tests

```sh
bun run test          # everything (unit, dom, dom under StrictMode)
bun run test:quick    # fewer random seeds
bun run test:deep     # 200 seeds per random suite (nightly)
bun run typecheck     # includes tests/api.types.ts (the compile-time contract)
```

The form's state is split for performance: a store outside React, per-path subscriptions, cached snapshots and handles, and memoized components. A mistake there doesn't crash anything. A field just stops updating, or a whole screen re-renders on every keystroke. The tests are organized around that risk.

## Layers

| Layer | Files | Guarantees |
| --- | --- | --- |
| **Store invariants** (random) | `store.invariants.test.ts` | After every step of seeded random sequences (values, rows, load / reset, errors, validate, submit): cached snapshots equal a fresh read of the raw state; every path whose visible state or value changed was notified; values equal a naive full recompute; `dirty` matches; row keys stay stable and shift with their rows; errors and touched state follow their rows and never point at a missing row. |
| **UI oracle** (random) | `dom/reactivity.fuzz.test.tsx`, `dom/oracle.tsx` | After every step of seeded random interactions (typing, pressing, picking options, add / remove buttons, submit) and API calls, on two surfaces (`<FormoForm>`, and a custom layout using the controls directly with live handles): every hook subscriber and every rendered control shows the current state, nothing stale stays mounted, and surviving rows keep their DOM nodes. |
| **Change-by-change** | `dom/reactivity.test.tsx` | One test per way state can change (typing, `val()` on fields, subforms, blueprints and the whole form, `load` / `reset`, errors, validation, submit, touched, rows, `editable` functions, checklists, new definitions and initial values). Each step runs the UI oracle. Also: async ordering, unmount cleanup, several forms, identity contracts. |
| **Subforms & blueprints** | `dom/blueprints.test.tsx`, `dom/groups.test.tsx`, `tree.test.ts` | Rows shifting inside nested blueprints, vanished rows, limits, completed rows, row-relative rules, namespaces, `form.field()`, what a submit sends. |
| **Render budgets** | `dom/perf.test.tsx` | A keystroke re-renders the field typed into and nothing else: not other fields, frames, lists or the screen. Unrelated screen re-renders do no work. |
| **API contract** | `api.test.ts`, `api.types.ts`, `formo-vue-syntax.test.ts` | Exported names, the members of every handle / controller / state, and formo-vue syntax (from formo-vue's own tests and examples) with the values it must produce. `it.todo` entries are formo-vue features not ported yet. |
| **Units** | `rules.test.ts`, `options.test.ts`, `fields.test.ts`, `store.test.ts`, `core.test.ts`, `schema.test.ts` | Rules and messages, options, the pure helpers. |

Every `dom/` test also runs under `<StrictMode>` (the `dom-strict` project); render budgets scale with `RENDERS`.

## When a random suite fails

The failure message names the seed, the step and the last operations:

```
observer field:phones[0].type is stale — seed 4, step 13: press ks-phones-0-remove
  history: … → select tags option 2 → press ks-phones-0-remove
```

Replay just that seed with `FORMO_SEED=4 bun run test tests/dom/reactivity.fuzz.test.tsx`. Then turn the minimal sequence into a named test in `dom/reactivity.test.tsx` or `dom/blueprints.test.tsx`, so it stays covered whatever the seeds do.

## When you change things

- **A new feature or syntax**: add it to `fixtures/kitchenSink.ts`. Both random suites then exercise it, and the oracles check it.
- **What a control renders**: update `expectedDom()` in `dom/oracle.tsx`. It's the oracle's model of the built-in components, and their test ids follow formo-vue's element ids (`{form alias}-{path}`, see `formoTestID`).
- **Handle / controller / state members, exports**: update `api.test.ts` in the same change, on purpose.
- **formo-vue syntax** (aligning with formo-vue, or formo-vue aligning here): `formo-vue-syntax.test.ts` is the shared contract. Change it deliberately, and turn `it.todo` entries into tests when a feature lands.
- **Internals** (notification routing, caches, the store): the invariants and oracles don't depend on them. If they still pass, the observable behaviour held.

## Checking that the tests catch bugs

The oracles were checked against deliberately injected bugs, and each one fails:
- **Store:** a missed ancestor notification, a snapshot ignoring `touched` or the checklist, no error shifting on row removal, a rows cache ignoring `canRemove`, `editable` functions not notified, error or touched changes not notified, no pruning of vanished rows.
- **React:** controls not subscribing (input, select, choices, errors, checklist), `<FormoField>` subscribing without the value, rows keyed by index, field lists keyed by path, custom read-only views ignored, group frames stuck on their first snapshot.

When you change the reactivity layer, repeat the exercise for the new code.
