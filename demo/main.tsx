import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { ChartProps, ChartType } from '../src/index.ts'
import { Chart, ChartProvider } from '../src/react/index.ts'
import '../src/styles.css'
import './demo.css'
import { large, stories, type Story } from './stories.ts'
import { type FormatName, formats, StreamedCard } from './streamed-card.tsx'

const query = new URLSearchParams(location.search)
const type = (query.get('type') ?? 'line') as ChartType
const theme = query.get('theme') ?? 'light'
const locale = query.get('locale') ?? 'en-US'
document.documentElement.dataset.theme = theme
if (query.has('shadcn')) document.documentElement.classList.add('shadcn')

/** One chart of its own, for tests: ?spec={"type":"line",...} */
const spec = query.get('spec')
const shown: Story[] = spec
  ? [{ name: 'spec', chart: JSON.parse(spec) as ChartProps }]
  : query.has('large')
    ? large
    : stories[type]

const link = (changes: Record<string, string>) => {
  const next = new URLSearchParams(query)
  for (const [key, value] of Object.entries(changes)) next.set(key, value)
  return `?${next}`
}

function Card({ story }: { story: Story }) {
  return (
    <section data-story={story.name} style={{ width: story.width }}>
      <h2>{story.name}</h2>
      <div className="card">
        <Chart {...story.chart} />
      </div>
    </section>
  )
}

function Cards({ story }: { story: Story }) {
  const { name, chart, streamed } = story
  if (streamed === undefined) return <Card story={story} />
  return (Object.keys(formats) as FormatName[]).map((format) => (
    <StreamedCard
      key={format}
      name={`${name} (${format})`}
      chart={chart}
      streamed={streamed}
      format={format}
      playing={query.has('play')}
    />
  ))
}

function Gallery() {
  return (
    <>
      <nav>
        {Object.keys(stories).map((name) => (
          <a
            key={name}
            href={link({ type: name })}
            aria-current={name === type ? 'page' : undefined}
          >
            {name}
          </a>
        ))}
        <a href={link({ theme: theme === 'dark' ? 'light' : 'dark' })}>
          {theme === 'dark' ? 'light theme' : 'dark theme'}
        </a>
        <a href={link({ play: '1' })}>play streaming</a>
        <a href="?large">large</a>
        <a href="/openui/">OpenUI answers</a>
      </nav>
      <main>
        {shown.map((story) => (
          <Cards key={story.name} story={story} />
        ))}
      </main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ChartProvider locale={locale}>
      <Gallery />
    </ChartProvider>
  </StrictMode>,
)
