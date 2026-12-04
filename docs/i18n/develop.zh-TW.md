# WebUI 國際化

WebUI 介面在構建時進行翻譯。語言檔案是純 INI 檔案,鍵清單是 `keys.json`,由 Vite 外掛驗證所有內容並輸出執行時目錄。

## 目錄結構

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

命令列工具位於倉庫根目錄的 `scripts/i18n/`,屬於構建期程式碼,不會打包進應用程式。

`src/generated/i18n-catalog.json` 由構建產生並提交,因此不需要構建也能執行 `tsc` 和 `bun test`。

## 鍵模型

- 一個鍵是 `<section>.<name>`,例如 `common.save`。
- 分區與名稱只使用小寫字母、數字與底線,且以字母開頭。
- `keys.json` 是權威來源: 一個 `{ "group": "<section>", "keys": [...] }` 陣列,依 group 名稱排序,每個 group 內的鍵也各自排序。
- 頁面程式碼使用 `i18n_` 前綴: `t('i18n_common.save')`。此前綴只存在於頁面程式碼中;`keys.json` 與語言檔案從不包含它。

```json
[
    {
        "group": "common",
        "keys": ["cancel", "save"]
    }
]
```

`keys.json` 保持人類可讀: 它從不被壓縮,但每個 `keys` 陣列都維持在單行。

## 語言檔案

```ini
[meta]
id=zh-CN
name=简体中文
for="GODOXY_VERSION"

[common]
save=保存
```

語言檔案只能由開發者提供。它們在構建期被打包進 WebUI 產物,執行時不會讀取任何外部語言檔案,因此終端使用者或部署維運無法為已部署實例新增、投放或覆寫翻譯: 執行中的 WebUI 能切換的語言,就是其構建產物裡已經包含的那些。新增或修改翻譯都必須改原始碼並重新構建;WebUI 內嵌進 GoDoxy 時,還要重新構建 GoDoxy。

- `[meta]` 分區是必填的,並會嚴格驗證。
  - `id` 形如 `en-US`。
  - `name` 是語言切換器中顯示的標籤。
  - `for` 是 `GODOXY_VERSION` 或具體版本,例如 `v0.28.1`。
- 檔名不帶任何意義: `locales/` 中每個 `.ini` 檔案都是一個語言,僅由其 `[meta]` 分區識別。
- `lang-region.example.ini` 是例外: 它是英文兜底,不會被列為可選語言,其鍵必須與 `keys.json` 完全一致。
- `id` 等於兜底 id 的語言 (`en-US.ini`) 是別名: 它只需要 `[meta]`,每個鍵都經由兜底解析。
- 翻譯語言中缺失或空值的項目會在構建時兜底到範例語言。

## 驗證規則

`i18n:check` 與構建外掛共用同一層驗證。問題有兩種嚴重級別。

錯誤 (阻擋構建,使 `i18n:check` 以代碼 1 結束):

- `keys.json` 不是 `{ group, keys }` 陣列,或某個 group/鍵違反命名規則,或某個 group/鍵重複。
- 範例語言缺失、`[meta]` 分區無效,或其鍵集合與 `keys.json` 不同 (缺少鍵、多餘的鍵、空值)。
- 某個語言檔案無法解析、`[meta]` 分區無效或不完整,或兩個語言宣告了相同的 `id`。
- 僅構建外掛: 原始碼中使用的頁面鍵未在 `keys.json` 中宣告。

警告 (僅回報):

- `keys.json` 的 group 或鍵未依名稱排序。
- 某個翻譯語言缺少鍵、有空值,或包含 `keys.json` 未宣告的鍵。
- 語言檔案內的分區或鍵未依名稱排序。
- 僅構建外掛: 某個頁面鍵已宣告但從未使用。

排序刻意設為警告: `i18n:full` 會直接把這些檔案排序好,因此發佈流程永遠不需要手動修正。

## 指令

這四個指令都透過 `package.json` scripts 提供,也可以直接呼叫:

```bash
bun run i18n:check   # validate, never writes
bun run i18n:sync    # fill missing keys from the example locale
bun run i18n:sort    # sort keys.json and/or locale files
bun run i18n:full    # check + sync + sort
```

輸出預設為每則訊息一行:

```text
[info][i18n:check]keys.json: 15 groups, 677 keys
[warn][i18n:check]zh-CN.ini: missing key "home.category_all"
[error][i18n:check]keys.json: duplicate group "common"
```

加上 `--JSON` 時,指令只會印出一個壓縮的 JSON 物件,方便腳本使用:

```json
{"command":"check","ok":true,"info":[],"warn":[],"error":[],"data":{"issues":{"error":0,"warn":0}}}
```

### i18n:check

唯讀驗證。各項檢查依序執行,也可以獨立選取:

- `--keys` 檢查 `keys.json` 的格式與排序。
- `--example` 依 `keys.json` 檢查 `lang-region.example.ini`。
- `--ini` 檢查每個翻譯語言: meta、完整性、排序。

不給任何目標旗標代表三者全做。回報錯誤時結束代碼為 1,否則為 0;警告永遠不會讓指令失敗。

### i18n:sync

先執行等同於 `i18n:check --keys --example` 的檢查,失敗就停止。接著把範例語言中每個缺少的鍵複製到各翻譯語言,最後執行 `i18n:sort --ini`。

