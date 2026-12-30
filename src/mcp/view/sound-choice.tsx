import type { SoundMode } from '@/lib/clock-sound';
import type es from '@/messages/es.json';

type Choice = SoundMode | 'off';

/** Solo el iPhone y el iPad obligan a elegir entre el silencio y la música. */
export const needsSoundChoice = (): boolean =>
  'audioSession' in navigator && matchMedia('(pointer: coarse)').matches;

type SoundChoiceProps = {
  chat: (typeof es)['chat'];
  value: Choice;
  onChange: (next: Choice) => void;
  onTest: () => void;
};

export const SoundChoice = ({
  chat,
  value,
  onChange,
  onTest,
}: SoundChoiceProps) => {
  const help = {
    mix: chat.soundMixHelp,
    loud: chat.soundLoudHelp,
    off: chat.soundOffHelp,
  };

  return (
    <>
      <div className="chat-sound">
        <label>
          {chat.sound}
          <select
            value={value}
            aria-describedby="sound-help"
            onChange={(event) => onChange(event.target.value as Choice)}
          >
            <option value="mix">{chat.soundMix}</option>
            <option value="loud">{chat.soundLoud}</option>
            <option value="off">{chat.soundOff}</option>
          </select>
        </label>
        <button type="button" disabled={value === 'off'} onClick={onTest}>
          {chat.soundTest}
        </button>
      </div>
      <p id="sound-help" aria-live="polite">
        {help[value]}
      </p>
    </>
  );
};
