'use client'

import { useEffect, useState, FormEvent } from 'react'
import { supabase } from '@/utils/supabase'
import { useRouter } from 'next/navigation'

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
    { item_name: 'Carbon Fiber Dip Belt', item_type: 'Gear' },
    { item_name: 'Titanium Olympic Collars', item_type: 'Accessory' },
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

const RARITY_STYLES: Record<LootItem['rarity'], string> = {
  Common: 'border-slate-700 text-slate-300 bg-slate-900',
  Rare: 'border-sky-600/60 text-sky-300 bg-sky-950/30',
  Epic: 'border-purple-500/60 text-purple-300 bg-purple-950/30',
  Legendary: 'border-amber-500/70 text-amber-300 bg-amber-950/30',
}

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [inventory, setInventory] = useState<LootItem[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [submitting, setSubmitting] = useState<boolean>(false)

  const [workoutType, setWorkoutType] = useState<string>('gym')
  const [statsSummary, setStatsSummary] = useState<string>('')
  const [isPr, setIsPr] = useState<boolean>(false)

  const [logStatus, setLogStatus] = useState<string>('')
  const [latestDrop, setLatestDrop] = useState<{
    item_name: string
    item_type: string
    rarity: LootItem['rarity']
  } | null>(null)
  const router = useRouter()

  const loadPlayerData = async (userId: string, email?: string) => {
    // 1. Fetch or create profile row
    let { data: profileData } = await supabase
      .from('profiles')
      .select('id, username, level, xp')
      .eq('id', userId)
      .single()

    if (!profileData) {
      const { data: newProfile } = await supabase
        .from('profiles')
        .insert([
          {
            id: userId,
            username: email ? email.split('@')[0] : 'Player',
            level: 1,
            xp: 0,
          },
        ])
        .select('id, username, level, xp')
        .single()
      profileData = newProfile
    }
    if (profileData) setProfile(profileData)

    // 2. Fetch recent workouts
    const { data: workoutData } = await supabase
      .from('workouts')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10)
    if (workoutData) setWorkouts(workoutData)

    // 3. Fetch unlocked inventory
    const { data: inventoryData } = await supabase
      .from('inventory')
      .select('*')
      .eq('user_id', userId)
    if (inventoryData) setInventory(inventoryData.reverse())
  }

  useEffect(() => {
    async function checkUser() {
      const { data: { user: activeUser }, error } = await supabase.auth.getUser()

      if (error || !activeUser) {
        router.push('/login')
      } else {
        setUser(activeUser)
        await loadPlayerData(activeUser.id, activeUser.email)
      }
      setLoading(false)
    }

    checkUser()
  }, [router])

  const handleLogWorkout = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!user || !profile) return

    setSubmitting(true)
    setLogStatus('Saving workout & rolling for loot...')
    setLatestDrop(null)

    const formattedSummary = isPr ? `[PR] ${statsSummary.trim()}` : statsSummary.trim()
    const xpEarned = isPr ? 100 : 50

    // 1. Insert workout row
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
      setLogStatus(`Error logging workout: ${workoutError.message}`)
      setSubmitting(false)
      return
    }

    // 2. Update profile XP & Level (100 XP per level)
    const newXp = (profile.xp || 0) + xpEarned
    const newLevel = Math.floor(newXp / 100) + 1

    const { data: updatedProfile, error: profileError } = await supabase
      .from('profiles')
      .update({ xp: newXp, level: newLevel })
      .eq('id', user.id)
      .select('id, username, level, xp')
      .single()

    if (profileError) {
      setLogStatus(`Workout saved, but profile update failed: ${profileError.message}`)
      setSubmitting(false)
      return
    }

    if (updatedProfile) setProfile(updatedProfile)

    // 3. Roll & save loot drop into inventory
    const drop = rollLoot(isPr)
    const { data: savedLoot, error: lootError } = await supabase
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

    if (lootError) {
      setLogStatus(`Workout saved (+${xpEarned} XP), but loot save failed: ${lootError.message}`)
      setSubmitting(false)
      return
    }

    if (insertedWorkout) setWorkouts((prev) => [insertedWorkout, ...prev])
    if (savedLoot) setInventory((prev) => [savedLoot, ...prev])

    setLatestDrop(drop)
    setLogStatus(
      isPr
        ? `NEW PERSONAL RECORD! +${xpEarned} XP Earned & Bonus PR Loot Rolled!`
        : `Workout logged! +${xpEarned} XP Earned!`
    )
    setStatsSummary('')
    setIsPr(false)
    setSubmitting(false)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/')
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <p className="text-emerald-400 animate-pulse">Loading player profile...</p>
      </div>
    )
  }

  const currentLevelXp = (profile?.xp ?? 0) % 100

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-12">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header / Player Stats Banner */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl gap-4">
          <div>
            <h1 className="text-2xl font-bold text-emerald-400">Player Dashboard</h1>
            <p className="text-sm text-slate-400 font-mono mt-1">{user?.email}</p>
          </div>

          <div className="flex items-center gap-6 bg-slate-950 px-4 py-3 rounded-lg border border-slate-800 w-full md:w-auto justify-between">
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wider">Level</p>
              <p className="text-lg font-extrabold text-emerald-400">{profile?.level ?? 1}</p>
            </div>
            <div className="border-r border-slate-800 h-8"></div>
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wider">XP</p>
              <p className="text-lg font-extrabold text-amber-400">{currentLevelXp} / 100</p>
            </div>
            <button
              onClick={handleLogout}
              className="ml-4 bg-red-950/50 hover:bg-red-900 text-red-200 text-xs px-3 py-1.5 rounded border border-red-800 transition-colors"
            >
              Log Out
            </button>
          </div>
        </div>

        {/* Loot Drop Reveal Banner */}
        {latestDrop && (
          <div className={`border rounded-xl p-5 shadow-lg ${RARITY_STYLES[latestDrop.rarity]}`}>
            <p className="text-xs font-bold uppercase tracking-widest opacity-80">
              Loot Drop Unlocked — {latestDrop.rarity} ({latestDrop.item_type})
            </p>
            <p className="text-xl font-extrabold mt-1">{latestDrop.item_name}</p>
          </div>
        )}

        {/* Workout Logger Form */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
          <h2 className="text-lg font-bold mb-4 text-slate-200">Log Today&apos;s Training</h2>

          {logStatus && (
            <div className="bg-emerald-950/40 border border-emerald-800 text-emerald-200 text-sm p-3 rounded-lg mb-4">
              {logStatus}
            </div>
          )}

          <form onSubmit={handleLogWorkout} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Workout Type
              </label>
              <select
                value={workoutType}
                onChange={(e) => setWorkoutType(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:border-emerald-500 text-slate-100"
              >
                <option value="gym">Gym / Strength Training</option>
                <option value="bike">Outdoor Bicycling</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Workout Details / Stats
              </label>
              <input
                type="text"
                value={statsSummary}
                onChange={(e) => setStatsSummary(e.target.value)}
                required
                placeholder="e.g., Squats: 225lbs x 5 reps, 3 sets"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:border-emerald-500 text-slate-100"
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isPr}
                onChange={(e) => setIsPr(e.target.checked)}
                className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-emerald-500 focus:ring-emerald-500"
              />
              <span>Personal Record (PR) achieved (+100 XP &amp; boosted rare drop odds)</span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-slate-950 font-bold py-2.5 rounded-lg transition-colors"
            >
              {submitting ? 'Rolling Loot...' : 'Submit Workout & Claim Loot'}
            </button>
          </form>
        </div>

        {/* Bottom Grid: Recent Workouts & Loot Inventory */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Recent Workouts */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
            <h2 className="text-lg font-bold mb-4 text-slate-200">Recent Workouts</h2>
            {workouts.length === 0 ? (
              <p className="text-sm text-slate-500">No workouts logged yet. Log your first session above!</p>
            ) : (
              <ul className="space-y-3">
                {workouts.map((w) => (
                  <li
                    key={w.id}
                    className="bg-slate-950 border border-slate-800 rounded-lg p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800/60">
                        {w.workout_type}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(w.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-100 mt-1.5">{w.stats_summary}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Loot Inventory */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
            <h2 className="text-lg font-bold mb-4 text-slate-200">Loot Inventory ({inventory.length})</h2>
            {inventory.length === 0 ? (
              <p className="text-sm text-slate-500">Complete a workout to unlock your first item drop.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {inventory.map((item) => (
                  <div key={item.id} className={`border rounded-lg p-3 ${RARITY_STYLES[item.rarity]}`}>
                    <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                      {item.rarity} • {item.item_type}
                    </p>
                    <p className="text-sm font-semibold mt-0.5">{item.item_name}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}