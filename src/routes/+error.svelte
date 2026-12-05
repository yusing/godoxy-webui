<script lang="ts">
  import { page } from '$app/state'
</script>

<main class="flex min-h-screen flex-col items-center justify-center gap-2 p-6 text-center">
  <h1 class="text-3xl font-semibold tabular-nums">{page.status}</h1>
  <p class="text-sm opacity-75">{page.error?.message ?? 'Unexpected error'}</p>
</main>
