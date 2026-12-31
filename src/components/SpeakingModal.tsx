import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  History,
  Mic,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { Lang } from '../types';
import { SpeakingTopic, TopicCategory, TopicLevel, TOPIC_BY_ID } from '../data/speakingTopics';
import { drawTopic, readSeen, remainingInRound, SeenState, writeSeen } from '../utils/topicPicker';
import {
  clearTakes,
  deleteTake,
  isPersistent,
  listTakes,
  requestPersistence,
  saveTake,
  SpeakingTake,
} from '../utils/recordingStore';
import { openMicrophone, RecorderError, RecorderErrorCode, VoiceSession } from '../utils/voiceRecorder';
import { getTodayKey } from '../utils/storage';

interface SpeakingModalProps {
  open: boolean;
  lang: Lang;
  hasHabit: boolean;
  onClose: () => void;
  /** Called after every finished take. `counted` = long enough to tick the habit. */
  onSessionDone: (info: { durationSec: number; counted: boolean }) => void;
  onAddHabit: () => void;
}

const TOTAL_SEC = 60;
const PREP_SEC = 10;
const MIN_COUNTED_SEC = 20; // a take shorter than this does not tick the habit
const MIN_KEPT_SEC = 3; // shorter than this is treated as an accidental tap

type Phase = 'topic' | 'requesting' | 'prep' | 'recording' | 'saving' | 'review' | 'error';
type LevelFilter = 'all' | TopicLevel;

const LEVEL_KEY = 'wasel_speak_level_v1';
const PREP_KEY = 'wasel_speak_prep_v1';

interface Copy {
  title: string;
  subtitle: string;
  tabPractice: string;
  tabTakes: string;
  levels: Record<LevelFilter, string>;
  categories: Record<TopicCategory, string>;
  newTopic: string;
  start: string;
  startNoRec: string;
  prepToggle: string;
  leftInRound: (n: number) => string;
  roundDone: string;
  requesting: string;
  prepTitle: string;
  prepHint: string;
  startNow: string;
  recording: string;
  noRecording: string;
  finishNow: string;
  cancel: string;
  phases: [string, string, string];
  silent: string;
  saving: string;
  savedHere: string;
  savedMemory: string;
  counted: string;
  tooShort: string;
  notCounted: string;
  sameTopic: string;
  nextTopic: string;
  deleteTake: string;
  addHabit: string;
  habitOn: string;
  errors: Record<RecorderErrorCode, string>;
  retry: string;
  continueNoRec: string;
  takesEmpty: string;
  takesCount: (n: number) => string;
  privacy: string;
  notPersistent: string;
  confirmDelete: string;
  deleteAll: string;
  confirmDeleteAll: string;
  download: string;
  play: string;
  pause: string;
  secShort: string;
  close: string;
  guide: string;
}

