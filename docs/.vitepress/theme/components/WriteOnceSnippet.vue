<script setup lang="ts">
import { computed, ref } from 'vue'

type FrameworkTab = 'rn' | 'react' | 'vue'

const active = ref<FrameworkTab>('rn')

const sharedCode = `export const signupForm = {
  alias: 'signup',
  fields: {
    name: { required: true, placeholder: 'Ada Lovelace' },
    email: { driver: 'email', required: true, rules: 'email' },
    password: { driver: 'password', required: true, rules: 'min:8' },
    updates: { driver: 'switch', val: true, label: 'Product updates' },
    submit: { driver: 'button', label: 'Create account' },
  },
} as const`

const tabs: Array<{ id: FrameworkTab; label: string; code: string }> = [
  {
    id: 'rn',
    label: 'React Native',
    code: `import { FormoForm } from 'formo-react-native'
import { signupForm } from '../shared/signupForm'

export function SignupScreen() {
  return <FormoForm form={signupForm} />
}`,
  },
  {
    id: 'react',
    label: 'React',
    code: `import { FormoForm } from 'formo-react'
import { signupForm } from '../shared/signupForm'

export function SignupPage() {
  return <FormoForm form={signupForm} />
}`,
  },
  {
    id: 'vue',
    label: 'Vue',
    code: `<script setup lang="ts">
import { FormoForm } from 'formo-vue'
import { signupForm } from '../shared/signupForm'
<\/script>

<template>
  <FormoForm :form="signupForm" />
</template>`,
  },
]

const currentCode = computed(() => tabs.find((t) => t.id === active.value)?.code ?? '')
</script>

<template>
  <section class="write-once">
    <h2 class="write-once-title">Write Once, Render Anywhere</h2>
    <p class="write-once-sub">
      Define your form schema once in a framework-free module and render it natively across React Native, React, and Vue.
    </p>

    <div class="write-once-grid">
      <div class="write-once-card">
        <div class="write-once-bar">
          <span class="write-once-file">shared/signupForm.ts</span>
          <span class="write-once-badge">Zero RN imports</span>
        </div>
        <pre class="write-once-pre"><code>{{ sharedCode }}</code></pre>
      </div>

      <div class="write-once-card">
        <div class="write-once-bar write-once-tabs" role="tablist" aria-label="Target framework">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="active === tab.id"
            :class="['write-once-tab', { active: active === tab.id }]"
            @click="active = tab.id"
          >
            {{ tab.label }}
          </button>
        </div>
        <pre class="write-once-pre"><code>{{ currentCode }}</code></pre>
      </div>
    </div>
  </section>
</template>

<style scoped>
.write-once {
  max-width: 1152px;
  margin: 48px auto 0;
  padding: 0 24px 32px;
}

.write-once-title {
  margin: 0 0 8px;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--vp-c-text-1);
}

.write-once-sub {
  margin: 0 0 20px;
  font-size: 15px;
  color: var(--vp-c-text-2);
}

.write-once-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.write-once-card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
  overflow: hidden;
}

.write-once-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  background: var(--vp-c-bg-alt);
  border-bottom: 1px solid var(--vp-c-divider);
}

.write-once-file {
  font-family: var(--vp-font-family-mono);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.write-once-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}

.write-once-tabs {
  justify-content: flex-start;
  padding: 7px 10px;
}

.write-once-tab {
  padding: 5px 12px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--vp-c-text-2);
  background: transparent;
  border: none;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}

.write-once-tab:hover {
  color: var(--vp-c-text-1);
}

.write-once-tab.active {
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-weight: 600;
}

.write-once-pre {
  margin: 0;
  padding: 16px;
  flex: 1;
  overflow-x: auto;
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  line-height: 1.6;
  color: var(--vp-c-text-1);
  background: transparent;
}

@media (max-width: 768px) {
  .write-once-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
