---
layout: home

hero:
  text: Forms as objects, decoupled from how you render them.
  tagline: Skip the &lt;Controller&gt; boilerplate and full-form re-renders. Define fields, validation, and subforms as plain objects—then share the exact same form definitions across React Native, React, and Vue.
  actions:
    - theme: brand
      text: Getting Started
      link: /guide/getting-started
    - theme: alt
      text: Interactive Playground
      link: /playground
    - theme: alt
      text: GitHub
      link: https://github.com/bmidget/formo-react-native

features:
  - title: Zero &lt;Controller&gt; Boilerplate
    details: Stop hand-wiring TextInput, Switch, keyboard types, and error states for every field. Define your form once and render it natively with &lt;FormoForm&gt;, complete with light/dark mode and full UI customization.
  - title: Fine-Grained Reactivity
    details: Built for mobile performance. Typing in one field updates only what changed instead of re-rendering the entire form tree.
  - title: 100% Shared Definitions (Mobile + Web)
    details: Keep your form schemas in one framework-free module and render them identically in formo-react-native, formo-react, and formo-vue—or generate them from Laravel, Zod, JSON Schema, or OpenAPI.
---

<WriteOnceSnippet />
