<script setup lang="ts">
import { onUnmounted, shallowRef } from 'vue'
import { Chart, ChartProvider } from '../../src/vue/index.ts'
import { currentPage, onPageChange } from '../page.ts'
import StreamedCard from './streamed-card.vue'

const page = shallowRef(currentPage())
onUnmounted(onPageChange(() => (page.value = currentPage())))
</script>

<template>
  <ChartProvider v-bind="page.config">
    <main :key="page.view">
      <div v-for="{ title, stories } in page.groups" :id="title" :key="title">
        <h2>{{ title }}</h2>
        <div class="stories">
          <template v-for="story in stories" :key="story.name">
            <StreamedCard
              v-if="story.streamed !== undefined"
              :name="`${story.name} (JSON)`"
              :chart="story.chart"
              :streamed="story.streamed"
              :playing="page.isPlaying"
            />
            <section
              v-else
              :data-story="story.name"
              :style="{ width: story.width && `${story.width}px` }"
            >
              <h3>{{ story.name }}</h3>
              <div class="card"><Chart v-bind="story.chart" /></div>
            </section>
          </template>
        </div>
      </div>
    </main>
  </ChartProvider>
</template>
