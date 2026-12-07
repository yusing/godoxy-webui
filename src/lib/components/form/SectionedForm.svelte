<script lang="ts">
  import { replaceState } from '$app/navigation'
  import { page } from '$app/state'
  import type { Snippet } from 'svelte'
  import { SvelteMap } from 'svelte/reactivity'
  import { Badge, type BadgeVariant } from '@/lib/ui'
  import { cn } from '@/lib/utils'

  export interface FormSectionDef {
    id: string
    label: string
    description?: string
    dirty?: boolean
    badge?: string
    badgeVariant?: BadgeVariant
  }

  interface Props {
    sections: FormSectionDef[]
    activeSection?: string
    syncQueryParam?: string
    showNav?: boolean
    navPosition?: 'left' | 'top'
    scrollRoot?: HTMLElement | null
    onSectionChange?: (id: string) => void
    sectionContent: Snippet<[FormSectionDef]>
    class?: string
    contentClass?: string
  }

  let {
    sections,
    activeSection = $bindable(''),
    syncQueryParam,
    showNav = true,
    navPosition = 'left',
    scrollRoot = null,
    onSectionChange,
    sectionContent,
    class: className = '',
    contentClass = '',
  }: Props = $props()

  const sectionEls = new SvelteMap<string, HTMLElement>()
  let programmaticScrollUntil = 0
  let initialScrollSettled = false

  function registerSection(node: HTMLElement, id: string) {
    sectionEls.set(id, node)
    return {
      update(nextId: string) {
        if (nextId !== id) {
          sectionEls.delete(id)
          id = nextId
          sectionEls.set(id, node)
        }
      },
      destroy() {
        if (sectionEls.get(id) === node) {
          sectionEls.delete(id)
        }
      },
    }
  }

  function setActive(id: string, syncUrl = true) {
    if (!id || activeSection === id) return
    activeSection = id
    onSectionChange?.(id)
    if (syncUrl && syncQueryParam && typeof window !== 'undefined') {
      const nextUrl = new URL(page.url.href)
      if (nextUrl.searchParams.get(syncQueryParam) !== id) {
        nextUrl.searchParams.set(syncQueryParam, id)
        // eslint-disable-next-line svelte/no-navigation-without-resolve
        replaceState(nextUrl, page.state)
      }
    }
  }

  export function scrollToSection(id: string, behavior: ScrollBehavior = 'smooth'): void {
    const el = sectionEls.get(id)
    programmaticScrollUntil = Date.now() + 600
    setActive(id, true)
    if (el) {
      el.scrollIntoView({ behavior, block: 'start' })
    }
  }

  $effect(() => {
    if (sections.length === 0) return
    const exists = sections.some((s) => s.id === activeSection)
    if (!exists) {
      activeSection = sections[0]!.id
    }
  })

  $effect(() => {
    if (initialScrollSettled || !activeSection || sections.length === 0) return
    const el = sectionEls.get(activeSection)
    if (!el) return
    initialScrollSettled = true
    if (activeSection !== sections[0]!.id) {
      programmaticScrollUntil = Date.now() + 700
      el.scrollIntoView({ behavior: 'auto', block: 'start' })
    }
  })

  $effect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const ids = sections.map((s) => s.id)
    const nodes = ids.map((id) => sectionEls.get(id)).filter((el): el is HTMLElement => Boolean(el))
    if (nodes.length === 0) return

    const visibleRatios: Record<string, number> = Object.create(null)

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const secId = (entry.target as HTMLElement).dataset.sectionId
          if (!secId) continue
          if (entry.isIntersecting) {
            visibleRatios[secId] = entry.intersectionRatio
          } else {
            delete visibleRatios[secId]
          }
        }
        if (Date.now() < programmaticScrollUntil) return
        if (Object.keys(visibleRatios).length === 0) return

        for (const id of ids) {
          if (Object.hasOwn(visibleRatios, id)) {
            setActive(id, true)
            break
          }
        }
      },
      {
        root: scrollRoot,
        rootMargin: '-10% 0px -65% 0px',
        threshold: [0, 0.25, 0.5],
      }
    )

    for (const node of nodes) {
      observer.observe(node)
    }

    return () => {
      observer.disconnect()
    }
  })
</script>

<div
  class={cn(
    'flex min-w-0 flex-col gap-6',
    showNav && navPosition === 'left' && 'md:flex-row md:items-start',
    className
  )}
>
  {#if showNav && sections.length > 1}
    <nav
      aria-label="Form sections"
      class={cn(
        'sticky z-10 flex shrink-0 gap-1 overflow-x-auto border-b border-border bg-background/95 py-2 backdrop-blur-sm',
        scrollRoot === null ? 'top-12 md:top-16' : 'top-0 md:top-4',
        navPosition === 'left' &&
          'md:w-48 md:flex-col md:overflow-x-visible md:border-b-0 md:bg-transparent md:py-0 md:backdrop-blur-none'
      )}
    >
      {#each sections as section (section.id)}
        {@const isActive = activeSection === section.id}
        <button
          type="button"
          onclick={() => scrollToSection(section.id)}
          aria-current={isActive ? 'location' : undefined}
          class={cn(
            'inline-flex shrink-0 items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium whitespace-nowrap transition-colors cursor-pointer',
            isActive
              ? 'bg-secondary text-secondary-foreground'
              : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
          )}
        >
          <span class="truncate">{section.label}</span>
          {#if section.dirty}
            <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true"></span>
          {/if}
        </button>
      {/each}
    </nav>
  {/if}

  <div class={cn('min-w-0 flex-1 divide-y divide-border/60', contentClass)}>
    {#each sections as section (section.id)}
      <section
        use:registerSection={section.id}
        data-section-id={section.id}
        class={cn(
          'space-y-4 py-5 first:pt-0 last:pb-0',
          scrollRoot === null ? 'scroll-mt-16' : 'scroll-mt-14'
        )}
      >
        <div class="space-y-0.5 pb-1">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-sm font-semibold text-foreground">{section.label}</h2>
            {#if section.badge}
              <Badge variant={section.badgeVariant ?? 'muted'} class="text-[10px]">
                {section.badge}
              </Badge>
            {/if}
            {#if section.dirty}
              <span class="h-2 w-2 rounded-full bg-primary" aria-hidden="true"></span>
            {/if}
          </div>
          {#if section.description}
            <p class="text-xs text-muted-foreground">{section.description}</p>
          {/if}
        </div>
        {@render sectionContent(section)}
      </section>
    {/each}
  </div>
</div>
