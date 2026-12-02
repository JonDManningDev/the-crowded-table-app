import { basename } from 'node:path'

const reserved = name => /schema/i.test(name)
const schemaModule = source => /(?:^|\/)json-schema\.(?:ts|js)$/.test(source)

function allowedImport(definition) {
  const source = definition.parent?.source?.value
  const specifier = definition.node
  if (typeof source !== 'string') return false
  if (specifier.type === 'ImportNamespaceSpecifier') return schemaModule(source)
  if (specifier.type !== 'ImportSpecifier') return false
  const imported = specifier.imported.name ?? specifier.imported.value
  // Direct library-owned names and names of exported transport schemas may be
  // referenced; aliases must not invent a new reserved name for other values.
  return schemaModule(source) ? reserved(imported) :
    !source.startsWith('.') && !source.startsWith('/') && imported === specifier.local.name
}

function inlineNamedExport(identifier) {
  for (let node = identifier.parent; node; node = node.parent) {
    if (node.type === 'ExportNamedDeclaration') return node.parent.type === 'Program' && !!node.declaration
    if (node.type === 'Program') break
  }
  return false
}

export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      reserved: 'Reserve schema names for exports from json-schema.ts. Name this declaration by its purpose.',
    },
  },
  create(context) {
    return {
      'Program:exit'(program) {
        const scopes = context.sourceCode.scopeManager.scopes
        const allowed = new Set()
        if (basename(context.filename) === 'json-schema.ts') {
          const exported = new Set(program.body.flatMap(node =>
            node.type === 'ExportNamedDeclaration' && !node.source
              ? node.specifiers.filter(specifier => specifier.local.name === (specifier.exported.name ?? specifier.exported.value))
                .map(specifier => specifier.local.name)
              : []))
          const moduleScope = scopes.find(scope => scope.type === 'module' && scope.block === program)
          for (const variable of moduleScope?.variables ?? []) {
            for (const definition of variable.defs) {
              if (definition.type !== 'ImportBinding' && (exported.has(variable.name) || inlineNamedExport(definition.name))) {
                allowed.add(definition.name)
              }
            }
          }
        }

        const seen = new Set()
        for (const scope of scopes) {
          for (const variable of scope.variables) {
            if (!reserved(variable.name)) continue
            for (const definition of variable.defs) {
              const identifier = definition.name
              if (seen.has(identifier)) continue
              seen.add(identifier)
              if (allowed.has(identifier) || (definition.type === 'ImportBinding' && allowedImport(definition))) continue
              context.report({ node: identifier, messageId: 'reserved' })
            }
          }
        }
      },
    }
  },
}
