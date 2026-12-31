import type { Fault } from './rules/judge';
import type { MovementId, ViewProblem } from './rules/movement';
import type { Trouble } from './ui/trouble';

/*
  Los textos del juez viven aquí y no en `src/messages`: ese archivo se manda completo
  a todas las páginas, y el reloj no tiene por qué cargar con esto.
*/
export type Cue = ViewProblem | 'start' | 'ready' | 'moving';

type MovementCopy = {
  name: string;
  /** Dónde se hace, para elegir de un vistazo. */
  where: string;
  setUp: string;
  counts: string;
  /** Lo que se dice durante la serie. `moving` no lleva texto: estorbaría. */
  cues: Record<Exclude<Cue, 'moving'>, string>;
  faults: Record<Fault, string>;
};

export type JudgeCopy = {
  metaTitle: string;
  metaDescription: string;
  skip: string;
  language: string;
  pagesLabel: string;
  pages: Record<'/coach' | '/judge', string>;
  title: string;
  lead: string;
  movementLabel: string;
  movements: Record<MovementId, MovementCopy>;
  goal: string;
  camera: string;
  video: string;
  privacy: string;
  demo: {
    label: string;
    play: string;
    pause: string;
    note: Record<MovementId, string>;
    source: string;
  };
  how: {
    title: string;
    steps: { title: string; text: string }[];
    limits: string;
  };
  loading: string;
  loadingNote: string;
  cancel: string;
  view: string;
  noRep: string;
  soundOn: string;
  soundOff: string;
  switchCamera: string;
  finish: string;
  slow: string;
  done: string;
  result: {
    score: string;
    scoreNote: string;
    nothing: string;
    nothingNote: string;
    valid: string;
    again: string;
    back: string;
    mistake: string;
    download: string;
  };
  troubles: Record<Trouble, string>;
};

