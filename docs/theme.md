# 規格：Theme

狀態：提案，尚未實作。

用一個有型別的 `theme` 設定顏色，用 `mode` 切換明暗。沒設定的 token 融入宿主頁面。

標 ✅ 的項目已在 Chromium 161 用小型原型驗證，還沒在圖表裡驗證。標 ⚠️ 的還沒有驗證。

## 1. 目標

- `theme` 與 `mode` 是設定外觀的唯一方式，不再有公開的 CSS 變數。
- Token 名稱由 `Theme` 型別定義，打錯就編譯失敗。
- 不設定任何東西時，底色透明，文字跟隨頁面。
- 提供多組 preset，切換 preset 與切換明暗互不影響。
- 伺服器不必知道明暗，頁面載入時也不會閃爍。

**不做**

- 讀取 shadcn 或其他設計系統的 CSS 變數。
- 字型、字級、間距、圓角、線寬的 token。字型繼續繼承頁面。
- 讓模型決定 theme。它不屬於 spec，JSON Schema 與 OpenUI 都沒有它。
- 移除 `styles.css`。排版、hover、focus 與列印仍需要它，但裡面沒有可設定的東西。

## 2. API

```tsx
import { ChartProvider, LineChart, type Theme } from '@tamiar/charts'
import { npg } from '@tamiar/charts/themes'
import '@tamiar/charts/styles.css'

const brand: Theme = { ...npg, color1: { light: '#be123c', dark: '#fb7185' } }

<ChartProvider theme={brand} mode="dark">
  <LineChart {...spec} />
  <LineChart {...spec} theme={{ color1: '#e11d48' }} mode="light" />
</ChartProvider>
```

### 2.1 型別

```ts
type HexColor = `#${string}`

/** One color for both modes, or one for each. */
type ThemeColor = HexColor | { light: HexColor; dark: HexColor }

type PaletteToken =
  | 'color1'
  | 'color2'
  | 'color3'
  | 'color4'
  | 'color5'
  | 'color6'
  | 'color7'
  | 'color8'
  | 'colorOther'

type ThemeToken =
  | 'background'
  | 'foreground'
  | 'muted'
  | 'border'
  | 'surface'
  | 'good'
  | 'warning'
  | 'bad'
  | PaletteToken

type Theme = Readonly<Partial<Record<ThemeToken, ThemeColor>>>

