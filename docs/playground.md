---
layout: page
title: Interactive Playground
---

<script setup>
import PlaygroundBrowser from './.vitepress/theme/components/PlaygroundBrowser.vue'
</script>

<div style="max-width: 1100px; margin: 0 auto; padding: 32px 24px;">
  <h1 style="font-size: 28px; font-weight: 700; margin: 0 0 8px;">Interactive Playground</h1>
  <p style="font-size: 14px; color: var(--vp-c-text-2); margin: 0 0 20px;">
    Every example runs the real React Native components live in your browser via <code>react-native-web</code>. Switch tabs on any demo to inspect its TSX source.
  </p>
  <PlaygroundBrowser />
</div>
