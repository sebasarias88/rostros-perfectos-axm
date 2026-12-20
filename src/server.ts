import handler from '@tanstack/react-start/server-entry'
import { runDailyJobs } from './server/jobs'

/** Worker entry: the app's fetch handler plus the daily reminders cron. */
export default {
  fetch: (request: Request) => handler.fetch(request),
  scheduled(_controller, _env, ctx) {
    ctx.waitUntil(runDailyJobs())
  },
} satisfies ExportedHandler<Env>
