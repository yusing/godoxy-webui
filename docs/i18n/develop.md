# WebUI i18n

The WebUI interface is translated at build time. Locale files are plain INI files, the key list is `keys.json`, and a Vite plugin validates everything and emits the runtime catalog.

## Layout

```text
src/components/i18n/
├── keys.json                        # authoritative key list
├── locales/
│   ├── lang-region.example.ini      # English fallback, the key source of truth
│   ├── en-US.ini                    # alias of the fallback, meta only
│   ├── zh-CN.ini
│   └── zh-TW.ini
├── i18n-engine/                     # parser, validation, catalog, runtime, build plugin
├── LanguageSelect.tsx               # language switcher used by the settings page
└── index.ts                         # public API
```

The command line tooling lives in `scripts/i18n/` at the repository root; it is build time code, so it is not bundled with the app.

`src/generated/i18n-catalog.json` is produced by the build and committed, so `tsc` and `bun test` work without a build.

## Key model

- A key is `<section>.<name>`, for example `common.save`.
- Sections and names only use lowercase letters, digits and underscores, and start with a letter.
- `keys.json` is the authority: an array of `{ "group": "<section>", "keys": [...] }`, sorted by group name, keys sorted inside each group.
- Page code uses the `i18n_` prefix: `t('i18n_common.save')`. The prefix exists only in page code; `keys.json` and locale files never contain it.

```json
[
    {
        "group": "common",
        "keys": ["cancel", "save"]
    }
]
```

`keys.json` stays human readable: it is never minified, but every `keys` array is kept on a single line.

## Locale files

```ini
[meta]
id=zh-CN
name=简体中文
for="GODOXY_VERSION"

[common]
save=保存
```

Locale files are developer side only. They are compiled into the WebUI bundle at build time and nothing is read from disk at runtime, so an end user or an operator cannot add, drop in or override a translation on a deployed instance: the languages a running WebUI can switch between are exactly the locales that were shipped with its build. Changing a translation always means changing the source and rebuilding, and when the WebUI is embedded in GoDoxy, rebuilding GoDoxy as well.

- The `[meta]` section is mandatory and strictly validated.
  - `id` looks like `en-US`.
  - `name` is the label shown in the language switcher.
  - `for` is either `GODOXY_VERSION` or a concrete version such as `v0.28.1`.
- File names carry no meaning: every `.ini` file in `locales/` is a locale, identified only by its `[meta]` section.
- `lang-region.example.ini` is the exception: it is the English fallback, it is not listed as a selectable language, and its keys must match `keys.json` exactly.
- A locale whose `id` equals the fallback id (`en-US.ini`) is an alias: it only needs `[meta]`, and every key resolves through the fallback.
- Missing or empty values in a translated locale fall back to the example locale at build time.

## Validation rules

`i18n:check` and the build plugin share one validation layer. Issues have two severities.

Errors (block the build, make `i18n:check` exit with code 1):

- `keys.json` is not an array of `{ group, keys }`, or a group/key violates the naming rules, or a group/key is duplicated.
- The example locale is missing, has an invalid `[meta]` section, or its key set differs from `keys.json` (missing key, extra key, empty value).
- A locale file cannot be parsed, has an invalid or incomplete `[meta]` section, or two locales declare the same `id`.
- Build plugin only: a page key used in the source code is not declared in `keys.json`.

Warnings (reported only):

- `keys.json` groups or keys are not sorted by name.
- A translated locale misses a key, has an empty value, or contains a key that `keys.json` does not declare.
- Sections or keys inside a locale file are not sorted by name.
- Build plugin only: a page key is declared but never used.

Ordering is a warning on purpose: `i18n:full` sorts the files away, so a release run never needs a manual fix.

## Commands

All four commands live behind `package.json` scripts and can also be called directly:

```bash
bun run i18n:check   # validate, never writes
bun run i18n:sync    # fill missing keys from the example locale
bun run i18n:sort    # sort keys.json and/or locale files
bun run i18n:full    # check + sync + sort
```

Output defaults to one line per message:

```text
[info][i18n:check]keys.json: 15 groups, 677 keys
[warn][i18n:check]zh-CN.ini: missing key "home.category_all"
[error][i18n:check]keys.json: duplicate group "common"
```

With `--JSON` the command prints exactly one compressed JSON object, which is convenient for scripts:

```json
{"command":"check","ok":true,"info":[],"warn":[],"error":[],"data":{"issues":{"error":0,"warn":0}}}
```

### i18n:check

Read only validation. Checks run serially and can be selected independently:

- `--keys` checks `keys.json` format and ordering.
- `--example` checks `lang-region.example.ini` against `keys.json`.
- `--ini` checks every translated locale: meta, completeness, ordering.

No target flag means all three. Exit code is 1 when an error is reported, 0 otherwise; warnings never fail the command.

