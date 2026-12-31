import { WorkoutExercise, WorkoutPlanDay } from '../types';

export const EXERCISE_IMAGES = {
  pushup: '/src/assets/images/male_pushup_1798390038716.jpg',
  squat: '/src/assets/images/male_squat_1798390040413.jpg',
  plank: '/src/assets/images/male_plank_1798390041346.jpg',
  lunge: '/src/assets/images/male_lunge_1798390041680.jpg',
  warmup: '/src/assets/images/male_warmup_1798390041630.jpg',
};

export const WARMUP_EXERCISES: WorkoutExercise[] = [
  {
    id: 'wu-1',
    name: {
      ar: 'دوران الكتفين والذراعين',
      en: 'Dynamic Arm Circles',
      fr: 'Cercles de bras dynamiques',
    },
    tip: {
      ar: 'دوائر واسعة للأمام ثم للخلف مع تنفّس هادئ لتهيئة المفاصل.',
      en: 'Wide controlled circles forward and backward to warm the shoulder joints.',
      fr: 'Grands cercles contrôlés vers l’avant puis l’arrière pour échauffer les épaules.',
    },
    image: EXERCISE_IMAGES.warmup,
    sets: { beginner: 1, intermediate: 1, advanced: 1 },
    durationSec: { beginner: 45, intermediate: 45, advanced: 45 },
    restSec: 15,
    repsLabel: { beginner: '45 ث', intermediate: '45 ث', advanced: '45 ث' },
    muscleGroup: { ar: 'إحماء · الأكتاف', en: 'Warm-up · Shoulders', fr: 'Échauffement · Épaules' },
  },
  {
    id: 'wu-2',
    name: {
      ar: 'قرفصاء خفيفة للحركة',
      en: 'Easy Mobility Squats',
      fr: 'Squats de mobilité',
    },
    tip: {
      ar: 'نزول بطيء ومريح لتنشيط الدورة الدموية في الساقين والوركين.',
      en: 'Slow, comfortable depth to activate hips, knees, and circulation.',
      fr: 'Descente lente et confortable pour activer les hanches et la circulation.',
    },
    image: EXERCISE_IMAGES.squat,
    sets: { beginner: 1, intermediate: 1, advanced: 1 },
    durationSec: { beginner: 45, intermediate: 45, advanced: 45 },
    restSec: 15,
    repsLabel: { beginner: '10 تكرارات', intermediate: '12 تكرارًا', advanced: '15 تكرارًا' },
    muscleGroup: { ar: 'إحماء · الساقان', en: 'Warm-up · Legs', fr: 'Échauffement · Jambes' },
  },
];

const EX_PUSHUP: WorkoutExercise = {
  id: 'pushup',
  name: { ar: 'تمرين الضغط', en: 'Push-Ups', fr: 'Pompes' },
  tip: {
    ar: 'حافظ على استقامة الظهر وشدّ الجذع. للمبتدئين يمكن النزول على الركبتين أو على طاولة ثابتة.',
    en: 'Keep a straight line from head to heels. Beginners can elevate hands or use knees.',
    fr: 'Gardez le dos droit et la sangle abdominale gainée. Option sur les genoux pour débuter.',
  },
  image: EXERCISE_IMAGES.pushup,
  sets: { beginner: 3, intermediate: 3, advanced: 4 },
  durationSec: { beginner: 30, intermediate: 40, advanced: 45 },
  restSec: 45,
  repsLabel: { beginner: '6–8 تكرارات', intermediate: '10–14 تكرارًا', advanced: '16–20 تكرارًا' },
  muscleGroup: { ar: 'الصدر والكتفان', en: 'Chest & Shoulders', fr: 'Poitrine & Épaules' },
};

