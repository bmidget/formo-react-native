import { h } from 'vue'
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Demo from './components/Demo.vue'
import HomeHeroBrand from './components/HomeHeroBrand.vue'
import WriteOnceSnippet from './components/WriteOnceSnippet.vue'

export default {
  extends: DefaultTheme,
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      'home-hero-info-before': () => h(HomeHeroBrand),
    }),
  enhanceApp({ app }) {
    app.component('Demo', Demo)
    app.component('WriteOnceSnippet', WriteOnceSnippet)
  },
} satisfies Theme
