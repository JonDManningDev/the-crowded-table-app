import ts from 'typescript'

function hasTag(declaration, name) {
  return declaration && ts.getJSDocTags(declaration).some(tag => tag.tagName.text === name)
}

export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      nestedLoader: 'Call the other fact loader from the service.',
      requirement: 'Apply the policy requirement from the service after loading facts.',
    },
  },
  create(context) {
    const { program, esTreeNodeToTSNodeMap } = context.sourceCode.parserServices
    const checker = program.getTypeChecker()
    let loaderDepth = 0

    return {
      FunctionDeclaration(node) {
        if (hasTag(esTreeNodeToTSNodeMap.get(node), 'factLoader')) loaderDepth++
      },
      'FunctionDeclaration:exit'(node) {
        if (hasTag(esTreeNodeToTSNodeMap.get(node), 'factLoader')) loaderDepth--
      },
      CallExpression(node) {
        if (loaderDepth === 0) return

        const signature = checker.getResolvedSignature(esTreeNodeToTSNodeMap.get(node))
        const declaration = signature?.getDeclaration()
        if (hasTag(declaration, 'factLoader')) {
          context.report({ node, messageId: 'nestedLoader' })
        } else if (hasTag(declaration, 'policyRequirement')) {
          context.report({ node, messageId: 'requirement' })
        }
      },
    }
  },
}