type ThemeMode = 'light' | 'dark' | 'system'
```

- 明暗寫在每個 token 上，因此只要分開寫，就不會漏掉其中一邊。
- 結構是扁平的，覆寫用 spread，不需要 `extendTheme` 之類的函式。
- `HexColor` 能擋住 `'red'` 與 `'var(--brand)'`，但擋不住 `'#xyz'`。

### 2.2 Tokens

| Token                    | 用途                                            | 沒設定時                                |
| ------------------------ | ----------------------------------------------- | --------------------------------------- |
| `background`             | 整張圖表的底色                                  | 透明                                    |
| `foreground`             | 標題、數值、參考線                              | 繼承頁面文字色                          |
| `muted`                  | 說明、座標軸文字、圖例、focus 外框              | 文字色的 65%                            |
| `border`                 | 格線、分隔線、tooltip 外框                      | 文字色的 14%                            |
| `surface`                | tooltip、節點卡片、表格固定標題的底，文字的描邊 | `background`，再沒有就是系統色 `Canvas` |
| `good`、`warning`、`bad` | 狀態與變化                                      | 現有的值                                |
| `color1` 到 `color8`     | 系列，對應 spec 中 `colors` 的 1 到 8           | `primer`                                |
| `colorOther`             | 其餘的系列、熱圖的 0                            | `primer`                                |

- 座標軸線不是 token，固定為文字色的 45%。
- `surface` 上的文字是 `foreground`，沒設定時是系統色 `CanvasText`，不繼承頁面。這樣它與 `Canvas` 一定成對，不會出現白底白字。
- 設定 `background` 或 `surface` 時，要一起設定 `foreground`，否則無法保證對比。

### 2.3 層級

每個 token 各自取第一個有設定的值：

1. 圖表的 `theme`
2. 內層 `ChartProvider`
3. 外層 `ChartProvider`
4. 2.2 的預設

`mode` 的順序相同，並且與 `theme` 各自獨立。這與 `ChartProvider` 現在合併 `text` 的方式一致。

## 3. 明暗

| `mode`          | 行為                      | `.tc` 的 `color-scheme` |
| --------------- | ------------------------- | ----------------------- |
| 不給            | 跟隨頁面的 `color-scheme` | 不設定                  |
| `light`、`dark` | 固定                      | `light`、`dark`         |
| `system`        | 跟隨作業系統              | `light dark`            |

- 不再偵測 `.dark` 與 `data-theme`。這也修正了現在無法在 `.dark` 裡放亮色圖表的問題。
- `mode` 選擇 `ThemeColor` 的哪一邊，並決定 `surface` 的系統色。它**不改變**繼承來的文字色 ✅，所以在白色頁面上設 `dark`，標題仍然是深色。

| 頁面怎麼切換明暗                               | 要做什麼                               |
| ---------------------------------------------- | -------------------------------------- |
| 有設定 `color-scheme`，包括 next-themes 的預設 | 什麼都不用傳                           |
| 只切換 class 或屬性                            | 在該處加上 `color-scheme`，或傳 `mode` |
| 只有深色樣式，沒有 `color-scheme`              | 同上，否則文字的描邊會是白色           |

建議優先設定 `color-scheme`，因為它在第一次繪製前就有效，傳 `mode` 則要等應用程式知道明暗。

## 4. Presets

```ts
// @tamiar/charts/themes
export { primer, npg, d3, observable /* … */ }
```

- 配色來自 ggsci 的離散色盤，由 `scripts/presets.ts` 產生，名稱見 [README](../README.md#theme-and-language)。`primer` 是預設：原色在明暗兩種底色上都有 3:1，不必調整。
- 不含 ggsci 的連續色盤（單色）、Gephi（隨機產生）與 iTerm（數百組終端機配色）。
- Preset 只定義 `PaletteToken`，每個都要有明暗兩色。色盤不足八色時，其餘用預設的。底色與文字留給頁面。
- Preset 是一般的 `Theme` 物件，不是字串名稱，因此能 tree-shake，也和自訂 theme 用法相同。
- 每組都要通過 `test/palette.test.ts`：對比至少 3:1，一般色覺下各色有最低距離；預設的標準較高。色覺障礙下不保證能分辨。
- 測試以 `#ffffff` 與 `#18181b` 為底。頁面用其他底色時，我們無法保證對比，README 要寫明。
- 不提供單色 preset，八個系列無法分辨。

## 5. 實作

### 5.1 從 theme 到頁面

```
theme、mode ─► 合併 ─► .tc 的 inline style ─► DOM 與 SVG 用 var()
                                           └► canvas 解析後繪製，不變
```

- `src/core/theme.ts`：型別、合併，以及把 theme 轉成 style 的純函式。`{ light, dark }` 變成 `light-dark(…)`。不依賴 React。
- `src/themes/`：各組 preset。預設的 `primer` 只寫在這裡，`styles.css` 不重複。
- `src/parts/provider.tsx`：context 加入 `theme` 與 `mode`。
- `src/parts/frame.tsx`：把結果寫到 `.tc`。只寫色盤、狀態色與有設定的 token，其餘預設在 `styles.css`。
- `src/core/host-props.ts` 與 `src/parts/use-spec.ts`：`theme` 與 `mode` 是 host props，不會進入 spec 的檢查。

內部仍用 `--tc-*` 變數，但它們不是 API，名稱可以隨時改變。

`src/parts/canvas.tsx` 用 transition 偵測顏色改變的方式不變。頁面文字色改變時，繼承它的顏色同樣會觸發 ✅。

### 5.2 透明底與 canvas

現在空心點、圓餅間隙、地圖邊界、連線標籤的底，都是塗上背景色。透明時沒有顏色可塗，因此改為挖空：

- `src/core/marks.ts` 的 `colors.background` 換成代表「挖空」的值，圖表的程式碼只改名稱。
- `src/core/paint.ts` 遇到它就用 `destination-out`，露出後面的頁面。
- 有設定 `background` 時也走同一條路，因為底色在 `.tc` 上。

結果與塗背景色相同，每個色版最多差 3/255 ✅，包括變淡的系列。

### 5.3 要避開的問題

