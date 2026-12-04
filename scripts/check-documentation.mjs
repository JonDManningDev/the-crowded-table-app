import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trimEnd()
const tracked = new Set(execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean))
const directories = new Set(['.'])
for (const path of tracked) {
  for (let directory = posix.dirname(path); directory !== '.'; directory = posix.dirname(directory)) {
    directories.add(directory)
  }
}

const documents = [...tracked].filter(path => /\.md$/i.test(path))
const failures = []
const markdown = new Map()

function readMarkdown(source) {
  const lines = readFileSync(join(root, source), 'utf8')
    .replace(/<!--[^]*?-->/g, comment => comment.replace(/[^\r\n]/g, ' '))
    .split(/\r?\n/)
  let fence
  const prose = lines.map(line => {
    if (fence) {
      const closing = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line)
      if (closing && closing[1][0] === fence[0] && closing[1].length >= fence.length) fence = undefined
      return ''
    }
    const opening = /^ {0,3}(`{3,}|~{3,})/.exec(line)
    if (opening) {
      fence = opening[1]
      return ''
    }
    return line
  })

  const anchors = new Set()
  for (const [index, line] of prose.entries()) {
    const atx = /^ {0,3}#{1,6}[ \t]+(.+?)\s*#*\s*$/.exec(line)?.[1]
    const setext = /^ {0,3}(?:=+|-+)\s*$/.test(line) ? prose[index - 1]?.trim() : undefined
    const heading = atx || setext
    if (!heading) continue

    // Slug the displayed heading, keeping literal underscores and hyphens,
    // including those in inline code. Repeated headings use numeric suffixes.
    const slug = heading
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/(`+|\*\*?|__?)(.+?)\1/g, '$2')
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}_\- ]/gu, '')
      .replace(/ /g, '-')
    let unique = slug
    for (let suffix = 1; anchors.has(unique); suffix++) unique = `${slug}-${suffix}`
    anchors.add(unique)
  }

  return { prose, anchors }
}

for (const source of documents) markdown.set(source, readMarkdown(source))

function destinations(line) {
  // Repository Markdown uses inline links (including images). Also recognize
  // reference definitions and optional link titles/angle-bracket destinations.
  // Literal Markdown in code spans is not a link.
  const text = line.replace(/(`+)(.*?)\1/g, ' ')
  const inline = /(?<!\\)\]\(\s*(?:<([^>]+)>|((?:\\.|[^()\s\\]|\([^()]*\))+))(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g
  const reference = /^ {0,3}\[[^\]]+\]:\s*(?:<([^>]+)>|(\S+))/.exec(text)
  return [...text.matchAll(inline), ...(reference ? [reference] : [])]
    .map(match => (match[1] ?? match[2]).replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~])/g, '$1'))
}

for (const source of documents) {
  const { prose } = markdown.get(source)
  for (const [index, line] of prose.entries()) {
    for (const destination of destinations(line)) {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(destination)) continue
      const location = `${source}:${index + 1}: ${destination}`
      const [address, ...fragments] = destination.split('#')
      let path, fragment
      try {
        path = decodeURIComponent(address.split('?')[0])
        fragment = decodeURIComponent(fragments.join('#'))
      } catch {
        failures.push(`${location}: invalid URL escape`)
        continue
      }

      const target = path
        ? posix.normalize(path.startsWith('/') ? path.slice(1) || '.' : posix.join(posix.dirname(source), path)).replace(/\/$/, '')
        : source
      if ((!tracked.has(target) && !directories.has(target)) || !existsSync(join(root, target))) {
        failures.push(`${location}: missing local target ${target}`)
      } else if (fragment && markdown.has(target) && !/^L\d+(?:-L\d+)?$/.test(fragment) &&
        !markdown.get(target).anchors.has(fragment)) {
        failures.push(`${location}: missing heading in ${target}`)
      }
    }
  }
}
if (failures.length) {
  console.error(failures.join('\n'))
  process.exitCode = 1
} else {
  console.log(`PASS documentation links (${documents.length} tracked Markdown files)`)
}
