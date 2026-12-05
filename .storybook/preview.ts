import '../src/styles/app.css'
import type { Preview } from '@storybook/sveltekit'
import type { SupportedLocale } from '../src/i18n/index.svelte'
import StorybookDecorator from './StorybookDecorator.svelte'

const preview: Preview = {
  globalTypes: {
    theme: {
      name: 'Theme',
      description: 'Color theme for components',
      toolbar: {
        icon: 'mirror',
        items: [
          { value: 'dark', title: 'Dark', icon: 'moon' },
          { value: 'light', title: 'Light', icon: 'sun' },
        ],
        dynamicTitle: true,
      },
    },
    locale: {
      name: 'Locale',
      description: 'Active UI locale',
      toolbar: {
        icon: 'globe',
        items: [
          { value: 'en', title: 'English (en)' },
          { value: 'zh-CN', title: '简体中文 (zh-CN)' },
          { value: 'zh-TW', title: '繁體中文 (zh-TW)' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'dark',
    locale: 'en',
  },
  decorators: [
    (_story, context) => {
      const theme = context.globals.theme === 'light' ? 'light' : 'dark'
      const locale: SupportedLocale =
        context.globals.locale === 'zh-CN' || context.globals.locale === 'zh-TW'
          ? context.globals.locale
          : 'en'
      const layout =
        context.parameters.layout === 'fullscreen' || context.parameters.layout === 'centered'
          ? context.parameters.layout
          : 'padded'
      return {
        Component: StorybookDecorator,
        props: { theme, locale, layout },
      }
    },
  ],
  parameters: {
    layout: 'fullscreen',
    backgrounds: { disable: true },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      test: 'todo',
    },
    options: {
      storySort: {
        order: [
          'Foundation',
          'UI',
          'Common',
          'Shell',
          'Form',
          'Home',
          'Playground',
          'Config',
          'Routes',
          'Servers',
        ],
      },
    },
  },
}

export default preview
