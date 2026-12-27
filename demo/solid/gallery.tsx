/** @jsxImportSource @solidjs/web */
import { For, Show } from 'solid-js'
import { Chart, ChartProvider } from '../../src/solid/index.ts'
import { config, isPlaying, otherLinks, shown, typeLinks } from '../page.ts'
import { StreamedCard } from './streamed-card.tsx'

const Links = (props: { links: typeof typeLinks }) => (
  <For each={props.links}>
    {({ text, href, isChosen }) => (
      <>
        <a href={href} aria-current={isChosen ? 'true' : undefined}>
          {text}
        </a>{' '}
      </>
    )}
  </For>
)

export const Gallery = () => (
  <ChartProvider {...config}>
    <nav>
      <Links links={typeLinks} />
    </nav>
    <nav>
      <For each={otherLinks}>
        {({ label, links }) => (
          <>
            {label} <Links links={links} />
          </>
        )}
      </For>
    </nav>
    <main>
      <For each={shown}>
        {({ name, chart, width, streamed }) => (
          <Show
            when={streamed === undefined}
            fallback={
              <StreamedCard
                name={`${name} (JSON)`}
                chart={chart}
                streamed={streamed!}
                playing={isPlaying}
              />
            }
          >
            <section data-story={name} style={{ width: width && `${width}px` }}>
              <h2>{name}</h2>
              <div class="card">
                <Chart {...chart} />
              </div>
            </section>
          </Show>
        )}
      </For>
    </main>
  </ChartProvider>
)
