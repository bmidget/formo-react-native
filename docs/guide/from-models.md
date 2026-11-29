# Forms from Models & Schemas

`formo-react-native/schema` is pure, framework-free TypeScript shared directly with `formo-vue/schema` and `formo-react/schema`. You can define a model once and project it into a React Native form with `Formo.fromModel()` or `formFromModel()`.

## 1. From Zod (Shared Web + Mobile Schemas)

Share the exact same Zod schema between your backend, web app (`formo-vue` / `formo-react`), and React Native app:

```tsx
import { z } from 'zod'
import { Formo, FormoForm, fromZod } from 'formo-react-native'

const UserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  role: z.enum(['admin', 'editor', 'viewer']),
  newsletter: z.boolean().default(true),
})

const model = fromZod(UserSchema, { toJSONSchema: z.toJSONSchema })
const form = Formo.fromModel(model, {
  only: ['name', 'email', 'role', 'newsletter'],
  fields: {
    role: { driver: 'radios' },
  },
}).add('save', 'button', { label: 'Save', attr: { type: 'submit' } })
```

## 2. From Laravel `FormRequest` Rules

Convert Laravel pipe/array rules (including nested `address.street` subforms and `phones.*.number` blueprints) straight into a mobile form:

```tsx
import { Formo, fromLaravel } from 'formo-react-native'

const model = fromLaravel({
  rules: {
    title: 'required|min:3|max:80',
    email: 'required|email',
    'address.street': 'required|string',
    'address.zip': 'required|digits:5',
    terms: 'accepted',
  },
  attributes: {
    terms: 'Accept terms & conditions',
  },
})

const form = Formo.fromModel(model)
```

## 3. From JSON Schema, OpenAPI, or IR v1 JSON

- `fromJsonSchema(schema)` — maps JSON Schema `properties`, `required`, `enum`, `readOnly`, nested objects, and arrays.
- `fromOpenApi(spec, { schema: 'User' })` — extracts a component schema from an OpenAPI document.
- `parseModel(json)` — validates a versioned **IR v1** JSON payload (`{ version: 1, fields: [...] }`) sent directly by your backend.

## 4. Update Forms, `only` / `except`, and `readOnly`

Use `formFromModel` / `Formo.fromModel` projection options to tailor a model for create vs. edit screens:

- `only: ['name', 'email']` / `except: ['internal_notes']` — pick or omit fields.
- `mode: 'update'` — skips metadata fields (`id`, `created_at`, `updated_at`) unless listed in `only`, and renders `readOnly` fields as `editable: false` (`FormoUneditable`) instead of editable inputs.
- `values: record` — seeds the form with an existing record (or use `toFormValues(model, record)`).
- `fields: { role: { driver: 'radios' } }` — override any projected field's driver, label, or component.

<Demo name="FromModelExample" />
