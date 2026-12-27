<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { type ChartProps, trimPartialSpec } from '../../src/index.ts'
import { Chart } from '../../src/vue/index.ts'
import { parsePartialJson } from '../partial-json.ts'

const props = defineProps<{
  name: string
  chart: ChartProps
  /** The share of the text that is there at first. */
  streamed: number
  playing: boolean
}>()

const share = ref(props.streamed)
if (props.playing) {
  const timer = setInterval(() => (share.value = share.value >= 1 ? 0 : share.value + 0.01), 60)
  onUnmounted(() => clearInterval(timer))
}

const text = computed(() => JSON.stringify(props.chart))
const end = computed(() => Math.floor(text.value.length * Math.min(share.value, 1)))
const written = computed(() => text.value.slice(0, end.value))
const isStreaming = computed(() => end.value < text.value.length)
const spec = computed(() => {
  const partial = parsePartialJson(written.value) as ChartProps
  return isStreaming.value ? trimPartialSpec(partial) : partial
})
</script>

<template>
  <section :data-story="name" class="streamed">
    <h2>{{ name }}</h2>
    <div class="card"><Chart v-bind="{ ...spec, loading: isStreaming }" /></div>
    <pre><mark>{{ written }}</mark>{{ text.slice(end) }}</pre>
  </section>
</template>