| 規則                                              | 不遵守會怎樣                                                                                        |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 調淡的文字裡不能再有 `muted` 或 `foreground` 文字 | `currentColor` 以所在元素計算，會淡兩次，`foreground` 也會變淡 ✅。用 `@property` 註冊也沒有幫助 ✅ |
| `forced-colors` 的變數要加 `!important`           | inline style 會蓋過使用者選擇的顏色                                                                 |
| 合併後的 theme 要保持同一個物件                   | 每次 render 都寫 `theme={{ … }}` 時會重做不必要的工作                                               |

第一條目前至少影響 `.tc-state strong` 與 `.tc-card-quiet`，要改成只在最內層的文字調淡。

### 5.4 待驗證

- ⚠️ Firefox 與 Safari 的繼承、transition 與挖空。
- ⚠️ 格線與地圖邊界變成半透明後，重疊處是否明顯變深。若是，改為在 canvas 上先合成再畫。

## 6. 對使用者的改變

套件還沒發佈，因此不提供相容層。

| 現在                               | 之後                                                   |
| ---------------------------------- | ------------------------------------------------------ |
| `--tc-color-1`                     | `theme={{ color1 }}`                                   |
| `--tc-foreground`、`--tc-muted` 等 | 同名的 token                                           |
| `--tc-popover`                     | `surface`                                              |
| `--tc-popover-foreground`          | `foreground`                                           |
| `--tc-ring`                        | 沒有，用 `muted`                                       |
| shadcn tokens                      | 文字與底色自動融入，其他要設定 token                   |
| `.dark`、`data-theme="dark"`       | `color-scheme` 或 `mode`                               |
| spec 的 `colors: 'var(--name)'`    | 1 到 8，或 hex。schema、錯誤訊息與 OpenUI 的提示一起改 |

`className` 保留，用於排版。

## 7. 測試

| 層級     | 內容                                                                               |
| -------- | ---------------------------------------------------------------------------------- |
| 型別     | 未知的 token、`'red'`、只有 `light` 的顏色都不能編譯                               |
| 單元     | 四層的合併順序、`light-dark()` 的輸出、伺服器的 HTML、`var()` 在 `colors` 中是錯誤 |
| Presets  | 每一組跑 `test/palette.test.ts`，資料改從 `src/themes/` 讀取                       |
| e2e 顏色 | 頁面文字色、`color-scheme`、系統明暗、`theme` 與 `mode` 改變後，canvas 都會重畫    |
| e2e 明暗 | 深色頁面裡的亮色圖表，以及相反的情況                                               |
| e2e 透明 | 在有顏色的頁面上，空心點與圓餅間隙露出頁面的顏色                                   |
| e2e 其他 | 強制顏色在有 `theme` 時仍然有效。跟隨系統明暗的頁面，列印時仍是亮色                |

`e2e/canvas.spec.ts` 中依賴 `.dark`、`data-theme` 與 `--tc-color-1` 的案例要改寫。

## 8. 階段

| 階段        | 內容                                                                                         | 完成條件                                   |
| ----------- | -------------------------------------------------------------------------------------------- | ------------------------------------------ |
| 1. 挖空     | 5.2，外觀不變                                                                                | 現有 e2e 全過                              |
| 2. Theme    | 型別、`theme`、`mode`、預設的 preset、`/themes` 入口。移除公開變數、shadcn 與 `.dark` 的偵測 | 第 7 節除了其他 presets 都通過，5.4 有結論 |
| 3. `colors` | 移除 `var(--name)`                                                                           | schema 與 OpenUI 的測試通過                |
| 4. Presets  | ggsci 的離散色盤，demo 加入 theme 與 mode 切換                                               | 每組通過色盤測試                           |

每個階段都更新 README 與 `llms.txt`。

與[多框架規格](multi-framework.md)的關係：`src/core/theme.ts` 與 `src/themes/` 不依賴框架，可以直接沿用。`ChartHost` 要加上 `theme` 與 `mode`，每個框架的 `ChartProvider` 也是。

## 9. 待決定

| 問題                                | 建議                                                                             |
| ----------------------------------- | -------------------------------------------------------------------------------- |
| Preset 的數量與名稱                 | ggsci 的 32 組離散色盤，名稱沿用 ggsci                                           |
| 多層 `theme` 要合併，還是整組取代？ | 合併。Token 是選填的，若整組取代，圖表只改 `color1` 就會失去 Provider 的其他顏色 |
| 要不要保留 `background`？           | 保留。Preset 不用它，但匯出圖片或固定底色的版面需要                              |
