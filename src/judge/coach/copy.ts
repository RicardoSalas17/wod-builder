import { JUDGE_COPY, type JudgeCopy, type JudgeLocale } from '../copy';
import type { PointId } from './technique';
import type { CallTrouble } from './voice/line';

type PointCopy = {
  /** Cómo se llama en la lista de lo que se revisó. */
  name: string;
  /** Lo que se dice a media serie, y otra forma de decirlo si no bastó. */
  cues: readonly [string, string];
  /** Cuando le sale. */
  praise: string;
  /** Al terminar: qué corregir, qué pasó y cómo practicarlo. */
  title: string;
  finding: string;
  /** La medida en palabras. La profundidad tiene tres: arriba, a la altura y abajo. */
  measure: string | readonly [above: string, level: string, below: string];
  drill: { name: string; text: string };
};

export type CoachCopy = JudgeCopy & {
  points: Record<PointId, PointCopy>;
  /** Lo que acompaña a la indicación en vivo. */
  live: { fix: string; closer: string; good: string; count: string };
  report: {
    fine: string;
    fineNote: string;
    /** La misma falla en la serie anterior y en esta. */
    progress: string;
    rep: string;
    worst: string;
    best: string;
    reps: string;
    practice: string;
    source: string;
    checked: string;
    tally: string;
    blind: Record<'squat' | 'press', string>;
  };
  call: {
    dial: string;
    /** Para qué sirve llamar, en una línea. */
    about: string;
    /** Qué se manda y a quién. Cambia si la llave es de la versión gratuita. */
    notice: Record<'free' | 'paid', string>;
    /** Cómo se llama la barra para un lector de pantalla. */
    label: string;
    calling: string;
    listening: string;
    muted: string;
    mute: string;
    unmute: string;
    hangUp: string;
    /** Lo que se le contesta al coach cuando pide algo que ahora no se puede. */
    notNow: string;
    troubles: Record<Exclude<CallTrouble, 'closed'>, string>;
  };
};

