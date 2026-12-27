<!-- What compiles, and what does not. Checked by vue-tsc. -->
<script setup lang="ts">
import { ref } from 'vue'
import type { ChartSpec } from '../src/index.ts'
import {
  BarChart,
  Chart,
  ChartProvider,
  type ChartProps,
  HeatmapChart,
  LineChart,
  NumberChart,
  type PartSelection,
  PieChart,
  type Selection,
} from '../src/vue/index.ts'

const x = ref(['a', 'b'])
const series = ref([{ name: 's', values: [1, null] }])
const spec = ref<ChartSpec>({ type: 'number', value: 1 })
const props: ChartProps = { type: 'line', x: [], series: [], onSelect: ({ value }) => value }
const wrong = { type: 'line' as const, x: [1], series: [{ name: 's', values: ['1'] }] }
const onSelect = ({ series, value }: Selection) => `${series}: ${value}`
const onText = (text: string) => text
</script>

<template>
  <ChartProvider locale="de" :theme="{ color1: '#fff' }" mode="dark" :text="{ help: 'Hilfe' }">
    <LineChart
      title="T"
      :x="x"
      :series="series"
      cumulative
      x-format="date"
      class="wide"
      @select="onSelect"
    >
      <template #actions><button type="button">Menu</button></template>
    </LineChart>
    <LineChart :x="x" :series="series" @select.once="onSelect" />
    <Chart v-bind="spec" :ref="undefined" />
    <BarChart
      :x="x"
      :series="series"
      stacked
      :legend="false"
      @select="({ value }) => value?.toFixed()"
    />
    <Chart v-bind="spec" loading :error="null" />
    <Chart v-bind="props" />
    <Chart
      type="pie"
      :parts="[{ label: 'a', value: 1 }]"
      @select="(part: PartSelection) => part.label"
    />
    <PieChart :parts="[{ label: 'a', value: 1 }]" @select="({ label }) => label" />
  </ChartProvider>

  <!-- @vue-expect-error -->
  <LineChart :series="series" />
  <!-- @vue-expect-error -->
  <LineChart x="a" :series="series" />
  <!-- @vue-expect-error -->
  <LineChart :x="x" :series="[{ name: 's', values: ['1'] }]" />
  <!-- @vue-expect-error -->
  <LineChart :x="x" :series="series" stacked />
  <!-- @vue-expect-error -->
  <LineChart :x="x" :series="series" format="usd" />
  <!-- @vue-expect-error -->
  <LineChart :x="x" :series="series" height="320" />
  <!-- @vue-expect-error -->
  <LineChart :x="x" :series="series" @select="onText" />
  <!-- @vue-expect-error -->
  <LineChart :x="x" :series="series" @choose="onSelect" />
  <LineChart :x="x" :series="series">
    <!-- @vue-expect-error -->
    <template #menu>Menu</template>
  </LineChart>
  <!-- @vue-expect-error -->
  <NumberChart :value="1" @select="onText" />
  <!-- @vue-expect-error -->
  <Chart type="gauge" :value="1" />
  <!-- @vue-expect-error -->
  <Chart type="pie" :x="x" :series="series" />
  <!-- @vue-expect-error -->
  <Chart v-bind="wrong" />
  <!-- @vue-expect-error -->
  <HeatmapChart :x="x" :y="x" :values="[1]" />
  <!-- @vue-expect-error -->
  <ChartProvider :theme="{ color9: '#fff' }" />
  <!-- @vue-expect-error -->
  <ChartProvider mode="night" />
  <!-- @vue-expect-error -->
  <LineChart :x="x" :series="series" theme="ocean" />
</template>
