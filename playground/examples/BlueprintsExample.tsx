import React, { useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Formo, FormoErrors, FormoField, FormoForm, FormoInput, fromLaravel, useFormo } from 'formo-react-native'
import { StateInspector } from '../components/StateInspector'

const phoneTypes = { mobile: 'Mobile', home: 'Home', work: 'Work' }

/**
 * Blueprints: a group whose fields are the template of repeatable rows
 * (`blueprint: true`, or the builder's `padBlueprint(rows)`). Values are arrays
 * of row objects; paths look like `phones[0].number`.
 */
export default function BlueprintsExample({ colorScheme = 'light' }: { colorScheme?: 'light' | 'dark' }) {
  const dark = colorScheme === 'dark'
  const definition = useMemo(
    () =>
      Formo.form({ alias: 'profile' })
        .add('name', { required: true })
        .add(
          Formo.group('phones', {
            min: 1,
            max: 4,
            addLabel: 'Add phone',
            rowLabel: 'Phone :index',
            message: 'min: 1, max: 4 — and a group rule over the rows',
            // Group rule over the whole array
            rules: [
              (rows: Array<{ type: string }>) => rows.filter((r) => r.type === 'mobile').length <= 1 || 'Only one mobile number, please',
            ],
          })
            .addGroup('type', 'select', phoneTypes, 'mobile', { label: 'Type' })
            .add('number', 'input|tel', { required: true, placeholder: '555 123 4567' })
            // Formo's pad_blueprint(): pre-fill rows
            .padBlueprint([{ type: 'mobile', number: '555 010 9999' }]),
        )
        // Rendered with your own markup below (FormoField children)
        .add(
          Formo.group('education', { addLabel: 'Add school', message: 'Optional — starts empty (custom markup)' })
            .add('school', { required: true })
            .add('graduated', 'input|number')
            .padBlueprint(0),
        )
        // Recursive: repeatable rows inside repeatable rows
        .add(
          Formo.group('projects', { addLabel: 'Add project', rowLabel: 'Project :index', message: 'Rows inside rows' })
            .add('title', { required: true })
            .add(Formo.group('tasks', { addLabel: 'Add task', rowLabel: 'Task :index', max: 5 }).add('task').add('done', 'checkbox').padBlueprint(1))
            .padBlueprint(1),
        )
        .add('save', 'button', { label: 'Save profile', attr: { type: 'submit' } }),
    [],
  )

  const form = useFormo(definition, { onSubmit: (values) => ({ saved: values }) })
  const education = form.fields.education

  return (
    <View style={styles.stack}>
      <View style={[styles.card, dark && styles.cardDark]}>
        <Text style={[styles.cardTitle, dark && styles.textDark]}>Repeatable Rows (Blueprints)</Text>
        <FormoForm form={form} colorScheme={colorScheme}>
          <FormoField field={form.fields.name} />
          <FormoField field={form.fields.phones} />

          {/* Your own markup for a whole blueprint: rows, add, canAdd */}
          <FormoField field={education}>
            {({ rows, add, canAdd, node }) => (
              <View style={styles.education}>
                <View style={styles.educationHeader}>
                  <Text style={[styles.sectionTitle, dark && styles.textDark]}>{node.label}</Text>
                  {canAdd ? (
                    <Pressable role="button" onPress={() => add!()}>
                      <Text style={styles.link}>+ Add school</Text>
                    </Pressable>
                  ) : null}
                </View>
                <Text style={[styles.help, dark && styles.helpDark]}>{node.message}</Text>
                {rows!.map((row) => (
                  <View key={row.key} style={styles.tableRow}>
                    <View style={styles.cellWide}>
                      <FormoInput field={row.fields.school} placeholder="School" />
                      <FormoErrors field={row.fields.school} />
                    </View>
                    <View style={styles.cell}>
                      <FormoInput field={row.fields.graduated} placeholder="Year" />
                    </View>
                    <Pressable role="button" aria-label={`Remove ${row.label}`} onPress={row.remove} style={styles.x}>
                      <Text style={styles.xText}>×</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </FormoField>

          <FormoField field={form.fields.projects} />
          <FormoField field={form.fields.save} />
        </FormoForm>
        <StateInspector form={form} dark={dark} />
      </View>

      <FromLaravelRows colorScheme={colorScheme} />
    </View>
  )
}

/** Laravel `phones.*.number` rules → repeatable rows; the rows' `id` is kept as a hidden field */
function FromLaravelRows({ colorScheme = 'light' }: { colorScheme?: 'light' | 'dark' }) {
  const dark = colorScheme === 'dark'
  const definition = useMemo(
    () =>
      Formo.fromModel(
        fromLaravel({
          rules: {
            name: 'required|string|max:80',
            phones: 'array|min:1|max:3',
            'phones.*.id': 'integer',
            'phones.*.number': 'required|string',
          },
        }),
        { mode: 'update', values: { name: 'Ada Lovelace', phones: [{ id: 12, number: '555 0100' }, { id: 13, number: '555 0101' }] } },
      ).add('save', 'button', { label: 'Update', attr: { type: 'submit' } }),
    [],
  )
  const form = useFormo(definition, { onSubmit: (values) => ({ sent: values }) })

  return (
    <View style={[styles.card, dark && styles.cardDark]}>
      <Text style={[styles.cardTitle, dark && styles.textDark]}>From Laravel rules: phones.*.number</Text>
      <FormoForm form={form} colorScheme={colorScheme} />
      <Pressable
        role="button"
        onPress={() => form.setErrors({ 'phones.1.number': ['The phone number has already been taken.'] })}
        style={[styles.action, dark && styles.actionDark]}
      >
        <Text style={[styles.actionText, dark && styles.textDark]}>Simulate a 422 on phones.1.number</Text>
      </Pressable>
      <StateInspector form={form} dark={dark} />
    </View>
  )
}

const styles = StyleSheet.create({
  stack: {
    gap: 16,
  },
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
    marginBottom: 16,
    color: '#111827',
  },
  textDark: {
    color: '#f9fafb',
  },
  education: {
    marginBottom: 14,
    gap: 8,
  },
  educationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  link: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4f46e5',
  },
  help: {
    fontSize: 12,
    color: '#6b7280',
  },
  helpDark: {
    color: '#9ca3af',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  cellWide: {
    flex: 3,
  },
  cell: {
    flex: 1,
  },
  x: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  xText: {
    fontSize: 20,
    color: '#9ca3af',
  },
  action: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 4,
  },
  actionDark: {
    borderColor: '#374151',
  },
  actionText: {
    fontSize: 13,
    color: '#111827',
  },
})
