import React, { Profiler, useMemo, useState, useSyncExternalStore } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Formo, FormoField, FormoForm, FormoInput, useFormo, useFormoState, type FormoControlProps, type FormoController } from 'formo-react-native'

/**
 * Performance: every field renders through its own subscription, so a keystroke
 * re-renders the field typed into — not the other fields, not the screen.
 * Each field below shows how many times it rendered (and flashes when it does).
 */

/* ---- A tiny external store for the stats, so updating them never re-renders the form ---- */
const stats = { renders: 0, lastCommitMs: 0, lastCommitRenders: 0, commits: 0 }
let statsSnapshot = { ...stats }
const statsListeners = new Set<() => void>()
let scheduled = false
function publishStats() {
  if (scheduled) return
  scheduled = true
  setTimeout(() => {
    scheduled = false
    statsSnapshot = { ...stats }
    statsListeners.forEach((fn) => fn())
  }, 0)
}
function useStats() {
  return useSyncExternalStore(
    (fn) => (statsListeners.add(fn), () => statsListeners.delete(fn)),
    () => statsSnapshot,
  )
}

const renderCounts = new Map<string, number>()
/** Field renders counted before the last commit */
let rendersBefore = 0

/** A field control that counts its renders — the counter only moves when this field re-renders */
function CountedField({ field }: FormoControlProps) {
  const n = (renderCounts.get(field.path) ?? 0) + 1
  renderCounts.set(field.path, n)
  stats.renders++
  return (
    <View style={styles.cell}>
      <FormoInput field={field} style={styles.input} />
      <Text style={[styles.badge, n % 2 ? styles.flashA : styles.flashB]}>{n}</Text>
    </View>
  )
}

function Stats({ form, size }: { form: FormoController; size: number }) {
  const s = useStats()
  // Subscribes to `dirty` only: re-renders when it flips, not on every keystroke
  const dirty = useFormoState(form, (state) => state.dirty)
  return (
    <View style={styles.stats}>
      <Text style={styles.stat}>{`${size} fields + 50 rows × 2`}</Text>
      <Text style={styles.stat}>{`last commit: ${s.lastCommitMs.toFixed(2)} ms`}</Text>
      <Text style={styles.stat}>{`fields rendered in it: ${s.lastCommitRenders}`}</Text>
      <Text style={styles.stat}>{`dirty: ${dirty}`}</Text>
    </View>
  )
}

export default function PerformanceExample({ colorScheme = 'light' }: { colorScheme?: 'light' | 'dark' }) {
  const dark = colorScheme === 'dark'
  const [size, setSize] = useState(500)

  const definition = useMemo(() => {
    renderCounts.clear()
    const def = Formo.form({ alias: 'perf' })
    for (let i = 0; i < size; i++) def.add(`field_${i}`, { component: CountedField, label: '', placeholder: `Field ${i + 1}` })
    def.add(
      Formo.group('rows', { label: 'Blueprint rows', addLabel: 'Add row' })
        .add('a', { component: CountedField, label: 'A', placeholder: 'A' })
        .add('b', { component: CountedField, label: 'B', placeholder: 'B' })
        .padBlueprint(50),
    )
    return def
  }, [size])

  const form = useFormo(definition)
  // This component renders once per size: `form.fields` handles are stable, each field subscribes on its own
  const fields = Object.values(form.fields)

  return (
    <View style={[styles.card, dark && styles.cardDark]}>
      <Text style={[styles.cardTitle, dark && styles.textDark]}>Performance: isolated re-renders</Text>
      <Text style={[styles.help, dark && styles.helpDark]}>
        Type anywhere: only that field's counter moves (by 2 per keystroke here — the playground runs in React StrictMode, which
        renders twice in development). The screen (this component) never re-renders while you type.
      </Text>
      <View style={styles.sizes}>
        {[100, 500, 1000].map((n) => (
          <Pressable key={n} role="button" onPress={() => setSize(n)} style={[styles.size, size === n && styles.sizeActive]}>
            <Text style={[styles.sizeText, size === n && styles.sizeTextActive]}>{`${n} fields`}</Text>
          </Pressable>
        ))}
      </View>
      <Stats form={form} size={size} />
      <Profiler
        id="formo-perf"
        onRender={(_id, _phase, actualDuration) => {
          stats.commits++
          stats.lastCommitMs = actualDuration
          stats.lastCommitRenders = stats.renders - rendersBefore
          rendersBefore = stats.renders
          publishStats()
        }}
      >
        <FormoForm form={form} colorScheme={colorScheme}>
          <View style={styles.grid}>
            {fields
              .filter((handle) => handle.kind === 'field')
              .map((handle) => (
                <FormoField key={handle.path} field={handle} />
              ))}
          </View>
          <FormoField field={form.fields.rows} />
        </FormoForm>
      </Profiler>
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
    marginBottom: 6,
    color: '#111827',
  },
  textDark: {
    color: '#f9fafb',
  },
  help: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 12,
  },
  helpDark: {
    color: '#9ca3af',
  },
  sizes: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  size: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  sizeActive: {
    backgroundColor: '#111827',
    borderColor: '#111827',
  },
  sizeText: {
    fontSize: 13,
    color: '#374151',
  },
  sizeTextActive: {
    color: '#ffffff',
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: '#111827',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
  },
  stat: {
    color: '#a7f3d0',
    fontFamily: 'monospace',
    fontSize: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  cell: {
    width: 128,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  input: {
    width: 100,
    minWidth: 0,
    paddingVertical: 4,
    paddingHorizontal: 6,
    fontSize: 13,
  },
  badge: {
    minWidth: 22,
    textAlign: 'center',
    fontSize: 10,
    fontFamily: 'monospace',
    borderRadius: 4,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  flashA: {
    backgroundColor: '#fde68a',
    color: '#78350f',
  },
  flashB: {
    backgroundColor: '#bfdbfe',
    color: '#1e3a8a',
  },
})