- `--file <name...>` 將執行範圍限制在指定的語言檔案,例如 `--file zh-CN.ini zh-TW.ini`。
- 既有的翻譯永遠不會被覆寫;新鍵會以英文值加入,仍需要翻譯。
- 別名語言 (`en-US.ini`) 會被跳過。

### i18n:sort

依名稱排序分區與鍵;`[meta]` 保持在最前面,並保留原本撰寫的欄位順序。未指定目標時它什麼都不做:

- `--keys` 排序 `keys.json`。
- `--example` 排序範例語言。
- `--ini` 排序翻譯語言。

### i18n:full

依序執行 `i18n:check` (所有目標)、`i18n:sync`、`i18n:sort` (所有目標)。發佈前使用它;檢查回報錯誤時會中止。

## 構建整合

`build` 腳本會先執行 `bun run i18n:check`,再執行 `vite build`,因此一般構建會先驗證語言檔案。

`vite.config.ts` 註冊來自 `src/components/i18n/i18n-engine/vite-plugin.ts` 的 `i18nPlugin()`,它針對直接執行的 `vite build` (例如由 shadowtree 觸發) 與 `vite dev` 重複同一套驗證。每次 `vite dev` 與 `vite build` 時,它會:

1. 執行與 `i18n:check` 相同的驗證;
2. 加入頁面鍵檢查 (使用了未知的鍵、已宣告的鍵未被使用);
3. 內容有變更時寫入 `src/generated/i18n-catalog.json`;
4. 發生錯誤時中止構建,否則印出警告。

在 `vite dev` 期間編輯語言檔案或 `keys.json` 會重新執行驗證並重新載入頁面。

## 執行時 API

```tsx
import { useI18n } from '@/components/i18n'

export function SaveButton() {
  const { t } = useI18n()
  return <button>{t('i18n_common.save')}</button>
}
```

- `useI18n()` 回傳 `{ locale, preference, languages, setLocale, t }`,兩者任一變更都會重新渲染。`locale` 是解析後的語言,`preference` 是使用者選擇的值。
- `setLocale('zh-CN')` 儲存具體語言;`setLocale(SYSTEM_PREFERENCE)` 儲存 `system` 並解析為瀏覽器語言。偏好為 `system` 時,provider 會監聽 `languagechange` 跟隨瀏覽器。
- `t(key, params)` 會插值 `{name}` 佔位符: `t('i18n_home.app_count', { count: 3 })`。
- 非元件的程式碼可以匯入模組層級的 `t`;它總是讀取目前的語言,但不會觸發重新渲染,因此要渲染的文字必須來自 hook。
- `I18nProvider` 掛載於 `src/routes/__root.tsx`。偏好儲存在 `localStorage` 的 `godoxy.locale` 之下,值為 `system` 或語系 id,找不到時兜底到瀏覽器語言,並讓 `<html lang>` 保持同步。
- 語言切換器只出現在設定頁的外觀分區,第一項是「跟隨系統」,其後是各語言;登入頁不提供切換器,直接沿用已儲存的偏好。
- 未知的鍵會回傳鍵本身,因此缺少翻譯時會顯示出來,而不是一片空白。

## 測試

37 個測試涵蓋 i18n 層:

- 引擎: `document`(解析、排序、寫回往返)、`validate`(每條規則與其等級)、`catalog`(備援合併、別名、重複 id)、`runtime`(查找、插值、偏好);
- React: provider 跟隨已儲存的偏好、切換器的標籤,以及一個已翻譯的頁面元件;
- 工具鏈: `scripts/i18n/cli.test.ts` 以臨時 fixture 驅動 `check`、`sync`、`sort`,並涵蓋參數解析與文字/JSON 輸出。

```bash
bun test                                   # whole suite
bun test src/components/i18n scripts/i18n  # i18n and tooling only
```

工具鏈的路徑依呼叫解析,因此測試以 `GODOXY_I18N_ROOT` 指向 fixture,而不是真實的語言檔案。

## 工作流程

新增一個鍵:

1. 在 `keys.json` 中把名稱加入正確的 group;
2. 把英文文字加入 `lang-region.example.ini`;
3. 在頁面中使用 `t('i18n_<section>.<name>')`;
4. 執行 `bun run i18n:full` 來排序檔案並填充其他語言。

新增一個語言:

1. 把 `lang-region.example.ini` 複製成 `locales/` 下的新檔案,例如 `ja-JP.ini`;
2. 用 `id`、`name` 與 `for` 填寫 `[meta]`;
3. 翻譯值,保持鍵與 `{placeholder}` 名稱不變;
4. 執行 `bun run i18n:full`。

這是原始碼層級改動: 新語言隨下一次構建發佈,無法安裝進正在執行的實例。

英文變更後進行翻譯:

1. `bun run i18n:check` 會列出缺少的鍵;
2. `bun run i18n:sync` 會用英文文字填充它們;
3. 翻譯這些新項目;
4. `bun run i18n:full` 來驗證並排序。

## 不在範圍內

- 文件網站 (`/docs`、MDX 內容與 fumadocs 自有的字串) 維持英文。
- `src/types/godoxy/` 下的 JSON schema 標題與描述由後端產生,不進行翻譯,因此設定編輯器中由 schema 衍生的欄位標籤仍是英文。
- 測試區的規則速查表 (`src/generated/rules-cheatsheet.json`) 屬於產生資料,目前沒有對應的鍵。
- 測試檔案、程式碼範例、資料值、CSS 類別與 API 欄位名稱不進行翻譯。
