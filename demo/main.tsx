import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { ChartProps, ChartType } from '../src/index.ts'
import { Chart, ChartProvider, type Theme, type ThemeMode } from '../src/react/index.ts'
import '../src/styles.css'
import * as themes from '../src/themes/index.ts'
import './demo.css'
import { large, stories, type Story } from './stories.ts'
import { type FormatName, formats, StreamedCard } from './streamed-card.tsx'

const query = new URLSearchParams(location.search)
const type = (query.get('type') ?? 'line') as ChartType
/** Of the page; the charts follow it unless they have a mode. */
const scheme = query.get('scheme') ?? 'light'
const presets: Record<string, Theme> = { ...themes }
const theme = query.get('theme') ?? 'classic'
const mode = query.get('mode')
const locale = query.get('locale') ?? 'en-US'
document.documentElement.style.colorScheme = scheme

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

function Choices({ name, values, chosen }: { name: string; values: string[]; chosen: string }) {
  return values.map((value) => (
    <a
      key={value}
      href={link({ [name]: value })}
      aria-current={value === chosen ? 'true' : undefined}
    >
      {value}
    </a>
  ))
}

function Gallery() {
  return (
    <>
      <nav>
        <Choices name="type" values={Object.keys(stories)} chosen={type} />
      </nav>
      <nav>
        Page <Choices name="scheme" values={['light', 'dark']} chosen={scheme} />
        Theme <Choices name="theme" values={Object.keys(presets)} chosen={theme} />
        Mode{' '}
        <Choices name="mode" values={['page', 'light', 'dark', 'system']} chosen={mode ?? 'page'} />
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
    <ChartProvider
      locale={locale}
      theme={presets[theme]}
      {...(mode && mode !== 'page' && { mode: mode as ThemeMode })}
    >
      <Gallery />
    </ChartProvider>
  </StrictMode>,
)
