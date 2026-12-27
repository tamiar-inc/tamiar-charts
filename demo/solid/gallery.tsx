/** @jsxImportSource @solidjs/web */
import { createSignal, For, onCleanup, Show } from 'solid-js'
import { Chart, ChartProvider } from '../../src/solid/index.ts'
import { currentPage, onPageChange } from '../page.ts'
import { StreamedCard } from './streamed-card.tsx'

export function Gallery() {
  const [page, setPage] = createSignal(currentPage())
  onCleanup(onPageChange(() => setPage(currentPage())))
  return (
    <ChartProvider {...page().config}>
      <main>
        <For each={page().groups}>
          {({ title, stories }) => (
            <div id={title}>
              <h2>{title}</h2>
              <div class="stories">
                <For each={stories}>
                  {(story) => (
                    <Show
                      when={story.streamed === undefined}
                      fallback={
                        <StreamedCard
                          name={`${story.name} (JSON)`}
                          chart={story.chart}
                          streamed={story.streamed!}
                          playing={page().isPlaying}
                        />
                      }
                    >
                      <section
                        data-story={story.name}
                        style={{ width: story.width && `${story.width}px` }}
                      >
                        <h3>{story.name}</h3>
                        <div class="card">
                          <Chart {...story.chart} />
                        </div>
                      </section>
                    </Show>
                  )}
                </For>
              </div>
            </div>
          )}
        </For>
      </main>
    </ChartProvider>
  )
}
