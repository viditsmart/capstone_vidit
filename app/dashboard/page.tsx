'use client'

import { useEffect, useState, FormEvent, useMemo, useRef } from 'react'
import { supabase } from '@/utils/supabase'
import { useRouter } from 'next/navigation'
import {
  Zap,
  Home,
  Dumbbell,
  Gift,
  User,
  Flame,
  Plus,
  Sparkles,
  ChevronRight,
  LogOut,
  X,
  Trophy,
  BatteryLow,
  Moon,
  Rocket,
  Send,
} from 'lucide-react'

interface Profile {
  id: string
  username: string | null
  level: number
  xp: number
  streak_freezes?: number
}

interface Workout {
  id?: string
  user_id: string
  workout_type: string
  stats_summary: string
  created_at: string
}

interface LootItem {
  id: string
  user_id: string
  item_name: string
  item_type: string
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary'
}

interface CoachMessage {
  role: 'user' | 'assistant'
  content: string
}

type ActivityCategory = 'strength' | 'cardio' | 'sports' | 'conditioning'

const LOOT_TABLE: Record<
  LootItem['rarity'],
  { item_name: string; item_type: string }[]
> = {
  Common: [
    { item_name: 'Chalk Pouch', item_type: 'Consumable' },
    { item_name: 'Steel Shaker Bottle', item_type: 'Gear' },
    { item_name: 'Cotton Wrist Wraps', item_type: 'Gear' },
    { item_name: 'Electrolyte Packet', item_type: 'Consumable' },
  ],
  Rare: [
    { item_name: 'Neoprene Knee Sleeves', item_type: 'Gear' },
    { item_name: 'Lever Lifting Belt', item_type: 'Gear' },
    { item_name: 'Speed Jump Rope', item_type: 'Gear' },
    { item_name: 'Grip Strengthener', item_type: 'Accessory' },
  ],
  Epic: [
    { item_name: 'Iron Will', item_type: 'Epic title' },
    { item_name: 'Carbon Fiber Dip Belt', item_type: 'Gear' },
    { item_name: 'Aero Road Cycling Helmet', item_type: 'Gear' },
  ],
  Legendary: [
    { item_name: 'Excalibur Barbell', item_type: 'Relic' },
    { item_name: 'Golden Kettlebell of Strength', item_type: 'Relic' },
    { item_name: 'Chronos Recovery Boots', item_type: 'Gear' },
  ],
}

function rollLoot(isPr: boolean): {
  item_name: string
  item_type: string
  rarity: LootItem['rarity']
} {
  const roll = Math.random() * 100
  let rarity: LootItem['rarity'] = 'Common'

  if (isPr) {
    if (roll < 15) rarity = 'Legendary'
    else if (roll < 45) rarity = 'Epic'
    else if (roll < 85) rarity = 'Rare'
  } else {
    if (roll < 3) rarity = 'Legendary'
    else if (roll < 15) rarity = 'Epic'
    else if (roll < 45) rarity = 'Rare'
  }

  const pool = LOOT_TABLE[rarity]
  const picked = pool[Math.floor(Math.random() * pool.length)]
  return { ...picked, rarity }
}

const RARITY_BADGE: Record<LootItem['rarity'], string> = {
  Common: 'text-slate-300 bg-slate-800/80 border-slate-700',
  Rare: 'text-sky-300 bg-sky-950/40 border-sky-700/60',
  Epic: 'text-emerald-300 bg-emerald-950/40 border-emerald-700/60',
  Legendary: 'text-amber-300 bg-amber-950/40 border-amber-600/60',
}

type NavTab = 'dashboard' | 'workouts' | 'loot' | 'profile'
type MoodOption = 'drained' | 'tired' | 'ready'

const MOOD_ADVICE: Record<MoodOption, { title: string; tip: string; quest: string }> = {
  drained: {
    title: 'Active Recovery Mode',
    tip: 'Drop working weights by 15% or go for a light outdoor bike ride to keep consistency without burning out.',
    quest: 'Recovery Spin & Mobility',
  },
  tired: {
    title: 'Controlled Volume Mode',
    tip: 'Keep compound lifts controlled at moderate effort and trim extra accessory sets.',
    quest: 'Upper Hypertrophy: Controlled',
  },
  ready: {
    title: 'Peak Power Mode',
    tip: 'Energy is high—push for a strong top set or PR today to unlock boosted rare loot odds!',
    quest: 'Push Day: Power',
  },
}

const WORKOUT_CATEGORIES: Record<
  ActivityCategory,
  {
    label: string
    presets: { label: string; title: string; metricA: string; metricB: string; duration: string }[]
    metricALabel: string
    metricAOptions: string[]
    metricBLabel: string
    metricBOptions: string[]
    durationOptions: string[]
  }
