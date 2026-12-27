import { Fragment, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Chart, ChartProvider } from '../src/react/index.ts'
import '../src/styles.css'
import './demo.css'
import './devtools.ts'
import { config, isPlaying, otherLinks, shown, typeLinks } from './page.ts'
import type { Story } from './stories.ts'
import { type FormatName, formats, StreamedCard } from './streamed-card.tsx'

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
      playing={isPlaying}
    />
  ))
}

function Links({ links }: { links: typeof typeLinks }) {
  return links.map(({ text, href, isChosen }) => (
    <a key={text} href={href} aria-current={isChosen ? 'true' : undefined}>
      {text}
    </a>
  ))
}

function Gallery() {
  return (
    <>
      <nav>
        <Links links={typeLinks} />
      </nav>
      <nav>
        {otherLinks.map(({ label, links }) => (
          <Fragment key={links[0]!.text}>
            {label} <Links links={links} />
          </Fragment>
        ))}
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
    <ChartProvider {...config}>
      <Gallery />
    </ChartProvider>
  </StrictMode>,
)
