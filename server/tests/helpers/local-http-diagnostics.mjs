export function logLocalHttpErrors(app) {
  const errors = new WeakMap()

  app.addHook('onError', async (request, _reply, error) => {
    errors.set(request, error)
  })

  app.addHook('onResponse', async (request, reply) => {
    if (reply.statusCode < 500) return

    const error = errors.get(request)
    if (error) {
      console.error('Local HTTP test error', request.id, request.method, request.routeOptions.url,
        reply.statusCode, error.stack ?? error.name)
    }
  })
}
