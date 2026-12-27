<script setup lang="ts">
import type { typeLinks } from '../page.ts'

defineProps<{ links: typeof typeLinks }>()
</script>

<template>
  <a
    v-for="{ text, href, isChosen } in links"
    :key="text"
    :href="href"
    :aria-current="isChosen || undefined"
  >
    {{ text }}
  </a>
</template>
