import { GoogleGenAI } from '@google/genai'
import { NextRequest, NextResponse } from 'next/server'

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
})

const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite']

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}


export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is not configured on the server.' },
        { status: 500 }
      )
    }

    const body = await req.json()
    const { message, mood, level, xp, recentWorkouts } = body

    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'A prompt message is required.' },
        { status: 400 }
      )
    }

    const workoutContext =
      Array.isArray(recentWorkouts) && recentWorkouts.length > 0
        ? recentWorkouts
            .slice(0, 3)
            .map((w: { workout_type: string; stats_summary: string }) => `- [${w.workout_type}] ${w.stats_summary}`)
            .join('\n')
        : 'No workouts logged yet.'

    const systemInstruction = `You are the AI Coach Companion inside "Loot Drop", a gamified gym strength training and outdoor bicycling fitness web app.
Player Context:
- Level: ${level ?? 1} (${xp ?? 0} total XP)
- Current Recovery Mood: ${mood ?? 'ready'}
- Recent Workouts:
${workoutContext}

Guidelines:
- Give concise, practical, encouraging fitness advice tailored to gym lifting or outdoor biking (under 90 words).
- Adjust intensity recommendations to match their recovery mood ("drained" = light recovery/Zone 2, "tired" = moderate controlled volume, "ready" = heavy sets or PR attempts).
- Reference Loot Drop mechanics (earning +50 XP per workout, +100 XP for PRs, unlocking gear drops) naturally when motivating them.
- Never diagnose injuries or give medical advice; suggest consulting a healthcare professional for sharp pain.`

    let lastError: unknown = null

    for (const model of MODELS) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: message,
            config: {
              systemInstruction,
              temperature: 0.7,
              maxOutputTokens: 150,
              thinkingConfig: {
                thinkingBudget: 0,
              },
            },
          })

          return NextResponse.json({
            reply: response.text ?? 'Keep pushing—log your session to claim your next loot drop!',
          })
        } catch (err: unknown) {
          lastError = err
          const msg = err instanceof Error ? err.message : String(err)
          // Retry or switch models only on transient 503 / 429 overload errors
          if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429')) {
            await sleep(800 * (attempt + 1))
            continue
          }
          throw err
        }
      }
    }

    const fallbackMsg =
      lastError instanceof Error && lastError.message.includes('503')
        ? 'Coach servers are briefly busy—try asking again in a few seconds!'
        : 'AI Coach is temporarily unavailable. Try again shortly.'

    return NextResponse.json({ error: fallbackMsg }, { status: 503 })
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message : 'Failed to reach AI Coach.'
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}