<script lang="ts">
  import { getContext } from 'svelte'

  const count = getContext<{ value: number }>('count')
</script>

<button type="button" class="menu-item" onclick={() => count.value++}>Add</button>
