<script setup lang="ts">
import { ref } from 'vue'
import Demo from './Demo.vue'

const examples = [
  { id: 'BuilderExample', label: 'Builder & Outcomes' },
  { id: 'ChoicesExample', label: 'Choices & Read-only' },
  { id: 'ChecklistExample', label: 'Checklists' },
  { id: 'SubformsExample', label: 'Subforms' },
  { id: 'BlueprintsExample', label: 'Blueprints' },
  { id: 'CustomComponentsExample', label: 'Custom Components & Slots' },
  { id: 'ThemingExample', label: 'Theming (RN Reusables & Paper)' },
  { id: 'CustomLayoutExample', label: 'Custom Layout' },
  { id: 'FromModelExample', label: 'Forms from Models' },
  { id: 'PerformanceExample', label: 'Performance' },
]

const current = ref(examples[0].id)
</script>

<template>
  <div class="rn-playground">
    <div class="rn-playground-pills">
      <button
        v-for="item in examples"
        :key="item.id"
        type="button"
        :class="['rn-pill', { active: current === item.id }]"
        @click="current = item.id"
      >
        {{ item.label }}
      </button>
    </div>

    <Demo :key="current" :name="current" />
  </div>
</template>

<style scoped>
.rn-playground-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}
.rn-pill {
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  cursor: pointer;
}
.rn-pill.active {
  background: var(--vp-c-brand-soft);
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}
</style>