const es: CoachCopy = {
  ...JUDGE_COPY.es,
  metaTitle: 'Coach de técnica · WOD Builder',
  metaDescription:
    'Haz tu serie frente a la cámara y entérate si la estás haciendo bien. Todo pasa en tu navegador.',
  title: '¿Lo estás haciendo bien?',
  lead: 'Haz tu serie frente a la cámara. El coach te dice qué corregir, una cosa a la vez.',
  movements: {
    press: {
      ...JUDGE_COPY.es.movements.press,
      counts:
        'Revisa que subas parejo, que estires los codos y que bajes con control.',
    },
    squat: {
      ...JUDGE_COPY.es.movements.squat,
      counts:
        'Revisa tu torso, qué tanto bajas, cómo subes y si bajas con control.',
    },
  },
  demo: {
    ...JUDGE_COPY.es.demo,
    note: {
      press:
        'El coach trabajando con los puntos de un video real. La tercera la cortamos a la mitad a propósito.',
      squat:
        'El coach trabajando con los puntos de dos videos reales: el primero baja poco y el segundo, completo.',
    },
  },
  how: {
    title: 'Cómo lo sabe',
    steps: [
      {
        title: 'Mide, no adivina',
        text: 'Un modelo de visión encuentra 33 puntos de tu cuerpo en cada cuadro, en tu propio equipo. Con ellos mide ángulos, alturas y tiempos.',
      },
      {
        title: 'Compara con una guía publicada',
        text: 'Casi todo lo que revisa en la sentadilla, y cómo corregirlo, sale del Back Squat Assessment, una evaluación hecha por especialistas en entrenamiento.',
      },
      {
        title: 'Una cosa a la vez',
        text: 'A media serie nadie corrige tres cosas. Elige la más importante y se queda en ella hasta que te sale dos veces seguidas.',
      },
    ],
    limits:
      'No alcanza a ver si redondeas la espalda, si despegas los talones ni si se te juntan las rodillas. No sustituye a un coach en persona, y si algo te duele, para.',
  },
  loading: 'Preparando al coach',
  view: 'Lo que ve el coach',
  slow: 'Este equipo va lento: el coach puede fallar.',
  result: {
    ...JUDGE_COPY.es.result,
    nothingNote:
      'El coach empieza cuando te ve quieto en la posición inicial. Revisa que salgas bien en la imagen.',
    again: 'Otra serie',
  },
  troubles: {
    ...JUDGE_COPY.es.troubles,
    model:
      'No se pudo cargar el coach. Revisa tu conexión y vuelve a intentar.',
  },
  points: {
    chest: {
      name: 'Torso',
      cues: ['Pecho arriba', 'Ombligo al frente'],
      praise: 'Eso, pecho arriba',
      title: 'Pecho arriba',
      finding:
        'En {missed} de {seen} te inclinaste de más: hasta {value} grados.',
      measure: '{value}° de inclinación',
      drill: {
        name: 'Baja y endereza',
        text: 'Ponte junto a un poste firme. Baja, agárrate para enderezar el torso y aguanta ahí un momento, sin despegar los talones.',
      },
    },
    depth: {
      name: 'Profundidad',
      cues: ['Baja más', 'Siéntate más abajo'],
      praise: 'Eso, así de abajo',
      title: 'Baja un poco más',
      finding:
        'En {missed} de {seen} la cadera no bajó de la rodilla. En la más corta faltaron {value} cm.',
      measure: [
        'cadera {value} cm arriba de la rodilla',
        'cadera a la altura de la rodilla',
        'cadera {value} cm abajo de la rodilla',
      ],
      drill: {
        name: 'Siéntate en una caja',
        text: 'Pon una caja o una banca a la altura a la que quieres llegar. Baja hasta sentarte con el torso alto y levántate.',
      },
    },
    together: {
      name: 'Subida',
      cues: ['Sube con el pecho', 'Pecho y cadera juntos'],
      praise: 'Eso, todo junto',
      title: 'Sube con el pecho',
      finding:
        'En {missed} de {seen} la cadera subió antes que el pecho: al arrancar te inclinaste {value} grados más.',
      measure: 'el pecho cayó {value}° al subir',
      drill: {
        name: 'La pelota va por delante',
        text: 'Sostén una pelota o un disco ligero a la altura del pecho. Al subir, que la pelota vaya primero.',
      },
    },
    finish: {
      name: 'Final',
      cues: ['Termina de pie', 'Estírate arriba'],
      praise: 'Eso, completa',
      title: 'Termina de pie',
      finding:
        'En {missed} de {seen} empezaste la siguiente sin terminar de pararte.',
      measure: '',
      drill: {
        name: 'Pausa arriba',
        text: 'Después de cada una, quédate de pie un segundo completo antes de volver a bajar.',
      },
    },
    descent: {
      name: 'Bajada',
      cues: ['Baja más lento', 'Frena la bajada'],
      praise: 'Eso, con control',
      title: 'Baja con control',
      finding:
        'En {missed} de {seen} te dejaste caer: bajaste en {value} segundos.',
      measure: 'bajó en {value} s',
      drill: {
        name: 'Cuenta al bajar',
        text: 'Baja contando hasta cinco y sube en uno.',
      },
    },
    even: {
      name: 'Brazos parejos',
      cues: ['Sube parejo', 'Las dos manos juntas'],
      praise: 'Eso, parejo',
      title: 'Sube los dos brazos parejo',
      finding:
        'En {missed} de {seen} una mano subió antes que la otra, con hasta {value} cm de diferencia.',
      measure: '{value} cm entre una mano y la otra',
      drill: {
        name: 'Más lento y con menos peso',
        text: 'Sube contando hasta tres y mírate en la pantalla: las dos manos van a la misma altura.',
      },
    },
    lockout: {
      name: 'Codos estirados',
      cues: ['Estira los codos', 'Empuja hasta el techo'],
      praise: 'Eso, hasta arriba',
      title: 'Estira los codos arriba',
      finding:
        'En {missed} de {seen} te faltó estirar los codos: quedaron doblados {value} grados.',
      measure: 'codos doblados {value}°',
      drill: {
        name: 'Pausa arriba',
        text: 'Con menos peso, llega arriba y quédate un segundo con los brazos estirados antes de bajar.',
      },
    },
    rack: {
      name: 'Hasta los hombros',
      cues: ['Baja hasta los hombros', 'Manos a los hombros'],
      praise: 'Eso, completa',
      title: 'Baja hasta los hombros',
      finding:
        'En {missed} de {seen} empezaste la siguiente sin bajar las manos a los hombros.',
      measure: '',
      drill: {
        name: 'Pausa abajo',
        text: 'Lleva las manos a los hombros y quédate ahí un segundo antes de empujar otra vez.',
      },
    },
    lowering: {
      name: 'Bajada',
      cues: ['Baja más lento', 'Frena el peso'],
      praise: 'Eso, con control',
      title: 'Baja con control',
      finding:
        'En {missed} de {seen} soltaste los brazos: bajaron en {value} segundos.',
      measure: 'bajó en {value} s',
      drill: {
        name: 'Cuenta al bajar',
        text: 'Con menos peso, baja contando hasta tres y sube en uno.',
      },
    },
  },
  live: {
    fix: 'Corrige',
    closer: 'Vas mejor',
    good: 'Bien',
    count: 'No la alcancé a medir',
  },
  report: {
    fine: 'Así se hace',
    fineNote: 'De lo que alcanzo a ver, no hay nada que corregir.',
    progress:
      'En la serie pasada te salió en {before} de {beforeSeen}; en esta, en {now} de {nowSeen}.',
    rep: 'Repetición {n}',
    worst: 'Aquí falla',
    best: 'Así sí',
    reps: 'Repeticiones',
    practice: 'Cómo practicarlo',
    source: 'Ejercicio del Back Squat Assessment',
    checked: 'Punto por punto',
    tally: '{good} de {seen}',
    blind: {
      squat:
        'De lado no alcanzo a ver si redondeas la espalda, si despegas los talones ni si se te juntan las rodillas.',
      press:
        'De frente no alcanzo a ver si arqueas la espalda, ni un codo doblado que apunta a la cámara.',
    },
  },
  call: {
    dial: 'Llamar al coach',
    about: 'Pídele una serie o pregúntale cómo te salió',
    notice: {
      free: 'En la llamada contesta una IA de Google. Le llegan tu voz y tus medidas, nunca tu video. Google puede guardarlas y usarlas para mejorar sus productos, así que no le cuentes nada personal. Solo para mayores de 18 años.',
      paid: 'En la llamada contesta una IA de Google. Le llegan tu voz y tus medidas, nunca tu video. Solo para mayores de 18 años.',
    },
    label: 'Llamada con el coach',
    calling: 'Llamando al coach',
    listening: 'Te escucho',
    muted: 'Tu micrófono está apagado',
    mute: 'Apagar el micrófono',
    unmute: 'Prender el micrófono',
    hangUp: 'Colgar',
    notNow:
      'Ahora no se puede. La persona está a media serie, o todavía no hay ninguna que enseñar.',
    troubles: {
      denied:
        'Falta el permiso para usar el micrófono. Actívalo en tu navegador y vuelve a llamar.',
      noMicrophone: 'No encontré un micrófono en este equipo.',
      busy: 'El coach no puede contestar más llamadas por ahora. Las series siguen funcionando igual.',
      failed: 'No entró la llamada. Revisa tu conexión y vuelve a intentar.',
      dropped: 'Se cortó la llamada. Puedes volver a marcar.',
      long: 'Las llamadas duran hasta 10 minutos. Puedes volver a marcar.',
      quiet: 'Colgué porque llevábamos dos minutos sin hablar.',
    },
  },
};

