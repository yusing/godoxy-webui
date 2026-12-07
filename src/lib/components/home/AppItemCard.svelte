<script lang="ts">
  import { goto } from '$app/navigation'
  import {
    ArrowLeft,
    ArrowRight,
    ChevronRight,
    EllipsisVertical,
    Eye,
    EyeOff,
    FolderInput,
    Gauge,
    Info,
    Moon,
    Pencil,
    Play,
    Plus,
    RotateCw,
    Square,
    Star,
  } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { HealthInfoWithoutDetail, HomepageItem } from '@/lib/api'
  import { api, normalizeGoDoxyError } from '@/lib/api-client'
  import AppIcon from '@/lib/components/common/AppIcon.svelte'
  import CategoryIcon from '@/lib/components/common/CategoryIcon.svelte'
  import HealthBadge from '@/lib/components/common/HealthBadge.svelte'
  import {
    getDockerHealthActionAvailability,
    getProxmoxActionAvailability,
  } from '@/lib/container-control'
  import { formatGoDuration, formatRoundedGoDuration } from '@/lib/format'
  import { parseProxmoxLxcStats, type ParsedProxmoxLxcStats } from '@/lib/stats-utils'
  import {
    ContextMenu,
    ContextMenuPrimitive,
    DropdownMenu,
    DropdownMenuPrimitive,
    toast,
  } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import { wsManager } from '@/lib/ws-manager.svelte'

  interface Props {
    item: HomepageItem
    health?: HealthInfoWithoutDetail | null
    categories: string[]
    active?: boolean
    cardIndex?: number
    themeAware?: boolean
    showCategoryPill?: boolean
    canReorder?: boolean
    isFirst?: boolean
    isLast?: boolean
    isDragging?: boolean
    isDropTarget?: boolean
    onSelect?: () => void
    onEdit: (item: HomepageItem) => void
    onMoveToCategory: (item: HomepageItem, category: string) => void
    onRequestNewCategory: (item: HomepageItem) => void
    onToggleVisible: (item: HomepageItem) => void
    onToggleFavorite: (item: HomepageItem) => void
    onMoveOrder?: (item: HomepageItem, delta: -1 | 1) => void
    onDragStart?: (item: HomepageItem, event: DragEvent) => void
    onDragOver?: (item: HomepageItem, event: DragEvent) => void
    onDrop?: (item: HomepageItem, event: DragEvent) => void
    onDragEnd?: () => void
  }

  let {
    item,
    health = null,
    categories,
    active = false,
    cardIndex = -1,
    themeAware = false,
    showCategoryPill = false,
    canReorder = false,
    isFirst = false,
    isLast = false,
    isDragging = false,
    isDropTarget = false,
    onSelect,
    onEdit,
    onMoveToCategory,
    onRequestNewCategory,
    onToggleVisible,
    onToggleFavorite,
    onMoveOrder,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
  }: Props = $props()

  let contextOpen = $state(false)
  let dropdownOpen = $state(false)
  let proxmoxStats = $state<ParsedProxmoxLxcStats | null>(null)
  let containerBusy = $state(false)

  const menuOpen = $derived(contextOpen || dropdownOpen)
  const hasDocker = $derived(Boolean(item.container_id?.trim()))
  const hasProxmox = $derived(Boolean(item.proxmox?.node && item.proxmox.vmid > 0))
  const hasContainerControls = $derived(hasDocker || hasProxmox)

  $effect(() => {
    if (!menuOpen || !hasProxmox || !item.proxmox) {
      proxmoxStats = null
      return
    }
    const { node, vmid } = item.proxmox
    const sub = wsManager.subscribe<string>({
      endpoint: `/proxmox/stats/${encodeURIComponent(node)}/${vmid}`,
      format: 'text',
      onMessage: (line) => {
        proxmoxStats = parseProxmoxLxcStats(line)
      },
    })
    return () => {
      sub.unsubscribe()
    }
  })

  const proxmoxAvail = $derived(getProxmoxActionAvailability(proxmoxStats?.status))
  const dockerAvail = $derived(getDockerHealthActionAvailability(health?.status))
  const canStart = $derived(hasProxmox ? proxmoxAvail.canStart : dockerAvail.canStart)
  const canStop = $derived(hasProxmox ? proxmoxAvail.canStop : dockerAvail.canStop)
  const canRestart = $derived(hasProxmox ? proxmoxAvail.canRestart : dockerAvail.canRestart)

  const displayName = $derived(item.name?.trim() || item.alias)
  const categoryLabel = $derived(
    item.category?.trim().toLowerCase() === 'others'
      ? i18n.t('home.categories.others')
      : item.category
  )
  const sleepLabel = $derived(
    health && typeof health.sleep_in === 'number' && health.sleep_in > 0
      ? formatRoundedGoDuration(health.sleep_in)
      : ''
  )
  const latencyLabel = $derived(
    health &&
      (health.status === 'healthy' || health.status === 'starting') &&
      typeof health.latency === 'number' &&
      Number.isFinite(health.latency) &&
      health.latency > 0
      ? formatGoDuration(health.latency)
      : ''
  )

  function trackLaunch() {
    onSelect?.()
    void api.homepage.itemClick({ which: item.alias }).catch(() => {})
  }

  async function runContainerAction(action: 'start' | 'stop' | 'restart') {
    if (containerBusy) return
    containerBusy = true
    try {
      let res: { data?: { message?: string } }
      if (hasDocker && item.container_id) {
        if (action === 'start') {
          res = await api.docker.start({ id: item.container_id })
        } else if (action === 'stop') {
          res = await api.docker.stop({ id: item.container_id })
        } else {
          res = await api.docker.restart({ id: item.container_id })
        }
      } else if (hasProxmox && item.proxmox) {
        if (action === 'start') {
          res = await api.proxmox.lxcStart(item.proxmox.node, item.proxmox.vmid)
        } else if (action === 'stop') {
          res = await api.proxmox.lxcStop(item.proxmox.node, item.proxmox.vmid)
        } else {
          res = await api.proxmox.lxcRestart(item.proxmox.node, item.proxmox.vmid)
        }
      } else {
        return
      }
      toast.success(res.data?.message || i18n.t(`home.actions.${action}Success`))
    } catch (err) {
      toast.error(normalizeGoDoxyError(err, i18n.t(`home.actions.${action}Failed`)).message)
    } finally {
      containerBusy = false
    }
  }

  function openDetails() {
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    void goto(`/routes/${encodeURIComponent(item.alias)}`)
  }

  const menuItemClass =
    'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-xs text-popover-foreground outline-none select-none cursor-pointer data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50'
  const separatorClass = 'my-1 h-px bg-border'
