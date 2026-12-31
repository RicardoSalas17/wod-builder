'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import type { JudgeLocale } from '../../copy';
import type { LineStatus } from './door';
import {
  type Caption,
  captionsAfter,
  NO_CAPTIONS,
  type ToolCall,
} from './events';
import { CallError, type CallTrouble, type Line, openLine } from './line';

/** Cada turno vuelve a cobrar lo que ya se dijo: una llamada sin fin sale cara. */
const LONGEST_MS = 10 * 60_000;

/** Un micrófono olvidado no se queda abierto. */
const QUIET_MS = 2 * 60_000;

export type Call = {
  /** Con qué condiciones se puede llamar, o null si aquí no hay línea. */
  offered: LineStatus | null;
  phase: 'off' | 'calling' | 'on';
  trouble: CallTrouble | null;
  caption: Caption | null;
  talking: boolean;
  level: () => number;
  muted: boolean;
  setMuted: (muted: boolean) => void;
  dial: () => void;
  hangUp: () => void;
  tell: (message: string) => void;
};

type UseCallOptions = {
  locale: JudgeLocale;
  /** Durante la serie el micrófono descansa: solo oiría la respiración y la música. */
  ears: boolean;
  speaker: boolean;
  /** Lo primero que sabe el coach cuando contesta. */
  greeting: () => string;
  /** Lo que el coach pide hacer en la pantalla, y cómo salió. */
  onTool: (call: ToolCall) => object;
};

const silence = (): number => 0;

/** La llamada con el coach. Vive mientras se cambia de pantalla. */
export const useCall = ({
  locale,
  ears,
  speaker,
  greeting,
  onTool,
}: UseCallOptions): Call => {
  const [status, setStatus] = useState<LineStatus | null>(null);
  const [dialing, setDialing] = useState<AbortController | null>(null);
  const [line, setLine] = useState<Line | null>(null);
  const [trouble, setTrouble] = useState<CallTrouble | null>(null);
  const [captions, setCaptions] = useState(NO_CAPTIONS);
  const [talking, setTalking] = useState(false);
  const [muted, setMuted] = useState(false);
  const greet = useEffectEvent(greeting);
  const obey = useEffectEvent(onTool);

  const end = (why: CallTrouble | null): void => {
    setLine(null);
    setTalking(false);
    setTrouble(why);
  };

  const dial = async (): Promise<void> => {
    const controller = new AbortController();
    setDialing(controller);
    setTrouble(null);
    setCaptions(NO_CAPTIONS);
    setMuted(false);
    try {
      const answered = await openLine(locale, controller.signal);
      if (controller.signal.aborted) answered.hangUp();
      else setLine(answered);
    } catch (error) {
      if (!controller.signal.aborted) {
        setTrouble(error instanceof CallError ? error.trouble : 'failed');
      }
    } finally {
      setDialing(null);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/judge/voice', controller)
      .then((response) => response.json())
      .then(setStatus)
      // Sin internet no hay llamada, y todo lo demás sigue funcionando.
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => () => dialing?.abort(), [dialing]);

  useEffect(() => {
    if (!line) return;
    const stop = line.listen((event) => {
      if (event.kind === 'over') end('dropped');
      if (event.kind === 'talking') setTalking(event.talking);
      if (event.kind === 'tool') line.answer(event.call, obey(event.call));
      setCaptions((before) => captionsAfter(before, event));
    });
    line.tell(greet());
    const limit = setTimeout(() => end('long'), LONGEST_MS);
    return () => {
      clearTimeout(limit);
      stop();
      line.hangUp();
    };
  }, [line]);

  useEffect(() => line?.setMicrophone(ears && !muted), [line, ears, muted]);
  useEffect(() => line?.setSpeaker(speaker), [line, speaker]);

  useEffect(() => {
    if (!line || !ears) return;
    const quiet = setTimeout(() => end('quiet'), QUIET_MS);
    return () => clearTimeout(quiet);
  }, [line, ears, captions]);

  return {
    offered: status?.open && trouble !== 'closed' ? status : null,
    phase: line ? 'on' : dialing ? 'calling' : 'off',
    trouble,
    caption: captions.last,
    talking,
    level: line?.level ?? silence,
    muted,
    setMuted,
    dial: () => void dial(),
    hangUp: () => {
      dialing?.abort();
      end(null);
    },
    tell: (message) => line?.tell(message),
  };
};
