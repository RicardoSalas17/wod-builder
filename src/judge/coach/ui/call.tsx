'use client';

import { Mic, MicOff, Phone, PhoneOff } from 'lucide-react';
import { useEffect, useRef } from 'react';

import shared from '../../ui/judge.module.css';
import type { CoachCopy } from '../copy';
import type { Call } from '../voice/use-call';
import styles from './call.module.css';

type CallProps = { copy: CoachCopy['call']; call: Call };

/** La invitación a llamar. Dice a quién y qué le llega antes de prender el micrófono. */
export const CallInvite = ({ copy, call }: CallProps) => {
  const { offered, phase, trouble, dial } = call;
  const dialRef = useRef<HTMLButtonElement>(null);
  const before = useRef(phase);

  // Al colgar, el botón que tenía el foco desaparece: el foco regresa a donde empezó.
  useEffect(() => {
    const ended = before.current !== 'off' && phase === 'off';
    before.current = phase;
    if (ended && document.activeElement === document.body) {
      dialRef.current?.focus({ preventScroll: true });
    }
  }, [phase]);

  if (!offered || phase !== 'off') return null;

  return (
    <div className={styles.invite}>
      {trouble && trouble !== 'closed' ? (
        <p className={shared.trouble} role="alert">
          {copy.troubles[trouble]}
        </p>
      ) : null}
      <button
        ref={dialRef}
        type="button"
        className={styles.dial}
        onClick={dial}
      >
        <Phone aria-hidden="true" />
        <span>
          <strong>{copy.dial}</strong>
          {copy.about}
        </span>
      </button>
      <p className={shared.note}>
        {copy.notice[offered.paid ? 'paid' : 'free']}
      </p>
    </div>
  );
};

/** El coach en la línea: una luz que se llena con su voz. */
const Lamp = ({ call }: Pick<CallProps, 'call'>) => {
  const { phase, talking, level } = call;
  const lampRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const lamp = lampRef.current;
    if (!talking || !lamp) return;
    let frame = 0;
    const follow = (): void => {
      lamp.style.setProperty('--level', String(level()));
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [talking, level]);

  return (
    <span
      ref={lampRef}
      className={styles.lamp}
      data-phase={talking ? 'talking' : phase}
      aria-hidden="true"
    />
  );
};

/** La llamada en curso. Se queda arriba al cambiar de pantalla. */
export const CallBar = ({ copy, call }: CallProps) => {
  const { phase, caption, muted, setMuted, hangUp } = call;
  const hangUpRef = useRef<HTMLButtonElement>(null);

  // El botón de llamar se fue al tocarlo: quien usa teclado sigue aquí.
  useEffect(() => {
    if (phase === 'calling') hangUpRef.current?.focus({ preventScroll: true });
  }, [phase]);

  if (phase === 'off') return null;
  const state = phase === 'calling' ? copy.calling : copy.listening;
  const micLabel = muted ? copy.unmute : copy.mute;

  return (
    <section className={styles.call} aria-label={copy.label}>
      <Lamp call={call} />
      {/* El coach ya se oye: leer también sus palabras en voz alta las encimaría. */}
      <p className="sr-only" role="status">
        {muted ? copy.muted : state}
      </p>
      {caption && !muted ? (
        <p className={styles.caption} data-who={caption.who}>
          <span>{caption.words}</span>
        </p>
      ) : (
        <p className={styles.caption} aria-hidden="true">
          <span>{muted ? copy.muted : state}</span>
        </p>
      )}
      {phase === 'on' ? (
        <button
          type="button"
          className={shared.icon}
          aria-pressed={muted}
          aria-label={micLabel}
          title={micLabel}
          onClick={() => setMuted(!muted)}
        >
          {muted ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}
        </button>
      ) : null}
      <button
        ref={hangUpRef}
        type="button"
        className={shared.icon}
        aria-label={copy.hangUp}
        title={copy.hangUp}
        onClick={hangUp}
      >
        <PhoneOff aria-hidden="true" />
      </button>
    </section>
  );
};
