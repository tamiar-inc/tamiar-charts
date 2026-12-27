import type { OpenUIError } from '@openuidev/react-lang'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ChartRenderer } from '../../src/openui/index.ts'
import '../../src/styles.css'
import '../demo.css'
import '../devtools.ts'
import { stories } from '../stories.ts'
import { createDemoLibrary } from './library.tsx'
import './openui.css'
import { questions } from './questions.ts'
import { writeProgram } from './write-program.ts'

const library = createDemoLibrary()

const programs: Record<string, string> = {
  ...Object.fromEntries(questions.map(({ answer }, index) => [`question ${index + 1}`, answer])),
  ...Object.fromEntries(
    Object.entries(stories).map(([type, [story]]) => [type, writeProgram(story!.chart)]),
  ),
}

const query = new URLSearchParams(location.search)
document.documentElement.style.colorScheme = query.get('scheme') ?? 'light'
const name = query.get('program') ?? 'question 1'
const response = programs[name]!
const question = questions[Number(name.split(' ')[1]) - 1]?.question

const link = (changes: Record<string, string>) => {
  const next = new URLSearchParams(query)
  for (const [key, value] of Object.entries(changes)) next.set(key, value)
  return `?${next}`
}

function Page() {
  const [end, setEnd] = useState(Math.round(Number(query.get('share') ?? 1) * response.length))
  const [playing, setPlaying] = useState(query.has('play'))
  const [errors, setErrors] = useState<OpenUIError[]>([])
  useEffect(() => {
    if (!playing) return
    // About as fast as a model writes.
    const timer = setInterval(() => setEnd((old) => Math.min(old + 4, response.length)), 20)
    return () => clearInterval(timer)
  }, [playing])
  const isStreaming = end < response.length
  const text = response.slice(0, end)

  return (
    <>
      <nav>
        {Object.keys(programs).map((other) => (
          <a
            key={other}
            href={link({ program: other })}
            aria-current={other === name ? 'page' : undefined}
          >
            {other}
          </a>
        ))}
      </nav>
      <h1>{question ?? name}</h1>
      <p className="controls">
        <button
          type="button"
          onClick={() => {
            if (!isStreaming) setEnd(0)
            setPlaying(!playing || !isStreaming)
          }}
        >
          {playing && isStreaming ? 'Pause' : 'Stream'}
        </button>
        <input
          type="range"
          aria-label="How much of the text is there"
          max={response.length}
          value={end}
          onChange={(event) => {
            setPlaying(false)
            setEnd(Number(event.target.value))
          }}
        />
      </p>
      <div className="columns">
        <pre>{text}</pre>
        <div>
          <ChartRenderer
            library={library}
            response={text}
            isStreaming={isStreaming}
            onError={setErrors}
          />
          {errors.map(({ message, hint, statementId }) => (
            <p key={`${statementId} ${message}`}>
              {message}. {hint}
            </p>
          ))}
        </div>
      </div>
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
)