> = {
  strength: {
    label: 'Strength',
    presets: [
      { label: 'Push Day', title: 'Push Day', metricA: 'Bench Press 185 lbs', metricB: '4x6', duration: '45 min' },
      { label: 'Pull Day', title: 'Pull Day', metricA: 'Lat Pulldown 140 lbs', metricB: '4x8', duration: '45 min' },
      { label: 'Leg Day', title: 'Leg Day', metricA: 'Barbell Squat 225 lbs', metricB: '4x5', duration: '60 min' },
      { label: 'Full Body', title: 'Full Body', metricA: 'Deadlift 225 lbs', metricB: '3x5', duration: '60 min' },
    ],
    metricALabel: 'Top Exercise & Load',
    metricAOptions: [
      'Bench Press 135 lbs',
      'Bench Press 185 lbs',
      'Bench Press 225 lbs',
      'Barbell Squat 185 lbs',
      'Barbell Squat 225 lbs',
      'Deadlift 225 lbs',
      'Deadlift 275 lbs',
      'Overhead Press 115 lbs',
      'Lat Pulldown 140 lbs',
      'Bodyweight Pull-Ups',
    ],
    metricBLabel: 'Sets x Reps',
    metricBOptions: ['3x5', '4x5', '4x6', '3x8', '4x8', '3x10', '3x12'],
    durationOptions: ['30 min', '45 min', '60 min', '75 min', '90 min'],
  },
  cardio: {
    label: 'Cardio',
    presets: [
      { label: 'Outdoor Bike', title: 'Outdoor Biking', metricA: '10 mi', metricB: 'Moderate Pace', duration: '35 min' },
      { label: 'Long Ride', title: 'Road Cycling Loop', metricA: '20 mi', metricB: 'Endurance Pace', duration: '65 min' },
      { label: '5K Run', title: 'Outdoor Run', metricA: '3.1 mi', metricB: 'Tempo Pace', duration: '28 min' },
      { label: 'Incline Walk', title: 'Treadmill Incline', metricA: '2.5 mi', metricB: '12% Incline', duration: '30 min' },
    ],
    metricALabel: 'Distance',
    metricAOptions: ['1 mi', '2.5 mi', '3.1 mi (5K)', '5 mi', '6.2 mi (10K)', '10 mi', '15 mi', '20 mi', '25 mi'],
    metricBLabel: 'Pace / Effort',
    metricBOptions: ['Recovery Pace', 'Moderate Pace', 'Tempo Pace', 'Endurance Pace', 'Sprint Intervals'],
    durationOptions: ['20 min', '30 min', '35 min', '45 min', '60 min', '75 min', '90 min'],
  },
  sports: {
    label: 'Sports',
    presets: [
      { label: 'Basketball', title: 'Basketball Run', metricA: 'Full Court', metricB: 'High Intensity', duration: '60 min' },
      { label: 'Soccer', title: 'Soccer Match', metricA: '7v7 / Full Field', metricB: 'High Intensity', duration: '60 min' },
      { label: 'Martial Arts', title: 'Martial Arts / Sparring', metricA: 'Drills & Pads', metricB: 'Moderate Effort', duration: '45 min' },
      { label: 'Tennis / Pickleball', title: 'Court Session', metricA: 'Singles / Doubles', metricB: 'Moderate Effort', duration: '60 min' },
    ],
    metricALabel: 'Format',
    metricAOptions: ['Full Court', 'Half Court', '7v7 / Full Field', 'Drills & Pads', 'Singles / Doubles', 'Pickup Game'],
    metricBLabel: 'Intensity',
    metricBOptions: ['Casual', 'Moderate Effort', 'High Intensity', 'Competitive'],
    durationOptions: ['30 min', '45 min', '60 min', '90 min', '120 min'],
  },
  conditioning: {
    label: 'HIIT & Mobility',
    presets: [
      { label: 'HIIT Circuit', title: 'HIIT Conditioning', metricA: 'Tabata / EMOM', metricB: 'Max Effort', duration: '25 min' },
      { label: 'Core & Abs', title: 'Core & Stability', metricA: 'Planks & Hanging Raises', metricB: 'Moderate Effort', duration: '20 min' },
      { label: 'Mobility Flow', title: 'Full-Body Mobility', metricA: 'Dynamic Stretch', metricB: 'Recovery', duration: '20 min' },
      { label: 'Jump Rope', title: 'Jump Rope Conditioning', metricA: 'Intervals', metricB: 'High Intensity', duration: '20 min' },
    ],
    metricALabel: 'Focus',
    metricAOptions: ['Tabata / EMOM', 'Planks & Hanging Raises', 'Dynamic Stretch', 'Kettlebell Swings', 'Intervals'],
    metricBLabel: 'Effort',
    metricBOptions: ['Recovery', 'Light', 'Moderate Effort', 'High Intensity', 'Max Effort'],
    durationOptions: ['15 min', '20 min', '25 min', '30 min', '45 min'],
  },
}

