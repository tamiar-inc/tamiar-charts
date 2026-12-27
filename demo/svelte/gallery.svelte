<script lang="ts">
  import { onDestroy } from 'svelte'
  import { Chart, ChartProvider } from '../../src/svelte/index.ts'
  import { currentPage, onPageChange } from '../page.ts'
  import StreamedCard from './streamed-card.svelte'

  let page = $state.raw(currentPage())
  onDestroy(onPageChange(() => (page = currentPage())))
</script>

<ChartProvider {...page.config}>
  {#key page.view}
    <main>
      {#each page.groups as { title, stories } (title)}
        <div id={title}>
          <h2>{title}</h2>
          <div class="stories">
            {#each stories as story (story.name)}
              {#if story.streamed === undefined}
                <section data-story={story.name} style:width={story.width && `${story.width}px`}>
                  <h3>{story.name}</h3>
                  <div class="card"><Chart {...story.chart} /></div>
                </section>
              {:else}
                <StreamedCard
                  name={`${story.name} (JSON)`}
                  chart={story.chart}
                  streamed={story.streamed}
                  playing={page.isPlaying}
                />
              {/if}
            {/each}
          </div>
        </div>
      {/each}
    </main>
  {/key}
</ChartProvider>
