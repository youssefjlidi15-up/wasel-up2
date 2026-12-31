import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Clock,
  Dumbbell,
  Footprints,
  Info,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AppState,
  FitnessLevel,
  Lang,
  PausedWorkoutSession,
  WorkoutExercise,
  WorkoutPlanDay,
} from '../types';
import { Translations } from '../i18n/translations';
import { WARMUP_EXERCISES, WORKOUT_PLAN } from '../data/workouts';
import { playTone } from '../utils/sound';
import { getTodayKey } from '../utils/storage';

interface WorkoutsViewProps {
  state: AppState;
  t: Translations;
  lang: Lang;
  autoResumeTrigger: number;
  onSavePausedSession: (session: PausedWorkoutSession | null) => void;
  onCompleteWorkout: (payload: {
    planId: string;
    durationMin: number;
    xp: number;
    startedAtDate: string;
  }) => void;
  onRetakeTest: () => void;
  onToggleSound: () => void;
  onUpdateLevel: (level: FitnessLevel) => void;
  onBackToToday: () => void;
}

interface BravoData {
  planTitle: string;
  actualMin: number;
  completedSets: number;
  xp: number;
  startedAtDate: string;
}

export const WorkoutsView: React.FC<WorkoutsViewProps> = ({
  state,
  t,
  lang,
  autoResumeTrigger,
  onSavePausedSession,
  onCompleteWorkout,
  onRetakeTest,
  onToggleSound,
  onUpdateLevel,
  onBackToToday,
}) => {
  const isRtl = lang === 'ar';
  const ArrowNext = isRtl ? ArrowLeft : ArrowRight;
  const level = state.user.fitnessLevel;

  // Player state
  const [activePlan, setActivePlan] = useState<WorkoutPlanDay | null>(null);
  const [phase, setPhase] = useState<'warmup' | 'exercise' | 'rest'>('warmup');
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [setIndex, setSetIndex] = useState(1);
  const [remainingSec, setRemainingSec] = useState(45);
  const [totalPhaseSec, setTotalPhaseSec] = useState(45);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [completedSets, setCompletedSets] = useState(0);
  const [startedAtDate, setStartedAtDate] = useState(getTodayKey());
  const [isRunning, setIsRunning] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [bravo, setBravo] = useState<BravoData | null>(null);
  const [imgErrorMap, setImgErrorMap] = useState<Record<string, boolean>>({});
  const [biweeklyFeedback, setBiweeklyFeedback] = useState(false);

  const lastTickRef = useRef<number>(0);

  const totalMainSets = useMemo(() => {
    if (!activePlan) return 0;
    return activePlan.exercises.reduce((acc, ex) => acc + ex.sets[level], 0);
  }, [activePlan, level]);

  // Check if bi-weekly check is due (>= 14 days since lastLevelUpCheck)
  const isBiweeklyDue = useMemo(() => {
    const last = new Date(state.user.lastLevelUpCheck).getTime();
    if (Number.isNaN(last)) return false;
    const diffDays = (Date.now() - last) / (1000 * 60 * 60 * 24);
    return diffDays >= 14 && !biweeklyFeedback;
  }, [state.user.lastLevelUpCheck, biweeklyFeedback]);

  const startFreshPlan = (plan: WorkoutPlanDay) => {
    setBravo(null);
    if (plan.exercises.length === 0) {
      // Active recovery walk day — instant log
      const today = getTodayKey();
      onCompleteWorkout({
        planId: plan.id,
        durationMin: plan.durationMin,
        xp: plan.xpReward,
        startedAtDate: today,
      });
      playTone('finish', state.user.soundEnabled);
      setBravo({
        planTitle: plan.title[lang],
        actualMin: plan.durationMin,
        completedSets: 1,
        xp: plan.xpReward,
        startedAtDate: today,
      });
      return;
    }

    const firstWarm = WARMUP_EXERCISES[0];
    const startSec = firstWarm.durationSec[level];
    const today = getTodayKey();
    setActivePlan(plan);
    setPhase('warmup');
    setExerciseIndex(0);
    setSetIndex(1);
    setRemainingSec(startSec);
    setTotalPhaseSec(startSec);
    setElapsedSec(0);
    setCompletedSets(0);
    setStartedAtDate(today);
    setIsRunning(true);
    onSavePausedSession(null);
    playTone('start', state.user.soundEnabled);
  };

  const resumeSavedSession = (saved: PausedWorkoutSession) => {
    const plan = WORKOUT_PLAN.find((p) => p.id === saved.planId);
    if (!plan) return;
    setBravo(null);
    setActivePlan(plan);
    setPhase(saved.phase);
    setExerciseIndex(saved.exerciseIndex);
    setSetIndex(saved.setIndex);
    setRemainingSec(saved.remainingSec);
    setTotalPhaseSec(Math.max(saved.remainingSec, 30));
    setElapsedSec(saved.elapsedSec);
    setCompletedSets(saved.completedSets);
    setStartedAtDate(saved.startedAtDate);
    setIsRunning(true);
    playTone('start', state.user.soundEnabled);
  };

  // Trigger auto-resume from persistent app bar button
  useEffect(() => {
    if (autoResumeTrigger > 0 && state.pausedSession && !activePlan) {
      resumeSavedSession(state.pausedSession);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoResumeTrigger]);

  const finishSessionNow = (plan: WorkoutPlanDay, setsDone: number, elapsed: number, dateKey: string) => {
    setIsRunning(false);
    setActivePlan(null);
    onSavePausedSession(null);
    const actualMin = Math.max(1, Math.round(elapsed / 60));
    onCompleteWorkout({
      planId: plan.id,
      durationMin: actualMin,
      xp: plan.xpReward,
      startedAtDate: dateKey,
    });
    playTone('finish', state.user.soundEnabled);
    setBravo({
      planTitle: plan.title[lang],
      actualMin,
      completedSets: Math.max(setsDone, 1),
      xp: plan.xpReward,
      startedAtDate: dateKey,
    });
  };

  const advanceStep = () => {
    if (!activePlan) return;
    if (phase === 'warmup') {
      if (exerciseIndex + 1 < WARMUP_EXERCISES.length) {
        const nextIdx = exerciseIndex + 1;
        const sec = WARMUP_EXERCISES[nextIdx].durationSec[level];
        setExerciseIndex(nextIdx);
        setRemainingSec(sec);
        setTotalPhaseSec(sec);
        playTone('start', state.user.soundEnabled);
      } else {
        // Move to first main exercise
        const firstEx = activePlan.exercises[0];
        const sec = firstEx.durationSec[level];
        setPhase('exercise');
        setExerciseIndex(0);
        setSetIndex(1);
        setRemainingSec(sec);
        setTotalPhaseSec(sec);
        playTone('start', state.user.soundEnabled);
      }
      return;
    }

    if (phase === 'exercise') {
      const currentEx = activePlan.exercises[exerciseIndex];
      const setsForEx = currentEx.sets[level];
      const newSetsDone = completedSets + 1;
      setCompletedSets(newSetsDone);

      const isLastSetOfEx = setIndex >= setsForEx;
      const isLastExercise = exerciseIndex >= activePlan.exercises.length - 1;

      if (isLastSetOfEx && isLastExercise) {
        finishSessionNow(activePlan, newSetsDone, elapsedSec, startedAtDate);
        return;
      }

      // Transition to rest
      setPhase('rest');
      setRemainingSec(currentEx.restSec);
      setTotalPhaseSec(currentEx.restSec);
      playTone('rest', state.user.soundEnabled);
      return;
    }

    if (phase === 'rest') {
      const currentEx = activePlan.exercises[exerciseIndex];
      const setsForEx = currentEx.sets[level];
      if (setIndex < setsForEx) {
        const sec = currentEx.durationSec[level];
        setSetIndex(setIndex + 1);
        setPhase('exercise');
        setRemainingSec(sec);
        setTotalPhaseSec(sec);
        playTone('start', state.user.soundEnabled);
      } else if (exerciseIndex + 1 < activePlan.exercises.length) {
        const nextIdx = exerciseIndex + 1;
        const nextEx = activePlan.exercises[nextIdx];
        const sec = nextEx.durationSec[level];
        setExerciseIndex(nextIdx);
        setSetIndex(1);
        setPhase('exercise');
        setRemainingSec(sec);
        setTotalPhaseSec(sec);
        playTone('start', state.user.soundEnabled);
      } else {
        finishSessionNow(activePlan, completedSets, elapsedSec, startedAtDate);
      }
    }
  };

  // Timer interval
  useEffect(() => {
    if (!activePlan || !isRunning) return;
    const id = window.setInterval(() => {
      setElapsedSec((e) => e + 1);
      setRemainingSec((r) => {
        if (r <= 4 && r > 1 && lastTickRef.current !== r) {
          lastTickRef.current = r;
          playTone('tick', state.user.soundEnabled);
        }
        if (r <= 1) {
          window.setTimeout(() => advanceStep(), 0);
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePlan, isRunning, phase, exerciseIndex, setIndex, completedSets, elapsedSec, startedAtDate, state.user.soundEnabled]);

  const handlePauseAndExit = () => {
    if (!activePlan) return;
    setIsRunning(false);
    onSavePausedSession({
      planId: activePlan.id,
      startedAtDate,
      phase,
      exerciseIndex,
      setIndex,
      remainingSec,
      elapsedSec,
      totalSets: totalMainSets,
      completedSets,
    });
    setShowExitModal(false);
    setActivePlan(null);
  };

  const handleDiscard = () => {
    setIsRunning(false);
    onSavePausedSession(null);
    setShowExitModal(false);
    setActivePlan(null);
  };

  // Determine current exercise object for player display
  const currentExercise: WorkoutExercise | null = useMemo(() => {
    if (!activePlan) return null;
    if (phase === 'warmup') return WARMUP_EXERCISES[exerciseIndex] || WARMUP_EXERCISES[0];
    return activePlan.exercises[exerciseIndex] || activePlan.exercises[0];
  }, [activePlan, phase, exerciseIndex]);

  const nextLevel: FitnessLevel = level === 'beginner' ? 'intermediate' : 'advanced';

  // ==================== BRAVO SUMMARY (Screen N) ====================
  if (bravo) {
    return (
      <div className="animate-state-rise mx-auto max-w-lg py-8">
        <div className="rounded-3xl border border-[var(--line-hairline)] bg-[var(--bg-surface)] p-7 text-center space-y-6">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Sparkles className="h-10 w-10" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-3xl font-bold text-[var(--ink-primary)]">{t.workouts.bravoTitle}</h1>
            <p className="text-sm font-medium text-[var(--accent)]">{bravo.planTitle}</p>
            <p className="text-sm text-[var(--ink-secondary)]">{t.workouts.bravoBody}</p>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[var(--line-hairline)] rounded-2xl border border-[var(--line-hairline)] bg-[var(--bg-canvas)] py-4 rtl:divide-x-reverse">
            <div>
              <p className="font-mono text-2xl font-bold tabular-nums text-[var(--ink-primary)]">
                {bravo.actualMin}
                <span className="ms-0.5 text-xs font-medium text-[var(--ink-muted)]">{t.common.min}</span>
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{t.workouts.bravoMinutes}</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold tabular-nums text-[var(--ink-primary)]">
                {bravo.completedSets}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{t.workouts.bravoSets}</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold tabular-nums text-[var(--accent)]">
                +{bravo.xp}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{t.workouts.bravoXp}</p>
            </div>
          </div>

          <p className="text-xs font-mono text-[var(--ink-muted)]">
            {t.workouts.pausedDateNote(bravo.startedAtDate)}
          </p>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                setBravo(null);
                onBackToToday();
              }}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-ink)] transition hover:bg-[var(--accent-hover)]"
            >
              {t.workouts.backToToday}
              <ArrowNext className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setBravo(null)}
              className="min-h-[48px] rounded-2xl border border-[var(--line-hairline)] px-5 text-sm font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              {t.workouts.weeklyPlan}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== ACTIVE WORKOUT PLAYER (Screen M) ====================
  if (activePlan && currentExercise) {
    const progressPct = totalPhaseSec > 0 ? Math.min(100, ((totalPhaseSec - remainingSec) / totalPhaseSec) * 100) : 0;
    const radius = 64;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference - (progressPct / 100) * circumference;
    const phaseLabel =
      phase === 'warmup'
        ? t.workouts.playerWarmup
        : phase === 'rest'
          ? t.workouts.playerRest
          : t.workouts.playerMain;
    const imgFailed = imgErrorMap[currentExercise.image];

    return (
      <div className="animate-state-rise mx-auto max-w-2xl space-y-5 pb-10">
        {/* Player top controls */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowExitModal(true)}
            className="flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--line-hairline)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
            <span>{activePlan.title[lang]}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleSound}
              className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-[var(--line-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--accent)]"
              aria-label={state.user.soundEnabled ? t.workouts.soundOn : t.workouts.soundOff}
              title={state.user.soundEnabled ? t.workouts.soundOn : t.workouts.soundOff}
            >
              {state.user.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
              {Math.floor(elapsedSec / 60)}:{String(elapsedSec % 60).padStart(2, '0')}
            </span>
          </div>
        </div>

        {/* Main player card */}
        <div className="overflow-hidden rounded-3xl border border-[var(--line-hairline)] bg-[var(--bg-surface)]">
          {/* Exercise illustration */}
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#eff2ee] dark:bg-[#1a221f]">
            {!imgFailed ? (
              <img
                src={currentExercise.image}
                alt={currentExercise.name[lang]}
                referrerPolicy="no-referrer"
                onError={() =>
                  setImgErrorMap((prev) => ({ ...prev, [currentExercise.image]: true }))
                }
                className={`h-full w-full object-cover transition-opacity duration-300 ${
                  phase === 'rest' ? 'opacity-45 grayscale' : 'opacity-100'
                }`}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[var(--accent)]">
                <Dumbbell className="h-14 w-14 opacity-40" />
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent p-4 text-white">
              <p className="text-xs font-medium opacity-90">
                {phaseLabel} · {currentExercise.muscleGroup[lang]}
              </p>
              <h2 className="text-xl font-bold">{currentExercise.name[lang]}</h2>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* Set/Exercise meta */}
            <div className="flex items-center justify-between text-xs font-medium text-[var(--ink-muted)]">
              <span>
                {phase === 'warmup'
                  ? t.workouts.exerciseOf(exerciseIndex + 1, WARMUP_EXERCISES.length)
                  : t.workouts.exerciseOf(exerciseIndex + 1, activePlan.exercises.length)}
              </span>
              <span className="font-mono tabular-nums">
                {phase === 'warmup'
                  ? currentExercise.repsLabel[level]
                  : `${t.workouts.setOf(setIndex, currentExercise.sets[level])} · ${currentExercise.repsLabel[level]}`}
              </span>
            </div>

            {/* Circular Countdown Timer */}
            <div className="flex flex-col items-center">
              <div className="relative h-44 w-44">
                <svg viewBox="0 0 156 156" className="h-full w-full -rotate-90">
                  <circle
                    cx="78"
                    cy="78"
                    r={radius}
                    fill="none"
                    stroke="var(--bg-subtle)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="78"
                    cy="78"
                    r={radius}
                    fill="none"
                    stroke={phase === 'rest' ? '#d97706' : 'var(--accent)'}
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-700 ease-linear"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-5xl font-bold tabular-nums text-[var(--ink-primary)]">
                    {remainingSec}
                  </span>
                  <span className="mt-1 text-xs font-semibold text-[var(--ink-muted)]">
                    {phaseLabel}
                  </span>
                </div>
              </div>
              <p className="mt-4 max-w-md text-center text-sm leading-relaxed text-[var(--ink-secondary)]">
                {phase === 'rest' ? t.workouts.restTip : currentExercise.tip[lang]}
              </p>
            </div>

            {/* Controls */}
            <div className="grid grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setIsRunning((r) => !r)}
                className="col-span-2 flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-ink)] transition hover:bg-[var(--accent-hover)]"
              >
                {isRunning ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                {isRunning ? t.common.pause : t.common.resume}
              </button>
              <button
                type="button"
                onClick={advanceStep}
                className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--line-strong)] bg-[var(--bg-surface)] px-3 text-sm font-semibold text-[var(--ink-primary)] transition hover:bg-[var(--bg-subtle)]"
              >
                <SkipForward className="h-4 w-4" />
                {phase === 'warmup' ? t.common.skip : t.workouts.skipExercise}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line-hairline)] pt-4 text-xs">
              <span className="text-[var(--ink-muted)]">{t.workouts.autoCheckNotice}</span>
              <div className="flex items-center gap-3">
                {phase === 'warmup' && (
                  <button
                    type="button"
                    onClick={() => {
                      const first = activePlan.exercises[0];
                      setPhase('exercise');
                      setExerciseIndex(0);
                      setSetIndex(1);
                      setRemainingSec(first.durationSec[level]);
                      setTotalPhaseSec(first.durationSec[level]);
                    }}
                    className="font-semibold text-[var(--accent)] hover:underline"
                  >
                    {t.workouts.skipWarmup}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => finishSessionNow(activePlan, completedSets, elapsedSec, startedAtDate)}
                  className="font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)]"
                >
                  {t.workouts.finishNow}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Exit / Pause modal */}
        {showExitModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true">
            <div className="animate-sheet-slide w-full max-w-sm space-y-3 rounded-3xl border border-[var(--line-hairline)] bg-[var(--bg-surface)] p-6 shadow-2xl">
              <h3 className="text-base font-bold text-[var(--ink-primary)]">
                {t.workouts.leaveSessionConfirm}
              </h3>
              <p className="text-xs font-mono text-[var(--ink-muted)]">
                {t.workouts.pausedDateNote(startedAtDate)}
              </p>
              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowExitModal(false)}
                  className="min-h-[46px] w-full rounded-xl bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)]"
                >
                  {t.workouts.keepGoing}
                </button>
                <button
                  type="button"
                  onClick={handlePauseAndExit}
                  className="min-h-[46px] w-full rounded-xl border border-[var(--line-strong)] text-sm font-semibold text-[var(--ink-primary)]"
                >
                  {t.workouts.pauseAndExit}
                </button>
                <button
                  type="button"
                  onClick={handleDiscard}
                  className="min-h-[44px] w-full rounded-xl text-sm font-medium text-red-600 dark:text-red-400"
                >
                  {t.workouts.discardSession}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== WEEKLY MAP (Screen L) ====================
  return (
    <div className="animate-state-rise space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
            {t.workouts.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">{t.workouts.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-[var(--line-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs">
            <span className="text-[var(--ink-muted)]">{t.workouts.currentLevel}: </span>
            <span className="font-bold text-[var(--accent)]">{t.levels[level]}</span>
          </div>
          <button
            type="button"
            onClick={onRetakeTest}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--line-hairline)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] transition hover:bg-[var(--bg-subtle)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t.workouts.retakeTest}
          </button>
        </div>
      </div>

      {/* Bi-weekly level-up check */}
      {isBiweeklyDue && (
        <div className="flex flex-col gap-4 rounded-3xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <TrendingUp className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-[var(--ink-primary)]">{t.workouts.biweeklyTitle}</h2>
              <p className="text-xs text-[var(--ink-secondary)]">{t.workouts.biweeklyBody}</p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => {
                onUpdateLevel(level);
                setBiweeklyFeedback(true);
              }}
              className="min-h-[40px] rounded-xl border border-[var(--line-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--ink-primary)]"
            >
              {t.workouts.biweeklyStay}
            </button>
            {level !== 'advanced' && (
              <button
                type="button"
                onClick={() => {
                  onUpdateLevel(nextLevel);
                  setBiweeklyFeedback(true);
                }}
                className="min-h-[40px] rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)]"
              >
                {t.workouts.biweeklyUp} ({t.levels[nextLevel]})
              </button>
            )}
          </div>
        </div>
      )}

      {biweeklyFeedback && (
        <p className="text-xs font-semibold text-[var(--accent)]">{t.workouts.biweeklyDone}</p>
      )}

      {/* Weekly 6-day plan grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">{t.workouts.weeklyPlan}</h2>
          <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
            {t.workouts.completedCount(state.completedWorkoutIds.length, WORKOUT_PLAN.length)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WORKOUT_PLAN.map((plan) => {
            const done = state.completedWorkoutIds.includes(plan.id);
            const isRest = plan.exercises.length === 0;
            const totalSets = plan.exercises.reduce((acc, ex) => acc + ex.sets[level], 0);
            const previewImage = plan.exercises[0]?.image;

            return (
              <article
                key={plan.id}
                className={`flex flex-col overflow-hidden rounded-3xl border bg-[var(--bg-surface)] transition ${
                  done ? 'border-[var(--accent)]/40' : 'border-[var(--line-hairline)]'
                }`}
              >
                {!isRest && previewImage && !imgErrorMap[previewImage] ? (
                  <div className="relative h-32 w-full overflow-hidden bg-[#eff2ee] dark:bg-[#1a221f]">
                    <img
                      src={previewImage}
                      alt={plan.title[lang]}
                      referrerPolicy="no-referrer"
                      onError={() => setImgErrorMap((p) => ({ ...p, [previewImage]: true }))}
                      className="h-full w-full object-cover"
                    />
                    {done && (
                      <div className="absolute end-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shadow">
                        <Check className="h-4 w-4" strokeWidth={2.5} />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex h-32 w-full items-center justify-between bg-[var(--bg-canvas)] px-5">
                    <Footprints className="h-10 w-10 text-[var(--accent)] opacity-75" />
                    {done && (
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]">
                        <Check className="h-4 w-4" strokeWidth={2.5} />
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[var(--ink-primary)]">
                        {plan.title[lang]}
                      </h3>
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        {plan.subtitle[lang]}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {t.workouts.durationLabel(plan.durationMin)}
                    </span>
                    {!isRest && <span>{t.workouts.setsLabel(totalSets)}</span>}
                    <span className="flex items-center gap-1 text-[var(--accent)]">
                      <Award className="h-3.5 w-3.5" />+{plan.xpReward} {t.common.xp}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => startFreshPlan(plan)}
                    className={`mt-5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition ${
                      done
                        ? 'border border-[var(--line-strong)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
                        : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]'
                    }`}
                  >
                    {isRest ? (
                      done ? t.workouts.walkCompleted : t.workouts.completeWalk
                    ) : done ? (
                      t.workouts.repeatSession
                    ) : (
                      <>
                        {t.workouts.startSession}
                        <ArrowNext className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Transparent Back Warning + Medical Disclaimer + WHO/ACSM/NHS Sources */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex items-start gap-3 rounded-3xl border border-amber-500/30 bg-amber-500/10 p-5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[var(--ink-primary)]">
              {t.workouts.backWarningTitle}
            </h3>
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              {t.workouts.backWarningBody}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-3xl border border-[var(--line-hairline)] bg-[var(--bg-surface)] p-5">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
          <div className="space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <p>
              <strong className="text-[var(--ink-primary)]">{t.workouts.sourcesTitle}: </strong>
              {t.workouts.sourcesBody}
            </p>
            <p className="text-[var(--ink-muted)]">{t.workouts.medicalDisclaimer}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