const es: JudgeCopy = {
  metaTitle: 'Juez en vivo · WOD Builder',
  metaDescription:
    'Tu cámara cuenta las repeticiones que valen y canta las que no. Todo pasa en tu navegador.',
  skip: 'Saltar al contenido',
  language: 'Idioma',
  pagesLabel: 'Secciones',
  pages: { '/coach': 'Coach', '/judge': 'Juez' },
  title: '¿Cuenta o no cuenta?',
  lead: 'Tu cámara es el juez: cuenta las repeticiones que valen y canta «no rep» en las que no.',
  movementLabel: 'Movimiento',
  movements: {
    press: {
      name: 'Press de hombro',
      where: 'Sentado, de frente',
      setUp:
        'De frente a la cámara, con los codos hacia los lados y espacio arriba para estirar los brazos.',
      counts: 'Vale con las manos arriba de la cabeza y los codos estirados.',
      cues: {
        nobody: 'No te veo',
        cutOff: 'Que se vean tus dos brazos',
        far: 'Acércate un poco',
        turnSideways: 'Ponte de frente',
        faceCamera: 'Ponte de frente',
        headroom: 'Aléjate: tus brazos no caben arriba',
        start: 'Lleva las manos a los hombros',
        ready: 'Listo, cuando quieras',
      },
      faults: {
        short: 'Estira los codos',
        unfinished: 'Baja las manos a los hombros',
      },
    },
    squat: {
      name: 'Sentadilla',
      where: 'De pie, de lado',
      setUp:
        'De lado y de cuerpo completo, con la cámara a la altura de la cadera o más abajo.',
      counts: 'Vale si la cadera baja de la rodilla y terminas de pie.',
      cues: {
        nobody: 'No te veo',
        cutOff: 'Aléjate: que se vean tus pies',
        far: 'Acércate un poco',
        turnSideways: 'Ponte de lado',
        faceCamera: 'Ponte de lado',
        headroom: 'Aléjate un poco',
        start: 'Párate derecho',
        ready: 'Listo, cuando quieras',
      },
      faults: { short: 'Baja más', unfinished: 'Termina de pie' },
    },
  },
  goal: 'Repeticiones',
  camera: 'Usar mi cámara',
  video: 'Abrir un video',
  privacy:
    'Tu video no sale de este navegador. La primera vez se descargan unos 14 MB; ya cargado, funciona sin internet.',
  demo: {
    label: 'Ejemplo',
    play: 'Ver el ejemplo',
    pause: 'Pausar el ejemplo',
    note: {
      press:
        'El juez trabajando con los puntos de un video real. La tercera la cortamos a la mitad a propósito.',
      squat:
        'El juez trabajando con los puntos de dos videos reales: uno baja completo y el otro no.',
    },
    source: 'Fuente',
  },
  how: {
    title: 'Cómo decide',
    steps: [
      {
        title: 'La IA solo ve',
        text: 'Un modelo de visión encuentra 33 puntos de tu cuerpo en cada cuadro. Corre en tu equipo, sin servidor.',
      },
      {
        title: 'Las reglas deciden',
        text: 'La cadera bajó de la rodilla o no bajó. Son reglas escritas y probadas con gente real: con los mismos puntos, siempre la misma decisión.',
      },
      {
        title: 'Si no ve bien, no opina',
        text: 'De frente no se distingue qué tanto baja una sentadilla. En vez de adivinar, te pide ponerte de lado.',
      },
    ],
    limits:
      'Juzga a una persona a la vez, a menos de 4 metros. En el press no alcanza a ver un codo doblado que apunta a la cámara.',
  },
  loading: 'Preparando al juez',
  loadingNote: 'Si el navegador pregunta, permite usar la cámara.',
  cancel: 'Cancelar',
  view: 'Lo que ve el juez',
  noRep: 'No rep',
  soundOn: 'Sonido activado',
  soundOff: 'Sonido apagado',
  switchCamera: 'Cambiar de cámara',
  finish: 'Terminar',
  slow: 'Este equipo va lento: el juez puede fallar.',
  done: 'Terminaste',
  result: {
    score: '{valid} de {total}',
    scoreNote: 'repeticiones válidas en {time}',
    nothing: 'No vi repeticiones',
    nothingNote:
      'El juez empieza cuando te ve quieto en la posición inicial. Revisa que salgas bien en la imagen.',
    valid: 'Vale',
    again: 'Otra vez',
    back: 'Cambiar movimiento',
    mistake:
      '¿Se equivocó? Descarga los puntos de esta serie, sin video, y ese error se vuelve una prueba.',
    download: 'Descargar los puntos',
  },
  troubles: {
    denied:
      'El navegador no dio permiso de usar la cámara. Actívalo junto a la dirección de la página y vuelve a intentar.',
    noCamera: 'No encontré una cámara. También puedes abrir un video.',
    busy: 'Otra aplicación está usando la cámara. Ciérrala y vuelve a intentar.',
    insecure: 'La cámara solo funciona en direcciones que empiezan con https.',
    video: 'No pude abrir ese video. Prueba con un MP4.',
    model: 'No se pudo cargar el juez. Revisa tu conexión y vuelve a intentar.',
  },
};

