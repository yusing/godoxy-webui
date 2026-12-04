# WebUI 国际化

WebUI 界面在构建时完成翻译。语言文件是纯 INI 文件,键列表是 `keys.json`,并由一个 Vite 插件校验全部内容并产出运行时目录。

## 目录结构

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

命令行工具位于仓库根目录的 `scripts/i18n/`,属于构建期代码,不会打包进应用。

`src/generated/i18n-catalog.json` 由构建产出并提交到仓库,因此无需构建即可运行 `tsc` 和 `bun test`。

## 键模型

- 键的形式是 `<section>.<name>`,例如 `common.save`。
- 分区和名称只能使用小写字母、数字和下划线,并且以字母开头。
- `keys.json` 是权威来源: 一个 `{ "group": "<section>", "keys": [...] }` 数组,按 group 名称排序,每个 group 内部的键也排序。
- 页面代码使用 `i18n_` 前缀: `t('i18n_common.save')`。该前缀只存在于页面代码中;`keys.json` 和语言文件从不包含它。

```json
[
    {
        "group": "common",
        "keys": ["cancel", "save"]
    }
]
```

`keys.json` 保持人类可读: 它从不被压缩,但每个 `keys` 数组都保持在一行内。

## 语言文件

```ini
[meta]
id=zh-CN
name=简体中文
for="GODOXY_VERSION"

[common]
save=保存
```

语言文件只能由开发者提供。它们在构建期被打包进 WebUI 产物,运行时不会读取任何外部语言文件,因此终端用户或部署运维无法为已部署实例新增、投放或覆盖翻译: 运行中的 WebUI 能切换的语言,就是其构建产物里已经包含的那些。新增或修改翻译都必须改源码并重新构建;WebUI 内嵌进 GoDoxy 时,还要重新构建 GoDoxy。

- `[meta]` 分区是必需的,并会被严格校验。
  - `id` 形如 `en-US`。
  - `name` 是语言切换器中显示的标签。
  - `for` 是 `GODOXY_VERSION` 或一个具体版本,例如 `v0.28.1`。
- 文件名不携带任何含义: `locales/` 下的每个 `.ini` 文件都是一个语言,仅通过其 `[meta]` 分区来识别。
- `lang-region.example.ini` 是例外: 它是英文兜底,不会作为可选语言列出,其键必须与 `keys.json` 完全一致。
- `id` 等于兜底 id 的语言 (`en-US.ini`) 是别名: 它只需要 `[meta]`,所有键都通过兜底解析。
- 翻译语言中缺失或为空的值会在构建时兜底到示例语言。

## 校验规则

`i18n:check` 与构建插件共用同一层校验。问题分为两个严重级别。

错误 (阻断构建,使 `i18n:check` 以退出码 1 结束):

- `keys.json` 不是 `{ group, keys }` 数组,或者某个 group/键违反命名规则,或者某个 group/键重复。
- 示例语言缺失、`[meta]` 分区无效,或其键集合与 `keys.json` 不一致 (缺键、多余键、空值)。
- 某个语言文件无法解析、`[meta]` 分区无效或不完整,或两个语言声明了相同的 `id`。
- 仅构建插件: 源码中使用的页面键未在 `keys.json` 中声明。

警告 (仅报告):

- `keys.json` 的 group 或键未按名称排序。
- 某个翻译语言缺少键、存在空值,或包含 `keys.json` 未声明的键。
- 语言文件内的分区或键未按名称排序。
- 仅构建插件: 某个页面键已声明但从未使用。

排序被有意设为警告: `i18n:full` 会把文件排好序,因此发布流程永远不需要手工修正。

## 命令

四个命令都挂在 `package.json` 脚本后面,也可以直接调用:

```bash
bun run i18n:check   # validate, never writes
bun run i18n:sync    # fill missing keys from the example locale
bun run i18n:sort    # sort keys.json and/or locale files
bun run i18n:full    # check + sync + sort
```

输出默认每条消息一行:

```text
[info][i18n:check]keys.json: 15 groups, 677 keys
[warn][i18n:check]zh-CN.ini: missing key "home.category_all"
[error][i18n:check]keys.json: duplicate group "common"
```

使用 `--JSON` 时,命令只打印一个压缩的 JSON 对象,便于脚本处理:

```json
{"command":"check","ok":true,"info":[],"warn":[],"error":[],"data":{"issues":{"error":0,"warn":0}}}
```

### i18n:check

只读校验。各项检查串行执行,并且可以独立选择:

- `--keys` 检查 `keys.json` 的格式和排序。
- `--example` 用 `keys.json` 校验 `lang-region.example.ini`。
- `--ini` 检查每个翻译语言: meta、完整性、排序。

不带任何目标标志表示三者全做。报告错误时退出码为 1,否则为 0;警告永远不会让命令失败。

### i18n:sync

先执行等同于 `i18n:check --keys --example` 的检查,失败则停止。然后把示例语言中每个缺失的键复制到各个翻译语言,最后执行 `i18n:sort --ini`。

