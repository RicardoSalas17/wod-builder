import {
  type App,
  type McpUiHostContext,
  useApp,
} from '@modelcontextprotocol/ext-apps/react';
import { useCallback, useEffect, useState } from 'react';

import { ResultScreen } from '@/components/clock/result-screen';
import { RunScreen } from '@/components/clock/run-screen';
import { readWodLink, type SharedWod } from '@/domain/shared-wod';
import { createClockSound, type SoundMode } from '@/lib/clock-sound';
import { chat as chatEn, clock as clockEn } from '@/messages/en.json';
import { chat as chatEs, clock as clockEs } from '@/messages/es.json';
import { useClockStore } from '@/stores/use-clock-store';

import { ReadyScreen } from './ready-screen';
import { needsSoundChoice, SoundChoice } from './sound-choice';

type Locale = 'es' | 'en';
type ChatWod = { wod: SharedWod; link: string; locale: Locale };

// Solo las secciones que se usan: el archivo completo viaja a cada chat.
const COPY = {
  en: { clock: clockEn, chat: chatEn },
  es: { clock: clockEs, chat: chatEs },
};

const toLocale = (value: unknown): Locale =>
  typeof value === 'string' && value.toLowerCase().startsWith('es')
    ? 'es'
    : 'en';

/** El resultado llega por el chat: se vuelve a validar como cualquier dato de fuera. */
const readResult = (content: unknown): ChatWod | null => {
  const { link, language } = (content ?? {}) as Record<string, unknown>;
  if (typeof link !== 'string') return null;
  const wod = readWodLink(link);
  return wod ? { wod, link, locale: toLocale(language) } : null;
};

const SIDES = ['top', 'right', 'bottom', 'left'] as const;

/** Alto que el chat deja usar dentro de la conversación; lo que sobre lo recorta. */
const roomOf = (host: McpUiHostContext): string => {
  const { height, maxHeight } = (host.containerDimensions ?? {}) as {
    height?: number;
    maxHeight?: number;
  };
  const room = height ?? maxHeight;
  return room ? `${room}px` : '';
};

// Aparte del avance: cada WOD guarda el suyo, y el sonido se elige una sola vez.
const SOUND_KEY = 'wod-clock-sound';
const readSoundMode = (): SoundMode => {
  try {
    // De entrada no se le quita la música a nadie.
    return localStorage.getItem(SOUND_KEY) === 'loud' ? 'loud' : 'mix';
  } catch {
    // Claude no deja guardar nada: habría que elegir en cada reloj, y olvidarlo
    // con el iPhone en silencio es quedarse sin avisos. Mejor que siempre suene.
    return 'loud';
  }
};

/** Nombre corto y estable para guardar el avance de este WOD. */
const storageKey = (link: string): string => {
  let hash = 5381;
  for (const character of link) {
    hash = (hash * 33 + (character.codePointAt(0) ?? 0)) >>> 0;
  }
  return `wod-clock-${hash.toString(36)}`;
};

/**
 * Cada WOD guarda su avance aparte: en una conversación puede haber varios
 * relojes. Si el chat desmonta la vista, al volver sigue en el tiempo correcto.
 */
const openWod = async ({ wod, link }: ChatWod): Promise<void> => {
  useClockStore.persist?.setOptions({ name: storageKey(link) });
  const { hydrate, loadWod } = useClockStore.getState();
  await hydrate({ name: '', text: '', kind: null });
  loadWod(wod);
};

