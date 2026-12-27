<script lang="ts">
  import type { typeLinks } from '../page.ts'

  const { links }: { links: typeof typeLinks } = $props()
</script>

{#each links as { text, href, isChosen } (text)}
  <a {href} aria-current={isChosen || undefined}>{text}</a>{' '}
{/each}