function calculateStreak(workouts: { created_at: string }[], freezesAvailable: number) {
  if (!workouts.length) return { streak: 0, freezesUsed: 0 }

  // Convert each workout timestamp to a local YYYY-MM-DD calendar day and deduplicate
  const uniqueDays = Array.from(
    new Set(
      workouts.map((w) => new Date(w.created_at).toLocaleDateString('en-CA'))
    )
  ).sort((a, b) => (a > b ? -1 : 1)) // newest first

  let streak = 0
  let freezesUsed = 0
  let expected = new Date()
  expected.setHours(0, 0, 0, 0)

  for (const dayStr of uniqueDays) {
    const day = new Date(`${dayStr}T00:00:00`)
    const diffDays = Math.round((expected.getTime() - day.getTime()) / 86400000)

    if (diffDays === 0) {
      streak++
      expected.setDate(expected.getDate() - 1)
    } else if (diffDays === 1 && streak === 0) {
      // Keeps streak alive today if the user logged yesterday but hasn't yet today
      streak++
      expected = new Date(day)
      expected.setDate(expected.getDate() - 1)
    } else if (diffDays > 1) {
      const gapDays = diffDays - 1
      if (freezesUsed + gapDays <= freezesAvailable) {
        freezesUsed += gapDays
        streak++
        expected = new Date(day)
        expected.setDate(expected.getDate() - 1)
      } else {
        break
      }
    } else {
      break
    }
  }

  return { streak, freezesUsed }
}

