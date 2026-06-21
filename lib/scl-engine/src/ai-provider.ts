/**
 * AI Provider Abstraction Layer — Strategic Consequence Lab
 *
 * AI usage boundary (NON-NEGOTIABLE):
 *   ALLOWED:  debrief narrative, reflection narrative, coaching narrative
 *   FORBIDDEN: segment calculations, market share, competitor behavior,
 *              event generation, trust/retailer calculations, research
 *              report generation, scoring, analytics, exports
 *
 * All simulation outcomes remain deterministic and rule-based.
 * This file is the ONLY place where AI is called.
 */

import OpenAI from 'openai'

export type NarrativeType = 'debrief' | 'reflection' | 'coaching'

export interface NarrativeRequest {
  type: NarrativeType
  systemPrompt: string
  userPrompt: string
  maxTokens?: number
  temperature?: number
}

export interface NarrativeResult {
  text: string
  ok: boolean
  error?: string
}

function getClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error('OPENAI_API_KEY is not set')
  return new OpenAI({ apiKey })
}

function getModel(): string {
  return process.env.AI_MODEL || 'gpt-4o-mini'
}

/**
 * Generate a narrative response using the configured AI provider.
 * Retries once with exponential backoff on transient failures.
 * Returns { ok: false } on permanent failure — never throws.
 */
export async function generateNarrative(req: NarrativeRequest): Promise<NarrativeResult> {
  let client: OpenAI
  try {
    client = getClient()
  } catch {
    return { ok: false, text: '', error: 'AI provider not configured (OPENAI_API_KEY missing)' }
  }

  const model = getModel()

  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) {
      await new Promise(r => setTimeout(r, 2000 * attempt))
    }
    try {
      const completion = await client.chat.completions.create({
        model,
        messages: [
          { role: 'system', content: req.systemPrompt },
          { role: 'user', content: req.userPrompt },
        ],
        temperature: req.temperature ?? 0.7,
        max_tokens: req.maxTokens ?? 800,
      })

      const text = completion.choices?.[0]?.message?.content ?? ''
      if (!text) {
        continue
      }

      return { ok: true, text: sanitizeText(text) }
    } catch (err: any) {
      if (isNonRetryable(err)) {
        return { ok: false, text: '', error: err.message }
      }
    }
  }

  return { ok: false, text: '', error: 'Empty response after retries' }
}

function sanitizeText(text: string): string {
  return text
    .replace(/\u2014/g, ',')
    .replace(/\u2013/g, ',')
    .trim()
}

function isNonRetryable(err: any): boolean {
  const status = err?.status ?? err?.statusCode
  return status === 401 || status === 403 || status === 400
}
