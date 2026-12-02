const transportModule = source => typeof source === 'string' && (
  /(?:^|\/)json-schema(?:\.(?:ts|js))?$/.test(source) ||
  /^(?:typebox|@fastify\/type-provider-typebox)(?:\/|$)/.test(source)
)

export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      runtimeTransport: 'Keep runtime transport schemas in the HTTP layer; use an erased type-only reference here.',
    },
  },
  create(context) {
    function check(node, typeOnly) {
      const source = node.source?.type === 'TemplateLiteral' && node.source.expressions.length === 0
        ? node.source.quasis[0].value.cooked : node.source?.value
      if (!typeOnly && transportModule(source)) {
        context.report({ node, messageId: 'runtimeTransport' })
      }
    }
    return {
      ImportDeclaration: node => check(node, node.importKind === 'type'),
      ExportNamedDeclaration: node => check(node, node.exportKind === 'type'),
      ExportAllDeclaration: node => check(node, node.exportKind === 'type'),
      ImportExpression: node => check(node, false),
    }
  },
}