export const ChatClock = () => {
  const [sound] = useState(createClockSound);
  const [soundMode, setSoundMode] = useState(readSoundMode);
  const [chatWod, setChatWod] = useState<ChatWod | null>(null);
  const [failed, setFailed] = useState(false);
  const [changes, setChanges] = useState<McpUiHostContext>({});

  const soundOn = useClockStore((state) => state.sound);
  const run = useClockStore((state) => state.run);
  const result = useClockStore((state) =>
    state.run?.markId
      ? state.marks.find((mark) => mark.id === state.run?.markId)
      : undefined,
  );

  const onAppCreated = useCallback((created: App) => {
    created.ontoolresult = ({ structuredContent, isError }) => {
      const next = isError ? null : readResult(structuredContent);
      if (!next) {
        setFailed(true);
        return;
      }
      void openWod(next).then(() => {
        setFailed(false);
        setChatWod(next);
      });
    };
    created.onhostcontextchanged = (change) =>
      setChanges((previous) => ({ ...previous, ...change }));
  }, []);

  const { app, error } = useApp({
    appInfo: { name: 'WOD Builder', version: '1.0.0' },
    capabilities: { availableDisplayModes: ['inline', 'fullscreen'] },
    onAppCreated,
  });

  useEffect(() => sound.setEnabled(soundOn), [sound, soundOn]);
  useEffect(() => sound.setMode(soundMode), [sound, soundMode]);

  // Lo que dijo el chat al abrir más lo que ha cambiado desde entonces.
  const host: McpUiHostContext = { ...app?.getHostContext(), ...changes };
  const locale = chatWod?.locale ?? toLocale(host.locale);
  const { clock: copy, chat } = COPY[locale];
  const mode = host.displayMode ?? 'inline';
  const canExpand = host.availableDisplayModes?.includes('fullscreen') ?? false;
  const insets = host.safeAreaInsets;
  const room = roomOf(host);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dataset.mode = mode;
    document.documentElement.dataset.expand = String(canExpand);
  }, [locale, mode, canExpand]);

  useEffect(() => {
    const { style } = document.documentElement;
    style.colorScheme = host.theme ?? '';
    style.setProperty('--room', room);
    for (const side of SIDES) {
      style.setProperty(`--host-${side}`, `${insets?.[side] ?? 0}px`);
    }
  }, [host.theme, room, insets]);

  useEffect(() => {
    // ChatGPT deja su cuadro de texto encima de la pantalla completa, también en
    // computadora. El CSS le aparta lugar por si no viene en los márgenes.
    document.documentElement.toggleAttribute(
      'data-chatgpt',
      'openai' in window,
    );
  }, []);

  const changeMode = (next: 'inline' | 'fullscreen'): void => {
    void app
      ?.requestDisplayMode({ mode: next })
      .then(({ mode: actual }) =>
        setChanges((previous) => ({ ...previous, displayMode: actual })),
      )
      // Si el chat no quiere cambiar de tamaño, el reloj sigue donde está.
      .catch(() => undefined);
  };

  const { start, close, toggleSound } = useClockStore.getState();
  const chooseSound = (next: SoundMode | 'off'): void => {
    if ((next !== 'off') !== soundOn) toggleSound();
    if (next === 'off') return;
    setSoundMode(next);
    try {
      localStorage.setItem(SOUND_KEY, next);
    } catch {
      // Sin almacenamiento vale para esta vez.
    }
  };
  const begin = (): void => {
    // El permiso para sonar solo se da dentro del toque, no después.
    void sound.unlock();
    start();
    // En celular el reloj compite con la conversación: necesita toda la pantalla.
    if (canExpand && host.platform === 'mobile') changeMode('fullscreen');
  };

  const screen = (): React.ReactNode => {
    if (failed || error) return <p className="chat-status">{chat.failed}</p>;
    if (!app || !chatWod) return <p className="chat-status">{chat.loading}</p>;
    if (run && result) {
      return (
        <ResultScreen
          key={result.id}
          copy={copy}
          mark={result}
          onClose={close}
          onRepeat={begin}
        />
      );
    }
    if (run && !run.markId) {
      return (
        <RunScreen
          key={run.startedAt}
          copy={copy}
          run={run}
          sound={sound}
          onExit={close}
          onFullscreen={() =>
            changeMode(mode === 'fullscreen' ? 'inline' : 'fullscreen')
          }
        />
      );
    }
    return (
      <ReadyScreen
        app={app}
        copy={copy}
        chat={chat}
        locale={locale}
        wod={chatWod.wod}
        link={chatWod.link}
        soundChoice={
          needsSoundChoice() && (
            <SoundChoice
              chat={chat}
              value={soundOn ? soundMode : 'off'}
              onChange={chooseSound}
              onTest={sound.preview}
            />
          )
        }
        onStart={begin}
      />
    );
  };

  return <main className="box">{screen()}</main>;
};