### i18n:sync

Runs the equivalent of `i18n:check --keys --example` first and stops if it fails. Then it copies every missing key from the example locale into each translated locale, and finally runs `i18n:sort --ini`.

- `--file <name...>` limits the run to the given locale files, for example `--file zh-CN.ini zh-TW.ini`.
- Existing translations are never overwritten; new keys arrive with the English value and still need translating.
- Alias locales (`en-US.ini`) are skipped.

### i18n:sort

Sorts sections and keys by name; `[meta]` stays first and keeps its authored field order. It does nothing unless a target is given:

- `--keys` sorts `keys.json`.
- `--example` sorts the example locale.
- `--ini` sorts the translated locales.

### i18n:full

Runs `i18n:check` (all targets), then `i18n:sync`, then `i18n:sort` (all targets). Use it before a release; it aborts when the check reports an error.

## Build integration

The `build` script runs `bun run i18n:check` before `vite build`, so a normal build validates the locale files first.

`vite.config.ts` registers `i18nPlugin()` from `src/components/i18n/i18n-engine/vite-plugin.ts`, which repeats the same validation for a direct `vite build` (for example from shadowtree) and for `vite dev`. On every `vite dev` and `vite build` it:

1. runs the same validation as `i18n:check`;
2. adds the page key checks (unknown key used, declared key unused);
3. writes `src/generated/i18n-catalog.json` when the content changed;
4. aborts the build on errors and prints warnings otherwise.

Editing a locale file or `keys.json` during `vite dev` re-runs the validation and reloads the page.

## Runtime API

```tsx
import { useI18n } from '@/components/i18n'

export function SaveButton() {
  const { t } = useI18n()
  return <button>{t('i18n_common.save')}</button>
}
```

- `useI18n()` returns `{ locale, preference, languages, setLocale, t }` and re-renders when either value changes. `locale` is the resolved language, `preference` is what the user picked.
- `setLocale('zh-CN')` stores a concrete language; `setLocale(SYSTEM_PREFERENCE)` stores `system` and resolves to the browser language. While the preference is `system`, the provider listens to `languagechange` and follows the browser.
- `t(key, params)` interpolates `{name}` placeholders: `t('i18n_home.app_count', { count: 3 })`.
- Non-component code may import the module level `t`; it always reads the current locale, but it does not trigger a re-render, so rendered text must come from the hook.
- `I18nProvider` is mounted in `src/routes/__root.tsx`. The preference is stored in `localStorage` under `godoxy.locale` as `system` or a locale id, falls back to the browser languages, and keeps `<html lang>` in sync.
- The switcher lives only in Settings, in the appearance section. It lists "follow system" first and then every locale; the login page has no switcher and simply follows the stored preference.
- Unknown keys return the key itself, so a missing translation is visible instead of blank.

## Tests

37 tests cover the i18n layer:

- the engine: `document` (parsing, sorting, round-trip), `validate` (every rule and its severity), `catalog` (fallback merge, aliases, duplicate ids), `runtime` (lookup, interpolation, preferences);
- React: the provider following a stored preference, the switcher labels, and one translated page component;
- the tooling: `scripts/i18n/cli.test.ts` drives `check`, `sync` and `sort` against a fixture directory, and covers argument parsing plus the text and JSON reporters.

```bash
bun test                                   # whole suite
bun test src/components/i18n scripts/i18n  # i18n and tooling only
```

The tooling resolves its paths per call, so the tests point it at a fixture through `GODOXY_I18N_ROOT` instead of the real locale files.

## Workflows

Add a key:

1. add the name to the right group in `keys.json`;
2. add the English text to `lang-region.example.ini`;
3. use `t('i18n_<section>.<name>')` in the page;
4. run `bun run i18n:full` to sort the files and fill other locales.

Add a language:

1. copy `lang-region.example.ini` to a new file under `locales/`, for example `ja-JP.ini`;
2. fill `[meta]` with `id`, `name` and `for`;
3. translate the values, keeping keys and `{placeholder}` names untouched;
4. run `bun run i18n:full`.

This is a source level change: a new language ships with the next build and cannot be installed into a running instance.

Translate after an English change:

1. `bun run i18n:check` lists missing keys;
2. `bun run i18n:sync` fills them with English text;
3. translate the new entries;
4. `bun run i18n:full` to verify and sort.

## Out of scope

- The documentation site (`/docs`, MDX content and fumadocs own strings) stays English.
- JSON schema titles and descriptions under `src/types/godoxy/` are generated from the backend and are not translated, so config editor field labels that come from the schema stay English.
- The rules cheatsheet in the playground (`src/generated/rules-cheatsheet.json`) is generated data and has no keys yet.
- Test files, code samples, data values, CSS classes and API field names are not translated.
