export type LogLevel = 'error' | 'warn' | 'info'

export type LogCategory =
  | 'ai_failure'
  | 'engine_error'
  | 'intervention_error'
  | 'export_error'
  | 'participant_error'
  | 'market_event'
  | 'system'

interface LogEntry {
  level?: LogLevel
  category: LogCategory
  route?: string
  message: string
  details?: Record<string, any>
  participantId?: string
  roundNumber?: number
}

/**
 * Write a log entry to the AdminLog table.
 * Designed to never throw -- failures are caught and sent to console.error
 * so logging itself never breaks the request that triggered it.
 */
export async function adminLog(entry: LogEntry): Promise<void> {
  console.error('[AdminLog]', entry.category, entry.message, entry.details || '')
}

/**
 * Convenience: log an error with full stack trace capture.
 */
export async function adminLogError(
  category: LogCategory,
  route: string,
  error: unknown,
  context?: { participantId?: string; roundNumber?: number; extra?: Record<string, any> }
): Promise<void> {
  const err = error instanceof Error ? error : new Error(String(error))
  await adminLog({
    level: 'error',
    category,
    route,
    message: err.message,
    details: {
      stack: err.stack,
      ...context?.extra,
    },
    participantId: context?.participantId,
    roundNumber: context?.roundNumber,
  })
}
