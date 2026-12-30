'use client';

import { type RefObject, useEffect, useState } from 'react';

import {
  type ClockReading,
  formatClock,
  listCues,
  readClock,
} from '@/domain/clock';
import { elapsedOf, type WorkoutRun } from '@/domain/workout-run';
import type { ClockSound } from '@/lib/clock-sound';

const isSame = (a: ClockReading, b: ClockReading): boolean =>
  a.phase === b.phase && a.seconds === b.seconds && a.round === b.round;

/**
 * Lee el reloj contra la hora real. React solo se entera cuando cambia lo que se
 * lee (una vez por segundo); la banda del disco se mueve directo en CSS.
 */
export const useRunningClock = (
  run: WorkoutRun,
  faceRef: RefObject<HTMLElement | null>,
  onDone: () => void,
): ClockReading => {
  const [reading, setReading] = useState<ClockReading>(() =>
    readClock(run.config, elapsedOf(run, run.resumedAt ?? 0)),
  );

  useEffect(() => {
    let frame = 0;
    const running = run.resumedAt !== null;

    const tick = (): void => {
      const next = readClock(run.config, elapsedOf(run, Date.now()));
      faceRef.current?.style.setProperty('--fill', next.fill.toFixed(4));
      setReading((previous) => (isSame(previous, next) ? previous : next));
      if (next.phase === 'done' && !run.markId) onDone();
    };
    const loop = (): void => {
      tick();
      if (running) frame = requestAnimationFrame(loop);
    };

    frame = requestAnimationFrame(loop);
    // Con la pestaña oculta no hay cuadros: este pulso mantiene el título y el final.
    const pulse = running ? setInterval(tick, 1000) : undefined;

    return () => {
      cancelAnimationFrame(frame);
      clearInterval(pulse);
    };
  }, [run, faceRef, onDone]);

  return reading;
};

/** Si en este tiempo el audio no arranca, es que el navegador espera un toque. */
const UNLOCK_WAIT_MS = 600;

/**
 * Deja programados los avisos y los rehace al volver, por si el sistema pausó el audio.
 * Regresa `true` mientras falte un toque para que suenen.
 */
export const useClockCues = (run: WorkoutRun, sound: ClockSound): boolean => {
  const { config, accMs, resumedAt, markId } = run;
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    if (resumedAt === null || markId) return;

    const cues = listCues(config);
    let active = true;
    let planned = false;
    let patience: ReturnType<typeof setTimeout> | undefined;

    // Se programa hasta que el audio de verdad corre. Tras recargar la página el
    // navegador lo tiene bloqueado, y programar antes sonaría tarde.
    const plan = async (): Promise<void> => {
      if (document.visibilityState !== 'visible') return;
      planned = false;
      clearTimeout(patience);
      patience = setTimeout(() => setWaiting(true), UNLOCK_WAIT_MS);
      try {
        await sound.unlock();
      } catch {
        return;
      }
      if (!active) return;
      clearTimeout(patience);
      planned = true;
      setWaiting(false);
      sound.schedule(cues, accMs + Date.now() - resumedAt);
    };
    const retry = (): void => {
      if (!planned) void plan();
    };
    // Si otra app corta el audio, el tiempo del audio se detiene: lo programado
    // sonaría tarde. No se retoma solo, para no pausar la música que se acaba de
    // poner; lo hace el siguiente toque o el propio teléfono.
    const follow = (running: boolean): void => {
      if (document.visibilityState !== 'visible' || running === planned) return;
      if (running) {
        void plan();
        return;
      }
      planned = false;
      setWaiting(true);
    };

    void plan();
    const unwatch = sound.watch(follow);
    document.addEventListener('visibilitychange', plan);
    // En pantallas táctiles pointerdown no cuenta como permiso para sonar; click sí.
    document.addEventListener('click', retry);
    document.addEventListener('keydown', retry);
    return () => {
      active = false;
      clearTimeout(patience);
      unwatch();
      document.removeEventListener('visibilitychange', plan);
      document.removeEventListener('click', retry);
      document.removeEventListener('keydown', retry);
      // Pausar, terminar o salir: los avisos que faltaban ya no van.
      sound.cancel();
    };
  }, [config, accMs, resumedAt, markId, sound]);

  return waiting && resumedAt !== null;
};

/** Pantalla encendida mientras corre el WOD. Si el navegador no puede, no pasa nada. */
export const useWakeLock = (active: boolean): void => {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;

    let lock: WakeLockSentinel | null = null;
    let cancelled = false;

    const request = async (): Promise<void> => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (cancelled) await next.release();
        else lock = next;
      } catch {
        // Batería baja o permiso negado: el reloj sigue marcando bien.
      }
    };

    void request();
    // El sistema suelta el bloqueo al cambiar de app; hay que pedirlo de nuevo.
    document.addEventListener('visibilitychange', request);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, [active]);
};

/** El tiempo en la pestaña, para verlo aunque estés en otra ventana. */
export const useClockTitle = (reading: ClockReading, label: string): void => {
  useEffect(() => {
    const original = document.title;
    return () => {
      document.title = original;
    };
  }, []);

  useEffect(() => {
    document.title = `${formatClock(reading.seconds)} · ${label}`;
  }, [reading.seconds, label]);
};