const en: JudgeCopy = {
  metaTitle: 'Live judge · WOD Builder',
  metaDescription:
    'Your camera counts the reps that meet the standard and calls the ones that don’t. It all runs in your browser.',
  skip: 'Skip to content',
  language: 'Language',
  pagesLabel: 'Sections',
  pages: { '/coach': 'Coach', '/judge': 'Judge' },
  title: 'Good rep or no rep?',
  lead: 'Your camera is the judge: it counts the reps that meet the standard and calls “no rep” on the ones that don’t.',
  movementLabel: 'Movement',
  movements: {
    press: {
      name: 'Shoulder press',
      where: 'Seated, facing it',
      setUp:
        'Face the camera with your elbows out to the sides and room above to straighten your arms.',
      counts: 'Counts with your hands overhead and your elbows locked.',
      cues: {
        nobody: 'I can’t see you',
        cutOff: 'Keep both arms in view',
        far: 'Come a little closer',
        turnSideways: 'Face the camera',
        faceCamera: 'Face the camera',
        headroom: 'Step back: your arms won’t fit',
        start: 'Bring your hands to your shoulders',
        ready: 'Ready when you are',
      },
      faults: {
        short: 'Lock your elbows',
        unfinished: 'Bring your hands to your shoulders',
      },
    },
    squat: {
      name: 'Air squat',
      where: 'Standing, side on',
      setUp:
        'Side on and head to toe in the picture, with the camera at hip height or lower.',
      counts:
        'Counts if your hip drops below your knee and you finish standing.',
      cues: {
        nobody: 'I can’t see you',
        cutOff: 'Step back: show your feet',
        far: 'Come a little closer',
        turnSideways: 'Turn sideways',
        faceCamera: 'Turn sideways',
        headroom: 'Step back a little',
        start: 'Stand up straight',
        ready: 'Ready when you are',
      },
      faults: { short: 'Go lower', unfinished: 'Stand all the way up' },
    },
  },
  goal: 'Reps',
  camera: 'Use my camera',
  video: 'Open a video',
  privacy:
    'Your video never leaves this browser. The first time downloads about 14 MB; once loaded, it works offline.',
  demo: {
    label: 'Example',
    play: 'Play the example',
    pause: 'Pause the example',
    note: {
      press:
        'The judge working on the joints from a real video. We cut the third rep halfway on purpose.',
      squat:
        'The judge working on the joints from two real videos: one hits full depth, the other doesn’t.',
    },
    source: 'Source',
  },
  how: {
    title: 'How it decides',
    steps: [
      {
        title: 'The AI only sees',
        text: 'A vision model finds 33 points on your body in every frame. It runs on your device, with no server.',
      },
      {
        title: 'The rules decide',
        text: 'Your hip dropped below your knee or it didn’t. They are written rules tested on real people: the same points always get the same call.',
      },
      {
        title: 'If it can’t see, it won’t call',
        text: 'Squat depth can’t be told apart from the front. Instead of guessing, it asks you to turn sideways.',
      },
    ],
    limits:
      'It judges one person at a time, within 4 metres. On the press it can’t see a bent elbow that points at the camera.',
  },
  loading: 'Getting the judge ready',
  loadingNote: 'If your browser asks, allow it to use the camera.',
  cancel: 'Cancel',
  view: 'What the judge sees',
  noRep: 'No rep',
  soundOn: 'Sound on',
  soundOff: 'Sound off',
  switchCamera: 'Switch camera',
  finish: 'Finish',
  slow: 'This device is running slowly: the judge may miss.',
  done: 'Done',
  result: {
    score: '{valid} of {total}',
    scoreNote: 'good reps in {time}',
    nothing: 'I didn’t see any reps',
    nothingNote:
      'The judge starts once it sees you still in the starting position. Check that you fit in the picture.',
    valid: 'Good rep',
    again: 'Go again',
    back: 'Change movement',
    mistake:
      'Did it get one wrong? Download the joints from this set, no video, and that mistake becomes a test.',
    download: 'Download the joints',
  },
  troubles: {
    denied:
      'The browser didn’t get permission to use the camera. Turn it on next to the page address and try again.',
    noCamera: 'I couldn’t find a camera. You can open a video instead.',
    busy: 'Another app is using the camera. Close it and try again.',
    insecure: 'The camera only works on addresses that start with https.',
    video: 'I couldn’t open that video. Try an MP4.',
    model: 'The judge couldn’t load. Check your connection and try again.',
  },
};

export type JudgeLocale = 'en' | 'es';

export const JUDGE_COPY: Record<JudgeLocale, JudgeCopy> = { en, es };
