import type { App } from '@modelcontextprotocol/ext-apps';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import {
  type ClockCopy,
  configText,
  openingValue,
} from '@/components/clock/copy';
import { explainWod } from '@/components/clock/explain';
import { Face } from '@/components/clock/face';
import type { SharedWod } from '@/domain/shared-wod';
import type es from '@/messages/es.json';

type ReadyScreenProps = {
  app: App;
  copy: ClockCopy;
  chat: (typeof es)['chat'];
  locale: 'es' | 'en';
  wod: SharedWod;
  link: string;
  soundChoice: ReactNode;
  onStart: () => void;
};

export const ReadyScreen = ({
  app,
  copy,
  chat,
  locale,
  wod,
  link,
  soundChoice,
  onStart,
}: ReadyScreenProps) => {
  const [copied, setCopied] = useState(false);
  // Hay chats que no dejan copiar ni abrir enlaces: entonces se muestra para copiarlo a mano.
  const [manual, setManual] = useState(false);
  const { name, text, config } = wod;

  const copyLink = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setManual(true);
    }
  };
  const openLink = async (): Promise<void> => {
    try {
      const { isError } = await app.openLink({ url: link });
      if (isError) setManual(true);
    } catch {
      setManual(true);
    }
  };

  return (
    <section className="run chat-ready" data-kind={config.kind}>
      <header className="run-top">
        <h1 className="run-name">{name || copy.kinds[config.kind]}</h1>
        <div className="run-top-actions">
          <button type="button" className="chat-link" onClick={copyLink}>
            {copied ? (
              <Check aria-hidden="true" />
            ) : (
              <Copy aria-hidden="true" />
            )}
            <span aria-live="polite">{copied ? chat.copied : chat.copy}</span>
          </button>
        </div>
      </header>

      <Face
        kind={config.kind}
        top={copy.kinds[config.kind]}
        bottom={configText(config, copy)}
        value={openingValue(config)}
        fit="00:00"
      />

      <div
        className="run-wod chat-wod"
        role="region"
        aria-label={copy.wodLabel}
        tabIndex={0}
      >
        <p>{text}</p>
        <p className="chat-explained">
          {explainWod(config, text, copy, locale)}
        </p>
      </div>

      <div className="chat-foot">
        {soundChoice}
        {manual ? (
          <label className="chat-manual">
            {chat.manual}
            <input
              readOnly
              value={link}
              onFocus={(event) => event.target.select()}
            />
          </label>
        ) : (
          <p>{chat.note}</p>
        )}
        <div className="run-controls">
          <button type="button" className="big-button" onClick={openLink}>
            <span className="chat-open">
              {chat.open}
              <ExternalLink aria-hidden="true" />
            </span>
          </button>
          <button
            type="button"
            className="big-button"
            data-main
            onClick={onStart}
          >
            {copy.start}
          </button>
        </div>
      </div>
    </section>
  );
};