const en: CoachCopy = {
  ...JUDGE_COPY.en,
  metaTitle: 'Technique coach · WOD Builder',
  metaDescription:
    'Do your set in front of the camera and find out if you’re doing it right. It all runs in your browser.',
  title: 'Are you doing it right?',
  lead: 'Do your set in front of the camera. The coach tells you what to fix, one thing at a time.',
  movements: {
    press: {
      ...JUDGE_COPY.en.movements.press,
      counts:
        'It checks that both arms go up together, your elbows lock and you lower with control.',
    },
    squat: {
      ...JUDGE_COPY.en.movements.squat,
      counts:
        'It checks your torso, how low you go, how you come up and if you lower with control.',
    },
  },
  demo: {
    ...JUDGE_COPY.en.demo,
    note: {
      press:
        'The coach working on the joints from a real video. We cut the third rep halfway on purpose.',
      squat:
        'The coach working on the joints from two real videos: the first one stays high, the second hits full depth.',
    },
  },
  how: {
    title: 'How it knows',
    steps: [
      {
        title: 'It measures, it doesn’t guess',
        text: 'A vision model finds 33 points on your body in every frame, on your own device. From them it measures angles, heights and times.',
      },
      {
        title: 'It follows a published guide',
        text: 'Most of what it checks in the squat, and how to fix it, comes from the Back Squat Assessment, written by strength and conditioning specialists.',
      },
      {
        title: 'One thing at a time',
        text: 'Nobody fixes three things in the middle of a set. It picks the most important one and stays on it until you get it right twice in a row.',
      },
    ],
    limits:
      'It can’t see your back rounding, heels lifting or knees caving in. It doesn’t replace a coach in person, and if something hurts, stop.',
  },
  loading: 'Getting the coach ready',
  view: 'What the coach sees',
  slow: 'This device is running slowly: the coach may miss.',
  result: {
    ...JUDGE_COPY.en.result,
    nothingNote:
      'The coach starts once it sees you still in the starting position. Check that you fit in the picture.',
    again: 'Another set',
  },
  troubles: {
    ...JUDGE_COPY.en.troubles,
    model: 'The coach couldn’t load. Check your connection and try again.',
  },
  points: {
    chest: {
      name: 'Torso',
      cues: ['Chest up', 'Belly button forward'],
      praise: 'Yes, chest up',
      title: 'Keep your chest up',
      finding:
        'You leaned too far forward in {missed} of {seen}: up to {value} degrees.',
      measure: 'leaning {value}°',
      drill: {
        name: 'Sit and straighten',
        text: 'Stand next to a sturdy pole. Squat down, hold on to pull your torso upright and stay there a moment, with your heels on the floor.',
      },
    },
    depth: {
      name: 'Depth',
      cues: ['Go lower', 'Sit down deeper'],
      praise: 'Yes, that low',
      title: 'Go a little lower',
      finding:
        'Your hip stayed above your knee in {missed} of {seen}. The shortest one was {value} cm away.',
      measure: [
        'hip {value} cm above the knee',
        'hip level with the knee',
        'hip {value} cm below the knee',
      ],
      drill: {
        name: 'Sit on a box',
        text: 'Set a box or a bench at the height you want to reach. Lower until you sit, torso tall, and stand up.',
      },
    },
    together: {
      name: 'Way up',
      cues: ['Lead with your chest', 'Chest and hips together'],
      praise: 'Yes, all together',
      title: 'Lead with your chest',
      finding:
        'Your hips rose before your chest in {missed} of {seen}: you tipped {value} degrees further as you started up.',
      measure: 'chest dropped {value}° on the way up',
      drill: {
        name: 'The ball goes first',
        text: 'Hold a ball or a light plate at chest height. On the way up, let the ball lead.',
      },
    },
    finish: {
      name: 'Finish',
      cues: ['Finish standing', 'Stand tall'],
      praise: 'Yes, all the way',
      title: 'Finish standing',
      finding:
        'You started the next one before standing all the way up in {missed} of {seen}.',
      measure: '',
      drill: {
        name: 'Pause at the top',
        text: 'After each rep, stand still for one full second before you go down again.',
      },
    },
    descent: {
      name: 'Way down',
      cues: ['Slower going down', 'Control the drop'],
      praise: 'Yes, under control',
      title: 'Lower with control',
      finding:
        'You dropped in {missed} of {seen}: you were down in {value} seconds.',
      measure: 'down in {value} s',
      drill: {
        name: 'Count on the way down',
        text: 'Take five counts to go down and one to come up.',
      },
    },
    even: {
      name: 'Even arms',
      cues: ['Press evenly', 'Both hands together'],
      praise: 'Yes, even',
      title: 'Press both arms together',
      finding:
        'One hand went up before the other in {missed} of {seen}, up to {value} cm apart.',
      measure: '{value} cm between hands',
      drill: {
        name: 'Slower and lighter',
        text: 'Take three counts on the way up and watch the screen: both hands stay at the same height.',
      },
    },
    lockout: {
      name: 'Locked elbows',
      cues: ['Lock your elbows', 'Reach for the ceiling'],
      praise: 'Yes, all the way up',
      title: 'Lock your elbows at the top',
      finding:
        'Your elbows didn’t lock in {missed} of {seen}: they stayed {value} degrees bent.',
      measure: 'elbows {value}° bent',
      drill: {
        name: 'Pause at the top',
        text: 'With less weight, reach the top and hold your arms straight for one second before you lower.',
      },
    },
    rack: {
      name: 'Down to the shoulders',
      cues: ['Down to your shoulders', 'Hands to your shoulders'],
      praise: 'Yes, all the way',
      title: 'Come down to your shoulders',
      finding:
        'You started the next one before your hands reached your shoulders in {missed} of {seen}.',
      measure: '',
      drill: {
        name: 'Pause at the bottom',
        text: 'Bring your hands to your shoulders and wait there one second before you press again.',
      },
    },
    lowering: {
      name: 'Way down',
      cues: ['Slower going down', 'Control the weight'],
      praise: 'Yes, under control',
      title: 'Lower with control',
      finding:
        'You let your arms drop in {missed} of {seen}: they were down in {value} seconds.',
      measure: 'down in {value} s',
      drill: {
        name: 'Count on the way down',
        text: 'With less weight, take three counts to lower and one to press.',
      },
    },
  },
  live: {
    fix: 'Fix this',
    closer: 'Getting better',
    good: 'Good',
    count: 'I couldn’t measure that one',
  },
  report: {
    fine: 'That’s how it’s done',
    fineNote: 'From what I can see, there’s nothing to fix.',
    progress:
      'Last set you got it in {before} of {beforeSeen}; this time, in {now} of {nowSeen}.',
    rep: 'Rep {n}',
    worst: 'Here it goes wrong',
    best: 'Like this',
    reps: 'Reps',
    practice: 'How to practise it',
    source: 'Drill from the Back Squat Assessment',
    checked: 'Point by point',
    tally: '{good} of {seen}',
    blind: {
      squat:
        'From the side I can’t see your back rounding, heels lifting or knees caving in.',
      press:
        'From the front I can’t see an arched back, or a bent elbow that points at the camera.',
    },
  },
  call: {
    dial: 'Call the coach',
    about: 'Ask for a set or how the last one went',
    notice: {
      free: 'A Google AI answers the call. It gets your voice and your measurements, never your video. Google may keep them and use them to improve its products, so don’t share anything personal. Adults 18 and over only.',
      paid: 'A Google AI answers the call. It gets your voice and your measurements, never your video. Adults 18 and over only.',
    },
    label: 'Call with the coach',
    calling: 'Calling the coach',
    listening: 'I’m listening',
    muted: 'Your microphone is off',
    mute: 'Turn the microphone off',
    unmute: 'Turn the microphone on',
    hangUp: 'Hang up',
    notNow:
      'Not possible right now. The person is in the middle of a set, or there is no set to show yet.',
    troubles: {
      denied:
        'The microphone isn’t allowed. Turn it on in your browser and call again.',
      noMicrophone: 'I couldn’t find a microphone on this device.',
      busy: 'The coach can’t take more calls right now. Your sets still work the same.',
      failed:
        'The call didn’t go through. Check your connection and try again.',
      dropped: 'The call dropped. You can call again.',
      long: 'Calls last up to 10 minutes. You can call again.',
      quiet: 'I hung up because we hadn’t talked for two minutes.',
    },
  },
};

export const COACH_COPY: Record<JudgeLocale, CoachCopy> = { en, es };

const ASSESSMENT = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4725067';

/** De dónde sale el ejercicio. Los demás son la misma indicación, hecha despacio. */
export const DRILL_SOURCES: Partial<Record<PointId, string>> = {
  chest: ASSESSMENT,
  depth: ASSESSMENT,
  together: ASSESSMENT,
  descent: ASSESSMENT,
};
