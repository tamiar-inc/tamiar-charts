<script setup lang="ts">
import { Chart, ChartProvider } from '../../src/vue/index.ts'
import { config, isPlaying, otherLinks, shown, typeLinks } from '../page.ts'
import GalleryLinks from './gallery-links.vue'
import StreamedCard from './streamed-card.vue'
</script>

<template>
  <ChartProvider v-bind="config">
    <nav><GalleryLinks :links="typeLinks" /></nav>
    <nav>
      <template v-for="{ label, links } in otherLinks" :key="links[0]!.text">
        {{ label }} <GalleryLinks :links="links" />
      </template>
    </nav>
    <main>
      <template v-for="{ name, chart, width, streamed } in shown" :key="name">
        <StreamedCard
          v-if="streamed !== undefined"
          :name="`${name} (JSON)`"
          :chart="chart"
          :streamed="streamed"
          :playing="isPlaying"
        />
        <section v-else :data-story="name" :style="{ width: width && `${width}px` }">
          <h2>{{ name }}</h2>
          <div class="card"><Chart v-bind="chart" /></div>
        </section>
      </template>
    </main>
  </ChartProvider>
</template>