const COPY: Record<Lang, Copy> = {
  ar: {
    title: 'دقيقة كلام',
    subtitle: 'موضوع عشوائي، دقيقة واحدة، وتسمع صوتك بعدها.',
    tabPractice: 'تدرّب',
    tabTakes: 'تسجيلاتي',
    levels: { all: 'الكل', 1: 'سهل', 2: 'متوسط', 3: 'صعب' },
    categories: {
      personal: 'عن نفسك',
      opinion: 'رأي',
      describe: 'وصف',
      story: 'قصة',
      teach: 'شرح',
      imagine: 'خيال',
    },
    newTopic: 'موضوع آخر',
    start: 'ابدأ الدقيقة',
    startNoRec: 'ابدأ بدون تسجيل',
    prepToggle: 'وقت تفكير 10 ثوانٍ قبل البدء',
    leftInRound: (n) => `بقي ${n} موضوع جديد قبل أن يعود أي موضوع`,
    roundDone: 'أنهيت كل المواضيع في هذا المستوى. بدأت جولة جديدة.',
    requesting: 'اسمح بالميكروفون عندما يطلب المتصفح…',
    prepTitle: 'فكّر قليلًا',
    prepHint: 'سيبدأ التسجيل تلقائيًا.',
    startNow: 'ابدأ الآن',
    recording: 'جارٍ التسجيل',
    noRecording: 'بدون تسجيل',
    finishNow: 'أنهيت كلامي',
    cancel: 'إلغاء',
    phases: ['افتتاحية مباشرة', 'سبب واحد مع مثال', 'خاتمة قصيرة'],
    silent: 'لا نسمع صوتًا من الميكروفون. تأكد أنه غير مكتوم وأن الهاتف قريب منك.',
    saving: 'جارٍ الحفظ…',
    savedHere: 'حُفظ تسجيلك على هذا الجهاز فقط.',
    savedMemory: 'تعذّر الحفظ الدائم في هذا المتصفح. التسجيل متاح حتى تغلق الصفحة، فحمّله الآن إن أردت الاحتفاظ به.',
    counted: 'احتُسبت العادة اليوم.',
    tooShort: 'كان التسجيل قصيرًا جدًا فلم نحفظه. جرّب مرة أخرى.',
    notCounted: `لاحتساب العادة تكلّم ${MIN_COUNTED_SEC} ثانية على الأقل.`,
    sameTopic: 'أعد المحاولة بنفس الموضوع',
    nextTopic: 'موضوع جديد',
    deleteTake: 'احذف هذا التسجيل',
    addHabit: 'أضف «دقيقة كلام» إلى عاداتك اليومية',
    habitOn: 'هذه عادة يومية عندك',
    errors: {
      unsupported: 'هذا المتصفح لا يدعم التسجيل، أو أن الصفحة ليست على اتصال آمن (https). جرّب Chrome أو Safari محدّثًا.',
      denied: 'تم رفض الوصول إلى الميكروفون. اضغط أيقونة القفل بجانب عنوان الموقع، اسمح بالميكروفون، ثم أعد المحاولة.',
      'no-device': 'لم نجد ميكروفونًا في هذا الجهاز.',
      busy: 'الميكروفون مستعمل في تطبيق آخر. أغلقه ثم أعد المحاولة.',
      failed: 'تعذّر بدء التسجيل. أعد المحاولة بعد لحظات.',
    },
    retry: 'حاول مجددًا',
    continueNoRec: 'تابع بدون تسجيل',
    takesEmpty: 'لا توجد تسجيلات بعد. أول تسجيل يظهر هنا.',
    takesCount: (n) => `${n} تسجيل`,
    privacy: 'تُحفظ التسجيلات على هذا الجهاز فقط ولا تُرفع إلى أي خادم.',
    notPersistent: 'تنبيه: المتصفح لا يسمح بالحفظ الدائم (ربما وضع التصفح الخاص). ستضيع التسجيلات عند إغلاق الصفحة.',
    confirmDelete: 'اضغط مرة أخرى للحذف',
    deleteAll: 'حذف الكل',
    confirmDeleteAll: 'اضغط مرة أخرى لحذف كل التسجيلات',
    download: 'تحميل',
    play: 'تشغيل',
    pause: 'إيقاف مؤقت',
    secShort: 'ث',
    close: 'إغلاق',
    guide: 'قاعدة 10-40-10: افتتاحية، ثم سبب ومثال، ثم خاتمة.',
  },
  en: {
    title: 'One-minute speaking',
    subtitle: 'A random topic, one minute, then listen to yourself.',
    tabPractice: 'Practice',
    tabTakes: 'My recordings',
    levels: { all: 'All', 1: 'Easy', 2: 'Medium', 3: 'Hard' },
    categories: {
      personal: 'About you',
      opinion: 'Opinion',
      describe: 'Describe',
      story: 'Story',
      teach: 'Explain',
      imagine: 'Imagine',
    },
    newTopic: 'Another topic',
    start: 'Start the minute',
    startNoRec: 'Start without recording',
    prepToggle: '10 seconds to think before starting',
    leftInRound: (n) => `${n} fresh topics left before any topic comes back`,
    roundDone: 'You finished every topic at this level. A new round has started.',
    requesting: 'Allow the microphone when your browser asks…',
    prepTitle: 'Think for a moment',
    prepHint: 'Recording starts by itself.',
    startNow: 'Start now',
    recording: 'Recording',
    noRecording: 'Not recording',
    finishNow: 'I’m done',
    cancel: 'Cancel',
    phases: ['Direct opening', 'One reason with an example', 'Short closing'],
    silent: 'We can’t hear anything from the microphone. Check that it is not muted and the phone is close to you.',
    saving: 'Saving…',
    savedHere: 'Saved on this device only.',
    savedMemory: 'This browser can’t keep it permanently. It stays until you close the page, so download it now if you want it.',
    counted: 'Habit counted for today.',
    tooShort: 'That take was too short, so it was not saved. Try again.',
    notCounted: `Speak at least ${MIN_COUNTED_SEC} seconds to count the habit.`,
    sameTopic: 'Try the same topic again',
    nextTopic: 'New topic',
    deleteTake: 'Delete this recording',
    addHabit: 'Add “One-minute speaking” to your daily habits',
    habitOn: 'This is one of your daily habits',
    errors: {
      unsupported: 'This browser can’t record, or the page is not on a secure connection (https). Try an up-to-date Chrome or Safari.',
      denied: 'Microphone access was blocked. Tap the lock icon next to the address, allow the microphone, then try again.',
      'no-device': 'No microphone was found on this device.',
      busy: 'The microphone is being used by another app. Close it and try again.',
      failed: 'Could not start recording. Try again in a moment.',
    },
    retry: 'Try again',
    continueNoRec: 'Continue without recording',
    takesEmpty: 'No recordings yet. Your first one will appear here.',
    takesCount: (n) => `${n} recording${n === 1 ? '' : 's'}`,
    privacy: 'Recordings stay on this device only and are never uploaded.',
    notPersistent: 'Heads up: this browser does not allow permanent storage (maybe private mode). Recordings are lost when you close the page.',
    confirmDelete: 'Tap again to delete',
    deleteAll: 'Delete all',
    confirmDeleteAll: 'Tap again to delete every recording',
    download: 'Download',
    play: 'Play',
    pause: 'Pause',
    secShort: 's',
    close: 'Close',
    guide: '10-40-10: opening, then a reason with an example, then a closing line.',
  },
  fr: {
    title: 'Une minute pour parler',
    subtitle: 'Un sujet au hasard, une minute, puis écoutez-vous.',
    tabPractice: 'S’entraîner',
    tabTakes: 'Mes enregistrements',
    levels: { all: 'Tous', 1: 'Facile', 2: 'Moyen', 3: 'Difficile' },
    categories: {
      personal: 'Sur vous',
      opinion: 'Opinion',
      describe: 'Décrire',
      story: 'Histoire',
      teach: 'Expliquer',
      imagine: 'Imaginer',
    },
    newTopic: 'Un autre sujet',
    start: 'Démarrer la minute',
    startNoRec: 'Démarrer sans enregistrer',
    prepToggle: '10 secondes pour réfléchir avant de commencer',
    leftInRound: (n) => `${n} sujets neufs avant qu’un sujet ne revienne`,
    roundDone: 'Vous avez fait tous les sujets de ce niveau. Un nouveau tour commence.',
    requesting: 'Autorisez le micro quand le navigateur le demande…',
    prepTitle: 'Réfléchissez un instant',
    prepHint: 'L’enregistrement démarre tout seul.',
    startNow: 'Commencer maintenant',
    recording: 'Enregistrement',
    noRecording: 'Sans enregistrement',
    finishNow: 'J’ai fini',
    cancel: 'Annuler',
    phases: ['Ouverture directe', 'Une raison avec un exemple', 'Courte conclusion'],
    silent: 'Aucun son n’arrive du micro. Vérifiez qu’il n’est pas coupé et que le téléphone est près de vous.',
    saving: 'Enregistrement en cours…',
    savedHere: 'Sauvegardé sur cet appareil uniquement.',
    savedMemory: 'Ce navigateur ne peut pas le conserver durablement. Il reste jusqu’à la fermeture de la page : téléchargez-le maintenant si besoin.',
    counted: 'Habitude validée pour aujourd’hui.',
    tooShort: 'Cette prise était trop courte, elle n’a pas été gardée. Réessayez.',
    notCounted: `Parlez au moins ${MIN_COUNTED_SEC} secondes pour valider l’habitude.`,
    sameTopic: 'Réessayer le même sujet',
    nextTopic: 'Nouveau sujet',
    deleteTake: 'Supprimer cet enregistrement',
    addHabit: 'Ajouter « Une minute pour parler » à vos habitudes',
    habitOn: 'C’est l’une de vos habitudes quotidiennes',
    errors: {
      unsupported: 'Ce navigateur ne sait pas enregistrer, ou la page n’est pas en connexion sécurisée (https). Essayez Chrome ou Safari à jour.',
      denied: 'L’accès au micro est bloqué. Touchez le cadenas à côté de l’adresse, autorisez le micro, puis réessayez.',
      'no-device': 'Aucun micro trouvé sur cet appareil.',
      busy: 'Le micro est utilisé par une autre application. Fermez-la puis réessayez.',
      failed: 'Impossible de démarrer l’enregistrement. Réessayez dans un instant.',
    },
    retry: 'Réessayer',
    continueNoRec: 'Continuer sans enregistrer',
    takesEmpty: 'Aucun enregistrement pour l’instant. Le premier apparaîtra ici.',
    takesCount: (n) => `${n} enregistrement${n > 1 ? 's' : ''}`,
    privacy: 'Les enregistrements restent sur cet appareil et ne sont jamais envoyés.',
    notPersistent: 'Attention : ce navigateur n’autorise pas le stockage durable (mode privé ?). Les enregistrements disparaissent à la fermeture de la page.',
    confirmDelete: 'Touchez encore pour supprimer',
    deleteAll: 'Tout supprimer',
    confirmDeleteAll: 'Touchez encore pour tout supprimer',
    download: 'Télécharger',
    play: 'Lecture',
    pause: 'Pause',
    secShort: 's',
    close: 'Fermer',
    guide: '10-40-10 : ouverture, puis une raison avec un exemple, puis une conclusion.',
  },
};

