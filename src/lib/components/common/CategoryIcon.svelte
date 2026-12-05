<script lang="ts">
  import {
    Brain,
    Cloud,
    Container,
    Cpu,
    Database,
    EyeOff,
    FileText,
    Globe,
    Grid3x3,
    HardDrive,
    Home,
    Image,
    Link,
    Monitor,
    Music,
    Network,
    Rss,
    Server,
    Settings,
    Shield,
    Star,
    Tv,
    Video,
    Wrench,
    Zap,
  } from '@lucide/svelte'
  import type { Component } from 'svelte'
  import { cn } from '@/lib/utils'

  interface Props {
    category: string
    class?: string
  }

  let { category, class: className = 'h-4 w-4' }: Props = $props()

  const ICON_MAP = new Map<string, Component<{ class?: string }>>([
    ['favorites', Star],
    ['all', Grid3x3],
    ['hidden', EyeOff],
    ['system', Settings],
    ['development', Database],
    ['monitoring', Monitor],
    ['security', Shield],
    ['media', Image],
    ['music', Music],
    ['video', Video],
    ['streaming', Tv],
    ['docker', Container],
    ['container-management', Server],
    ['networking', Network],
    ['storage', HardDrive],
    ['hardware', Cpu],
    ['cloud', Cloud],
    ['tools', Wrench],
    ['home', Home],
    ['documents', FileText],
    ['rss', Rss],
    ['load-balanced', Link],
    ['artificial-intelligence', Brain],
    ['torrenting', Zap],
    ['browsers', Globe],
    ['web', Globe],
  ])

  const normalized = $derived(category.toLowerCase().replace(/\s+/g, ''))
  const Icon = $derived(ICON_MAP.get(normalized) ?? Grid3x3)
</script>

<Icon class={cn('shrink-0', className)} />

