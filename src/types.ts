export type Lang = 'ar' | 'en' | 'fr';

export type TabId = 'today' | 'workouts' | 'habits' | 'profile';

export type FitnessLevel = 'beginner' | 'intermediate' | 'advanced';

export type HabitKey =
  | 'fajr'
  | 'read'
  | 'workout'
  | 'study'
  | 'sleep'
  | 'water'
  | 'noPhone'
  | 'speak'
  | 'custom';

export interface Habit {
  id: string;
  key: HabitKey;
  title: string;
  subtitle: string;
  timeHint: string;
  createdAt: string; // YYYY-MM-DD (new habits only count from this date forward)
  paused: boolean;
  /**
   * Pause periods (from inclusive, to exclusive; to=null means still paused).
   * Lets past days keep counting the habit when it was active, so pausing
   * never rewrites history or breaks an old streak.
   */
  pauses?: { from: string; to: string | null }[];
  /** Completion map keyed by YYYY-MM-DD */
  history: Record<string, boolean>;
}

export interface UserProfile {
  firstName: string;
  lastName: string;
  email: string;
  isGuest: boolean;
  emailVerified: boolean;
  fitnessLevel: FitnessLevel;
  hasHealthNote: boolean;
  xp: number;
  bestStreak: number;
  graceDaysUsedThisWeek: number;
  daysActiveWithoutAccount: number;
  lastLevelUpCheck: string; // YYYY-MM-DD
  soundEnabled: boolean;
  remindersEnabled: boolean;
  morningReminder: string; // HH:MM
  eveningReminder: string; // HH:MM
  preferredWorkoutDay: string;
  sevenHabitNudgeShown: boolean;
}

export interface WorkoutExercise {
  id: string;
  name: Record<Lang, string>;
  tip: Record<Lang, string>;
  image: string;
  sets: Record<FitnessLevel, number>;
  durationSec: Record<FitnessLevel, number>; // work timer
  restSec: number;
  repsLabel: Record<FitnessLevel, string>;
  muscleGroup: Record<Lang, string>;
}

export interface WorkoutPlanDay {
  id: string;
  dayIndex: number; // 0..5
  type: 'upperA' | 'lowerA' | 'rest1' | 'upperB' | 'lowerB' | 'rest2';
  title: Record<Lang, string>;
  subtitle: Record<Lang, string>;
  durationMin: number;
  xpReward: number;
  exercises: WorkoutExercise[];
}

export interface PausedWorkoutSession {
  planId: string;
  startedAtDate: string; // YYYY-MM-DD — logs on this date even if finished after midnight
  phase: 'warmup' | 'exercise' | 'rest';
  exerciseIndex: number;
  setIndex: number;
  remainingSec: number;
  elapsedSec: number;
  totalSets: number;
  completedSets: number;
}

export interface SleepLog {
  date: string; // YYYY-MM-DD (date of waking up / credited day)
  bedtimeHHMM: string; // HH:MM
  wakeHHMM: string; // HH:MM
  latencyMin: number; // default 15 minutes after getting into bed
  durationHours: number; // net hours after subtracting latency
}

export interface AppState {
  lang: Lang;
  theme: 'light' | 'dark';
  onboardingComplete: boolean;
  user: UserProfile;
  habits: Habit[];
  dailyNotes: Record<string, string>;
  sleepLogs: Record<string, SleepLog>;
  activeBedtimeAt: number | null; // epoch ms when user tapped "In bed now"
  completedWorkoutIds: string[]; // IDs completed this week
  workoutLogs: { date: string; planId: string; durationMin: number; xp: number }[];
  pausedSession: PausedWorkoutSession | null;
  streakBrokenBannerDismissedForDate: string | null;
  missedDayPromptDismissed: boolean;
}
