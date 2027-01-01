// A paused deployment has no public route, schedules or keys. Also guard
// internal calls so adding a route or a schedule alone cannot enable sends.
export function gated(handler) {
  return {
    fetch(request, env) {
      if (env.AUTOMATION_ENABLED !== 'true') return new Response('Paused', { status: 503 });
      return handler.fetch(request, env);
    },
    scheduled(event, env) {
      if (env.AUTOMATION_ENABLED === 'true') return handler.scheduled(event, env);
    },
  };
}