const EX_PUSHUP_DECLINE: WorkoutExercise = {
  id: 'pushup-slow',
  name: { ar: 'ضغط بتحكّم بطيء', en: 'Tempo Push-Ups', fr: 'Pompes tempo lent' },
  tip: {
    ar: 'انزل خلال 3 ثوانٍ واصعد بثبات لزيادة القوة دون أي معدات.',
    en: 'Lower smoothly for 3 seconds and press back up with control.',
    fr: 'Descendez en 3 secondes contrôlées puis remontez fermement.',
  },
  image: EXERCISE_IMAGES.pushup,
  sets: { beginner: 3, intermediate: 3, advanced: 4 },
  durationSec: { beginner: 30, intermediate: 40, advanced: 50 },
  restSec: 45,
  repsLabel: { beginner: '5–8 تكرارات', intermediate: '8–12 تكرارًا', advanced: '12–16 تكرارًا' },
  muscleGroup: { ar: 'الصدر والذراعان', en: 'Chest & Triceps', fr: 'Poitrine & Triceps' },
};

const EX_PLANK: WorkoutExercise = {
  id: 'plank',
  name: { ar: 'تمرين اللوح (البلانك)', en: 'Forearm Plank', fr: 'Planche gainage' },
  tip: {
    ar: 'المرفقان تحت الكتفين مباشرة، وتنفّس بانتظام دون حبس النفس.',
    en: 'Elbows directly under shoulders; keep hips level and breathe steadily.',
    fr: 'Coudes sous les épaules, bassin aligné et respiration régulière.',
  },
  image: EXERCISE_IMAGES.plank,
  sets: { beginner: 3, intermediate: 3, advanced: 4 },
  durationSec: { beginner: 25, intermediate: 40, advanced: 55 },
  restSec: 35,
  repsLabel: { beginner: '25 ثانية', intermediate: '40 ثانية', advanced: '55 ثانية' },
  muscleGroup: { ar: 'عضلات الجذع', en: 'Core', fr: 'Gainage / Abdos' },
};

const EX_SQUAT: WorkoutExercise = {
  id: 'squat',
  name: { ar: 'تمرين القرفصاء', en: 'Bodyweight Squats', fr: 'Squats au poids du corps' },
  tip: {
    ar: 'الصدر مرفوع والكعبان ثابتان على الأرض مع دفع الورك للخلف.',
    en: 'Chest upright, heels planted, hips sit back smoothly.',
    fr: 'Buste droit, talons au sol, hanches poussées vers l’arrière.',
  },
  image: EXERCISE_IMAGES.squat,
  sets: { beginner: 3, intermediate: 4, advanced: 4 },
  durationSec: { beginner: 35, intermediate: 45, advanced: 50 },
  restSec: 45,
  repsLabel: { beginner: '10–12 تكرارًا', intermediate: '15–20 تكرارًا', advanced: '22–28 تكرارًا' },
  muscleGroup: { ar: 'الفخذان والأرداف', en: 'Quads & Glutes', fr: 'Quadriceps & Fessiers' },
};

const EX_LUNGE: WorkoutExercise = {
  id: 'lunge',
  name: { ar: 'الطعن الخلفي بالتناوب', en: 'Reverse Lunges', fr: 'Fentes arrière alternées' },
  tip: {
    ar: 'ارجع خطوة مريحة للخلف وحافظ على توازنك مع استقامة الجذع.',
    en: 'Step back smoothly into 90-degree bends while keeping torso tall.',
    fr: 'Faites un pas en arrière à 90 degrés tout en gardant le buste droit.',
  },
  image: EXERCISE_IMAGES.lunge,
  sets: { beginner: 3, intermediate: 3, advanced: 4 },
  durationSec: { beginner: 35, intermediate: 45, advanced: 50 },
  restSec: 40,
  repsLabel: { beginner: '6 لكل رجل', intermediate: '10 لكل رجل', advanced: '12 لكل رجل' },
  muscleGroup: { ar: 'الساقان والتوازن', en: 'Legs & Balance', fr: 'Jambes & Équilibre' },
};

