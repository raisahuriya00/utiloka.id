// src/lib/diag-log.ts
// Safe development-only diagnostic logging for submission flows.
// Never logs passwords, access tokens, cookies, or private payment details.

export interface DiagLogEntry {
  feature: string
  userId?: string | null
  result: 'ok' | 'error'
  recordId?: string | null
  redirectTo?: string | null
  error?: unknown
}

export function logSubmissionDiag(entry: DiagLogEntry) {
  if (process.env.NODE_ENV === 'production' && process.env.UTILOKA_DIAG_LOG !== '1') {
    return
  }

  const errObj = entry.error instanceof Error ? entry.error : null
  const errMessage =
    errObj?.message ||
    (typeof entry.error === 'string'
      ? entry.error
      : entry.error && typeof entry.error === 'object' && 'message' in entry.error
        ? String((entry.error as { message: unknown }).message)
        : undefined)

  const payload = {
    ts: new Date().toISOString(),
    feature: entry.feature,
    userId: entry.userId || 'anonymous',
    result: entry.result,
    recordId: entry.recordId || null,
    redirectTo: entry.redirectTo || null,
    ...(errMessage ? { error: errMessage } : {}),
    ...(errObj?.stack ? { stack: errObj.stack } : {}),
  }

  if (entry.result === 'error') {
    console.error('[Utiloka:Diag]', JSON.stringify(payload))
  } else {
    console.info('[Utiloka:Diag]', JSON.stringify(payload))
  }
}
