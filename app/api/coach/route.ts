import { GoogleGenAI } from '@google/genai'
import { NextRequest } from 'next/server'

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
})

const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash']

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return new Response('GEMINI_API_KEY is not configured.', { status: 500 })
    }

    const { message, mood, level, xp, recentWorkouts } = await req.json()

    if (!message || typeof message !== 'string') {
      return new Response('Prompt message is required.', { status: 400 })
    }

    const workoutContext =
      Array.isArray(recentWorkouts) && recentWorkouts.length > 0
        ? recentWorkouts
            .slice(0, 2)
            .map((w: { workout_type: string; stats_summary: string }) => `${w.workout_type}: ${w.stats_summary}`)
            .join(' | ')
        : 'None'

    const systemInstruction = `Loot Drop AI Coach (gym & outdoor biking).
Stats: Lv.${level ?? 1} (${xp ?? 0} XP), Mood: ${mood ?? 'ready'}, Recent: ${workoutContext}.
Reply in 2 short sentences (under 55 words). Match mood intensity. Mention +50 XP (+100 XP PR) naturally. No medical diagnoses.`

    let streamResponse = null

    for (const model of MODELS) {
      try {
        streamResponse = await ai.models.generateContentStream({
          model,
          contents: message,
          config: {
            systemInstruction,
            temperature: 0.6,
            maxOutputTokens: 100,
            thinkingConfig: { thinkingBudget: 0 },
          },
        })
        break
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err)
        if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429')) {
          continue
        }
        throw err
      }
    }

    if (!streamResponse) {
      return new Response('Coach is busy right now—try again in a moment!', { status: 503 })
    }

    const encoder = new TextEncoder()
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of streamResponse) {
            if (chunk.text) {
              controller.enqueue(encoder.encode(chunk.text))
            }
          }
        } catch {
          controller.enqueue(encoder.encode('\n[Connection interrupted]'))
        } finally {
          controller.close()
        }
      },
    })

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
      },
    })
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Failed to reach AI Coach.'
    return new Response(errorMessage, { status: 500 })
  }
}