export default function DashboardPage() {
  const [customQuestTitle, setCustomQuestTitle] = useState<string | null>(null)
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [inventory, setInventory] = useState<LootItem[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [submitting, setSubmitting] = useState<boolean>(false)

  // Navigation & Modals
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard')
  const [isLogModalOpen, setIsLogModalOpen] = useState<boolean>(false)
  const [isCoachModalOpen, setIsCoachModalOpen] = useState<boolean>(false)
  const [mood, setMood] = useState<MoodOption>('ready')

  // AI Coach Chat State
  const [coachInput, setCoachInput] = useState<string>('')
  const [coachLoading, setCoachLoading] = useState<boolean>(false)
  const [coachMessages, setCoachMessages] = useState<CoachMessage[]>([])
  const chatEndRef = useRef<HTMLDivElement | null>(null)

  // Multi-Category Workout Logger State
  const [workoutType, setWorkoutType] = useState<ActivityCategory>('strength')
  const [sessionTitle, setSessionTitle] = useState<string>('Push Day')
  const [metricA, setMetricA] = useState<string>('Bench Press 185 lbs')
  const [metricB, setMetricB] = useState<string>('4x6')
  const [sessionDuration, setSessionDuration] = useState<string>('45 min')
  const [isPr, setIsPr] = useState<boolean>(false)
  const [logStatus, setLogStatus] = useState<string>('')

  // Loot Reveal State
  const [unclaimedDrop, setUnclaimedDrop] = useState<{
    item_name: string
    item_type: string
    rarity: LootItem['rarity']
  } | null>(null)
  const [revealedDrop, setRevealedDrop] = useState<{
    item_name: string
    item_type: string
    rarity: LootItem['rarity']
  } | null>(null)

  const { streak, freezesUsed } = calculateStreak(workouts,profile?.streak_freezes ?? 0)
  const freezesRemaining = Math.max((profile?.streak_freezes ?? 0) - freezesUsed, 0)

  const router = useRouter()

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [coachMessages, isCoachModalOpen])

  const loadPlayerData = async (activeUser: any) => {
    const userId = activeUser.id
    const defaultUsername =
      activeUser.user_metadata?.full_name ||
      activeUser.user_metadata?.name ||
      (activeUser.email ? activeUser.email.split('@')[0] : 'Player')

    let { data: profileData } = await supabase
      .from('profiles')
      .select('id, username, level, xp')
      .eq('id', userId)
      .single()

    if (!profileData) {
      const { data: newProfile } = await supabase
        .from('profiles')
        .insert([{ id: userId, username: defaultUsername, level: 1, xp: 0 }])
        .select('id, username, level, xp')
        .single()
      profileData = newProfile
    }
    if (profileData) setProfile(profileData)

    const { data: workoutData } = await supabase
      .from('workouts')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30)
    if (workoutData) setWorkouts(workoutData)

    const { data: inventoryData } = await supabase
      .from('inventory')
      .select('*')
      .eq('user_id', userId)
    if (inventoryData) setInventory(inventoryData.reverse())
  }

  useEffect(() => {
    let mounted = true

    async function initSession() {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user && mounted) {
        setUser(session.user)
        await loadPlayerData(session.user)
        setLoading(false)
        return
      }

      const { data: { user: activeUser }, error } = await supabase.auth.getUser()
      if (!mounted) return

      if (error || !activeUser) {
        router.push('/login')
      } else {
        setUser(activeUser)
        await loadPlayerData(activeUser)
      }
      setLoading(false)
    }

    initSession()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (session?.user && mounted) {
          setUser(session.user)
          await loadPlayerData(session.user)
          setLoading(false)
        }
      }
    )

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [router])

  const handleSelectCategory = (cat: ActivityCategory) => {
    setWorkoutType(cat)
    const first = WORKOUT_CATEGORIES[cat].presets[0]
    setSessionTitle(first.title)
    setMetricA(first.metricA)
    setMetricB(first.metricB)
    setSessionDuration(first.duration)
  }

  const handleUseCoachQuest = (replyText: string) => {
    const lower = replyText.toLowerCase()
    const detectedCategory: ActivityCategory =
      lower.includes('cardio') ||
      lower.includes('run') ||
      lower.includes('bike') ||
      lower.includes('ride')
        ? 'cardio'
        : lower.includes('sport') ||
          lower.includes('basketball') ||
          lower.includes('soccer') ||
          lower.includes('sparring')
        ? 'sports'
        : lower.includes('hiit') ||
          lower.includes('mobility') ||
          lower.includes('stretch') ||
          lower.includes('core')
        ? 'conditioning'
        : 'strength'

    const cleanQuest =
      replyText
        .split('\n')
        .map((line) => line.trim())
        .find(Boolean)
        ?.slice(0, 90) || WORKOUT_CATEGORIES[detectedCategory].presets[0].title

    const preset = WORKOUT_CATEGORIES[detectedCategory].presets[0]
    setCustomQuestTitle(cleanQuest)
    setWorkoutType(detectedCategory)
    setSessionTitle(cleanQuest)
    setMetricA(preset.metricA)
    setMetricB(preset.metricB)
    setSessionDuration(preset.duration)
    setIsCoachModalOpen(false)
    setIsLogModalOpen(true)
}

  const builtSummary = useMemo(() => {
    return `${sessionTitle} • ${metricA} (${metricB}) • ${sessionDuration}`
  }, [sessionTitle, metricA, metricB, sessionDuration])

  const handleSendCoachMessage = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const promptText = coachInput.trim()
    if (!promptText || coachLoading) return

    setCoachInput('')
    setCoachLoading(true)

    setCoachMessages((prev) => [
      ...prev,
      { role: 'user', content: promptText },
      { role: 'assistant', content: '' },
    ])

    try {
      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: promptText,
          mood,
          level: profile?.level ?? 1,
          xp: profile?.xp ?? 0,
          recentWorkouts: workouts.slice(0, 3),
        }),
      })

      if (!res.ok || !res.body) {
        const errText = await res.text()
        setCoachMessages((prev) => {
          const updated = [...prev]
          updated[updated.length - 1] = {
            role: 'assistant',
            content: errText || 'Coach is offline right now. Try again shortly.',
          }
          return updated
        })
        return
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const chunk = decoder.decode(value, { stream: true })
        setCoachMessages((prev) => {
          const updated = [...prev]
          const lastIdx = updated.length - 1
          updated[lastIdx] = {
            role: 'assistant',
            content: updated[lastIdx].content + chunk,
          }
          return updated
        })
      }
    } catch {
      setCoachMessages((prev) => {
        const updated = [...prev]
        updated[updated.length - 1] = {
          role: 'assistant',
          content: 'Network error reaching AI Coach.',
        }
        return updated
      })
    } finally {
      setCoachLoading(false)
    }
  }

  const handleLogWorkout = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!user) {
      setLogStatus('Session expired—please sign in again.')
    return
    }
    const activeProfile = profile ?? { id: user.id, username: 'Player', level: 1, xp: 0 }

    setSubmitting(true)
    setLogStatus('Saving session & rolling loot...')

    const formattedSummary = isPr ? `[PR] ${builtSummary}` : builtSummary
    const xpEarned = isPr ? 100 : 50

    const { data: insertedWorkout, error: workoutError } = await supabase
      .from('workouts')
      .insert([
        {
          user_id: user.id,
          workout_type: workoutType,
          stats_summary: formattedSummary,
        },
      ])
      .select()
      .single()

    if (workoutError) {
      setLogStatus(`Error: ${workoutError.message}`)
      setSubmitting(false)
      return
    }

    const newXp = (profile?.xp || 0) + xpEarned
    const newLevel = Math.floor(newXp / 100) + 1

    const { data: updatedProfile } = await supabase
      .from('profiles')
      .update({ xp: newXp, level: newLevel })
      .eq('id', user.id)
      .select('id, username, level, xp')
      .single()

    if (updatedProfile) setProfile(updatedProfile)

    const drop = rollLoot(isPr)
    const { data: savedLoot } = await supabase
      .from('inventory')
      .insert([
        {
          user_id: user.id,
          item_name: drop.item_name,
          item_type: drop.item_type,
          rarity: drop.rarity,
        },
      ])
      .select()
      .single()

    if (insertedWorkout) setWorkouts((prev) => [insertedWorkout, ...prev])
    if (savedLoot) setInventory((prev) => [savedLoot, ...prev])

    setRevealedDrop(null)
    setUnclaimedDrop(drop)
    setIsPr(false)
    setLogStatus('')
    setSubmitting(false)
    setIsLogModalOpen(false)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/')
  }

  const weeklyBars = useMemo(() => {
    const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
    const counts = [0, 0, 0, 0, 0, 0, 0]

    if (typeof window === 'undefined') {
      return days.map((label, i) => ({
        label,
        count: 0,
        heightPct: 16,
        isToday: i === 0,
      }))
    }

    const now = new Date()
    const dayOfWeek = now.getDay()
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
    const startOfWeek = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + mondayOffset
    )
    startOfWeek.setHours(0, 0, 0, 0)

    workouts.forEach((w) => {
      const d = new Date(w.created_at)
      if (!Number.isNaN(d.getTime()) && d >= startOfWeek) {
        const idx = d.getDay() === 0 ? 6 : d.getDay() - 1
        counts[idx] += 1
      }
    })

    const todayIdx = dayOfWeek === 0 ? 6 : dayOfWeek - 1
    const maxCount = Math.max(...counts, 1)

    return days.map((label, i) => ({
      label,
      count: counts[i],
      heightPct: counts[i] > 0 ? Math.max(30, Math.round((counts[i] / maxCount) * 100)) : 16,
      isToday: i === todayIdx,
    }))
  }, [workouts])

  const weeklyWorkoutCount = weeklyBars.reduce((acc, b) => acc + b.count, 0)

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="flex items-center gap-3 text-emerald-400 font-semibold">
          <Zap className="w-5 h-5 animate-pulse" />
          <span>Loading player profile...</span>
        </div>
      </div>
    )
  }

  const currentLevelXp = (profile?.xp ?? 0) % 100
  const xpToNextLevel = 100 - currentLevelXp
  const displayName = profile?.username || 'Player'
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const todayFormatted =
    typeof window !== 'undefined'
      ? new Date()
          .toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'short',
            day: 'numeric',
          })
          .toUpperCase()
      : 'TODAY'

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* LEFT SIDEBAR */}
      <aside className="w-full lg:w-64 bg-slate-900/90 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col justify-between p-5 shrink-0">
        <div>
          <div className="flex items-center gap-2.5 mb-8 px-1">
            <div className="w-8 h-8 rounded-lg bg-emerald-950 border border-emerald-700/60 flex items-center justify-center text-emerald-400">
              <Zap className="w-4 h-4" />
            </div>
            <span className="font-black tracking-wider text-base text-slate-100">
              LOOT<span className="text-emerald-400">DROP</span>
            </span>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-slate-950 text-emerald-400 border border-slate-800'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-950/50'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => setActiveTab('workouts')}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'workouts'
                  ? 'bg-slate-950 text-emerald-400 border border-slate-800'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-950/50'
              }`}
            >
              <Dumbbell className="w-4 h-4" />
              <span>Workouts</span>
            </button>

            <button
              onClick={() => setActiveTab('loot')}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'loot'
                  ? 'bg-slate-950 text-emerald-400 border border-slate-800'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-950/50'
              }`}
            >
              <span className="flex items-center gap-3">
                <Gift className="w-4 h-4" />
                <span>Loot</span>
              </span>
              <span className="ml-3 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800/70">
                {inventory.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('profile')}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-slate-950 text-emerald-400 border border-slate-800'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-950/50'
              }`}
            >
              <User className="w-4 h-4" />
              <span>Profile</span>
            </button>
          </nav>
        </div>

        {/* Bottom Level Bar & Player Badge */}
        <div className="hidden lg:block space-y-4 pt-6 border-t border-slate-800">
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-bold text-emerald-400 tracking-wider">
                LEVEL {profile?.level ?? 1}
              </span>
              <span className="text-amber-400 font-mono">{currentLevelXp} / 100 XP</span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${currentLevelXp}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-2">{xpToNextLevel} XP to level up</p>
          </div>

          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-emerald-950 border border-emerald-800/70 flex items-center justify-center text-xs font-bold text-emerald-400 shrink-0">
                {initials}
              </div>
              <div className="truncate">
                <p className="text-sm font-semibold text-slate-100 truncate">{displayName}</p>
                <p className="text-[10px] font-bold tracking-wider uppercase text-slate-400">
                  {inventory[0]?.item_name || 'ROOKIE LIFTER'}
                </p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Log out"
              className="p-2 text-slate-400 hover:text-red-300 rounded-lg hover:bg-slate-950 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-6 md:p-8 lg:p-10 max-w-7xl mx-auto w-full space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-widest text-slate-400">
              {todayFormatted}
            </p>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-100 tracking-tight mt-0.5">
              Ready to level up?
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-200">
              <Flame className="w-4 h-4 text-amber-400" />
              <span>{Math.max(workouts.length, 1)} session streak</span>
            </div>

            <button
              onClick={() => setIsLogModalOpen(true)}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs md:text-sm px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Log workout</span>
            </button>
          </div>
        </header>

        {activeTab === 'dashboard' && (
          <>
            {/* ROW 1: HERO QUEST CARD + AI COACH CARD */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 p-6 md:p-8 flex flex-col justify-between min-h-[240px] shadow-xl">
                <div className="relative z-10 max-w-md">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span>TODAY&apos;S QUEST</span>
                  </div>

                  <h2 className="text-2xl md:text-3xl font-extrabold text-slate-100 mt-2">
                    {MOOD_ADVICE[mood].quest}
                  </h2>
                  <p className="text-sm text-slate-400 mt-1">
                    Strength &amp; Conditioning • Build consistency
                  </p>

                  <div className="flex items-center gap-8 mt-6">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        TARGET
                      </p>
                      <p className="text-sm font-bold text-slate-100 mt-0.5">1 Session</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        REWARD
                      </p>
                      <p className="text-sm font-bold text-amber-400 mt-0.5">+50 to +100 XP</p>
                    </div>
                  </div>

                  <button
                    onClick={() => setIsLogModalOpen(true)}
                    className="mt-6 inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <span>Start workout</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Decorative Barbell Graphic */}
                <svg
                  className="hidden sm:block absolute right-6 top-1/2 -translate-y-1/2 w-52 h-52 opacity-80 pointer-events-none"
                  viewBox="0 0 220 220"
                  fill="none"
                >
                  <circle cx="110" cy="110" r="80" stroke="#10B981" strokeOpacity="0.18" strokeWidth="1" />
                  <circle cx="110" cy="110" r="54" stroke="#10B981" strokeOpacity="0.28" strokeWidth="1.5" />
                  <g transform="rotate(-24 110 110)">
                    <rect x="20" y="106" width="180" height="8" rx="4" fill="#94A3B8" fillOpacity="0.65" />
                    <rect x="44" y="74" width="12" height="72" rx="4" fill="#020617" stroke="#10B981" strokeWidth="2" />
                    <rect x="60" y="82" width="10" height="56" rx="3" fill="#020617" stroke="#10B981" strokeWidth="2" />
                    <rect x="150" y="82" width="10" height="56" rx="3" fill="#020617" stroke="#10B981" strokeWidth="2" />
                    <rect x="164" y="74" width="12" height="72" rx="4" fill="#020617" stroke="#10B981" strokeWidth="2" />
                  </g>
                </svg>
              </div>

              {/* AI Coach Check-In Card */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 flex flex-col justify-between shadow-xl">
                <div>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-950 border border-emerald-800/70 flex items-center justify-center text-emerald-400">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                        AI COACH
                      </p>
                      <h3 className="text-base font-bold text-slate-100">How are you feeling?</h3>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 mt-3 leading-relaxed">
                    {MOOD_ADVICE[mood].tip}
                  </p>

                  <div className="grid grid-cols-3 gap-2.5 mt-5">
                    <button
                      type="button"
                      onClick={() => setMood('drained')}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                        mood === 'drained'
                          ? 'bg-emerald-950/60 border-emerald-600 text-emerald-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <BatteryLow className="w-4 h-4 mx-auto mb-1.5" />
                      <span className="text-[11px] font-medium block">Drained</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMood('tired')}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                        mood === 'tired'
                          ? 'bg-emerald-950/60 border-emerald-600 text-emerald-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <Moon className="w-4 h-4 mx-auto mb-1.5" />
                      <span className="text-[11px] font-medium block">A bit tired</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMood('ready')}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                        mood === 'ready'
                          ? 'bg-emerald-950/60 border-emerald-600 text-emerald-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <Rocket className="w-4 h-4 mx-auto mb-1.5 text-emerald-400" />
                      <span className="text-[11px] font-medium block">Ready to go</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsCoachModalOpen(true)}
                  className="mt-5 text-xs text-slate-400 hover:text-emerald-400 flex items-center justify-center gap-1 pt-3 border-t border-slate-800 transition-colors cursor-pointer"
                >
                  <span>Or chat with coach</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* ROW 2: WEEKLY ACTIVITY + RECENT WORKOUTS (LEFT) & RECENT LOOT (RIGHT) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        YOUR PROGRESS
                      </p>
                      <h3 className="text-lg font-bold text-slate-100 mt-0.5">Weekly activity</h3>
                    </div>
                    <span className="text-xs text-slate-400">This week</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-end">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-2xl font-extrabold text-slate-100">{weeklyWorkoutCount}</p>
                        <p className="text-xs text-slate-400 mt-0.5">Workouts this week</p>
                      </div>
                      <div>
                        <p className="text-2xl font-extrabold text-amber-400">{profile?.xp ?? 0}</p>
                        <p className="text-xs text-slate-400 mt-0.5">Total XP earned</p>
                      </div>
                      <div>
                        <p className="text-2xl font-extrabold text-slate-100">{inventory.length}</p>
                        <p className="text-xs text-slate-400 mt-0.5">Loot unlocked</p>
                      </div>
                      <div>
                        <p className="text-2xl font-extrabold text-emerald-400">
                          Lv. {profile?.level ?? 1}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">Current rank</p>
                      </div>
                    </div>

                    <div className="h-36 flex items-end justify-between gap-2.5 pt-4">
                      {weeklyBars.map((bar, idx) => (
                        <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                          <div
                            style={{ height: `${bar.heightPct}%` }}
                            className={`w-full rounded-t-md transition-all duration-500 ${
                              bar.isToday
                                ? 'bg-emerald-500'
                                : bar.count > 0
                                ? 'bg-slate-700'
                                : 'bg-slate-800'
                            }`}
                          />
                          <span
                            className={`text-[10px] font-bold ${
                              bar.isToday ? 'text-emerald-400' : 'text-slate-400'
                            }`}
                          >
                            {bar.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        HISTORY
                      </p>
                      <h3 className="text-lg font-bold text-slate-100 mt-0.5">Recent workouts</h3>
                    </div>
                    <button
                      onClick={() => setActiveTab('workouts')}
                      className="text-xs text-slate-400 hover:text-emerald-400 flex items-center gap-1 cursor-pointer"
                    >
                      <span>View all</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {workouts.length === 0 ? (
                    <p className="text-sm text-slate-400 py-4">
                      No sessions logged yet. Hit <span className="text-emerald-400">+ Log workout</span> to claim your first drop!
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {workouts.slice(0, 3).map((w) => (
                        <div
                          key={w.id ?? `${w.user_id}-${w.created_at}`}
                          className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-3.5"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-emerald-950 border border-emerald-800/60 flex items-center justify-center text-emerald-400 shrink-0">
                              <Dumbbell className="w-4 h-4" />
                            </div>
                            <div className="truncate">
                              <p className="text-sm font-bold text-slate-100 truncate">
                                {w.stats_summary}
                              </p>
                              <p className="text-xs text-slate-400 capitalize">
                                {w.workout_type} • {new Date(w.created_at).toLocaleDateString()}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0 ml-3">
                            <p className="text-xs font-bold text-amber-400">
                              {w.stats_summary.startsWith('[PR]') ? '+100 XP' : '+50 XP'}
                            </p>
                            <p className="text-[10px] text-slate-400">completed</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Recent Loot & Unclaimed Drop */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 flex flex-col justify-between shadow-xl">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        REWARDS
                      </p>
                      <h3 className="text-lg font-bold text-slate-100 mt-0.5">Recent loot</h3>
                    </div>
                    <button
                      onClick={() => setActiveTab('loot')}
                      className="text-xs text-slate-400 hover:text-emerald-400 flex items-center gap-1 cursor-pointer"
                    >
                      <span>Inventory</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 text-center mb-5">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-950 border border-emerald-800/70 flex items-center justify-center text-emerald-400">
                      <Gift className="w-6 h-6" />
                    </div>

                    {unclaimedDrop ? (
                      <>
                        <p className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400 mt-4">
                          {unclaimedDrop.rarity} DROP
                        </p>
                        <h4 className="text-base font-bold text-slate-100 mt-1">Unclaimed reward</h4>
                        <p className="text-xs text-slate-400 mt-1">
                          Earned from your latest workout
                        </p>
                        <button
                          onClick={() => {
                            setRevealedDrop(unclaimedDrop)
                            setUnclaimedDrop(null)
                          }}
                          className="mt-4 inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 text-xs font-bold px-4 py-2 rounded-xl transition-colors cursor-pointer"
                        >
                          <span>Open drop</span>
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : revealedDrop ? (
                      <>
                        <p className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400 mt-4">
                          UNLOCKED • {revealedDrop.rarity}
                        </p>
                        <h4 className="text-base font-bold text-slate-100 mt-1">
                          {revealedDrop.item_name}
                        </h4>
                        <p className="text-xs text-slate-400 mt-1">
                          Added to your {revealedDrop.item_type} slot
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400 mt-4">
                          NEXT LOOT CRATE
                        </p>
                        <h4 className="text-base font-bold text-slate-100 mt-1">Ready to earn</h4>
                        <p className="text-xs text-slate-400 mt-1">
                          Complete a workout to roll gear
                        </p>
                        <button
                          onClick={() => setIsLogModalOpen(true)}
                          className="mt-4 inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-semibold px-4 py-2 rounded-xl transition-colors cursor-pointer"
                        >
                          <span>Log session</span>
                          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {inventory.slice(0, 2).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-xs font-bold text-emerald-400 shrink-0">
                          {item.item_name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="truncate">
                          <p className="text-sm font-semibold text-slate-100 truncate">
                            {item.item_name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {item.rarity} {item.item_type.toLowerCase()}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'workouts' && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-100 mb-4">All Logged Workouts ({workouts.length})</h2>
            {workouts.length === 0 ? (
              <p className="text-sm text-slate-400">No workouts logged yet.</p>
            ) : (
              <div className="space-y-3">
                {workouts.map((w) => (
                  <div
                    key={w.id ?? `${w.user_id}-${w.created_at}`}
                    className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-4"
                  >
                    <div>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800/60">
                        {w.workout_type}
                      </span>
                      <p className="text-sm font-semibold text-slate-100 mt-1.5">{w.stats_summary}</p>
                    </div>
                    <span className="text-xs text-slate-400">
                      {new Date(w.created_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'loot' && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-100 mb-4">Loot Inventory ({inventory.length})</h2>
            {inventory.length === 0 ? (
              <p className="text-sm text-slate-400">No items unlocked yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {inventory.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-4 ${RARITY_BADGE[item.rarity]}`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                      {item.rarity} • {item.item_type}
                    </p>
                    <p className="text-base font-bold text-slate-100 mt-1">{item.item_name}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 max-w-lg space-y-4 shadow-xl">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-emerald-950 border border-emerald-800/70 flex items-center justify-center text-lg font-bold text-emerald-400">
                {initials}
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-100">{displayName}</h2>
                <p className="text-xs text-slate-400 font-mono">{user?.email}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                <p className="text-[10px] text-slate-400 uppercase font-bold">Level</p>
                <p className="text-xl font-extrabold text-emerald-400 mt-0.5">{profile?.level ?? 1}</p>
              </div>
              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                <p className="text-[10px] text-slate-400 uppercase font-bold">Total XP</p>
                <p className="text-xl font-extrabold text-amber-400 mt-0.5">{profile?.xp ?? 0}</p>
              </div>
              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                <p className="text-[10px] text-slate-400 uppercase font-bold">Gear</p>
                <p className="text-xl font-extrabold text-emerald-400 mt-0.5">{inventory.length}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full bg-red-950/50 hover:bg-red-900 text-red-200 border border-red-800 font-semibold text-sm py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        )}
      </main>

      {/* MODAL: AI COACH DAILY CHECK-IN */}
      {isCoachModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl flex flex-col max-h-[82vh]">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-950 border border-emerald-700/60 flex items-center justify-center text-emerald-400 shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                    AI COACH
                  </p>
                  <h3 className="text-lg font-bold text-slate-100 leading-tight">
                    Daily check-in
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCoachModalOpen(false)}
                aria-label="Close coach modal"
                className="text-slate-400 hover:text-slate-100 bg-slate-950 hover:bg-slate-800 border border-slate-800 p-2 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-5 space-y-3.5 min-h-[200px]">
              <div className="max-w-md rounded-xl bg-slate-950 border border-slate-800 px-4 py-3 text-sm text-slate-200 leading-relaxed">
                How&apos;s your body feeling today? Tell me about your energy, soreness, or sleep.
              </div>

              {coachMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-emerald-950/70 border border-emerald-700/60 text-emerald-100'
                        : 'bg-slate-950 border border-slate-800 text-slate-200'
                    }`}
                  >
                    {msg.content || (coachLoading && idx === coachMessages.length - 1 ? 'Thinking...' : '')}

                    {msg.role === 'assistant' && msg.content && !coachLoading && (
                      <div className="mt-2.5">
                        <button
                            type="button"
                            onClick={() => handleUseCoachQuest(msg.content)}
                            className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 transition-colors cursor-pointer"
                          >
                            Use This Quest →
                          </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSendCoachMessage} className="flex items-center gap-2.5 pt-2">
              <input
                type="text"
                value={coachInput}
                onChange={(e) => setCoachInput(e.target.value)}
                placeholder="e.g. Slept poorly, shoulders feel good..."
                className="flex-1 px-4 py-2.5 bg-slate-950 border border-emerald-500/50 focus:border-emerald-400 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={coachLoading || !coachInput.trim()}
                aria-label="Send message to AI Coach"
                className="w-11 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-slate-950 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: LOG WORKOUT */}
      {isLogModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-emerald-400" />
                <h3 className="text-lg font-bold text-slate-100">Log Training Session</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsLogModalOpen(false)}
                className="text-slate-400 hover:text-slate-100 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {logStatus && (
              <div className="bg-red-950/40 border border-red-800 text-red-200 text-xs p-3 rounded-xl mb-4">
                {logStatus}
              </div>
            )}

            <form onSubmit={handleLogWorkout} className="space-y-4">
              {/* 4-Category Activity Tabs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.keys(WORKOUT_CATEGORIES) as ActivityCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleSelectCategory(cat)}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      workoutType === cat
                        ? 'bg-emerald-950/70 border-emerald-500 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    {WORKOUT_CATEGORIES[cat].label}
                  </button>
                ))}
              </div>

              {/* One-Tap Quick Presets for Selected Category */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Quick Presets
                </label>
                <div className="flex flex-wrap gap-2">
                  {WORKOUT_CATEGORIES[workoutType].presets.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setSessionTitle(preset.title)
                        setMetricA(preset.metricA)
                        setMetricB(preset.metricB)
                        setSessionDuration(preset.duration)
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        sessionTitle === preset.title
                          ? 'bg-emerald-600 text-slate-950 border-emerald-500 font-bold'
                          : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Controls Tailored to Selected Category */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    {WORKOUT_CATEGORIES[workoutType].metricALabel}
                  </label>
                  <select
                    value={metricA}
                    onChange={(e) => setMetricA(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    {WORKOUT_CATEGORIES[workoutType].metricAOptions.map((opt) => (
                      <option key={opt}>{opt}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    {WORKOUT_CATEGORIES[workoutType].metricBLabel}
                  </label>
                  <select
                    value={metricB}
                    onChange={(e) => setMetricB(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    {WORKOUT_CATEGORIES[workoutType].metricBOptions.map((opt) => (
                      <option key={opt}>{opt}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Duration
                  </label>
                  <select
                    value={sessionDuration}
                    onChange={(e) => setSessionDuration(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    {WORKOUT_CATEGORIES[workoutType].durationOptions.map((opt) => (
                      <option key={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Live Summary Preview */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Log Summary Preview
                </p>
                <p className="text-xs font-semibold text-emerald-400 mt-0.5">{builtSummary}</p>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none bg-slate-950 p-3 rounded-xl border border-slate-800">
                <input
                  type="checkbox"
                  checked={isPr}
                  onChange={(e) => setIsPr(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
                />
                <span>Personal Record (PR) achieved (+100 XP &amp; boosted rare drop odds)</span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-slate-950 font-bold text-sm py-3 rounded-xl transition-colors cursor-pointer"
              >
                {submitting ? 'Rolling Loot...' : 'Complete Workout & Roll Loot'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}