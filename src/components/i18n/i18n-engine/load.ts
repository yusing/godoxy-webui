/*
 * Runtime locale data.
 * The build plugin validates the locale files and writes src/generated/i18n-catalog.json,
 * so this module stays bundler agnostic and also works under bun test.
 */

import generatedCatalog from '@/generated/i18n-catalog.json'
import type { Catalog } from './catalog'

export const catalog = generatedCatalog as Catalog
