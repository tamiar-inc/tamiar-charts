import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

/** Installs what pack.ts made in the folder of an app, with other packages. */
export function installPacked(app: string, packages: string[]): void {
  const own = join(app, 'node_modules/@tamiar/charts')
  mkdirSync(own, { recursive: true })
  execFileSync('tar', ['-xzf', process.env.PACKED!, '--strip-components=1', '-C', own])
  const { dependencies } = JSON.parse(readFileSync(join(own, 'package.json'), 'utf8')) as {
    dependencies: object
  }
  for (const name of [...packages, ...Object.keys(dependencies)]) {
    const place = join(app, 'node_modules', name)
    mkdirSync(dirname(place), { recursive: true })
    symlinkSync(resolve('node_modules', name), place)
  }
  // By the dependencies, Svelte finds what has to be compiled.
  const manifest = { type: 'module', dependencies: { '@tamiar/charts': '*' } }
  writeFileSync(join(app, 'package.json'), JSON.stringify(manifest))
}
