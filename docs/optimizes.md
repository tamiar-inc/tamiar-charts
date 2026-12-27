# 可優化與可刪減的清單

狀態：研究結果，尚未實作。基準是 commit `2a3b8b4`（2026-12-27）。圖表用現在的名稱，副檔名與行號仍是基準的。

**怎麼得出的**：每一項都在獨立副本裡做出原型並量測，例外會寫明「估計」或「未做原型」。

- 標 ✅ 的項目另外在 `2a3b8b4` 上重現過。
- 時間是主執行緒的毫秒數（Chromium、M4 Max、正式建置），「更新」指整份資料換成同樣大小的新陣列。
- 大小是 gzip，不含 React。除非註明，都是 Vite 應用程式的建置結果，會比 `bun run size` 小一些。
- 成本：S 是集中的小改動，M 會跨多個檔案或需要先設計。

## 1. 摘要

| 類別                                              | 項目 | 全部做完的效果                                      |
| ------------------------------------------------- | ---- | --------------------------------------------------- |
| [錯誤](#2-錯誤)                                   | 7    | 研究途中發現，建議最先修                            |
| [執行效能](#3-執行效能)                           | 9    | 5 萬點日期折線的更新 67 → 16 ms ✅                  |
| [下載大小](#4-下載大小)                           | 10   | `LineChart` 24.6 → 19.4 kB，地圖資料 16.2 → 12.3 kB |
| [刪減圖表程式碼](#5-刪減圖表程式碼)               | 19   | 淨減 184 行，圖表畫面不變 ✅                        |
| [刪減 OpenUI 與 schema](#6-刪減-openui-與-schema) | 5    | 淨減 32 行，串流每段文字少 25–40% 時間              |
| [測試、設定與文件](#7-測試設定與文件)             | 10   | 測試 12 → 7 秒                                      |

**建議順序**：B1–B4 → P1–P4 → Z1 → 第 5 節 → O1、O2 → 其餘。

**會互相影響的項目**

- Z5 要移除 `d3-array`，但 U6、S4、S10、O3 會多用它。先決定要不要做 Z5。
- P5 與 Z1 都改 `paint.ts`，P1 與 D2 都改 `ticks.ts`，Z4 與 U1、U2 都改 `read.ts`。一次做一項，後做的要重新套用。
- [theme.md](theme.md) 會重寫顏色變數（B1）。[multi-framework.md](multi-framework.md) 會取代 `parts/`（Z6、U5、S6、S8）。若近期要做這兩份規格，這幾項併入處理，但 B1 不要等。

## 2. 錯誤

### B1. Vite 正式建置後圖表全黑 ✅

- **位置**：`src/styles.css` 開頭的 `--tc-*` 變數，以及 `.tc-good`、`.tc-warning`、`.tc-bad`。
- **原因**：Vite 8 預設把 `light-dark()` 改寫成 `--lightningcss-light` 與 `--lightningcss-dark`。頁面沒有宣告 `color-scheme` 時，這兩個變數不存在，所有顏色失效。`color-scheme` 寫在 inline style 或沒一起編譯的 CSS 時也一樣。
- **修法**：把這些變數包在 `@supports (color: light-dark(#000, #fff))` 裡，Lightning CSS 就不會改寫。7 種頁面設定乘上兩種系統明暗，共 14 種情況都正確，多 29 bytes。
- **代價**：不支援 `light-dark()` 的瀏覽器（Chrome 123、Safari 17.5 之前）會沒有顏色。要支援就保留原本的區塊當後備，多 162 bytes，並調整 `palette.test.ts` 的兩個測試。
- **成本 S**

### B2. 很短的 OpenUI 程式就能卡住頁面 ✅

- **位置**：`src/openui/chart-reader.ts` 的 `DEEPEST` 與 `readNamed`。
- **現況**：`v0 = [v1, v1, v1, v1, v1]` 這樣疊 9 層只有 280 個字元，讀取要 0.7–1.4 秒，每多一層約變 5 倍。`DEEPEST` 只限制深度，不限制讀取次數。內容由模型產生，所以外部輸入碰得到。
- **修法**：限制每張圖讀取的值的總數。未做原型。
- **成本 S**

### B3. 大型熱圖變成錯誤訊息 ✅

- **位置**：`src/charts/cells.tsx` 的 `drawCells`，`Math.max(0, ...cells)`。
- **現況**：20 萬格的熱圖只顯示「Maximum call stack size exceeded」。確切上限沒有測。
- **修法**：用迴圈找最寬的標籤，與 P4 一起做。
- **成本 S**

### B4. `validate` 給模型錯誤的建議 ✅

- **位置**：`src/schema/validate.ts` 的 `needed`。
- **現況**：
  - `scatter` 缺 `series` 時建議 `{name, values}`，應該是 `{name, points}`。
  - `retention-heatmap` 缺 `series` 時沒有提到必填的 `size`。
  - `heatmap` 缺 `values` 時給的是單一系列的建議。
  - `sankey` 的節點寫 `value: null` 時，建議卻說可以用 null。
- **修法**：見 O2，改用 reader 自己的建議。
- **成本 S**

### B5. 參考線畫到圖外 ✅

- **位置**：`src/charts/histogram-chart.tsx:161` 與 `src/charts/scatter-chart.tsx:244` 的 `placeX`。
- **現況**：載入中時，`x` 超出資料的參考線仍會畫，例如 400 px 寬的圖畫在 3774 px。載入完成後會正確地變成錯誤。
- **修法**：超出範圍時回傳 null，與序列類圖表一致。未做原型。
- **成本 S**

### B6. 串流測試抓不到 `colors` 的錯誤

- **位置**：`src/core/trim-partial-spec.ts:23`、`test/streaming.test.ts` 的 `isPartOf`。
- **現況**：程式碼目前是對的，但沒有測試保護。拿掉 `key === 'colors'` 的檢查，所有測試仍會通過，因為系列名叫 `title` 時，`isPartOf` 把它的顏色當成會變長的文字。
- **修法**：`isPartOf` 不把 `colors` 裡的鍵當成文字。未做原型。
- **成本 S**

### B7. 隨機程式產生器會當掉 ✅

- **位置**：`test/random-program.ts`。`randomProgram(7328, 'wrong')` 會丟出 `TypeError`，因為選到的圖表沒有數字。
- **影響**：只有測試，`PROGRAMS=5000` 的範圍不受影響。未做原型。
- **成本 S**

## 3. 執行效能

更新 5 萬點的時間主要花在重複掃描資料，不是 React：讀取 4.6、版面 3.9、`isSame` 3.3、建立模型 3.0、取樣與標記 2.5、記憶體回收 1.2、摘要 0.9。

全部套用後，275 個測試通過（P5 需要替測試用的假 canvas 補三個方法）。11,886 份隨機的折線、面積與長條 spec 結果相同。e2e 與其他瀏覽器沒有測。

| 更新 ✅                 | 現在 | 全部套用 |
| ----------------------- | ---- | -------- |
| 折線 5 萬點，數字 x     | 19.6 | 9.9      |
| 折線 5 萬點，ISO 日期 x | 67.0 | 16.1     |
| 長條 1 萬個類別         | 27.0 | 9.0      |
| 熱圖 1 萬格             | 14.7 | 7.6      |

下面各項的數字是累加的，每項都與前一步比較。P4、P5 在有 GPU 的 Chrome 上量，其餘在 headless Chromium 上量。

| #   | 項目與位置                                                                                                  | 現況                                                      | 改法                                                                             | 量測                                              | 成本／風險                                              |
| --- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------- |
| P1  | 日期刻度與解析：`dateTicks`（`ticks.ts`）、`date.ts`、`x.ts:19`                                             | 每種週期都掃描全部的點，每點建立兩次 `Date`；解析靠 regex | 時間是遞增的，用二分搜尋跳到下一個週期。常見的三種長度直接讀字元，其餘才用 regex | 5 萬個日期 55 → 15                                | M／低                                                   |
| P2  | 類別刻度：`thin`（`ticks.ts:37`）與相關函式                                                                 | 每試一種間隔就 `filter` 全部項目，成長是平方級            | 寫一個 `everyNth`，用迴圈跳著取                                                  | 5 萬個類別 660 → 63，首次繪製 1,237 → 82（含 P3） | S／很低                                                 |
| P3  | 長條標籤：`layout.ts:125`                                                                                   | 還不知道放不放得下，就先格式化每個值                      | 用到時才格式化，且格子要比一個數字寬                                             | 80 ms 的更新中占 14.5                             | S／低                                                   |
| P4  | 熱圖標籤：`heatmap-chart.tsx:115`、`cells.tsx:81`                                                           | 每格都格式化並測寬，通常全部丟掉                          | 標籤改成函式，放得下才呼叫。同時修好 B3                                          | 5 萬格 53 → 37                                    | S／低                                                   |
| P5  | 方形的繪製：`paint.ts`                                                                                      | 每個方形建立一個 `Path2D`                                 | 只有填色的方形用 `fillRect`                                                      | 5 萬格 37 → 26                                    | S／低                                                   |
| P6  | 重複掃描與暫存陣列：`x.ts`、`read.ts` 的重複檢查、`series.ts` 的 `hasHole`、`layout.ts:80` 的 `interpolate` | 已排序的資料仍會排序、複製、建立 `Set`                    | 先檢查一次是否遞增，是就略過。`interpolate` 用二分搜尋                           | 17 → 13；8 條線 52 → 44                           | S–M／低。模型會與讀到的資料共用陣列，兩邊都不能就地修改 |
| P7  | 取樣：`thin.ts`、`line-marks.ts`、`scale.ts`、`describe.ts` 的 `summarize`                                  | 先把每個值換成像素再取樣                                  | 直接對值取樣，只換算留下的點                                                     | 8 條線 44 → 31；20 張圖 11.5 → 9.9                | M／低                                                   |
| P8  | `is-same.ts:10`                                                                                             | 把陣列索引當成字串鍵逐一比對                              | 陣列用迴圈比。不要用 `every`，它會跳過空洞                                       | 內容相同的新陣列，8 條線 17 → 8                   | S／很低                                                 |
| P9  | 顯示表格：`data-table.tsx:37`                                                                               | 一次產生所有的列                                          | 先給 200 列，捲動時再加                                                          | 5 萬點按下按鈕 630 → 52                           | M／**要先決定**                                         |

P9 會違反 README「表格有每個值」的承諾：搜尋、複製、列印與螢幕閱讀器都只看得到已載入的列。若要做，只用在很長的表格。

**找不到解法**：5,000 根橫向長條每次更新約 407 ms，其中 JS 只有 21 ms，其餘在 Chrome 的圖層處理。1,000 根是 27 ms。原因沒有查清。

## 4. 下載大小

各模組占的大小（移除後會少多少，所以加起來不等於總和）：

| 模組               | `LineChart` 24.6 kB | 全部 50.5 kB | `./schema` 40.7 kB |
| ------------------ | ------------------- | ------------ | ------------------ |
| d3-shape           | **3.6**             | **5.8**      | –                  |
| d3-array           | 0.6                 | 1.1          | 0.9                |
| zod                | –                   | –            | **26.2**           |
| `read.ts`          | 2.3                 | 2.6          | 2.0                |
| `text.ts`          | 1.2                 | 1.3          | –                  |
| 版面、刻度、座標軸 | 3.5                 | 4.1          | –                  |

Z1–Z7 加上 B1 一起套用，在 `850004c` 上 275 個單元測試與 100 個 e2e 測試都通過：

|                      | 現在 | 之後 |
| -------------------- | ---- | ---- |
| `LineChart`          | 24.6 | 19.4 |
| `PieChart`           | 19.2 | 12.3 |
| `KpiChart`           | 17.1 | 11.9 |
| `TableChart`         | 6.7  | 4.9  |
| 全部                 | 50.5 | 45.1 |
| 地圖資料（另外載入） | 16.2 | 12.3 |

| #     | 項目                                                                                | 改法                                                                        | 節省（kB）                                                                             | 成本／風險                                                        |
| ----- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Z1 ✅ | `d3-shape` 無法 tree-shake，所有曲線都會打包：`paint.ts:1`、`pie-kind.tsx:1`        | 折線與面積用 `moveTo`、`lineTo`，圓餅用 SVG 圓弧                            | `LineChart` 3.5、`PieChart` 4.9、全部 5.2。只改 `paint.ts` 就有 `LineChart` 的全部效果 | S／低。圓餅邊緣有極細微的差異                                     |
| Z2    | 國界每條存兩次，且用十進位：`world/shapes.ts`、`world/index.ts`、`scripts/world.ts` | 改用 base-45，共用國界只存一次。無損                                        | 地圖 3.9；只改編碼是 2.4                                                               | M／低。產生器要一起改                                             |
| Z3    | 每張圖都帶著所有圖種的文字：`text.ts`、`provider.tsx:8`                             | 分組，各圖種自帶自己的文字                                                  | `LineChart` 0.9、`TableChart` 0.9；全部反而多 0.3                                      | M／中。漏字會顯示 `undefined`，要加測試                           |
| Z4    | `createReader`（`read.ts:82`）回傳含所有方法的物件，用不到的也會打包                | 把 `places`、`name`、`amount`、`colors`、`references`、`count` 改成獨立函式 | `TableChart` 0.6、`KpiChart` 0.6、`TreeChart` 0.5；`LineChart` 不變                    | S–M／低                                                           |
| Z5    | 17 個檔案用到 `d3-array`                                                            | 約 60 行的 `core/array.ts`。與 Z1 一起做就不再依賴 d3                       | `LineChart` 0.4、全部 0.7                                                              | S／低。程式碼會變多                                               |
| Z6    | `Cards`、`ScaleKey` 在每張圖裡：`plotted-chart.tsx:167`、`:185`                     | 改由 `Kind` 的選用欄位提供，只有五種圖設定                                  | `LineChart` 0.4、`PieChart` 0.4                                                        | S／低                                                             |
| Z7    | 三處缺 `/* @__PURE__ */`：`provider.tsx:8`、`scale.ts:14`、`ticks.ts` 的刻度設定    | 補上                                                                        | 六種圖各 0.2；單獨用 `trimPartialSpec` 時 1.6 → 0.4                                    | S／無                                                             |
| Z8    | `defineCharts(['line'])` 只縮短 prompt，仍會下載 23 種圖                            | 改為傳入元件，例如 `defineCharts({ line: LineChart })`                      | 四種圖時 `./openui` 87.7 → 73.3                                                        | M／**要先決定 API**，未做原型                                     |
| Z9    | 給模型看的說明也送到瀏覽器：`specs.ts`、`define-charts.tsx`                         | 說明與 prompt 分開匯出，由伺服器產生 prompt                                 | 最多 2.5                                                                               | M／**要先決定 API**，未做原型                                     |
| Z10   | `./schema` 帶著完整的 zod                                                           | 改用 `zod/mini`                                                             | `./schema` 45.1 → 32.4；`./openui` 不受益，OpenUI 本來就載入 zod                       | M／**要先決定**。公開的 `specSchemas` 與 `chartSchema` 會改變型別 |

## 5. 刪減圖表程式碼

全部套用共 43 個檔案，+258／−442 行。在 `2a3b8b4` 上型別檢查、lint 與 275 個測試都通過 ✅。在 `850004c` 上另外通過 100 個 e2e，984 張截圖完全相同，13,448 個比對案例中只有 14 個不同，都是 U1、U2 的錯誤訊息。

每項成本都是 S。

### 沒有用的程式碼

**D1. 無效的 CSS**（−16 行）

- `.tc-tooltip .tc-scale`：tooltip 裡沒有 `ScaleKey`。
- `.tc-swatch` 定義了兩次（`styles.css:325`、`:514`），另有一組相同的規則也重複。
- `:43` 的 `:where(*::before, *::after)` 無效，因為 `:where()` 不接受虛擬元素。
- `tc-cards` 這個 class 沒有樣式（`cards.tsx:30`）。
- 其餘是重複繼承值的宣告，以及 `:11` 兩邊相同的 `light-dark()`。

**D2. 走不到的分支、沒人讀的欄位**（−7 行，結果無差異）

| 位置                                         | 為什麼沒用                             |
| -------------------------------------------- | -------------------------------------- |
| `read.ts:79` `Item.index`                    | 沒有人讀                               |
| `map-chart.tsx:21` `MapModel.format`         | 沒有人讀                               |
| `thin.ts:5` 參數 `cell`                      | 沒有人傳                               |
| `parts.ts` 參數 `loading` 的預設值           | 唯一的呼叫者都有傳                     |
| `measure.ts` 的 `typeof document` 與它的註解 | 呼叫前需要量到的尺寸，伺服器上不會發生 |
| `graph.tsx:83` 空圖                          | 模型有資料才會排版                     |
| `graph.tsx:110` `??`                         | 路徑的中點一定在路徑上                 |
| `route.ts:31` `\|\| 1`                       | 相鄰兩點的 x 不會相同                  |
| `ticks.ts` 三處空陣列檢查                    | 前面已經處理                           |
| `retention.ts:27` `?? 0`、`:44` `index < 0`  | 呼叫者已檢查，`values[-1]` 也已是 null |

### 重複的邏輯

| #   | 項目                                                                                            | 改法                             | 行數 | 行為改變                             |
| --- | ----------------------------------------------------------------------------------------------- | -------------------------------- | ---- | ------------------------------------ |
| U1  | 兩軸圖表的共同選項讀了三次：`read.ts`、`read-points.ts`、`read-distribution.ts`                 | `read.plane()`                   | −15  | 一份 spec 有多個錯誤時，順序可能不同 |
| U2  | 「文字或沒有」讀了四次：`read.ts`、`read-graph.ts`、`read-points.ts`                            | `textOf(value, path)`            | −11  | 點的標籤錯誤時，訊息改為「is 0」     |
| U3  | 依日期排列的列：`heatmap-chart.tsx`、`retention-heatmap-chart.tsx`                              | `cells.tsx` 的 `rowSlots(names)` | −9   | 無                                   |
| U4  | 刻度位移寫了四次：`axes.ts`、`layout.ts`、`upright.ts`、`cells.tsx`                             | `ticks.ts` 的 `shiftTick(by)`    | −7   | 無                                   |
| U5  | 「未結束」的圖例寫了三次：`series-kind.tsx`、`boxplot-chart.tsx`、`retention-heatmap-chart.tsx` | `incompleteKey(text)`            | −6   | 無                                   |
| U6  | 國界交點算了兩次：`world/index.ts:39`、`:74`                                                    | `crossings(ring, y)`             | −6   | 無。指標搜尋的速度沒有量             |
| U7  | 「變化小且離 0 很遠」定義了兩次：`scale.ts:28`、`shades.ts`                                     | `isFlat(low, high)`              | −1   | 無                                   |

### 可簡化

| #   | 項目                                                | 改法                                        | 行數 | 行為改變                                                    |
| --- | --------------------------------------------------- | ------------------------------------------- | ---- | ----------------------------------------------------------- |
| S1  | `chart.tsx` 手寫每種圖的 `Extras`                   | `ChartProps` 由元件推導，已證明型別完全相同 | −23  | 無                                                          |
| S2  | `locale` 與 `text` 的型別寫了多次                   | `provider.tsx` 匯出 `Config`                | −19  | 無                                                          |
| S3  | `kpi-chart.tsx:125` 為小折線填滿整個版面物件        | 只含四個欄位的 `MarksLayout`                | −11  | 無                                                          |
| S4  | 手寫的搜尋：`geometry.ts:59`、`boxplot-chart.tsx`   | `d3-array` 的 `minIndex`、`bisectCenter`    | −11  | 兩個盒子正中間改選右邊                                      |
| S5  | 七種圖傳入空的 `legend`、`showLegend`、`notes`      | 在 `ChartModel` 改為選用                    | −10  | 無                                                          |
| S6  | `use-world.ts` 的 `isCurrent` 與包裝錯誤            | 刪除                                        | −10  | 依賴 React 18 以上忽略卸載後的 setState，只在 React 19 測過 |
| S7  | `flow-kind.tsx` 的版面有兩個 return                 | 合併                                        | −9   | 無                                                          |
| S8  | `Frame` 的 `table` 與 `children` 必填               | 改為選用                                    | −7   | 無                                                          |
| S9  | `series-kind.tsx` 的 `defaultHeight` 重複檢查最小值 | 刪除，`PlottedBody` 已取較大值              | −6   | 無                                                          |
| S10 | `read-distribution.ts` 的範圍與轉型                 | `extent`                                    | −2   | 只有本來就是錯誤的資料不同                                  |

### 命名

- **N1**：兩個函式都叫 `thin`（`ticks.ts:37` 處理標籤，`thin.ts:19` 處理點）。改名其中一個較好搜尋。
- **N2**：`'var(--tc-c1)'` 與 `'var(--tc-c-other)'` 寫在六個檔案。可集中到 `marks.ts` 的 `colors`，多 2 行。

## 6. 刪減 OpenUI 與 schema

O1–O4 一起套用時，在 `2a3b8b4` 上型別檢查、lint 與 275 個測試都通過 ✅。沒有跑 e2e。每項成本都是 S。

**O1. 串流時不要驗證**（−10 行）

- **位置**：`chart-renderer.tsx:46`、`:82` 的 `check`。
- **現況**：每收到一段文字，就對每張完成的圖執行 `validate`，但結果要到串流結束才使用。圖表本身也會檢查 props。
- **改法**：只在回報錯誤時呼叫 `validate`。
- **量測**：20 張真實圖表，每段 1.6 → 約 1.2 ms；4 張各 400 點，2.4 → 1.5 ms（圖表以假元件代替）。
- **風險**：標題還沒到的 `KpiChart(t, f, null)` 應該會顯示「沒有資料」而不是載入中，沒有測過。

**O2. 缺少資料時，用 reader 的建議**（−7 行，修好 B4）

- **位置**：`validate.ts:181` 的 `needed`。
- **現況**：手寫的表有幾項從沒用到（`name`、`trend`、`size`），有幾項是錯的。
- **改法**：把缺少的必填 prop 以錯誤的值交給 reader，取它的建議。只留下 `values`、`points`、`value`、`rows`。
- **風險**：許多 `fix` 的用字會改變，`path` 不變。

**O3. 依名稱查找陳述式只建一次表**（+5 行）

- **位置**：`chart-reader.ts` 的 `readNamed`、`program.ts` 的 `dataOf`。
- **量測**：4,000 個有名稱的部分 98 → 23 ms，一般大小沒有差別。價值低。

**O4. 走不到的條件**（−1 行，條件更簡單）

- `program.ts`：`if (change.start < done) continue`。含有呼叫的資料已排除，不會重疊。
- `chart-reader.ts` 的 `readObject`：`item.to > item.from + 1` 與 `?.raw ?? ''`。
- `chart-reader.ts` 的 `readValue`：兩處 `names.at(-1) ?? path`。
- `notes.ts:26`：`|| ZodNullable`，目前 nullable 只包住數字。若以後有可為 null 的物件就需要它。

`notes.ts` 以外的條件用 288,000 個隨機輸入比對，沒有差異。

**O5. `chartSchema` 與 `ChartType` 由 `specSchemas` 推導**（−19 行）

- **位置**：`specs.ts:464` 到結尾。
- **改法**：`z.discriminatedUnion('type', Object.values(specSchemas))`，新增圖種時不會漏掉。
- **結果**：JSON Schema 逐位元組相同。
- **風險**：需要一個轉型，公開的 `chartSchema` 型別由 tuple 變成陣列。

## 7. 測試、設定與文件

| #   | 項目                                                                        | 改法                                            | 效果                                                 | 狀態                 |
| --- | --------------------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------- | -------------------- |
| T1  | `program.random.test.tsx` 決定整組測試的時間                                | 奇數與偶數種子分成兩個檔案，共用部分放到 helper | 全部測試 12 → 7 秒，約 +10 行                        | 已量測，涵蓋範圍不變 |
| T2  | `streaming.test.ts` 有三個測試計算相同的前綴                                | 只算一次                                        | 這個檔案 5.2 → 2.2 秒，+3 行。做完 T1 才會影響總時間 | 已做原型             |
| T3  | `measure`、`random` 與類別 helper 在四個測試檔重寫                          | 用 `draw.ts` 與 `demo/story.ts` 的版本          | −18 行                                               | 已做原型             |
| T4  | `render.test.tsx` 與 `openui.test.tsx` 的準備步驟幾乎相同                   | 合併                                            | 約 −15 行                                            | 估計                 |
| T5  | 「explains %s」的內容寫了五次                                               | 合併，其中三份會變得更嚴格                      | 約 −12 行                                            | 估計                 |
| T6  | `demo/stories.ts` 的 `walk` 重寫了 `random`                                 | 使用 `random`，產生的資料相同                   | −1 行                                                | 已做原型             |
| T7  | `tsconfig.json` 的 `moduleResolution`、`moduleDetection`、`strict` 是預設值 | 可刪。建議保留 `strict` 給讀者看                | −3 行                                                | 已驗證建置相同       |
| T8  | `.gitignore` 的 `demo/dist/` 與 `.oxlintrc.json` 的 `ignorePatterns` 重複   | 刪除                                            | −2 行                                                | 已驗證               |
| T9  | `AGENTS.md` 只列出 README                                                   | 補上 `CONTRIBUTING.md` 與 `llms.txt`            | +2 行                                                | –                    |
| T10 | `legend` 的預設值說法不一：README 有「或沒有標題」，`specs.ts:52` 沒有      | 以 README 為準，更正給模型看的說明              | –                                                    | 測試確認 README 正確 |

相依套件沒有多餘的。

## 8. 查過，不值得做

**效能**

- 第一次 `Intl.NumberFormat` 要 4.3 ms，這是每頁一次的瀏覽器成本，避不開。
- 用 `arc` 畫泡泡、快取數字格式、換掉 `Array.from`：在有 GPU 的 Chrome 上差異都在誤差內。
- 儀表板的強制排版：改在 render 時設定 canvas 尺寸，沒有差別。
- 滑鼠移動每次約 1 ms，不需要處理。
- 串流每段都重讀整份文字，總時間是平方級，但 12 KB 時只要 0.4 ms。先做 O1 就夠。

**大小**

- `Chart` 依圖種延遲載入：會破壞伺服器輸出，第一張折線圖仍要載入 50 kB 中的 41 kB。
- `KpiChart` 延遲載入小折線：`dist` 是共用的 chunk，拆開沒有省到。
- 縮短 class 名稱省 31 bytes，合併 CSS 規則反而變大。
- 降低地圖精度再省 2.4 kB，但國界會明顯移動。
- `minify: true` 省 0.2–0.4 kB，但錯誤堆疊會無法閱讀。

## 9. 看起來多餘，其實不是

改之前先看這裡，這些都試過或找到會用到的輸入。

**圖表**

- `flow-kind.tsx` 與 `metric-kind.tsx` 各自的 `connect`：合併後多 7 行。
- `funnel-flow` 與指標圖的欄寬算法：前者填滿寬度，後者限制間距並留空間給連線標籤。
- `scaleFor` 與 `layerLength`：一個求比例，一個求長度。
- 圖形 tooltip 的 `if (!link) return null`：新資料的連線變少時，tooltip 可能還開著。
- `graph.tsx` 鍵盤處理的 `if (!active) return null`：Tab 之類的按鍵會走到。
- `pie` 與 `proportion-bar` 的 `index < 0`：角度的捨入誤差，以及指標剛好在旁邊。
- `scatter-chart.tsx` 的 `largest || 1`：所有大小都可能是 0。
- `measure.ts` 的寬度估計與 `canvas.tsx` 的 context 檢查：`getContext` 可能回傳 null。
- `wideBars` 為 `previous` 另外計算起點：目前的值缺少時，`markBox` 沒有結果。
- 各個短小的 `*-chart.tsx`：改用工廠函式只省 2–4 行，還會失去 DevTools 裡的元件名稱。

**OpenUI 與 schema**

- `chart-renderer.tsx` 的 `useUnchanged` 與 `memo`：拿掉測試仍會通過，但 20 張圖每段由 1.6 ms 變成 4.1 與 2.0 ms。
- `codeOf` 與 OpenUI 的 `stripFences`：後者沒有匯出，也不會說明區塊是否已結束。
- `tokens.ts` 與 `program.ts` 中沒有測試的條件：隨機輸入會走到，缺的是測試。
- `chart-reader.ts` 的 `if (error instanceof Error) throw error`：避免把程式錯誤顯示成圖表的問題。
- `arrange.ts` 的 `known`、`catch(null)` 與命名規則，`notes.ts` 的 `described`：每一個都會改變 prompt。
- 23 個 `*Spec` 型別：是公開 API。
- `needed.rows`：表格有 null 的列時會用到。

**其他**

- `demo/partial-json.ts`：已安裝的套件中沒有能取代的。
- `llms.txt` 的圖種清單：雖然重複，但有測試與 `chartGuide()` 比對。
- `demo/css.d.ts`、`noEmit` 與其餘 lint 規則：拿掉會出錯、多輸出檔案，或讓檢查變鬆。
