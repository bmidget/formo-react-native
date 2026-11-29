import React, { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Formo, FormoForm, fromJsonSchema, fromLaravel, parseModel, useFormo } from 'formo-react-native'
import { StateInspector } from '../components/StateInspector'

type Source = 'laravel' | 'json-schema' | 'ir'

function LaravelDemo({ colorScheme }: { colorScheme: 'light' | 'dark' }) {
  const dark = colorScheme === 'dark'
  const definition = useMemo(() => {
    const model = fromLaravel({
      rules: {
        title: 'required|min:3|max:80',
        email: 'required|email',
        role: 'required|in:admin,editor,viewer',
        'address.street': 'required|string',
        'address.zip': 'required|digits:5',
        terms: 'accepted',
      },
      attributes: {
        terms: 'Accept terms & conditions',
      },
    })
    return Formo.fromModel(model, {
      fields: {
        role: { driver: 'radios' },
      },
    }).add('submit', 'button', { label: 'Submit Laravel model', attr: { type: 'submit' } })
  }, [])

  const form = useFormo(definition, {
    onSubmit: (values) => ({ ok: true, values }),
  })

  return (
    <>
      <FormoForm form={form} colorScheme={colorScheme} />
      <StateInspector form={form} dark={dark} />
    </>
  )
}

function JsonSchemaEditDemo({ colorScheme }: { colorScheme: 'light' | 'dark' }) {
  const dark = colorScheme === 'dark'
  const definition = useMemo(() => {
    const model = fromJsonSchema({
      type: 'object',
      required: ['name'],
      properties: {
        id: { type: 'integer', readOnly: true },
        username: { type: 'string', readOnly: true },
        name: { type: 'string', minLength: 2 },
        plan: { type: 'string', enum: ['free', 'pro', 'team'] },
        created_at: { type: 'string', readOnly: true },
      },
    })
    return Formo.fromModel(model, {
      mode: 'update',
      values: { id: 42, username: 'ada', name: 'Ada Lovelace', plan: 'pro', created_at: '2026-01-01' },
    }).add('save', 'button', { label: 'Save changes', attr: { type: 'submit' } })
  }, [])

  const form = useFormo(definition, {
    onSubmit: (values) => ({ updated: values }),
  })

  return (
    <>
      <FormoForm form={form} colorScheme={colorScheme} />
      <StateInspector form={form} dark={dark} />
    </>
  )
}

function IrDemo({ colorScheme }: { colorScheme: 'light' | 'dark' }) {
  const dark = colorScheme === 'dark'
  const definition = useMemo(() => {
    const model = parseModel({
      version: 1,
      name: 'User',
      fields: [
        { name: 'display_name', type: 'string', label: 'Display name', required: true, constraints: { minLength: 2 } },
        { name: 'bio', type: 'text', label: 'Bio', constraints: { maxLength: 160 } },
        { name: 'active', type: 'boolean', label: 'Account active', default: true },
      ],
    })
    return Formo.fromModel(model, {
      only: ['display_name', 'bio', 'active'],
    }).add('save', 'button', { label: 'Submit IR v1 form', attr: { type: 'submit' } })
  }, [])

  const form = useFormo(definition, {
    onSubmit: (values) => ({ saved: values }),
  })

  return (
    <>
      <FormoForm form={form} colorScheme={colorScheme} />
      <StateInspector form={form} dark={dark} />
    </>
  )
}

export default function FromModelExample({ colorScheme = 'light' }: { colorScheme?: 'light' | 'dark' }) {
  const dark = colorScheme === 'dark'
  const [source, setSource] = useState<Source>('laravel')

  return (
    <View style={[styles.card, dark && styles.cardDark]}>
      <Text style={[styles.cardTitle, dark && styles.textDark]}>Forms from Models & Schemas</Text>
      <View style={styles.pills}>
        {(
          [
            ['laravel', 'Laravel Rules'],
            ['json-schema', 'JSON Schema (Update)'],
            ['ir', 'IR v1 JSON'],
          ] as const
        ).map(([id, label]) => {
          const active = source === id
          return (
            <Pressable
              key={id}
              onPress={() => setSource(id)}
              style={[styles.pill, dark && styles.pillDark, active && (dark ? styles.pillActiveDark : styles.pillActive)]}
            >
              <Text style={[styles.pillText, dark && styles.pillTextDark, active && (dark ? styles.pillTextActiveDark : styles.pillTextActive)]}>
                {label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      {source === 'laravel' ? <LaravelDemo colorScheme={colorScheme} /> : null}
      {source === 'json-schema' ? <JsonSchemaEditDemo colorScheme={colorScheme} /> : null}
      {source === 'ir' ? <IrDemo colorScheme={colorScheme} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  cardDark: {
    backgroundColor: '#111827',
    borderColor: '#1f2937',
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 12,
    color: '#111827',
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  pill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: '#f3f4f6',
  },
  pillDark: {
    backgroundColor: '#1f2937',
  },
  pillActive: {
    backgroundColor: '#111827',
  },
  pillActiveDark: {
    backgroundColor: '#f9fafb',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#374151',
  },
  pillTextDark: {
    color: '#d1d5db',
  },
  pillTextActive: {
    color: '#ffffff',
  },
  pillTextActiveDark: {
    color: '#111827',
  },
  textDark: {
    color: '#f9fafb',
  },
})
