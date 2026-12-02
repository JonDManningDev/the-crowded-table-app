import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const requiredFeatures = ['communities', 'user-accounts']
const requiredFiles = ['routes.ts', 'json-schema.ts', 'types.ts', 'policies.ts', 'service.ts']
const infrastructure = new Set(['health', 'shared'])
const testDirectories = new Set(['test', 'tests', '__tests__', '__mocks__'])
const entries = directory => existsSync(directory) ? readdirSync(directory, { withFileTypes: true }) : []

function hasRuntimeStatement(statement) {
  if (ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some(modifier => modifier.kind === ts.SyntaxKind.DeclareKeyword)) return false
  if (ts.isVariableStatement(statement)) return statement.declarationList.declarations.some(declaration => !!declaration.initializer)
  if (ts.isFunctionDeclaration(statement)) return !!statement.body
  if (ts.isExpressionStatement(statement)) return !ts.isStringLiteral(statement.expression)
  return !ts.isImportDeclaration(statement) && !ts.isImportEqualsDeclaration(statement) &&
    !ts.isExportDeclaration(statement) && !ts.isTypeAliasDeclaration(statement) &&
    !ts.isInterfaceDeclaration(statement) && !ts.isEmptyStatement(statement) &&
    !ts.isNamespaceExportDeclaration(statement)
}

function hasImplementation(directory) {
  return entries(directory).some(entry => {
    const filename = join(directory, entry.name)
    if (entry.isDirectory()) return !testDirectories.has(entry.name.toLowerCase()) && hasImplementation(filename)
    if (!entry.isFile() || !entry.name.endsWith('.ts') || /\.(?:d|test|spec)\.ts$/.test(entry.name)) return false
    const source = ts.createSourceFile(filename, readFileSync(filename, 'utf8'), ts.ScriptTarget.Latest, true)
    return source.statements.some(hasRuntimeStatement)
  })
}

export function checkFeatureLayout(root) {
  const violations = []
  const clientFeatures = join(root, 'client', 'src', 'features')
  const serverSrc = join(root, 'server', 'src')
  const serverFeatures = join(serverSrc, 'features')
  const counterparts = new Set(entries(clientFeatures).filter(entry => entry.isDirectory()).map(entry => entry.name))
  const counterpartNames = new Set([...counterparts].map(name => name.toLowerCase()))
  const serverEntries = entries(serverFeatures)
  const featureNames = new Set(serverEntries.filter(entry => entry.isDirectory()).map(entry => entry.name))

  for (const entry of entries(serverSrc)) {
    const name = entry.name.toLowerCase()
    if (entry.isDirectory() && name !== 'features' && !infrastructure.has(name) && counterpartNames.has(name)) {
      violations.push(`server/src/${entry.name}: place product features under server/src/features/.`)
    }
  }
  for (const entry of serverEntries) {
    const location = `server/src/features/${entry.name}`
    if (!entry.isDirectory()) {
      if (/\.[cm]?[jt]sx?$/.test(entry.name)) violations.push(`${location}: place source inside its owning feature folder.`)
      continue
    }
    if (infrastructure.has(entry.name.toLowerCase())) {
      violations.push(`${location}: keep infrastructure outside the feature folder.`)
      continue
    }
    if (!counterparts.has(entry.name)) violations.push(`${location}: no matching client/src/features/${entry.name} directory (case-sensitive).`)
    if (!hasImplementation(join(serverFeatures, entry.name))) violations.push(`${location}: feature folder has no implementation-bearing TypeScript source.`)
  }
  for (const name of requiredFeatures) {
    const location = `server/src/features/${name}`
    if (!featureNames.has(name)) {
      violations.push(`${location}: missing established feature folder.`)
      continue
    }
    const files = new Set(entries(join(serverFeatures, name)).filter(entry => entry.isFile()).map(entry => entry.name))
    for (const required of requiredFiles) {
      if (!files.has(required)) violations.push(`${location}/${required}: missing required feature file.`)
    }
  }
  return violations.sort()
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const violations = checkFeatureLayout(fileURLToPath(new URL('../../', import.meta.url)))
  if (violations.length) {
    console.error(violations.join('\n'))
    process.exitCode = 1
  } else console.log('PASS server feature layout')
}
