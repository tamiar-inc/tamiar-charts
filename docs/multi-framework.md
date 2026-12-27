# 規格：vanilla 核心與框架 wrapper

狀態：提案，尚未實作。

一個不依賴任何框架的核心負責所有圖表。React、Vue、Svelte、Solid 各有一層薄 wrapper，只處理生命週期、props 與 `actions`。

標 ✅ 的項目已用完整原型驗證：23 種圖表都改寫過，跑過現有測試。標 ⚠️ 的還沒有。

## 1. 目標

- 23 種圖表都能在 React、Vanilla、Vue、Svelte、Solid 使用，props 的名稱與意義相同。
- 圖表與 UI 只有一份程式碼，只建置一次。
- 核心不含 React、Preact 或 JSX，也不新增 runtime 依賴。
- 現有 React 程式碼只要改 import 路徑，其他差異列在第 8 節。

**不做**

- Angular、Lit、React Native。
- `@tamiar/charts/openui` 的其他框架版本，它綁定 `@openuidev/react-lang`。
- 讓使用者自訂 tooltip 或 marks。

## 2. 架構

```
core/  schema/  world/     純邏輯，不變
        │
     charts/               每種圖表的 Kind，改為純 .ts
        │
      view/                外框、圖例、tooltip、canvas，取代 parts/
        │
   create-chart.ts         createChart：prerender、mount、update、destroy
   ┌────┼──────┬──────┐
 react  vue  svelte  solid
```

依賴只能由下往上：`core`、`charts`、`view`、`create-chart.ts` 不得 import 任何框架，由 CI 檢查。

與 TanStack Charts 相同的部分：

- 所有 wrapper 共用一個 controller，React 也不例外。
- 單一套件，框架各用 subpath。
- `idPrefix` 由框架的 ID 提供。
- 框架自己的 UI 傳送到核心給的目標元素。

不同的部分：我們維持以 canvas 繪製，也不提供 marks 的 grammar，因為介面是一份 JSON spec。

## 3. 核心

### 3.1 Controller

```ts
import { createChart, LineChart } from '@tamiar/charts'
import '@tamiar/charts/styles.css'

const chart = createChart(LineChart, props)
chart.mount(element)
chart.update(nextProps)
chart.destroy()
```

```ts
type ChartController<Props> = {
  /** HTML for a server. */
  prerender: () => string
  mount: (container: HTMLElement) => void
  /** Replaces all props, and the host if there is one. */
  update: (props: Props, host?: ChartHost) => void
  destroy: () => void
}

type ChartHost = {
  /** Has to be the same on a server and in the browser. Default: a new one. */
  idPrefix?: string
  locale?: string
  text?: Partial<ChartText>
  /** Vanilla: an element at the top right. */
  actions?: Node | null
  /** Wrappers: gets a place at the top right, and null when it goes. */
  onActionsTarget?: ((target: HTMLElement | null) => void) | null
}
```

| 方法        | 規則                                                                  |
| ----------- | --------------------------------------------------------------------- |
| `prerender` | 不需要 DOM。輸出標題、圖例、摘要與 `<noscript>` 表格                  |
| `mount`     | 容器裡有 `prerender` 的結果就接手，沿用節點 ✅。重複呼叫會丟出錯誤    |
| `update`    | 整組取代，不合併                                                      |
| `destroy`   | 清空容器並移除監聽。之後可以再次 `mount`，React 的 StrictMode 需要 ✅ |

傳入圖表而不是 `type` 字串，才能 tree-shake。需要 `type` 時用 `Chart`。

**改變資料要給新的陣列**，和現在的 React 版相同：`isSame` 遇到同一個陣列就視為沒變。Vue、Svelte、Solid 的 wrapper 會處理原地修改，見第 4 節。

### 3.2 一種圖表

```ts
type ChartComponent<Props> = {
  type: ChartType | null
  /** The least total height by default. */
  height?: number
  create: (host: Host) => View<Props>
  /** The type that such props are for; only `Chart` has it. */
  resolve?: (props: Props) => ChartComponent<Props>
}

type View<Props> = {
  render: (props: Props, config: Config) => Element
  /** Whether what was rendered has another size than before, so it has to be rendered again. */
  measure?: () => boolean
  /** Paints and places, when the page has what was rendered. */
  settle?: () => void
  destroy?: () => void
}
```

有 plot 的圖表仍然只寫一個 `Kind`，再用 `plotted(kind)` 變成 `ChartComponent`。`Kind` 的 `read` 與 `layout` 不變。

一次更新的順序：

1. `render`，把結果 patch 到頁面。
2. `measure`。尺寸變了就再做一次第 1 步，只多一次，因為備註可能又改變空間。
3. `settle`：畫 canvas、放置 tooltip、捲動。

`render` 或 `settle` 丟出錯誤時，controller 改為顯示錯誤外框，下次 `update` 再試一次。這取代現在的 `Guard`。

### 3.3 元素：`h`、`toHtml`、`patch`

`view/` 用純資料描述元素，不用 JSX：