- `--file <name...>` 将运行限制在给定的语言文件,例如 `--file zh-CN.ini zh-TW.ini`。
- 已有翻译永远不会被覆盖;新增的键会带着英文值进入,仍需翻译。
- 别名语言 (`en-US.ini`) 会被跳过。

### i18n:sort

按名称对分区和键排序;`[meta]` 始终排在首位,并保持作者书写的字段顺序。未给出目标时它什么都不做:

- `--keys` 排序 `keys.json`。
- `--example` 排序示例语言。
- `--ini` 排序翻译语言。

### i18n:full

依次执行 `i18n:check` (全部目标)、`i18n:sync`、`i18n:sort` (全部目标)。发布前使用它;当检查报告错误时它会中止。

## 构建集成

`build` 脚本会先执行 `bun run i18n:check`,再执行 `vite build`,因此常规构建会先校验语言文件。

`vite.config.ts` 注册来自 `src/components/i18n/i18n-engine/vite-plugin.ts` 的 `i18nPlugin()`,它针对直接执行的 `vite build` (例如由 shadowtree 触发) 与 `vite dev` 重复同一套校验。每次 `vite dev` 和 `vite build` 时,它会:

1. 执行与 `i18n:check` 相同的校验;
2. 追加页面键检查 (使用了未知键、已声明的键未被使用);
3. 在内容变化时写入 `src/generated/i18n-catalog.json`;
4. 出错时中止构建,否则打印警告。

在 `vite dev` 期间编辑语言文件或 `keys.json` 会重新执行校验并重载页面。

## 运行时 API

```tsx
import { useI18n } from '@/components/i18n'

export function SaveButton() {
  const { t } = useI18n()
  return <button>{t('i18n_common.save')}</button>
}
```

- `useI18n()` 返回 `{ locale, preference, languages, setLocale, t }`,两者任一变化都会重新渲染。`locale` 是解析后的语言,`preference` 是用户选择的值。
- `setLocale('zh-CN')` 保存具体语言;`setLocale(SYSTEM_PREFERENCE)` 保存 `system` 并解析为浏览器语言。偏好为 `system` 时,provider 会监听 `languagechange` 跟随浏览器。
- `t(key, params)` 会插值 `{name}` 占位符: `t('i18n_home.app_count', { count: 3 })`。
- 非组件代码可以导入模块级 `t`;它始终读取当前语言,但不会触发重新渲染,因此渲染出的文本必须来自 hook。
- `I18nProvider` 挂载在 `src/routes/__root.tsx`。偏好保存在 `localStorage` 的 `godoxy.locale` 下,值为 `system` 或语言 id,缺失时兜底到浏览器语言,并保持 `<html lang>` 同步。
- 语言切换器只出现在设置页的外观分区,第一项是「跟随系统」,其后是各语言;登录页不提供切换器,直接沿用已保存的偏好。
- 未知的键会返回键本身,因此缺失的翻译是可见的,而不是空白。

## 测试

37 个测试覆盖 i18n 层:

- 引擎: `document`(解析、排序、写回往返)、`validate`(每条规则及其级别)、`catalog`(兜底合并、别名、重复 id)、`runtime`(查找、插值、偏好);
- React: provider 跟随已保存的偏好、切换器的标签,以及一个已翻译的页面组件;
- 工具链: `scripts/i18n/cli.test.ts` 用临时 fixture 驱动 `check`、`sync`、`sort`,并覆盖参数解析与文本/JSON 输出。

```bash
bun test                                   # whole suite
bun test src/components/i18n scripts/i18n  # i18n and tooling only
```

工具链的路径按调用解析,因此测试通过 `GODOXY_I18N_ROOT` 指向 fixture,而不是真实的语言文件。

## 工作流程

新增一个键:

1. 在 `keys.json` 中把名称加到对应的 group;
2. 把英文文本加到 `lang-region.example.ini`;
3. 在页面中使用 `t('i18n_<section>.<name>')`;
4. 执行 `bun run i18n:full` 来排序文件并填充其它语言。

新增一个语言:

1. 把 `lang-region.example.ini` 复制为 `locales/` 下的新文件,例如 `ja-JP.ini`;
2. 在 `[meta]` 中填写 `id`、`name` 和 `for`;
3. 翻译各个值,保持键和 `{placeholder}` 名称不变;
4. 执行 `bun run i18n:full`。

这是源码级改动: 新语言随下一次构建发布,无法安装进正在运行的实例。

英文变更后翻译:

1. `bun run i18n:check` 列出缺失的键;
2. `bun run i18n:sync` 用英文文本填充它们;
3. 翻译新增的条目;
4. `bun run i18n:full` 用于校验并排序。

## 不在范围内

- 文档站点 (`/docs`、MDX 内容以及 fumadocs 自有的字符串)保持英文。
- `src/types/godoxy/` 下的 JSON schema 标题与描述由后端生成,不进行翻译,因此配置编辑器里由 schema 派生的字段标签仍是英文。
- 演练场的规则速查表 (`src/generated/rules-cheatsheet.json`) 属于生成数据,目前没有对应键。
- 测试文件、代码示例、数据值、CSS 类和 API 字段名不进行翻译。