const EX_MOBILITY: WorkoutExercise = {
  id: 'shoulder-mob',
  name: { ar: 'فتح الكتفين والظهر (سحب بدون عقلة)', en: 'Towel / Posture Pulls', fr: 'Tirage postural sans barre' },
  tip: {
    ar: 'تنبيه لتوازن الظهر: بدون عقلة، اسحب مرفقيك للخلف وشدّ لوحي الكتف لتعويض عضلات السحب.',
    en: 'Back balance cue: squeeze shoulder blades back hard to balance pushing work without a bar.',
    fr: 'Équilibre du dos : serrez les omoplates en arrière pour compenser l’absence de barre.',
  },
  image: EXERCISE_IMAGES.warmup,
  sets: { beginner: 2, intermediate: 3, advanced: 3 },
  durationSec: { beginner: 30, intermediate: 40, advanced: 45 },
  restSec: 30,
  repsLabel: { beginner: '10 تكرارات', intermediate: '12 تكرارًا', advanced: '15 تكرارًا' },
  muscleGroup: { ar: 'أعلى الظهر والكتف', en: 'Upper Back', fr: 'Haut du dos' },
};

export const WORKOUT_PLAN: WorkoutPlanDay[] = [
  {
    id: 'upper-a',
    dayIndex: 0,
    type: 'upperA',
    title: { ar: 'الجزء العلوي A', en: 'Upper Body A', fr: 'Haut du corps A' },
    subtitle: { ar: 'دفع، جذع، وتوازن ظهر', en: 'Push, core & posture', fr: 'Poussée, gainage & dos' },
    durationMin: 22,
    xpReward: 50,
    exercises: [EX_PUSHUP, EX_MOBILITY, EX_PLANK],
  },
  {
    id: 'lower-a',
    dayIndex: 1,
    type: 'lowerA',
    title: { ar: 'الساقان A', en: 'Lower Body A', fr: 'Bas du corps A' },
    subtitle: { ar: 'قوة وثبات للساقين', en: 'Strength & stability', fr: 'Force & stabilité' },
    durationMin: 20,
    xpReward: 50,
    exercises: [EX_SQUAT, EX_LUNGE, EX_PLANK],
  },
  {
    id: 'rest-1',
    dayIndex: 2,
    type: 'rest1',
    title: { ar: 'راحة نشطة', en: 'Active Recovery', fr: 'Récupération active' },
    subtitle: { ar: 'مشي 30 دقيقة بهدوء', en: '30 min brisk walk', fr: 'Marche rapide 30 min' },
    durationMin: 30,
    xpReward: 30,
    exercises: [],
  },
  {
    id: 'upper-b',
    dayIndex: 3,
    type: 'upperB',
    title: { ar: 'الجزء العلوي B', en: 'Upper Body B', fr: 'Haut du corps B' },
    subtitle: { ar: 'تحكّم بطيء وقوة جذع', en: 'Tempo control & core', fr: 'Tempo lent & gainage' },
    durationMin: 24,
    xpReward: 55,
    exercises: [EX_PUSHUP_DECLINE, EX_MOBILITY, EX_PLANK],
  },
  {
    id: 'lower-b',
    dayIndex: 4,
    type: 'lowerB',
    title: { ar: 'الساقان B', en: 'Lower Body B', fr: 'Bas du corps B' },
    subtitle: { ar: 'تحمّل عضلي وتوازن', en: 'Endurance & balance', fr: 'Endurance & équilibre' },
    durationMin: 22,
    xpReward: 55,
    exercises: [EX_LUNGE, EX_SQUAT, EX_PLANK],
  },
  {
    id: 'rest-2',
    dayIndex: 5,
    type: 'rest2',
    title: { ar: 'راحة نشطة', en: 'Active Recovery', fr: 'Récupération active' },
    subtitle: { ar: 'مشي 30 دقيقة + إطالة', en: '30 min walk & stretch', fr: 'Marche 30 min & étirements' },
    durationMin: 30,
    xpReward: 30,
    exercises: [],
  },
];
