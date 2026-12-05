<script lang="ts">
  import { BookOpen, Check, Copy, Search } from '@lucide/svelte'
  import { SvelteMap } from 'svelte/reactivity'
  import cheatsheetRaw from '@/generated/rules-cheatsheet.json'
  import { i18n } from '@/i18n/index.svelte'
  import { Badge, Card, Input } from '@/lib/ui'
  import { cn } from '@/lib/utils'

  interface CheatsheetArg {
    name: string
    description: string
  }

  interface CheatsheetEntry {
    id: string
    name: string
    kind: string
    summary: string
    description?: string[]
    syntax: string
    examples?: string[]
    args?: CheatsheetArg[]
    aliases?: string[]
    phase?: string
    terminates?: boolean
    tags?: string[]
  }

  interface CheatsheetSection {
    id: string
    title: string
    description?: string
    entries: CheatsheetEntry[]
  }

  const sections = (cheatsheetRaw as { sections: CheatsheetSection[] }).sections

  let searchQuery = $state('')
  let activeSectionId = $state(sections[0]?.id ?? '')
  let scrollEl = $state<HTMLDivElement | null>(null)
  let copiedExample = $state<string | null>(null)

  const sectionElements = new SvelteMap<string, HTMLElement>()

  function registerSection(node: HTMLElement, id: string) {
    sectionElements.set(id, node)
    return {
      destroy() {
        if (sectionElements.get(id) === node) {
          sectionElements.delete(id)
        }
      },
    }
  }

  const filteredSections = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return sections
    return sections
      .map((section) => {
        const secTitle = i18n.tCheatsheet(`sections.${section.id}.title`, section.title).toLowerCase()
        if (secTitle.includes(q)) return section
        const matchingEntries = section.entries.filter((entry) => {
          const summary = i18n
            .tCheatsheet(`entries.${entry.id}.summary`, entry.summary)
            .toLowerCase()
          return (
            entry.name.toLowerCase().includes(q) ||
            entry.syntax.toLowerCase().includes(q) ||
            summary.includes(q) ||
            (entry.aliases ?? []).some((a) => a.toLowerCase().includes(q)) ||
            (entry.tags ?? []).some((t) => t.toLowerCase().includes(q)) ||
            (entry.args ?? []).some((a) => a.name.toLowerCase().includes(q))
          )
        })
        return { ...section, entries: matchingEntries }
      })
      .filter((s) => s.entries.length > 0)
  })

  $effect(() => {
    const root = scrollEl
    const visible = filteredSections
    if (!root || visible.length === 0 || typeof IntersectionObserver === 'undefined') return

    if (!visible.some((s) => s.id === activeSectionId)) {
      activeSectionId = visible[0]!.id
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = (entry.target as HTMLElement).dataset.sectionId
            if (id) activeSectionId = id
          }
        }
      },
      { root, rootMargin: '-10% 0px -75% 0px', threshold: 0 }
    )

    for (const sec of visible) {
      const el = sectionElements.get(sec.id)
      if (el) observer.observe(el)
    }

    return () => {
      observer.disconnect()
    }
  })

  function scrollToSection(id: string) {
    activeSectionId = id
    const el = sectionElements.get(id)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function copyExample(text: string) {
    try {
      await navigator.clipboard?.writeText(text)
      copiedExample = text
      setTimeout(() => {
        if (copiedExample === text) copiedExample = null
      }, 1500)
    } catch {
      // ignore clipboard failures
    }
  }
</script>

<Card contentClass="p-0">
  {#snippet header()}
    <div class="space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <BookOpen class="h-4 w-4 text-muted-foreground" />
          <h2 class="text-sm font-semibold text-foreground">
            {i18n.t('playground.quickRef.title')}
          </h2>
        </div>
      </div>

      <div class="relative">
        <Search class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          bind:value={searchQuery}
          placeholder={i18n.t('playground.quickRef.searchPlaceholder')}
          class="h-8 pl-8 text-xs"
        />
      </div>

      {#if filteredSections.length > 0}
        <div class="flex flex-wrap items-center gap-1">
          {#each filteredSections as sec (sec.id)}
            <button
              type="button"
              onclick={() => scrollToSection(sec.id)}
              class={cn(
                'rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer',
                activeSectionId === sec.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              {i18n.tCheatsheet(`sections.${sec.id}.title`, sec.title)}
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {/snippet}

  <div bind:this={scrollEl} class="max-h-[420px] space-y-5 overflow-y-auto p-4">
    {#if filteredSections.length === 0}
      <p class="py-6 text-center text-xs text-muted-foreground">
        {i18n.t('playground.quickRef.noMatches')}
      </p>
    {:else}
      {#each filteredSections as sec (sec.id)}
        <section use:registerSection={sec.id} data-section-id={sec.id} class="space-y-2.5">
          <div>
            <h3 class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {i18n.tCheatsheet(`sections.${sec.id}.title`, sec.title)}
            </h3>
            {#if sec.description}
              <p class="mt-0.5 text-xs text-muted-foreground">
                {i18n.tCheatsheet(`sections.${sec.id}.description`, sec.description)}
              </p>
            {/if}
          </div>

          <div class="space-y-2">
            {#each sec.entries as entry (entry.id)}
              <div class="rounded-md border border-border bg-muted/20 p-3 space-y-1.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  <code class="font-mono text-xs font-semibold text-foreground">{entry.name}</code>
                  {#if entry.aliases && entry.aliases.length > 0}
                    {#each entry.aliases as alias (alias)}
                      <Badge variant="outline" class="font-mono text-[10px]">{alias}</Badge>
                    {/each}
                  {/if}
                  {#if entry.phase}
                    <Badge variant="info" class="text-[10px]">
                      {i18n.t('playground.quickRef.phase')}: {entry.phase}
                    </Badge>
                  {/if}
                  {#if entry.terminates}
                    <Badge variant="warning" class="text-[10px]">
                      {i18n.t('playground.quickRef.terminates')}
                    </Badge>
                  {/if}
                </div>

                <p class="text-xs text-muted-foreground">
                  {i18n.tCheatsheet(`entries.${entry.id}.summary`, entry.summary)}
                </p>

                <pre
                  class="overflow-x-auto rounded bg-card px-2 py-1 font-mono text-[11px] text-foreground border border-border/60"
                >{entry.syntax}</pre>

                {#if entry.args && entry.args.length > 0}
                  <ul class="space-y-0.5 pl-1 text-[11px] text-muted-foreground">
                    {#each entry.args as arg (arg.name)}
                      <li>
                        <code class="font-mono font-medium text-foreground">{arg.name}</code>
                        <span> — </span>
                        <span>
                          {i18n.tCheatsheet(
                            `entries.${entry.id}.args.${arg.name}`,
                            arg.description
                          )}
                        </span>
                      </li>
                    {/each}
                  </ul>
                {/if}

                {#if entry.examples && entry.examples.length > 0}
                  <div class="space-y-1 pt-0.5">
                    {#each entry.examples as example (example)}
                      <div class="flex items-center justify-between gap-2 rounded bg-background/70 px-2 py-1">
                        <code class="min-w-0 truncate font-mono text-[11px] text-foreground">
                          {example}
                        </code>
                        <button
                          type="button"
                          onclick={() => void copyExample(example)}
                          aria-label={i18n.t('servers.addAgent.copy')}
                          class="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
                        >
                          {#if copiedExample === example}
                            <Check class="h-3 w-3 text-success" />
                          {:else}
                            <Copy class="h-3 w-3" />
                          {/if}
                        </button>
                      </div>
                    {/each}
                  </div>
                {/if}
              </div>
            {/each}
          </div>
        </section>
      {/each}
    {/if}
  </div>
</Card>
