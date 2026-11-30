import { GoogleGenAI } from '@google/genai'
import { NextRequest, NextResponse } from 'next/server'

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
})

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
            .slice(0, 5)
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

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: message,
      config: {
        systemInstruction,
        temperature: 0.7,
        maxOutputTokens: 250,
      },
    })

    return NextResponse.json({
      reply: response.text ?? 'Keep pushing—log your session to claim your next loot drop!',
    })
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message : 'Failed to reach AI Coach.'
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}