'use client'

import { useEffect, useState, FormEvent, useMemo } from 'react'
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
} from 'lucide-react'

interface Profile {
  id: string
  username: string | null
  level: number
  xp: number
}

interface Workout {
  id: string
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

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [inventory, setInventory] = useState<LootItem[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [submitting, setSubmitting] = useState<boolean>(false)

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard')
  const [isLogModalOpen, setIsLogModalOpen] = useState<boolean>(false)
  const [mood, setMood] = useState<MoodOption>('ready')
  const [showCoachChat, setShowCoachChat] = useState<boolean>(false)

  const [coachInput, setCoachInput] = useState<string>('')
  const [coachReply, setCoachReply] = useState<string>('')
  const [coachLoading, setCoachLoading] = useState<boolean>(false)

  const handleAskCoach = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!coachInput.trim() || coachLoading) return

    setCoachLoading(true)
    setCoachReply('')

    try {
      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: coachInput.trim(),
          mood,
          level: profile?.level ?? 1,
          xp: profile?.xp ?? 0,
          recentWorkouts: workouts.slice(0, 5),
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        setCoachReply(data.error || 'Coach is offline right now. Try again shortly.')
      } else {
        setCoachReply(data.reply)
        setCoachInput('')
      }
    } catch {
      setCoachReply('Network error reaching AI Coach.')
    } finally {
      setCoachLoading(false)
    }
  }

  const [workoutType, setWorkoutType] = useState<string>('gym')
  const [statsSummary, setStatsSummary] = useState<string>('')
  const [isPr, setIsPr] = useState<boolean>(false)
  const [logStatus, setLogStatus] = useState<string>('')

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

  const router = useRouter()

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

  const handleLogWorkout = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!user || !profile) return

    setSubmitting(true)
    setLogStatus('Saving session & rolling loot...')

    const formattedSummary = isPr
      ? `[PR] ${statsSummary.trim()}`
      : statsSummary.trim()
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

    const newXp = (profile.xp || 0) + xpEarned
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
    setStatsSummary('')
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
    const startOfWeek = new Date(now)
    startOfWeek.setDate(now.getDate() + mondayOffset)
    startOfWeek.setHours(0, 0, 0, 0)

    workouts.forEach((w) => {
      const d = new Date(w.created_at)
      if (d >= startOfWeek) {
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

  const todayFormatted = new Date()
    .toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    })
    .toUpperCase()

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
            {([
              { id: 'dashboard', label: 'Dashboard', icon: Home },
              { id: 'workouts', label: 'Workouts', icon: Dumbbell },
              { id: 'loot', label: 'Loot', icon: Gift },
              { id: 'profile', label: 'Profile', icon: User },
            ] as const).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === id
                    ? 'bg-slate-950 text-emerald-400 border border-slate-800'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-950/50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="hidden lg:block">
          <div className="flex items-center gap-3 border-t border-slate-800 pt-4">
            <div className="w-9 h-9 rounded-full bg-emerald-950 border border-emerald-800 text-emerald-300 flex items-center justify-center text-sm font-bold">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{displayName}</p>
              <p className="text-xs text-slate-500">Level {profile?.level ?? 1}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              className="text-slate-400 hover:text-red-300 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-widest text-slate-500">{todayFormatted}</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-100">
              Welcome back, <span className="text-emerald-400">{displayName}</span>
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              setLogStatus('')
              setIsLogModalOpen(true)
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" />
            Log workout
          </button>
        </header>

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Level</p>
            <p className="mt-2 flex items-center gap-2 text-2xl font-bold">
              <Zap className="h-5 w-5 text-emerald-400" />
              {profile?.level ?? 1}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Experience</p>
              <span className="text-xs text-amber-300">{xpToNextLevel} XP to level up</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-amber-300">{profile?.xp ?? 0} XP</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-amber-400 transition-all"
                style={{ width: `${currentLevelXp}%` }}
              />
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">This week</p>
            <p className="mt-2 flex items-center gap-2 text-2xl font-bold">
              <Flame className="h-5 w-5 text-orange-400" />
              {weeklyWorkoutCount} <span className="text-sm font-medium text-slate-400">sessions</span>
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Loot collected</p>
            <p className="mt-2 flex items-center gap-2 text-2xl font-bold">
              <Gift className="h-5 w-5 text-purple-300" />
              {inventory.length} <span className="text-sm font-medium text-slate-400">items</span>
            </p>
          </div>
        </section>

        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <section className="rounded-xl border border-emerald-900/70 bg-gradient-to-br from-emerald-950/60 to-slate-900 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-300">
                    <Sparkles className="h-4 w-4" />
                    Daily training guide
                  </p>
                  <h2 className="mt-2 text-xl font-bold">{MOOD_ADVICE[mood].title}</h2>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{MOOD_ADVICE[mood].tip}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCoachChat((shown) => !shown)}
                  className="inline-flex items-center gap-2 rounded-lg border border-emerald-800 px-3 py-2 text-sm text-emerald-300 hover:bg-emerald-950/60"
                >
                  Ask coach <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs text-slate-400">How are you feeling?</span>
                {([
                  { id: 'drained', label: 'Drained', icon: BatteryLow },
                  { id: 'tired', label: 'Tired', icon: Moon },
                  { id: 'ready', label: 'Ready', icon: Rocket },
                ] as const).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMood(id)}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      mood === id
                        ? 'border-emerald-600 bg-emerald-950 text-emerald-200'
                        : 'border-slate-700 bg-slate-950/50 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-4 text-sm text-slate-300">
                Today&apos;s quest: <span className="font-semibold text-emerald-300">{MOOD_ADVICE[mood].quest}</span>
              </p>
              {showCoachChat && (
                <div className="mt-3 pt-3 border-t border-slate-800 space-y-2.5">
                  <form onSubmit={handleAskCoach} className="flex gap-2">
                    <input
                      type="text"
                      value={coachInput}
                      onChange={(e) => setCoachInput(e.target.value)}
                      placeholder="Ask about sets, pacing, or recovery..."
                      className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="submit"
                      disabled={coachLoading}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                    >
                      {coachLoading ? '...' : 'Ask'}
                    </button>
                  </form>

                  {coachReply && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-emerald-800/50 text-xs text-slate-200 leading-relaxed">
                      {coachReply}
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="grid gap-6 xl:grid-cols-2">
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-bold">Recent workouts</h2>
                  <button type="button" onClick={() => setActiveTab('workouts')} className="text-sm text-emerald-400 hover:underline">
                    View all
                  </button>
                </div>
                {workouts.length === 0 ? (
                  <p className="text-sm text-slate-500">No workouts yet. Log your first session to get started.</p>
                ) : (
                  <ul className="space-y-3">
                    {workouts.slice(0, 5).map((workout) => (
                      <li key={workout.id} className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                        <div className="flex items-center justify-between gap-3">
                          <span className="rounded bg-emerald-950 px-2 py-1 text-[10px] font-bold uppercase text-emerald-300">
                            {workout.workout_type}
                          </span>
                          <span className="text-xs text-slate-500">
                            {new Date(workout.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-slate-200">{workout.stats_summary}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-bold">Latest loot</h2>
                  <button type="button" onClick={() => setActiveTab('loot')} className="text-sm text-emerald-400 hover:underline">
                    View all
                  </button>
                </div>
                {inventory.length === 0 ? (
                  <p className="text-sm text-slate-500">Complete a workout to unlock your first item drop.</p>
                ) : (
                  <ul className="space-y-3">
                    {inventory.slice(0, 4).map((item) => (
                      <li key={item.id} className={`rounded-lg border p-3 ${RARITY_BADGE[item.rarity]}`}>
                        <p className="text-[10px] font-bold uppercase tracking-wider">
                          {item.rarity} · {item.item_type}
                        </p>
                        <p className="mt-1 text-sm font-semibold">{item.item_name}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'workouts' && (
          <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2 className="text-xl font-bold">Workout history</h2>
              <span className="text-sm text-slate-500">{workouts.length} sessions</span>
            </div>
            {workouts.length === 0 ? (
              <p className="text-sm text-slate-500">No workouts logged yet.</p>
            ) : (
              <ul className="space-y-3">
                {workouts.map((workout) => (
                  <li key={workout.id} className="rounded-lg border border-slate-800 bg-slate-950 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded bg-emerald-950 px-2 py-1 text-[10px] font-bold uppercase text-emerald-300">
                        {workout.workout_type}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(workout.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-2 text-sm">{workout.stats_summary}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {activeTab === 'loot' && (
          <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <h2 className="mb-5 text-xl font-bold">Loot inventory ({inventory.length})</h2>
            {inventory.length === 0 ? (
              <p className="text-sm text-slate-500">Complete a workout to unlock your first item drop.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {inventory.map((item) => (
                  <article key={item.id} className={`rounded-lg border p-4 ${RARITY_BADGE[item.rarity]}`}>
                    <p className="text-[10px] font-bold uppercase tracking-wider">
                      {item.rarity} · {item.item_type}
                    </p>
                    <p className="mt-2 font-semibold">{item.item_name}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'profile' && (
          <section className="max-w-xl rounded-xl border border-slate-800 bg-slate-900 p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-emerald-800 bg-emerald-950 text-lg font-bold text-emerald-300">
                {initials}
              </div>
              <div>
                <h2 className="text-xl font-bold">{displayName}</h2>
                <p className="text-sm text-slate-400">Level {profile?.level ?? 1} · {profile?.xp ?? 0} XP</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-6 inline-flex items-center gap-2 rounded-lg border border-red-900 px-4 py-2 text-sm text-red-300 hover:bg-red-950/50"
            >
              <LogOut className="h-4 w-4" />
              Log out
            </button>
          </section>
        )}
      </main>

      {isLogModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
          <section className="w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-bold">Log a workout</h2>
              <button
                type="button"
                onClick={() => setIsLogModalOpen(false)}
                aria-label="Close workout form"
                className="text-slate-400 hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {logStatus && (
              <p role="status" className="mb-4 rounded-lg border border-red-800 bg-red-950/50 p-3 text-sm text-red-200">
                {logStatus}
              </p>
            )}
            <form onSubmit={handleLogWorkout} className="space-y-4">
              <div>
                <label htmlFor="workout-type" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Workout type
                </label>
                <select
                  id="workout-type"
                  value={workoutType}
                  onChange={(event) => setWorkoutType(event.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-slate-100 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="gym">Gym / Strength Training</option>
                  <option value="bike">Outdoor Bicycling</option>
                </select>
              </div>
              <div>
                <label htmlFor="workout-summary" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Workout details / stats
                </label>
                <input
                  id="workout-summary"
                  type="text"
                  value={statsSummary}
                  onChange={(event) => setStatsSummary(event.target.value)}
                  required
                  placeholder="e.g., Squats: 225 lbs x 5 reps, 3 sets"
                  className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={isPr}
                  onChange={(event) => setIsPr(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-emerald-500"
                />
                <span>Personal record (+100 XP and boosted rare drop odds)</span>
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-emerald-600 py-2.5 font-bold text-slate-950 transition-colors hover:bg-emerald-500 disabled:opacity-50"
              >
                {submitting ? 'Saving workout...' : 'Save workout'}
              </button>
            </form>
          </section>
        </div>
      )}

      {(unclaimedDrop || revealedDrop) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <section className="w-full max-w-sm rounded-xl border border-amber-700/60 bg-slate-900 p-6 text-center shadow-2xl">
            {unclaimedDrop ? (
              <>
                <Trophy className="mx-auto h-10 w-10 text-amber-300" />
                <p className="mt-3 text-xs font-bold uppercase tracking-widest text-amber-300">Loot drop unlocked</p>
                <p className="mt-2 text-slate-300">Your workout earned a new reward.</p>
                <button
                  type="button"
                  onClick={() => {
                    setRevealedDrop(unclaimedDrop)
                    setUnclaimedDrop(null)
                  }}
                  className="mt-5 rounded-lg bg-amber-400 px-5 py-2.5 font-bold text-slate-950 hover:bg-amber-300"
                >
                  Reveal loot
                </button>
              </>
            ) : revealedDrop ? (
              <>
                <Sparkles className="mx-auto h-10 w-10 text-amber-300" />
                <p className="mt-3 text-xs font-bold uppercase tracking-widest text-amber-300">
                  {revealedDrop.rarity} · {revealedDrop.item_type}
                </p>
                <p className="mt-2 text-xl font-bold">{revealedDrop.item_name}</p>
                <button
                  type="button"
                  onClick={() => setRevealedDrop(null)}
                  className="mt-5 rounded-lg bg-emerald-600 px-5 py-2.5 font-bold text-slate-950 hover:bg-emerald-500"
                >
                  Awesome
                </button>
              </>
            ) : null}
          </section>
        </div>
      )}
    </div>
  )
}