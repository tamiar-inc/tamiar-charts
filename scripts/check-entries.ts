/** Checks that no built entry brings a framework or package that it should not, types included. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const core = ['d3-array']
const react = [...core, 'react', 'react-dom']
const allowed: Record<string, string[]> = {
  index: core,
  themes: [],
  schema: [...core, 'zod'],
  react,
  openui: [...react, 'zod', '@openuidev/react-lang'],
}

/** `import … from "x"`, `export … from "x"`, `import "x"` and `import("x")`. */
const imports = /(?:^(?:import|export)\b[^"'\n]*\bfrom|^import|\bimport\()\s*["']([^"'\n]+)["']/gm

const packageOf = (path: string) => /^(@[^/]+\/)?[^/]+/.exec(path)![0]

/** Packages that a file imports, itself or by its chunks, each with the file. */
function findPackages(file: string, seen = new Map<string, string[]>()): Map<string, string[]> {
  seen.set(file, [])
  const code = readFileSync(join('dist', file), 'utf8')
  for (const [, match] of code.matchAll(imports)) {
    const path = match!
    if (!path.startsWith('.')) seen.get(file)!.push(packageOf(path))
    else {
      const chunk = join('.', file.endsWith('.d.ts') ? path.replace(/\.js$/, '.d.ts') : path)
      if (!seen.has(chunk)) findPackages(chunk, seen)
    }
  }
  return seen
}

const problems: string[] = []
for (const [entry, names] of Object.entries(allowed)) {
  for (const file of [`${entry}.js`, `${entry}.d.ts`]) {
    for (const [chunk, packages] of findPackages(file)) {
      for (const name of new Set(packages)) {
        // The types of the specs come from their schemas.
        const isType = name === 'zod' && file.endsWith('.d.ts')
        if (!names.includes(name) && !isType) problems.push(`${file} imports ${name} in ${chunk}`)
      }
      const isFree = !names.includes('react')
      const trace = /\b(p?react|jsxs?)\b/i.exec(readFileSync(join('dist', chunk), 'utf8'))
      if (isFree && trace) problems.push(`${file} has "${trace[0]}" in ${chunk}`)
    }
  }
}
if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`No entry of ${Object.keys(allowed).join(', ')} brings what it should not.`)
