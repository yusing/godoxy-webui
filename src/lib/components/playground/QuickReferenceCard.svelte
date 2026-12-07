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

  interface Props {
    /** Filter text for the reference list; bind to drive it from outside. */
    searchQuery?: string
  }

  let { searchQuery = $bindable('') }: Props = $props()

  const sections = (cheatsheetRaw as { sections: CheatsheetSection[] }).sections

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
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <BookOpen class="h-4 w-4 text-muted-foreground" />
        <h2 class="text-sm font-semibold text-foreground">
          {i18n.t('playground.quickRef.title')}
        </h2>
      </div>

      <div class="relative w-full sm:w-64">
        <Search class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          bind:value={searchQuery}
          placeholder={i18n.t('playground.quickRef.searchPlaceholder')}
          class="h-8 pl-8 text-xs"
        />
      </div>
    </div>
  {/snippet}

  {#if filteredSections.length === 0}
    <p class="py-8 text-center text-xs text-muted-foreground">
      {i18n.t('playground.quickRef.noMatches')}
    </p>
  {:else}
    <div class="flex flex-col sm:flex-row">
      <nav
        aria-label={i18n.t('playground.quickRef.title')}
        class="flex shrink-0 flex-wrap gap-1 border-b border-border/50 px-3 py-2.5 sm:w-44 sm:flex-col sm:flex-nowrap sm:border-r sm:border-b-0 sm:px-3 sm:py-3"
      >
        {#each filteredSections as sec (sec.id)}
          <button
            type="button"
            onclick={() => scrollToSection(sec.id)}
            class={cn(
              'rounded-md px-2 py-1.5 text-left text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer',
              activeSectionId === sec.id
                ? 'bg-accent text-foreground'
                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            )}
          >
            {i18n.tCheatsheet(`sections.${sec.id}.title`, sec.title)}
          </button>
        {/each}
      </nav>

      <div bind:this={scrollEl} class="max-h-[440px] min-w-0 flex-1 divide-y divide-border/50 overflow-y-auto">
        {#each filteredSections as sec (sec.id)}
          <section use:registerSection={sec.id} data-section-id={sec.id}>
            <div class="sticky top-0 z-10 border-b border-border/40 bg-card/95 px-4 py-2">
              <h3 class="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {i18n.tCheatsheet(`sections.${sec.id}.title`, sec.title)}
              </h3>
            </div>

            <div class="divide-y divide-border/40">
              {#each sec.entries as entry (entry.id)}
                {@const singleSelfExample =
                  entry.examples?.length === 1 && entry.examples[0]?.trim() === entry.name.trim()}
                <div class="space-y-1.5 px-4 py-3">
                  <div class="flex flex-wrap items-center justify-between gap-1.5">
                    <div class="flex min-w-0 flex-wrap items-center gap-1.5">
                      {#if singleSelfExample}
                        <button
                          type="button"
                          onclick={() => void copyExample(entry.name)}
                          title={i18n.t('servers.addAgent.copy')}
                          class="inline-flex items-center gap-1.5 rounded bg-muted/50 px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground transition-colors hover:bg-muted cursor-pointer"
                        >
                          <span>{entry.name}</span>
                          {#if copiedExample === entry.name}
                            <Check class="h-3 w-3 shrink-0 text-success" />
                          {:else}
                            <Copy class="h-3 w-3 shrink-0 text-muted-foreground" />
                          {/if}
                        </button>
                      {:else}
                        <code class="font-mono text-xs font-semibold text-foreground">{entry.name}</code>
                      {/if}
                      {#if entry.syntax.trim() !== entry.name.trim()}
                        <code class="rounded bg-muted/60 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                          {entry.syntax}
                        </code>
                      {/if}
                      {#if entry.aliases && entry.aliases.length > 0}
                        {#each entry.aliases as alias (alias)}
                          <Badge variant="outline" class="font-mono text-[10px]">{alias}</Badge>
                        {/each}
                      {/if}
                    </div>
                    <div class="flex shrink-0 items-center gap-1">
                      {#if entry.phase}
                        <Badge variant="info" class="text-[10px]">
                          {entry.phase}
                        </Badge>
                      {/if}
                      {#if entry.terminates}
                        <Badge variant="warning" class="text-[10px]">
                          {i18n.t('playground.quickRef.terminates')}
                        </Badge>
                      {/if}
                    </div>
                  </div>

                  <p class="text-xs leading-snug text-muted-foreground">
                    {i18n.tCheatsheet(`entries.${entry.id}.summary`, entry.summary)}
                  </p>

                  {#if entry.description && entry.description.length > 0}
                    <details class="text-[11px] text-muted-foreground">
                      <summary class="cursor-pointer select-none font-medium text-foreground/80 hover:text-foreground">
                        {i18n.t('playground.quickRef.details')}
                      </summary>
                      <div class="mt-1 space-y-1 border-l-2 border-border pl-2.5">
                        {#each entry.description as paragraph, pIdx (pIdx)}
                          <p class="leading-relaxed">
                            {i18n.tCheatsheet(`entries.${entry.id}.description.${pIdx}`, paragraph)}
                          </p>
                        {/each}
                      </div>
                    </details>
                  {/if}

                  {#if entry.args && entry.args.length > 0}
                    <div class="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      {#each entry.args as arg (arg.name)}
                        <span>
                          <code class="font-mono font-medium text-foreground">{arg.name}</code>: {i18n.tCheatsheet(
                            `entries.${entry.id}.args.${arg.name}`,
                            arg.description
                          )}
                        </span>
                      {/each}
                    </div>
                  {/if}

                  {#if entry.examples && entry.examples.length > 0 && !singleSelfExample}
                    <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {#each entry.examples as example (example)}
                        <button
                          type="button"
                          onclick={() => void copyExample(example)}
                          title={i18n.t('servers.addAgent.copy')}
                          class="inline-flex max-w-full items-center gap-1.5 rounded bg-muted/45 px-2 py-0.5 font-mono text-[11px] text-foreground transition-colors hover:bg-muted cursor-pointer"
                        >
                          <span class="truncate">{example}</span>
                          {#if copiedExample === example}
                            <Check class="h-3 w-3 shrink-0 text-success" />
                          {:else}
                            <Copy class="h-3 w-3 shrink-0 text-muted-foreground" />
                          {/if}
                        </button>
                      {/each}
                    </div>
                  {/if}
                </div>
              {/each}
            </div>
          </section>
        {/each}
      </div>
    </div>
  {/if}
</Card>