const LOCALE: Record<Lang, string> = { ar: 'ar-TN', en: 'en-GB', fr: 'fr-FR' };

const fmt = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

const extFor = (mime: string) => (mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm');

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}
function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore
  }
}

// Only one recording plays at a time
let currentAudio: HTMLAudioElement | null = null;

const AudioPlayer: React.FC<{
  blob: Blob;
  durationSec: number;
  copy: Copy;
  compact?: boolean;
}> = ({ blob, durationSec, copy, compact }) => {
  const [url, setUrl] = useState('');
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    setPlaying(false);
    setPos(0);
    setFailed(false);
    return () => {
      if (currentAudio && currentAudio.src === u) currentAudio = null;
      URL.revokeObjectURL(u);
    };
  }, [blob]);

  const toggle = async () => {
    const a = ref.current;
    if (!a) return;
    if (playing) {
      a.pause();
      return;
    }
    if (currentAudio && currentAudio !== a) currentAudio.pause();
    currentAudio = a;
    try {
      await a.play();
    } catch {
      setFailed(true);
    }
  };

  const pct = Math.min(100, (pos / Math.max(1, durationSec)) * 100);

  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border border-[var(--line-hairline)] bg-[var(--bg-canvas)] ${
        compact ? 'px-2.5 py-2' : 'px-3.5 py-3'
      }`}
    >
      <audio
        ref={ref}
        src={url || undefined}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setPos(0);
        }}
        onTimeUpdate={(e) => setPos(e.currentTarget.currentTime)}
        onError={() => setFailed(true)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? copy.pause : copy.play}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] transition active:scale-95"
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[1px] rtl:-translate-x-[1px]" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]" dir="ltr">
          <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
        </div>
        {failed && (
          <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{copy.errors.failed}</p>
        )}
      </div>
      <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--ink-muted)]">
        {fmt(playing || pos > 0 ? pos : durationSec)}
      </span>
    </div>
  );
};

export const SpeakingModal: React.FC<SpeakingModalProps> = ({
  open,
  lang,
  hasHabit,
  onClose,
  onSessionDone,
  onAddHabit,
}) => {
  const copy = COPY[lang];
  const [tab, setTab] = useState<'practice' | 'takes'>('practice');
  const [phase, setPhase] = useState<Phase>('topic');
  const [level, setLevel] = useState<LevelFilter>(() => readLocal<LevelFilter>(LEVEL_KEY, 'all'));
  const [prepOn, setPrepOn] = useState<boolean>(() => readLocal<boolean>(PREP_KEY, true));
  const [seen, setSeen] = useState<SeenState>(() => readSeen());
  const [topic, setTopic] = useState<SpeakingTopic | null>(null);
  const [roundNote, setRoundNote] = useState(false);
  const [error, setError] = useState<RecorderErrorCode | null>(null);
  const [recordMode, setRecordMode] = useState(true);
  const [elapsed, setElapsed] = useState(0); // seconds
  const [prepLeft, setPrepLeft] = useState(PREP_SEC);
  const [level01, setLevel01] = useState(0);
  const [silent, setSilent] = useState(false);
  const [lastTake, setLastTake] = useState<SpeakingTake | null>(null);
  const [lastStorage, setLastStorage] = useState<'disk' | 'memory'>('disk');
  const [lastInfo, setLastInfo] = useState<{ durationSec: number; counted: boolean; tooShort: boolean } | null>(null);
  const [takes, setTakes] = useState<SpeakingTake[]>([]);
  const [persistent, setPersistent] = useState(true);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);

  const seenRef = useRef(seen);
  seenRef.current = seen;
  const sessionRef = useRef<VoiceSession | null>(null);
  const timerRef = useRef<number | null>(null);
  const startAtRef = useRef(0);
  const wakeRef = useRef<WakeLockSentinel | null>(null);
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;
  const topicRef = useRef<SpeakingTopic | null>(null);
  topicRef.current = topic;
  const finishingRef = useRef(false);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const releaseWake = () => {
    void wakeRef.current?.release().catch(() => {});
    wakeRef.current = null;
  };

  const nextTopic = useCallback(
    (lv: LevelFilter) => {
      const before = remainingInRound(seenRef.current, lv);
      const { topic: tp, next } = drawTopic(seenRef.current, lv, Math.random, undefined, topicRef.current?.id);
      writeSeen(next);
      seenRef.current = next;
      setSeen(next);
      setTopic(tp);
      setRoundNote(before === 0);
    },
    []
  );

  const refreshTakes = useCallback(async () => {
    setTakes(await listTakes());
  }, []);

  // First open: draw a topic, check storage
  useEffect(() => {
    if (!open) return;
    setTab('practice');
    setConfirmId(null);
    setConfirmAll(false);
    if (phaseRef.current === 'review' || phaseRef.current === 'error') resetToTopic();
    if (!topicRef.current) nextTopic(level);
    void isPersistent().then(setPersistent);
    void refreshTakes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Release the mic and timers whenever the modal unmounts
  useEffect(
    () => () => {
      stopTimer();
      sessionRef.current?.discard();
      releaseWake();
    },
    []
  );

  // Escape closes, but never while a take is running
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const p = phaseRef.current;
      if (p === 'recording' || p === 'prep' || p === 'requesting' || p === 'saving') return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const busy = phase === 'recording' || phase === 'prep' || phase === 'requesting' || phase === 'saving';

  const resetToTopic = () => {
    stopTimer();
    releaseWake();
    sessionRef.current = null;
    finishingRef.current = false;
    setElapsed(0);
    setSilent(false);
    setLevel01(0);
    setPhase('topic');
  };

  const finish = useCallback(async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    stopTimer();
    releaseWake();
    const seconds = Math.min(TOTAL_SEC, Math.max(0, Math.round((Date.now() - startAtRef.current) / 1000)));
    setPhase('saving');
    const session = sessionRef.current;
    sessionRef.current = null;
    const tp = topicRef.current;

    let take: SpeakingTake | null = null;
    let storage: 'disk' | 'memory' = 'disk';
    const tooShort = seconds < MIN_KEPT_SEC;

    if (session) {
      try {
        const { blob, mime } = await session.stop();
        if (!tooShort && blob.size > 0 && tp) {
          take = {
            id:
              typeof crypto !== 'undefined' && 'randomUUID' in crypto
                ? crypto.randomUUID()
                : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            date: getTodayKey(),
            createdAt: Date.now(),
            topicId: tp.id,
            topicText: tp.text[lang],
            durationSec: seconds,
            mime,
            blob,
          };
          storage = await saveTake(take);
          await requestPersistence();
        }
      } catch {
        take = null;
      }
    }

    setLastTake(take);
    setLastStorage(storage);
    const counted = !tooShort && seconds >= MIN_COUNTED_SEC;
    setLastInfo({ durationSec: seconds, counted, tooShort });
    setPhase('review');
    if (!tooShort) onSessionDone({ durationSec: seconds, counted });
    void refreshTakes();
  }, [lang, onSessionDone, refreshTakes]);

  const beginRecording = useCallback(async () => {
    stopTimer();
    setPhase('recording');
    setElapsed(0);
    setSilent(false);
    startAtRef.current = Date.now();
    try {
      sessionRef.current?.start();
    } catch {
      // If start() throws, the take will simply come back empty and be reported as failed
    }
    try {
      wakeRef.current = (await navigator.wakeLock?.request('screen')) ?? null;
    } catch {
      wakeRef.current = null;
    }
    timerRef.current = window.setInterval(() => {
      const secs = (Date.now() - startAtRef.current) / 1000;
      setElapsed(secs);
      const s = sessionRef.current;
      if (s) {
        setLevel01(s.getLevel());
        if (secs > 4 && s.getPeak() < 0.01) setSilent(true);
        else if (s.getPeak() >= 0.01) setSilent(false);
      }
      if (secs >= TOTAL_SEC) void finish();
    }, 100);
  }, [finish]);

  const beginPrep = useCallback(() => {
    setPhase('prep');
    setPrepLeft(PREP_SEC);
    const endAt = Date.now() + PREP_SEC * 1000;
    stopTimer();
    timerRef.current = window.setInterval(() => {
      const left = (endAt - Date.now()) / 1000;
      setPrepLeft(left);
      if (left <= 0) void beginRecording();
    }, 100);
  }, [beginRecording]);

  const startSession = async (withRecording: boolean) => {
    if (!topicRef.current) return;
    finishingRef.current = false;
    setError(null);
    setRecordMode(withRecording);
    setLastTake(null);
    setLastInfo(null);
    if (withRecording) {
      setPhase('requesting');
      try {
        const session = await openMicrophone();
        sessionRef.current = session;
        session.onTrackEnded(() => {
          if (phaseRef.current === 'recording') void finish();
        });
      } catch (e) {
        setError(e instanceof RecorderError ? e.code : 'failed');
        setPhase('error');
        return;
      }
    }
    if (prepOn) beginPrep();
    else void beginRecording();
  };

  const cancelSession = () => {
    sessionRef.current?.discard();
    resetToTopic();
  };

  const drawAnother = (lv: LevelFilter = level) => {
    nextTopic(lv);
    resetToTopic();
  };

  const onPickLevel = (lv: LevelFilter) => {
    setLevel(lv);
    writeLocal(LEVEL_KEY, lv);
    nextTopic(lv);
  };

  const handleDelete = async (id: string) => {
    if (confirmId !== id) {
      setConfirmId(id);
      return;
    }
    await deleteTake(id);
    setConfirmId(null);
    if (lastTake?.id === id) setLastTake(null);
    void refreshTakes();
  };

  const handleDeleteAll = async () => {
    if (!confirmAll) {
      setConfirmAll(true);
      return;
    }
    await clearTakes();
    setConfirmAll(false);
    setLastTake(null);
    void refreshTakes();
  };

  const download = (take: SpeakingTake) => {
    const u = URL.createObjectURL(take.blob);
    const a = document.createElement('a');
    const d = new Date(take.createdAt);
    const stamp = `${take.date}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
    a.href = u;
    a.download = `wasel-speaking-${stamp}.${extFor(take.mime)}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(u), 4000);
  };

  if (!open) return null;

  const remaining = remainingInRound(seen, level);
  const timeLeft = Math.max(0, TOTAL_SEC - elapsed);
  const ringR = 52;
  const ringC = 2 * Math.PI * ringR;
  const phaseIdx = elapsed < 10 ? 0 : elapsed < 50 ? 1 : 2;

  const topicCard = topic && (
    <div className="rounded-3xl border border-[var(--line-hairline)] bg-[var(--bg-canvas)] p-5 text-center">
      <div className="mb-3 flex items-center justify-center gap-2">
        <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
          {copy.categories[topic.category]}
        </span>
        <span className="rounded-full border border-[var(--line-hairline)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">
          {copy.levels[topic.level]}
        </span>
      </div>
      <p
        data-testid="speaking-topic"
        className="font-display text-xl font-bold leading-snug text-[var(--ink-primary)] sm:text-2xl"
      >
        {topic.text[lang]}
      </p>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
    >
      <div className="animate-sheet-slide relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[var(--line-hairline)] bg-[var(--bg-surface)] shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line-hairline)] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Mic className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--ink-primary)] sm:text-lg">{copy.title}</h2>
              <p className="text-xs text-[var(--ink-secondary)]">{copy.subtitle}</p>
            </div>
          </div>
          {!busy && (
            <button
              type="button"
              onClick={onClose}
              aria-label={copy.close}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--ink-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Tabs */}
        {!busy && (
          <div className="grid grid-cols-2 gap-1 border-b border-[var(--line-hairline)] p-2">
            {(['practice', 'takes'] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  if (id === 'takes') void refreshTakes();
                }}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition ${
                  tab === id
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {id === 'takes' && <History className="h-4 w-4" />}
                {id === 'practice' ? copy.tabPractice : copy.tabTakes}
                {id === 'takes' && takes.length > 0 && (
                  <span className="font-mono text-xs opacity-80">{takes.length}</span>
                )}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {/* ───── PRACTICE ───── */}
          {(tab === 'practice' || busy) && (
            <>
              {phase === 'topic' && (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {(['all', 1, 2, 3] as LevelFilter[]).map((lv) => (
                      <button
                        key={String(lv)}
                        type="button"
                        onClick={() => onPickLevel(lv)}
                        aria-pressed={level === lv}
                        className={`min-h-[34px] rounded-full border px-3.5 text-xs font-semibold transition ${
                          level === lv
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--line-hairline)] text-[var(--ink-secondary)] hover:border-[var(--accent)]'
                        }`}
                      >
                        {copy.levels[lv]}
                      </button>
                    ))}
                  </div>

                  {topicCard}

                  <p className="text-center text-xs text-[var(--ink-muted)]">
                    {roundNote ? copy.roundDone : copy.leftInRound(remaining)}
                  </p>

                  <label className="flex cursor-pointer items-center justify-center gap-2 text-xs text-[var(--ink-secondary)]">
                    <input
                      type="checkbox"
                      checked={prepOn}
                      onChange={(e) => {
                        setPrepOn(e.target.checked);
                        writeLocal(PREP_KEY, e.target.checked);
                      }}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    {copy.prepToggle}
                  </label>

                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => drawAnother()}
                      className="flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border border-[var(--line-strong)] px-4 text-sm font-semibold text-[var(--ink-primary)] transition hover:bg-[var(--bg-subtle)] active:scale-[0.98]"
                    >
                      <Shuffle className="h-4 w-4" />
                      {copy.newTopic}
                    </button>
                    <button
                      type="button"
                      onClick={() => void startSession(true)}
                      data-testid="speaking-start"
                      className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] text-sm font-bold text-[var(--accent-ink)] transition hover:bg-[var(--accent-hover)] active:scale-[0.98]"
                    >
                      <Mic className="h-4 w-4" />
                      {copy.start}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void startSession(false)}
                    className="mx-auto block text-xs font-semibold text-[var(--ink-muted)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
                  >
                    {copy.startNoRec}
                  </button>

                  <p className="rounded-2xl bg-[var(--bg-canvas)] px-3.5 py-2.5 text-center text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {copy.guide}
                  </p>

                  <div className="border-t border-[var(--line-hairline)] pt-3 text-center">
                    {hasHabit ? (
                      <p className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                        <Check className="h-3.5 w-3.5" />
                        {copy.habitOn}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={onAddHabit}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--line-hairline)] px-3.5 text-xs font-semibold text-[var(--accent)] transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {copy.addHabit}
                      </button>
                    )}
                  </div>
                </>
              )}

              {phase === 'requesting' && (
                <div className="space-y-4 py-6 text-center">
                  {topicCard}
                  <p className="animate-pulse text-sm font-semibold text-[var(--accent)]">{copy.requesting}</p>
                </div>
              )}

              {phase === 'prep' && (
                <div className="space-y-4 text-center">
                  {topicCard}
                  <p className="text-sm font-bold text-[var(--ink-primary)]">{copy.prepTitle}</p>
                  <p
                    data-testid="speaking-prep"
                    className="font-mono text-5xl font-bold tabular-nums text-[var(--accent)]"
                  >
                    {Math.ceil(prepLeft)}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">{copy.prepHint}</p>
                  <div className="flex justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={cancelSession}
                      className="min-h-[46px] rounded-2xl border border-[var(--line-strong)] px-5 text-sm font-semibold text-[var(--ink-primary)]"
                    >
                      {copy.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={() => void beginRecording()}
                      className="min-h-[46px] rounded-2xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-ink)]"
                    >
                      {copy.startNow}
                    </button>
                  </div>
                </div>
              )}

              {phase === 'recording' && (
                <div className="space-y-4 text-center">
                  {topicCard}
                  <div className="relative mx-auto h-36 w-36" dir="ltr">
                    <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                      <circle cx="60" cy="60" r={ringR} fill="none" strokeWidth="7" className="stroke-[var(--bg-subtle)]" />
                      <circle
                        cx="60"
                        cy="60"
                        r={ringR}
                        fill="none"
                        strokeWidth="7"
                        strokeLinecap="round"
                        className="stroke-[var(--accent)]"
                        strokeDasharray={ringC}
                        strokeDashoffset={ringC * (elapsed / TOTAL_SEC)}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span
                        data-testid="speaking-timer"
                        className="font-mono text-3xl font-bold tabular-nums text-[var(--ink-primary)]"
                      >
                        {fmt(timeLeft)}
                      </span>
                      <span className="flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)]">
                        {recordMode && <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />}
                        {recordMode ? copy.recording : copy.noRecording}
                      </span>
                    </div>
                  </div>

                  <p className="text-sm font-semibold text-[var(--ink-secondary)]">{copy.phases[phaseIdx]}</p>

                  {recordMode && (
                    <div className="mx-auto h-2 w-48 overflow-hidden rounded-full bg-[var(--bg-subtle)]" dir="ltr" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-100"
                        style={{ width: `${Math.round(level01 * 100)}%` }}
                      />
                    </div>
                  )}
                  {silent && recordMode && (
                    <p
                      role="alert"
                      className="mx-auto flex max-w-sm items-start gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-start text-xs text-[var(--ink-primary)]"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                      {copy.silent}
                    </p>
                  )}

                  <div className="flex justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={cancelSession}
                      className="min-h-[46px] rounded-2xl border border-[var(--line-strong)] px-5 text-sm font-semibold text-[var(--ink-primary)]"
                    >
                      {copy.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={() => void finish()}
                      data-testid="speaking-finish"
                      className="flex min-h-[46px] items-center gap-2 rounded-2xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-ink)]"
                    >
                      <Square className="h-4 w-4 fill-current" />
                      {copy.finishNow}
                    </button>
                  </div>
                </div>
              )}

              {phase === 'saving' && (
                <p className="py-10 text-center text-sm font-semibold text-[var(--ink-secondary)]">{copy.saving}</p>
              )}

              {phase === 'review' && lastInfo && (
                <div className="space-y-4">
                  {topicCard}
                  {lastInfo.tooShort ? (
                    <p className="rounded-2xl bg-[var(--bg-canvas)] px-3.5 py-3 text-center text-sm text-[var(--ink-secondary)]">
                      {copy.tooShort}
                    </p>
                  ) : (
                    <>
                      {lastTake && (
                        <>
                          <AudioPlayer blob={lastTake.blob} durationSec={lastTake.durationSec} copy={copy} />
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs text-[var(--ink-muted)]">
                              {lastStorage === 'disk' ? copy.savedHere : copy.savedMemory}
                            </p>
                            <button
                              type="button"
                              onClick={() => download(lastTake)}
                              className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--line-hairline)] px-3 text-xs font-semibold text-[var(--accent)] hover:border-[var(--accent)]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              {copy.download}
                            </button>
                          </div>
                        </>
                      )}
                      <p
                        className={`text-center text-sm font-semibold ${
                          lastInfo.counted ? 'text-[var(--accent)]' : 'text-[var(--ink-secondary)]'
                        }`}
                      >
                        {lastInfo.counted ? copy.counted : copy.notCounted}
                      </p>
                    </>
                  )}
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={resetToTopic}
                      className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[var(--line-strong)] px-3 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      <RotateCcw className="h-4 w-4" />
                      {copy.sameTopic}
                    </button>
                    <button
                      type="button"
                      onClick={() => drawAnother()}
                      className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-3 text-sm font-bold text-[var(--accent-ink)]"
                    >
                      <Shuffle className="h-4 w-4" />
                      {copy.nextTopic}
                    </button>
                  </div>
                  {lastTake && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(lastTake.id)}
                      className="mx-auto flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {confirmId === lastTake.id ? copy.confirmDelete : copy.deleteTake}
                    </button>
                  )}
                </div>
              )}

              {phase === 'error' && error && (
                <div className="space-y-4">
                  {topicCard}
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-3 text-sm leading-relaxed text-[var(--ink-primary)]"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    {copy.errors[error]}
                  </p>
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => void startSession(true)}
                      className="min-h-[48px] flex-1 rounded-2xl bg-[var(--accent)] text-sm font-bold text-[var(--accent-ink)]"
                    >
                      {copy.retry}
                    </button>
                    <button
                      type="button"
                      onClick={() => void startSession(false)}
                      className="min-h-[48px] flex-1 rounded-2xl border border-[var(--line-strong)] px-3 text-sm font-semibold text-[var(--ink-primary)]"
                    >
                      {copy.continueNoRec}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={resetToTopic}
                    className="mx-auto block text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--accent)]"
                  >
                    {copy.cancel}
                  </button>
                </div>
              )}
            </>
          )}

          {/* ───── TAKES ───── */}
          {tab === 'takes' && !busy && (
            <>
              {!persistent && (
                <p className="flex items-start gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-[var(--ink-primary)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  {copy.notPersistent}
                </p>
              )}
              {takes.length === 0 ? (
                <p className="py-10 text-center text-sm text-[var(--ink-muted)]">{copy.takesEmpty}</p>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">{copy.takesCount(takes.length)}</span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAll()}
                      className="text-xs font-semibold text-[var(--ink-muted)] hover:text-red-500"
                    >
                      {confirmAll ? copy.confirmDeleteAll : copy.deleteAll}
                    </button>
                  </div>
                  <ul className="space-y-3">
                    {takes.map((tk) => {
                      const topicNow = TOPIC_BY_ID[tk.topicId];
                      const text = topicNow ? topicNow.text[lang] : tk.topicText;
                      return (
                        <li key={tk.id} className="space-y-2 rounded-2xl border border-[var(--line-hairline)] p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="min-w-0 text-sm font-semibold leading-snug text-[var(--ink-primary)]">{text}</p>
                            <span className="shrink-0 text-[11px] text-[var(--ink-muted)]">
                              {new Date(tk.createdAt).toLocaleString(LOCALE[lang], {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <AudioPlayer blob={tk.blob} durationSec={tk.durationSec} copy={copy} compact />
                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => download(tk)}
                              className="flex min-h-[32px] items-center gap-1.5 text-xs font-semibold text-[var(--accent)]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              {copy.download}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(tk.id)}
                              className="flex min-h-[32px] items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              {confirmId === tk.id ? copy.confirmDelete : copy.deleteTake}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
              <p className="text-center text-[11px] text-[var(--ink-muted)]">{copy.privacy}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
