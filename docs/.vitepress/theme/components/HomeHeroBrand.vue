<script setup lang="ts">
import { withBase } from 'vitepress'
</script>

<template>
  <div class="formo-hero-brand">
    <img :src="withBase('/formo-logo.png')" alt="Formo" class="formo-hero-logo" />
    <span class="formo-hero-pill">for React Native</span>
  </div>
</template>

<style scoped>
.formo-hero-brand {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin-bottom: 18px;
}

.formo-hero-logo {
  height: 82px;
  width: auto;
  display: block;
}

:global(.dark) .formo-hero-logo {
  filter: invert(1);
}

.formo-hero-pill {
  display: inline-flex;
  align-items: center;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
  border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 28%, transparent);
}

@media (max-width: 639px) {
  .formo-hero-brand {
    gap: 12px;
  }

  .formo-hero-logo {
    height: 56px;
  }

  .formo-hero-pill {
    font-size: 13px;
    padding: 4px 12px;
  }
}
</style>