```ts
h('p', { class: 'tc-note' }, notes.join(' '))
```

- `toHtml` 轉成字串，給伺服器。
- `patchChildren` 讓頁面符合描述，並沿用合適的節點，焦點才不會掉。

合計約 130 行，刻意只做這些：沒有元件、hooks 或排程。狀態留在建立它的函式裡，改變時呼叫 `host.refresh()`。

原型踩到的問題，要各有一個測試：

| 規則                                | 不遵守會怎樣                                               |
| ----------------------------------- | ---------------------------------------------------------- |
| 先通知離開的節點，再建立新的        | `actions` 在切換到錯誤畫面後消失                           |
| view 換了，節點也要換               | `Chart` 切換 `type` 後，新 view 拿不到自己的節點，圖是空的 |
| 尺寸連續改變兩次，仍要執行 `settle` | 有備註的圖沒有被畫出來                                     |
| 找節點時先看下一個                  | 大型表格的時間隨列數平方增加                               |

### 3.4 取代 React hooks

| 現在        | 之後                                                          |
| ----------- | ------------------------------------------------------------- |
| `useMemo`   | `memo(compute)`，記住上一次的參數                             |
| `useEffect` | `createEffect().run(dependencies, start)`，在 `settle` 裡呼叫 |
| `useState`  | 閉包裡的變數加 `host.refresh()`                               |
| `useId`     | `host.id('title')`                                            |
| Context     | controller 傳入的 `config`                                    |

### 3.5 highlight 改為資料

`Drawing.highlight` 是 `Kind` 唯一回傳 JSX 的地方，改為回傳形狀的陣列：

```ts
type Highlight = { class: string } & (
  | { kind: 'rect'; x: number; y: number; width: number; height: number; rx?: number }
  | { kind: 'circle'; cx: number; cy: number; r: number; fill?: string }
  | { kind: 'path'; d: string; transform?: string; 'vector-effect'?: string }
)
```

## 4. Wrapper

每個框架一個 factory，把 `ChartComponent` 變成該框架的元件，不含任何個別圖表的邏輯。原型的四個 wrapper 合計 127 行。

```vue
<LineChart title="Revenue" :x="x" :series="series" @select="open">
  <template #actions><Menu /></template>
</LineChart>
```

|                   | React              | Vue               | Svelte                | Solid            |
| ----------------- | ------------------ | ----------------- | --------------------- | ---------------- |
| 版本              | ≥ 18               | ≥ 3.5             | ≥ 5.29                | ≥ 2（見第 9 節） |
| ID                | `useId`            | `useId`           | `$props.id()`         | `createUniqueId` |
| `actions`         | `createPortal`     | slot + `Teleport` | snippet + `{@attach}` | `Portal`         |
| 原地修改資料      | 不支援，與現在相同 | 複製 proxy        | `$state.snapshot`     | `deep`           |
| 瀏覽器            | ✅                 | ✅                | ✅                    | ✅               |
| 接手伺服器的 HTML | ✅                 | ✅                | ✅                    | ⚠️               |

共同規則：

- 容器用 `display: contents`，`<figure>` 才會像現在一樣直接參與外層的版面。✅
- 只有在伺服器才呼叫 `prerender`，否則瀏覽器會白白產生整張資料表。
- 每個框架都有 `ChartProvider`，提供 `locale` 與 `text`。

各框架的注意事項：

- **Vue** 要明確宣告 props，`<BarChart stacked />` 才會是 `true`，`x-format` 才會變成 `xFormat`。Boolean props（`cumulative`、`legend`、`stacked`、`horizontal`、`loading`）的預設要是 `undefined`，否則 Vue 會補 `false`，圖例就不會自動顯示。名單放在不含 zod 的檔案，由測試比對 `specSchemas`。⚠️ 原型用 `attrs`，沒有做這件事。
- **Vue 的大型資料**：複製 50,000 個 `{x, y}` 的 proxy 每次約 54 ms，50,000 個數字則是 0.4 ms。文件要建議大型 scatter 用 `shallowRef`。
- **Svelte** 的 `{@html}` 在瀏覽器不能是空字串，否則接手時會判定不一致而整個重建。
- **Solid** 的伺服器與瀏覽器需要不同的編譯結果，發佈方式待定。⚠️

## 5. 打包

```
@tamiar/charts            核心：createChart、所有圖表、trimPartialSpec
@tamiar/charts/react      React，從根入口移過來
@tamiar/charts/vue        新增
@tamiar/charts/svelte     新增
@tamiar/charts/solid      新增
@tamiar/charts/schema     不變
@tamiar/charts/openui     不變，仍需要 React
@tamiar/charts/styles.css 所有框架共用
```

- 根入口不綁框架，與 TanStack Charts 相同。若它是 React，Vue 使用者從編輯器自動補上 import 時會拿到 React 元件。套件還沒發佈到 npm，現在改代價最小。
- 每個 wrapper 是獨立入口，只 import 自己的框架與核心。原型的 `vue` 入口打包後沒有任何 React 模組。✅
- 框架都是 optional peer。`react` 目前是必要 peer，要改，並加上 `react-dom`。
- CI 檢查產物的 `.js` 與 `.d.ts`，連同它們 import 的 chunk：根入口不含任何框架，每個 wrapper 只含自己的框架。
- `scripts/size.ts` 加入新的入口。

