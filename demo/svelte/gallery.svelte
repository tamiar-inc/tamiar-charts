<script lang="ts">
  import { Chart, ChartProvider } from '../../src/svelte/index.ts'
  import { config, isPlaying, otherLinks, shown, typeLinks } from '../page.ts'
  import GalleryLinks from './gallery-links.svelte'
  import StreamedCard from './streamed-card.svelte'
</script>

<ChartProvider {...config}>
  <nav><GalleryLinks links={typeLinks} /></nav>
  <nav>
    {#each otherLinks as { label, links } (links[0]!.text)}
      {label} <GalleryLinks {links} />
    {/each}
  </nav>
  <main>
    {#each shown as { name, chart, width, streamed } (name)}
      {#if streamed === undefined}
        <section data-story={name} style:width={width && `${width}px`}>
          <h2>{name}</h2>
          <div class="card"><Chart {...chart} /></div>
        </section>
      {:else}
        <StreamedCard name={`${name} (JSON)`} {chart} {streamed} playing={isPlaying} />
      {/if}
    {/each}
  </main>
</ChartProvider>
