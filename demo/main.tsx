import { StrictMode, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Chart,
  ChartProvider,
  type ChartProps,
  type ChartType,
  trimPartialSpec,
} from '../src/index.ts'
import '../src/styles.css'
import './demo.css'
import { parsePartialJson } from './partial-json.ts'
import { large, stories, type Story } from './stories.ts'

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
  const [share, setShare] = useState(story.streamed)
  const playing = query.has('play') && story.streamed !== undefined
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => setShare((old) => (old! >= 1 ? 0 : old! + 0.01)), 60)
    return () => clearInterval(timer)
  }, [playing])

  const json = useMemo(() => JSON.stringify(story.chart), [story])
  const chart =
    share === undefined || share >= 1
      ? story.chart
      : ({
          ...trimPartialSpec(parsePartialJson(json.slice(0, json.length * share)) as object),
          loading: true,
        } as ChartProps)
  return (
    <section data-story={story.name} style={{ width: story.width }}>
      <h2>{story.name}</h2>
      <div className="card">
        <Chart {...chart} />
      </div>
    </section>
  )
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
      </nav>
      <main>
        {shown.map((story) => (
          <Card key={story.name} story={story} />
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
