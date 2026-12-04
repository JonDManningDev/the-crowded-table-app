import assert from 'node:assert/strict'
import { spawnSync, execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const checker = fileURLToPath(new URL('./check-documentation.mjs', import.meta.url))

function checkFixture(t, files, untracked = {}) {
  const root = mkdtempSync(join(tmpdir(), 'documentation-check-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))

  function writeFiles(entries) {
    for (const [path, contents] of Object.entries(entries)) {
      const filename = join(root, path)
      mkdirSync(dirname(filename), { recursive: true })
      writeFileSync(filename, contents)
    }
  }

  execFileSync('git', ['init', '--quiet'], { cwd: root })
  writeFiles(files)
  execFileSync('git', ['-c', 'core.autocrlf=false', 'add', '.'], { cwd: root })
  writeFiles(untracked)
  return spawnSync(process.execPath, [checker], { cwd: root, encoding: 'utf8' })
}

test('checks tracked Markdown links across the repository and reports missing local paths', t => {
  const result = checkFixture(t, {
    'AGENTS.md': '[Guide](docs/guide.md)\n[Missing](docs/missing.md)\n',
    'docs/guide.md': '[Implementation](../src/entry.js)\n[Folder](../src/)\n',
    'src/entry.js': '',
    'src/README.md': '[Untracked](scratch.md)\n[Wrong case](ENTRY.js)\n',
  }, {
    'src/scratch.md': '[Ignored source](nothing.md)',
  })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /AGENTS\.md:2:.*docs\/missing\.md.*missing/i)
  assert.match(result.stderr, /src\/README\.md:1:.*scratch\.md.*missing/i)
  assert.match(result.stderr, /src\/README\.md:2:.*ENTRY\.js.*missing/i)
  assert.doesNotMatch(result.stderr, /docs\/guide\.md:|nothing\.md/)
})

test('checks same-file and cross-file GitHub heading anchors, including punctuation and duplicates', t => {
  const result = checkFixture(t, {
    'AGENTS.md': [
      '[Formatted heading](docs/guide.md#a-quoted_name--users-guide)',
      '[Duplicate heading](docs/guide.md#repeat-1)',
      '[Setext heading](docs/guide.md#setext-title)',
      '[Unicode heading](docs/guide.md#caf%C3%A9)',
      '[Broken heading](docs/guide.md#no-such-heading)',
    ].join('\n'),
    'docs/guide.md': [
      "## A `quoted_name` — user's **guide**",
      '## Repeat',
      '## Repeat',
      '### Café',
      '',
      'Setext title',
      '------------',
      '',
      '[Local](#repeat)',
      '[Missing local](#absent)',
      '',
      '```markdown',
      '# Example heading',
      '```',
      '[Not a real heading](#example-heading)',
    ].join('\n'),
  })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /AGENTS\.md:5:.*#no-such-heading.*missing heading/i)
  assert.match(result.stderr, /docs\/guide\.md:10:.*#absent.*missing heading/i)
  assert.match(result.stderr, /docs\/guide\.md:15:.*#example-heading.*missing heading/i)
  assert.equal(result.stderr.trim().split(/\r?\n/).length, 3)
})

test('accepts valid destinations and ignores external URLs and literal link examples', t => {
  const result = checkFixture(t, {
    'AGENTS.md': [
      '[Absolute](</docs/guide.md>)',
      '[Escaped path](docs/space%20name.md#café "Title")',
      '[Angle path](<docs/space name.md> "Title")',
      '[Reference][setup]',
      '[setup]: docs/guide.md#setup',
      '[External](https://example.invalid/page#whatever)',
      '[Email](mailto:someone@example.invalid)',
      '[Network](//example.invalid/missing.md)',
      '`[Inline example](not-a-file.md)`',
      '```markdown',
      '[Fenced example](not-a-file.md)',
      '```',
      '<!-- [Comment](not-a-file.md) -->',
      '[Source line](docs/guide.md?plain=1#L1)',
      '[Source](src/code.js#L1-L2)',
      '[Directory](/docs/)',
    ].join('\n'),
    'docs/guide.md': '# Setup',
    'docs/space name.md': '# Café',
    'src/code.js': '',
  })

  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /PASS documentation links \(3 tracked Markdown files\)/)
})

test('reports broken references with title, angle-bracket destination and malformed escapes', t => {
  const result = checkFixture(t, {
    'README.md': [
      '[Missing with title](missing.md "A title")',
      '[Missing with brackets](<missing path.md>)',
      '[Reference][broken]',
      '[broken]: missing-reference.md',
      '[Bad escape](broken%ZZ.md)',
      '    - [Nested list](missing-nested.md)',
    ].join('\n'),
  })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /README\.md:1:.*missing\.md.*missing local target/)
  assert.match(result.stderr, /README\.md:2:.*missing path\.md.*missing local target/)
  assert.match(result.stderr, /README\.md:4:.*missing-reference\.md.*missing local target/)
  assert.match(result.stderr, /README\.md:5:.*broken%ZZ\.md.*invalid URL escape/)
  assert.match(result.stderr, /README\.md:6:.*missing-nested\.md.*missing local target/)
})