體積，gzip，不含框架本身 ✅：

|                   | 現在的 React | 核心    | 新的 React | `vue`   |
| ----------------- | ------------ | ------- | ---------- | ------- |
| `LineChart`       | 29.3 kB      | 29.6 kB | 30.1 kB    | 30.0 kB |
| `Chart`，全部類型 | 60.7 kB      | 58.6 kB | 59.0 kB    |         |

## 6. 測試

| 層級         | 內容                                                                   |
| ------------ | ---------------------------------------------------------------------- |
| 現有測試     | 繼續透過 React 執行，是重構的安全網                                    |
| 核心         | `h`、`toHtml`、`patch` 的單元測試，含 3.3 的四條規則                   |
| Wrapper 契約 | 每個框架跑同一份清單，見下                                             |
| e2e          | 每個框架一頁 gallery，共用 `demo/stories`，各為一個 Playwright project |

原型的結果 ✅：

- e2e 100/100，含 OpenUI、列印、縮放與 StrictMode。
- 單元測試 284/285。改了兩處測試：一個 mock 的檔案路徑，以及把一個 SSR 測試移到沒有 `document` 的環境。剩下的失敗也是 SSR 測試在假瀏覽器裡執行，要同樣移走。
- 5,000 列的表格，掛載約 36 ms，現在約 170 ms。這是開發版 React 的數字。
- 指標移動一次約 0.17 ms，含重新渲染與版面計算。

Wrapper 契約：

1. 掛載後有 canvas，卸載後是空的。
2. 沒有變化時不重畫。
3. 換新資料會重畫。Vue、Svelte、Solid 原地修改也會。
4. 兩張圖的 ID 都不同。
5. `actions` 可以互動，切換到錯誤畫面後還在。
6. 選取會送出相同的內容。
7. Provider 的 `locale` 與 `text` 有效，也能中途改變。
8. 接手伺服器的 HTML 而不是重建，console 沒有警告。

原型在 Vue、Svelte、Solid 驗證了 1、2、4、5 與原地修改，Vue 和 Svelte 另外驗證了 8。✅ 6 與 7 還沒有。⚠️

## 7. 階段

| 階段             | 內容                                                                                                                                              | 完成條件                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 1. 準備          | highlight 改為資料。拆出不含 `ReactNode` 的 `HostProps`。e2e 不寫死 `localhost:5199`。SSR 測試移到沒有 `document` 的環境                          | 現有測試全過                                                 |
| 2. 核心          | 加入 `view/` 與 `create-chart.ts`，React 改為 wrapper 並移到 `/react`，刪除 `parts/`。`openui`、demo、測試、README 與 `llms.txt` 的 import 一起改 | 現有單元與 e2e 全過，`LineChart` 不超過 31 kB，核心不含框架  |
| 3. Vue           | props 宣告、provider、SSR、gallery                                                                                                                | 契約 1 到 8                                                  |
| 4. Svelte、Solid | 同上。Solid 先確認發佈方式                                                                                                                        | 契約 1 到 8。Solid 的 SSR 若做不到，先只支援瀏覽器並寫進文件 |
| 5. 文件          | README、CONTRIBUTING、AGENTS、`llms.txt`、套件描述                                                                                                | 每個框架有安裝方式與範例                                     |

第 2 階段要一次完成。`parts/` 與 `view/` 並存就等於維護兩份 UI。

`AGENTS.md` 現在規定文字、highlight 與 tooltip 是 React overlay，第 2 階段要一起改。

## 8. React 使用者會遇到的差異

| 差異                               | 影響                                                                     |
| ---------------------------------- | ------------------------------------------------------------------------ |
| 改從 `@tamiar/charts/react` import | 元件、`ChartProvider` 與 `ChartProps` 都是。`trimPartialSpec` 留在根入口 |
| 需要 `react-dom`                   | `createPortal` 用於 `actions`。網頁專案本來就有                          |
| 伺服器的 HTML 不含 `actions`       | 按鈕在掛載後才出現。**這是退步**，現在的版本有                           |
| `<figure>` 外多一個 `div.tc-host`  | 不影響版面，但 `.parent > .tc` 這類選擇器會失效                          |
| React DevTools 看不到圖表內部      | 只影響本專案的除錯                                                       |

## 9. 待決定

| 問題                                   | 建議                                                                                                                   |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Solid 只支援 2，或也支援 1.9？         | 只支援 2。它是 npm 的 `latest`，原型也用它的 `deep` 與 `onSettled`，1.9 需要另一個 wrapper。若使用者還在 1.9，就反過來 |
| 能否接受伺服器的 HTML 不含 `actions`？ | 接受。`actions` 多半是選單，沒有 JavaScript 也不能用                                                                   |