</script>

<ContextMenu bind:open={contextOpen}>
  {#snippet trigger({ props })}
    <div
      {...props}
      data-app-card-index={cardIndex >= 0 ? cardIndex : undefined}
      draggable={canReorder}
      ondragstart={(e) => {
        if (canReorder) onDragStart?.(item, e)
      }}
      ondragover={(e) => {
        if (canReorder) onDragOver?.(item, e)
      }}
      ondrop={(e) => {
        if (canReorder) onDrop?.(item, e)
      }}
      ondragend={() => {
        if (canReorder) onDragEnd?.()
      }}
      class={cn(
        'group relative flex items-center gap-3 rounded-xl border bg-card px-3.5 py-3 text-left shadow-xs transition-all select-none hover:border-primary/40 hover:bg-accent/30',
        active
          ? 'border-primary ring-2 ring-primary/25 bg-accent/25'
          : 'border-border/70',
        isDropTarget && 'border-primary border-dashed ring-2 ring-primary/40',
        isDragging && 'opacity-50',
        !item.show && 'opacity-75'
      )}
    >
      {#if item.url}
        <!-- eslint-disable svelte/no-navigation-without-resolve -->
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          data-app-card-link="true"
          onclick={trackLaunch}
          onauxclick={(e) => {
            if (e.button === 1) trackLaunch()
          }}
          class="flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none after:absolute after:inset-0 after:rounded-xl after:content-['']"
        >
          <AppIcon
            alias={item.alias}
            url={item.icon || undefined}
            name={displayName}
            size={36}
            {themeAware}
            class="bg-transparent!"
          />

          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5">
              <span class="truncate text-sm font-semibold leading-tight text-foreground">
                {displayName}
              </span>
              {#if item.favorite && item.show}
                <Star class="h-3 w-3 shrink-0 fill-warning text-warning" />
              {/if}
            </div>

            {#if item.description}
              <p class="mt-0.5 truncate text-xs text-muted-foreground" title={item.description}>
                {item.description}
              </p>
            {/if}

            {#if (showCategoryPill && categoryLabel) || latencyLabel || sleepLabel}
              <div class="mt-0.5 flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
                {#if showCategoryPill && categoryLabel}
                  <span class="inline-flex min-w-0 items-center gap-1">
                    <CategoryIcon category={item.category} class="h-3 w-3 shrink-0" />
                    <span class="truncate">{categoryLabel}</span>
                  </span>
                {/if}
                {#if latencyLabel}
                  <span class="inline-flex shrink-0 items-center gap-1 font-mono tabular-nums">
                    <Gauge class="h-3 w-3 shrink-0" />
                    <span>{latencyLabel}</span>
                  </span>
                {/if}
                {#if sleepLabel}
                  <span
                    class="inline-flex shrink-0 items-center gap-1 font-mono text-tone-napping tabular-nums"
                    title={i18n.t('home.sleepCountdown')}
                  >
                    <Moon class="h-3 w-3 shrink-0" />
                    <span>{sleepLabel}</span>
                  </span>
                {/if}
              </div>
            {/if}

            {#if item.widgets && item.widgets.length > 0}
              <div class="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                {#each item.widgets as w, idx (`${w.label}:${w.value}:${idx}`)}
                  <span
                    class="inline-flex items-center gap-1 rounded bg-muted/70 px-1.5 py-0.5 text-[10px] tabular-nums"
                  >
                    <span class="font-semibold text-foreground">{w.value}</span>
                    <span class="text-muted-foreground">{w.label}</span>
                  </span>
                {/each}
              </div>
            {/if}
          </div>
        </a>
        <!-- eslint-enable svelte/no-navigation-without-resolve -->
      {:else}
        <div class="flex min-w-0 flex-1 items-center gap-3">
          <AppIcon
            alias={item.alias}
            url={item.icon || undefined}
            name={displayName}
            size={36}
            {themeAware}
            class="bg-transparent!"
          />

          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5">
              <span class="truncate text-sm font-semibold leading-tight text-foreground">
                {displayName}
              </span>
              {#if item.favorite && item.show}
                <Star class="h-3 w-3 shrink-0 fill-warning text-warning" />
              {/if}
            </div>

            {#if item.description}
              <p class="mt-0.5 truncate text-xs text-muted-foreground" title={item.description}>
                {item.description}
              </p>
            {/if}

            {#if (showCategoryPill && categoryLabel) || latencyLabel || sleepLabel}
              <div class="mt-0.5 flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
                {#if showCategoryPill && categoryLabel}
                  <span class="inline-flex min-w-0 items-center gap-1">
                    <CategoryIcon category={item.category} class="h-3 w-3 shrink-0" />
                    <span class="truncate">{categoryLabel}</span>
                  </span>
                {/if}
                {#if latencyLabel}
                  <span class="inline-flex shrink-0 items-center gap-1 font-mono tabular-nums">
                    <Gauge class="h-3 w-3 shrink-0" />
                    <span>{latencyLabel}</span>
                  </span>
                {/if}
                {#if sleepLabel}
                  <span
                    class="inline-flex shrink-0 items-center gap-1 font-mono text-tone-napping tabular-nums"
                    title={i18n.t('home.sleepCountdown')}
                  >
                    <Moon class="h-3 w-3 shrink-0" />
                    <span>{sleepLabel}</span>
                  </span>
                {/if}
              </div>
            {/if}

            {#if item.widgets && item.widgets.length > 0}
              <div class="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                {#each item.widgets as w, idx (`${w.label}:${w.value}:${idx}`)}
                  <span
                    class="inline-flex items-center gap-1 rounded bg-muted/70 px-1.5 py-0.5 text-[10px] tabular-nums"
                  >
                    <span class="font-semibold text-foreground">{w.value}</span>
                    <span class="text-muted-foreground">{w.label}</span>
                  </span>
                {/each}
              </div>
            {/if}
          </div>
        </div>
      {/if}

      <div class="relative z-10 flex shrink-0 items-center gap-1 self-start">
        <HealthBadge status={health?.status} compact={true} />

        <DropdownMenu bind:open={dropdownOpen} align="end">
          {#snippet trigger({ props: btnProps })}
            <button
              {...btnProps}
              type="button"
              aria-label={i18n.t('home.actions.more')}
              class={cn(
                'inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 cursor-pointer',
                dropdownOpen
                  ? 'opacity-100'
                  : 'opacity-75 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
              )}
            >
              <EllipsisVertical class="h-3.5 w-3.5 shrink-0" />
            </button>
          {/snippet}

            <DropdownMenuPrimitive.Item onSelect={() => onEdit(item)} class={menuItemClass}>
              <Pencil class="h-3.5 w-3.5 text-muted-foreground" />
              <span>{i18n.t('home.actions.edit')}</span>
            </DropdownMenuPrimitive.Item>

            {#if canReorder && onMoveOrder}
              <DropdownMenuPrimitive.Item
                disabled={isFirst}
                onSelect={() => onMoveOrder(item, -1)}
                class={menuItemClass}
              >
                <ArrowLeft class="h-3.5 w-3.5 text-muted-foreground" />
                <span>{i18n.t('home.actions.moveEarlier')}</span>
              </DropdownMenuPrimitive.Item>
              <DropdownMenuPrimitive.Item
                disabled={isLast}
                onSelect={() => onMoveOrder(item, 1)}
                class={menuItemClass}
              >
                <ArrowRight class="h-3.5 w-3.5 text-muted-foreground" />
                <span>{i18n.t('home.actions.moveLater')}</span>
              </DropdownMenuPrimitive.Item>
            {/if}

            <DropdownMenuPrimitive.Sub>
              <DropdownMenuPrimitive.SubTrigger class={menuItemClass}>
                <FolderInput class="h-3.5 w-3.5 text-muted-foreground" />
                <span class="flex-1">{i18n.t('home.actions.moveTo')}</span>
                <ChevronRight class="h-3.5 w-3.5 text-muted-foreground" />
              </DropdownMenuPrimitive.SubTrigger>
              <DropdownMenuPrimitive.Portal>
                <DropdownMenuPrimitive.SubContent
                  class="z-50 min-w-40 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none"
                >
                  {#each categories as cat (cat)}
                    <DropdownMenuPrimitive.Item
                      disabled={cat === item.category && item.show}
                      onSelect={() => onMoveToCategory(item, cat)}
                      class={menuItemClass}
                    >
                      <span class="truncate">{cat}</span>
                    </DropdownMenuPrimitive.Item>
                  {/each}
                  {#if item.show}
                    <DropdownMenuPrimitive.Item
                      onSelect={() => onToggleVisible(item)}
                      class={menuItemClass}
                    >
                      <EyeOff class="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{i18n.t('home.categories.hidden')}</span>
                    </DropdownMenuPrimitive.Item>
                  {/if}
                  <DropdownMenuPrimitive.Separator class={separatorClass} />
                  <DropdownMenuPrimitive.Item
                    onSelect={() => onRequestNewCategory(item)}
                    class={menuItemClass}
                  >
                    <Plus class="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{i18n.t('home.actions.newCategory')}</span>
                  </DropdownMenuPrimitive.Item>
                </DropdownMenuPrimitive.SubContent>
              </DropdownMenuPrimitive.Portal>
            </DropdownMenuPrimitive.Sub>

            <DropdownMenuPrimitive.Item onSelect={() => onToggleVisible(item)} class={menuItemClass}>
              {#if item.show}
                <EyeOff class="h-3.5 w-3.5 text-muted-foreground" />
                <span>{i18n.t('home.actions.hide')}</span>
              {:else}
                <Eye class="h-3.5 w-3.5 text-muted-foreground" />
                <span>{i18n.t('home.actions.unhide')}</span>
              {/if}
            </DropdownMenuPrimitive.Item>

            {#if item.show}
              <DropdownMenuPrimitive.Item
                onSelect={() => onToggleFavorite(item)}
                class={menuItemClass}
              >
                <Star class="h-3.5 w-3.5 text-muted-foreground" />
                <span>
                  {item.favorite
                    ? i18n.t('home.actions.removeFavorite')
                    : i18n.t('home.actions.favorite')}
                </span>
              </DropdownMenuPrimitive.Item>
            {/if}

            <DropdownMenuPrimitive.Item onSelect={openDetails} class={menuItemClass}>
              <Info class="h-3.5 w-3.5 text-muted-foreground" />
              <span>{i18n.t('home.actions.details')}</span>
            </DropdownMenuPrimitive.Item>

            {#if hasContainerControls}
              <DropdownMenuPrimitive.Separator class={separatorClass} />
              <DropdownMenuPrimitive.Item
                disabled={containerBusy || !canStart}
                onSelect={() => void runContainerAction('start')}
                class={menuItemClass}
              >
                <Play class="h-3.5 w-3.5 text-tone-running" />
                <span>{i18n.t('home.actions.start')}</span>
              </DropdownMenuPrimitive.Item>
              <DropdownMenuPrimitive.Item
                disabled={containerBusy || !canStop}
                onSelect={() => void runContainerAction('stop')}
                class={menuItemClass}
              >
                <Square class="h-3.5 w-3.5 text-tone-stopped" />
                <span>{i18n.t('home.actions.stop')}</span>
              </DropdownMenuPrimitive.Item>
              <DropdownMenuPrimitive.Item
                disabled={containerBusy || !canRestart}
                onSelect={() => void runContainerAction('restart')}
                class={menuItemClass}
              >
                <RotateCw class="h-3.5 w-3.5 text-tone-starting" />
                <span>{i18n.t('home.actions.restart')}</span>
              </DropdownMenuPrimitive.Item>
            {/if}
        </DropdownMenu>
      </div>
    </div>
  {/snippet}

  <ContextMenuPrimitive.Item onSelect={() => onEdit(item)} class={menuItemClass}>
    <Pencil class="h-3.5 w-3.5 text-muted-foreground" />
    <span>{i18n.t('home.actions.edit')}</span>
  </ContextMenuPrimitive.Item>

  {#if canReorder && onMoveOrder}
    <ContextMenuPrimitive.Item
      disabled={isFirst}
      onSelect={() => onMoveOrder(item, -1)}
      class={menuItemClass}
    >
      <ArrowLeft class="h-3.5 w-3.5 text-muted-foreground" />
      <span>{i18n.t('home.actions.moveEarlier')}</span>
    </ContextMenuPrimitive.Item>
    <ContextMenuPrimitive.Item
      disabled={isLast}
      onSelect={() => onMoveOrder(item, 1)}
      class={menuItemClass}
    >
      <ArrowRight class="h-3.5 w-3.5 text-muted-foreground" />
      <span>{i18n.t('home.actions.moveLater')}</span>
    </ContextMenuPrimitive.Item>
  {/if}

  <ContextMenuPrimitive.Sub>
    <ContextMenuPrimitive.SubTrigger class={menuItemClass}>
      <FolderInput class="h-3.5 w-3.5 text-muted-foreground" />
      <span class="flex-1">{i18n.t('home.actions.moveTo')}</span>
      <ChevronRight class="h-3.5 w-3.5 text-muted-foreground" />
    </ContextMenuPrimitive.SubTrigger>
    <ContextMenuPrimitive.Portal>
      <ContextMenuPrimitive.SubContent
        class="z-50 min-w-40 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none"
      >
        {#each categories as cat (cat)}
          <ContextMenuPrimitive.Item
            disabled={cat === item.category && item.show}
            onSelect={() => onMoveToCategory(item, cat)}
            class={menuItemClass}
          >
            <span class="truncate">{cat}</span>
          </ContextMenuPrimitive.Item>
        {/each}
        {#if item.show}
          <ContextMenuPrimitive.Item
            onSelect={() => onToggleVisible(item)}
            class={menuItemClass}
          >
            <EyeOff class="h-3.5 w-3.5 text-muted-foreground" />
            <span>{i18n.t('home.categories.hidden')}</span>
          </ContextMenuPrimitive.Item>
        {/if}
        <ContextMenuPrimitive.Separator class={separatorClass} />
        <ContextMenuPrimitive.Item
          onSelect={() => onRequestNewCategory(item)}
          class={menuItemClass}
        >
          <Plus class="h-3.5 w-3.5 text-muted-foreground" />
          <span>{i18n.t('home.actions.newCategory')}</span>
        </ContextMenuPrimitive.Item>
      </ContextMenuPrimitive.SubContent>
    </ContextMenuPrimitive.Portal>
  </ContextMenuPrimitive.Sub>

  <ContextMenuPrimitive.Item onSelect={() => onToggleVisible(item)} class={menuItemClass}>
    {#if item.show}
      <EyeOff class="h-3.5 w-3.5 text-muted-foreground" />
      <span>{i18n.t('home.actions.hide')}</span>
    {:else}
      <Eye class="h-3.5 w-3.5 text-muted-foreground" />
      <span>{i18n.t('home.actions.unhide')}</span>
    {/if}
  </ContextMenuPrimitive.Item>

  {#if item.show}
    <ContextMenuPrimitive.Item onSelect={() => onToggleFavorite(item)} class={menuItemClass}>
      <Star class="h-3.5 w-3.5 text-muted-foreground" />
      <span>
        {item.favorite
          ? i18n.t('home.actions.removeFavorite')
          : i18n.t('home.actions.favorite')}
      </span>
    </ContextMenuPrimitive.Item>
  {/if}

  <ContextMenuPrimitive.Item onSelect={openDetails} class={menuItemClass}>
    <Info class="h-3.5 w-3.5 text-muted-foreground" />
    <span>{i18n.t('home.actions.details')}</span>
  </ContextMenuPrimitive.Item>

  {#if hasContainerControls}
    <ContextMenuPrimitive.Separator class={separatorClass} />
    <ContextMenuPrimitive.Item
      disabled={containerBusy || !canStart}
      onSelect={() => void runContainerAction('start')}
      class={menuItemClass}
    >
      <Play class="h-3.5 w-3.5 text-tone-running" />
      <span>{i18n.t('home.actions.start')}</span>
    </ContextMenuPrimitive.Item>
    <ContextMenuPrimitive.Item
      disabled={containerBusy || !canStop}
      onSelect={() => void runContainerAction('stop')}
      class={menuItemClass}
    >
      <Square class="h-3.5 w-3.5 text-tone-stopped" />
      <span>{i18n.t('home.actions.stop')}</span>
    </ContextMenuPrimitive.Item>
    <ContextMenuPrimitive.Item
      disabled={containerBusy || !canRestart}
      onSelect={() => void runContainerAction('restart')}
      class={menuItemClass}
    >
      <RotateCw class="h-3.5 w-3.5 text-tone-starting" />
      <span>{i18n.t('home.actions.restart')}</span>
    </ContextMenuPrimitive.Item>
  {/if}
</ContextMenu>

