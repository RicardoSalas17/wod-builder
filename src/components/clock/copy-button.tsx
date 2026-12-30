'use client';

import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';

type CopyButtonProps = {
  text: string;
  labels: { copy: string; copied: string; failed: string };
};

type Outcome = 'idle' | 'copied' | 'failed';

const RESET_MS = 2500;

export const CopyButton = ({ text, labels }: CopyButtonProps) => {
  const [outcome, setOutcome] = useState<Outcome>('idle');

  useEffect(() => {
    if (outcome === 'idle') return;
    const timer = setTimeout(() => setOutcome('idle'), RESET_MS);
    return () => clearTimeout(timer);
  }, [outcome]);

  const copyText = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      setOutcome('copied');
    } catch {
      // Hay navegadores que no dan permiso: el texto está al lado para copiarlo a mano.
      setOutcome('failed');
    }
  };

  const label = { idle: labels.copy, ...labels }[outcome];

  return (
    <button type="button" className="copy-button" onClick={copyText}>
      {outcome === 'copied' ? (
        <Check aria-hidden="true" />
      ) : (
        <Copy aria-hidden="true" />
      )}
      <span aria-live="polite">{label}</span>
    </button>
  );
};
