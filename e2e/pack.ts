import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** Packs the package as for npm, once for all tests, because that builds `dist` anew. */
export default function pack(): () => void {
  const folder = mkdtempSync(join(tmpdir(), 'tamiar-charts-'))
  execFileSync('bun', ['pm', 'pack', '--destination', folder], { stdio: 'pipe' })
  process.env.PACKED = join(folder, readdirSync(folder)[0]!)
  return () => rmSync(folder, { recursive: true })
}
