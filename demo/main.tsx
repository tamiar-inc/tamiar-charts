import { StrictMode, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Chart, ChartProvider } from '../src/react/index.ts'
import '../src/styles.css'
import './demo.css'
import './devtools.ts'
import { currentPage, onPageChange } from './page.ts'
import './shell.ts'
import type { Story } from './stories.ts'
import { type FormatName, formats, StreamedCard } from './streamed-card.tsx'

function Card({ story }: { story: Story }) {
  return (
    <section data-story={story.name} style={{ width: story.width }}>
      <h3>{story.name}</h3>
      <div className="card">
        <Chart {...story.chart} />
      </div>
    </section>
  )
}

function Cards({ story, isPlaying }: { story: Story; isPlaying: boolean }) {
  const { name, chart, streamed } = story
  if (streamed === undefined) return <Card story={story} />
  return (Object.keys(formats) as FormatName[]).map((format) => (
    <StreamedCard
      key={format}
      name={`${name} (${format})`}
      chart={chart}
      streamed={streamed}
      format={format}
      playing={isPlaying}
    />
  ))
}

function Gallery() {
  const { view, groups, config, isPlaying } = useSyncExternalStore(onPageChange, currentPage)
  return (
    <ChartProvider {...config}>
      <main key={view}>
        {groups.map(({ title, stories }) => (
          <div key={title} id={title}>
            <h2>{title}</h2>
            <div className="stories">
              {stories.map((story) => (
                <Cards key={story.name} story={story} isPlaying={isPlaying} />
              ))}
            </div>
          </div>
        ))}
      </main>
    </ChartProvider>
  )
}

const root = createRoot(document.getElementById('root')!)
// Else the browser shows the page without charts first, which flickers on a reload.
flushSync(() =>
  root.render(
    <StrictMode>
      <Gallery />
    </StrictMode>,
  ),
)
