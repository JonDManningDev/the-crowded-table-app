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

test('preserves literal heading underscores while removing underscore emphasis', t => {
  const result = checkFixture(t, {
    'README.md': [
      '[Identifier](#account_user_id)',
      '[Code and emphasis](#foo_bar_baz-and-formatted-text)',
      '[Bold identifier](#foo_bar_baz)',
      '',
      '## account_user_id',
      '## `foo_bar_baz` and _formatted_ __text__',
      '## __foo_bar_baz__',
    ].join('\n'),
  })

  assert.equal(result.status, 0, result.stderr)
})

test('checks multiline link destinations at the opening line', t => {
  const result = checkFixture(t, {
    'README.md': [
      '[Valid](',
      '  docs/guide.md#setup)',
      '[Missing](',
      '  missing.md)',
      '[Bad heading](',
      '  docs/guide.md#absent)',
    ].join('\n'),
    'docs/guide.md': '# Setup',
  })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /README\.md:3:.*missing\.md.*missing local target/)
  assert.match(result.stderr, /README\.md:5:.*#absent.*missing heading/)
  assert.equal(result.stderr.trim().split(/\r?\n/).length, 2)
})

test('does not turn headings or list items followed by thematic breaks into Setext headings', t => {
  const result = checkFixture(t, {
    'README.md': [
      '[Title](#title)',
      '[False duplicate](#title-1)',
      '[False unordered-list heading](#--listed)',
      '[False ordered-list heading](#1-numbered)',
      '[Actual Setext heading](#setext-title)',
      '[False heading from ATX syntax](#-title)',
      '',
      '# Title',
      '---',
      '',
      '- Listed',
      '---',
      '',
      '1. Numbered',
      '---',
      '',
      'Setext title',
      '---',
    ].join('\n'),
  })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /README\.md:2:.*#title-1.*missing heading/)
  assert.match(result.stderr, /README\.md:3:.*#--listed.*missing heading/)
  assert.match(result.stderr, /README\.md:4:.*#1-numbered.*missing heading/)
  assert.match(result.stderr, /README\.md:6:.*#-title.*missing heading/)
  assert.equal(result.stderr.trim().split(/\r?\n/).length, 4)
})
