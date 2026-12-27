/** Checks that no built entry brings a framework or package that it should not, types included. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const core = ['d3-array']
const react = [...core, 'react', 'react-dom']
const vue = [...core, 'vue']
const svelte = [...core, 'svelte']
const solid = [...core, 'solid-js', '@solidjs/web']
const allowed: Record<string, string[]> = {
  index: core,
  themes: [],
  schema: [...core, 'zod'],
  react,
  vue,
  svelte,
  solid,
  openui: [...react, 'zod', '@openuidev/react-lang'],
}

/** Words that only code of a framework has. */
const traces = {
  react: /\b([Pp]react|[Rr]eact|jsxs?)\b/,
  vue: /\bvue\b/i,
  svelte: /\bsvelte\b/i,
  'solid-js': /\bsolid-?js\b/i,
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
      const chunk = join(
        dirname(file),
        file.endsWith('.d.ts') ? path.replace(/\.js$/, '.d.ts') : path,
      )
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
      for (const [framework, words] of Object.entries(traces)) {
        const trace = words.exec(readFileSync(join('dist', chunk), 'utf8'))
        if (trace && !names.includes(framework))
          problems.push(`${file} has "${trace[0]}" in ${chunk}`)
      }
    }
  }
}

const { dependencies, peerDependencies, peerDependenciesMeta } = JSON.parse(
  readFileSync('package.json', 'utf8'),
) as Record<string, Record<string, { optional?: boolean }>>
for (const name of new Set(Object.values(allowed).flat())) {
  const isOptional = peerDependencies![name] && peerDependenciesMeta![name]?.optional
  if (!dependencies![name] && !isOptional) problems.push(`${name} has to be an optional peer`)
}
for (const name of Object.keys(dependencies!)) {
  if (name in traces) problems.push(`${name} is installed for everyone`)
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`No entry of ${Object.keys(allowed).join(', ')} brings what it should not.`)
