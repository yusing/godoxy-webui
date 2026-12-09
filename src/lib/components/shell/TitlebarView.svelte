<script lang="ts">
  import { page } from '$app/state'
  import {
    BookOpen,
    Check,
    ExternalLink,
    FileCode2,
    Globe,
    LayoutGrid,
    LogOut,
    Menu,
    Monitor,
    Moon,
    Play,
    RefreshCw,
    Route,
    Search,
    Server,
    Settings,
    Sun,
  } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { docsUrl } from '@/lib/docs-url'
  import { languageController } from '@/lib/language.svelte'
  import type { UILanguage, UITheme } from '@/lib/persisted.svelte'
  import { performOIDCSafeLogout } from '@/lib/session-recovery'
  import { themeController } from '@/lib/theme.svelte'
  import { Button, DropdownMenu, DropdownMenuPrimitive, Sheet, Tooltip, toast } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import type { WSConnectionStatus } from '@/lib/ws-manager.svelte'

  interface Props {
    /** Aggregate WebSocket status shown in the connection pill. */
    wsStatus: WSConnectionStatus
    /** GoDoxy version text; the release link is hidden while empty. */
    version?: string
    /** Mobile navigation sheet state. */
    mobileMenuOpen?: boolean
    onOpenCommandPalette: () => void
    /** Called when the pill is clicked while reconnecting or offline. */
    onReconnect: () => void
  }

  let {
    wsStatus,
    version = '',
    mobileMenuOpen = $bindable(false),
    onOpenCommandPalette,
    onReconnect,
  }: Props = $props()

  let loggingOut = $state(false)

  const isDev = import.meta.env.DEV
  const releasesUrl = 'https://github.com/yusing/godoxy/releases'

  const navItems = $derived([
    { href: '/', label: i18n.t('nav.apps'), icon: LayoutGrid, exact: true, external: false },
    { href: '/config', label: i18n.t('nav.config'), icon: FileCode2, exact: false, external: false },
    { href: '/routes', label: i18n.t('nav.routes'), icon: Route, exact: false, external: false },
    { href: '/playground', label: i18n.t('nav.playground'), icon: Play, exact: false, external: false },
    { href: '/servers', label: i18n.t('nav.servers'), icon: Server, exact: false, external: false },
    { href: '/settings', label: i18n.t('nav.settings'), icon: Settings, exact: false, external: false },
    { href: docsUrl(version), label: i18n.t('nav.docs'), icon: BookOpen, exact: false, external: true },
  ])

  const languageOptions: { value: UILanguage; label: string }[] = [
    { value: 'system', label: 'System' },
    { value: 'en', label: 'English' },
    { value: 'zh-CN', label: '简体中文' },
    { value: 'zh-TW', label: '繁體中文' },
  ]

  const themeOptions = $derived<{ value: UITheme; label: string }[]>([
    { value: 'light', label: i18n.t('theme.light') },
    { value: 'dark', label: i18n.t('theme.dark') },
    { value: 'system', label: i18n.t('theme.system') },
  ])

  function isNavActive(href: string, exact: boolean): boolean {
    const pathname = page.url.pathname
    if (exact) return pathname === href
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  const wsStatusHint = $derived(
    wsStatus === 'connected'
      ? i18n.t('status.connectedHint')
      : wsStatus === 'idle'
        ? i18n.t('status.idleHint')
        : i18n.t('status.reconnectHint')
  )
  const wsPillStyles = $derived.by(() => {
    switch (wsStatus) {
      case 'idle':
        return {
          dot: 'bg-muted-foreground/60',
          pill: '',
          label: i18n.t('status.idle'),
        }
      case 'connected':
        return {
          dot: 'bg-tone-running',
          pill: '',
          label: i18n.t('status.connected'),
        }
      case 'reconnecting':
        return {
          dot: 'bg-tone-napping animate-pulse',
          pill: 'hover:bg-accent hover:text-foreground cursor-pointer',
          label: i18n.t('status.reconnecting'),
        }
      default:
        return {
          dot: 'bg-tone-stopped',
          pill: 'hover:bg-accent hover:text-foreground cursor-pointer',
          label: i18n.t('status.offline'),
        }
    }
  })

  const wsStatusLabels = $derived([
    i18n.t('status.idle'),
    i18n.t('status.connected'),
    i18n.t('status.reconnecting'),
    i18n.t('status.offline'),
  ])

  async function handleLogoutSubmit(event: SubmitEvent) {
    event.preventDefault()
    if (loggingOut) return
    const form = event.currentTarget as HTMLFormElement | null
    if (!form) return
    loggingOut = true
    try {
      const ok = await performOIDCSafeLogout(form)
      if (!ok) {
        loggingOut = false
        toast.error(i18n.t('auth.logoutFailed'))
      }
    } catch {
      loggingOut = false
      toast.error(i18n.t('auth.logoutFailed'))
    }
  }
</script>

<header
  class="sticky top-0 z-40 flex h-12 w-full shrink-0 items-center justify-between gap-2 border-b border-border bg-background/95 px-3 backdrop-blur-sm sm:px-4 xl:grid xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
>
  <!-- Left: Mobile menu trigger + Brand + Version. From xl, equal side tracks keep the nav at the
       true center; narrower screens lack room for two side tracks as wide as the right group. -->
  <div class="flex min-w-0 items-center gap-2">
    <Button
      variant="ghost"
      size="icon-sm"
      class="md:hidden"
      aria-label={i18n.t('nav.openMenu')}
      onclick={() => {
        mobileMenuOpen = true
      }}
    >
      <Menu class="h-4 w-4" />
    </Button>

    <!-- eslint-disable svelte/no-navigation-without-resolve -->
    <a
      href="/"
      class="flex items-center gap-2 rounded-md px-1 py-0.5 text-sm font-semibold tracking-tight text-foreground transition-colors hover:text-primary"
    >
      <img src="/icon0.svg" alt="" width="20" height="20" class="h-5 w-5 shrink-0" />
      <span class="truncate">{isDev ? 'GoDoxy (dev)' : i18n.t('app.title')}</span>
    </a>
    <!-- eslint-enable svelte/no-navigation-without-resolve -->

    {#if version}
      <a
        href={releasesUrl}
        target="_blank"
        rel="noopener noreferrer"
        class="hidden font-mono text-[11px] font-medium text-muted-foreground tabular-nums transition-colors hover:text-foreground sm:inline-flex"
      >
        {version}
      </a>
    {/if}
  </div>

  <!-- Center: Desktop navigation -->
  <!-- eslint-disable svelte/no-navigation-without-resolve -->
  <nav aria-label={i18n.t('nav.primary')} class="hidden items-center gap-0.5 md:flex">
    {#each navItems as item (item.href)}
      {#if item.external}
        <a
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <item.icon class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{item.label}</span>
          <ExternalLink class="h-3 w-3 opacity-60" />
        </a>
      {:else}
        {@const active = isNavActive(item.href, item.exact)}
        <a
          href={item.href}
          aria-current={active ? 'page' : undefined}
          class={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
            active
              ? 'bg-secondary text-secondary-foreground'
              : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
          )}
        >
          <item.icon class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{item.label}</span>
        </a>
      {/if}
    {/each}
  </nav>
  <!-- eslint-enable svelte/no-navigation-without-resolve -->

  <!-- Right: WS Pill, Command Palette, Language, Theme, Logout -->
  <div class="flex shrink-0 items-center justify-end gap-1 sm:gap-1.5">
    <Tooltip text={wsStatusHint}>
      {#snippet children({ props })}
        {@const triggerProps = props as { onclick?: (ev: MouseEvent) => void } & Record<string, unknown>}
        <button
          {...triggerProps}
          type="button"
          aria-label={wsStatusHint}
          onclick={(e) => {
            triggerProps.onclick?.(e)
            if (wsStatus !== 'connected' && wsStatus !== 'idle') {
              onReconnect()
            }
          }}
          class={cn(
            'inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium text-muted-foreground transition-colors',
            wsPillStyles.pill
          )}
        >
          <span class={cn('h-1.5 w-1.5 shrink-0 rounded-full', wsPillStyles.dot)}></span>
          <!-- Stack every status label in one cell and always reserve the icon slot so the pill
               keeps one width across states and the titlebar does not shift on reconnect. -->
          <span class="hidden text-left lg:inline-grid">
            {#each wsStatusLabels as label (label)}
              <span
                class={cn('col-start-1 row-start-1', label !== wsPillStyles.label && 'invisible')}
                aria-hidden={label !== wsPillStyles.label}
              >
                {label}
              </span>
            {/each}
          </span>
          <RefreshCw
            class={cn('h-3 w-3', (wsStatus === 'connected' || wsStatus === 'idle') && 'invisible')}
            aria-hidden="true"
          />
        </button>
      {/snippet}
    </Tooltip>

    <Button
      variant="outline"
      size="sm"
      class="h-8 gap-1.5 px-2 text-muted-foreground hover:text-foreground"
      aria-label={i18n.t('commandPalette.trigger')}
      onclick={onOpenCommandPalette}
    >
      <Search class="h-3.5 w-3.5" />
      <kbd
        class="hidden rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px] leading-none sm:inline-block"
      >
        ⌘K
      </kbd>
    </Button>

    <!-- Language Switcher -->
    <DropdownMenu>
      {#snippet trigger({ props })}
        <Button
          {...props}
          variant="ghost"
          size="icon-sm"
          aria-label={i18n.t('language.label')}
          class="hidden sm:inline-flex"
        >
          <Globe class="h-4 w-4" />
        </Button>
      {/snippet}
      {#each languageOptions as opt (opt.value)}
        <DropdownMenuPrimitive.Item
          onSelect={() => {
            languageController.setLanguage(opt.value)
          }}
          class="flex items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-xs outline-none select-none cursor-pointer data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
        >
          <span>{opt.value === 'system' ? i18n.t('language.system') : opt.label}</span>
          {#if languageController.preference === opt.value}
            <Check class="h-3.5 w-3.5 text-primary" />
          {/if}
        </DropdownMenuPrimitive.Item>
      {/each}
    </DropdownMenu>

    <!-- Theme Toggle -->
    <DropdownMenu>
      {#snippet trigger({ props })}
        <Button
          {...props}
          variant="ghost"
          size="icon-sm"
          aria-label={i18n.t('theme.label')}
          class="hidden sm:inline-flex"
        >
          {#if themeController.resolvedTheme === 'dark'}
            <Moon class="h-4 w-4" />
          {:else}
            <Sun class="h-4 w-4" />
          {/if}
        </Button>
      {/snippet}
      {#each themeOptions as opt (opt.value)}
        <DropdownMenuPrimitive.Item
          onSelect={() => {
            themeController.setTheme(opt.value)
          }}
          class="flex items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-xs outline-none select-none cursor-pointer data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
        >
          <span class="inline-flex items-center gap-2">
            {#if opt.value === 'light'}
              <Sun class="h-3.5 w-3.5" />
            {:else if opt.value === 'dark'}
              <Moon class="h-3.5 w-3.5" />
            {:else}
              <Monitor class="h-3.5 w-3.5" />
            {/if}
            {opt.label}
          </span>
          {#if themeController.preference === opt.value}
            <Check class="h-3.5 w-3.5 text-primary" />
          {/if}
        </DropdownMenuPrimitive.Item>
      {/each}
    </DropdownMenu>

    <!-- OIDC-Safe Logout Form (single button with aria-label="Logout" in en) -->
    <form method="post" action="/api/v1/auth/logout" onsubmit={handleLogoutSubmit}>
      <input type="hidden" name="csrf_token" value="" />
      <Tooltip text={i18n.t('app.logout')}>
        {#snippet children({ props })}
          <Button
            {...props}
            type="submit"
            variant="ghost"
            size="icon-sm"
            disabled={loggingOut}
            aria-label={i18n.t('app.logout')}
          >
            <LogOut class="h-4 w-4" />
          </Button>
        {/snippet}
      </Tooltip>
    </form>
  </div>
</header>

<!-- Mobile Navigation Sheet -->
<Sheet bind:open={mobileMenuOpen} side="left" title={i18n.t('app.title')}>
  <!-- eslint-disable svelte/no-navigation-without-resolve -->
  <div class="flex flex-col gap-4">
    {#if version}
      <a
        href={releasesUrl}
        target="_blank"
        rel="noopener noreferrer"
        onclick={() => {
          mobileMenuOpen = false
        }}
        class="inline-flex w-fit font-mono text-xs text-muted-foreground tabular-nums hover:text-foreground"
      >
        {version}
      </a>
    {/if}

    <nav aria-label={i18n.t('nav.primary')} class="flex flex-col gap-1">
      {#each navItems as item (item.href)}
        {#if item.external}
          <a
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          >
            <span class="inline-flex items-center gap-2">
              <item.icon class="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </span>
            <ExternalLink class="h-3.5 w-3.5 opacity-60" />
          </a>
        {:else}
          {@const active = isNavActive(item.href, item.exact)}
          <a
            href={item.href}
            aria-current={active ? 'page' : undefined}
            onclick={() => {
              mobileMenuOpen = false
            }}
            class={cn(
              'flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              active
                ? 'bg-secondary text-secondary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}
          >
            <item.icon class="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </a>
        {/if}
      {/each}
    </nav>
  <!-- eslint-enable svelte/no-navigation-without-resolve -->

    <div class="space-y-3 border-t border-border pt-3">
      <div class="space-y-1.5">
        <div class="text-xs font-medium text-muted-foreground">{i18n.t('language.label')}</div>
        <div class="grid grid-cols-2 gap-1.5">
          {#each languageOptions as opt (opt.value)}
            <Button
              variant={languageController.preference === opt.value ? 'secondary' : 'outline'}
              size="xs"
              onclick={() => {
                languageController.setLanguage(opt.value)
              }}
            >
              {opt.value === 'system' ? i18n.t('language.system') : opt.label}
            </Button>
          {/each}
        </div>
      </div>

      <div class="space-y-1.5">
        <div class="text-xs font-medium text-muted-foreground">{i18n.t('theme.label')}</div>
        <div class="grid grid-cols-3 gap-1.5">
          {#each themeOptions as opt (opt.value)}
            <Button
              variant={themeController.preference === opt.value ? 'secondary' : 'outline'}
              size="xs"
              onclick={() => {
                themeController.setTheme(opt.value)
              }}
            >
              {opt.label}
            </Button>
          {/each}
        </div>
      </div>
    </div>
  </div>
</Sheet>

