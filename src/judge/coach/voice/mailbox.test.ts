import { describe, expect, it } from 'vitest';

import { createMailbox } from './mailbox';

const open = () => {
  const sent: string[] = [];
  return { sent, box: createMailbox((message) => sent.push(message)) };
};

describe('el buzón del coach', () => {
  it('manda el primero sin esperar', () => {
    const { sent, box } = open();
    box.put('uno');
    expect(sent).toEqual(['uno']);
  });

  it('mientras habla guarda solo lo más nuevo', () => {
    const { sent, box } = open();
    box.put('uno');
    box.put('dos');
    box.put('tres');
    expect(sent).toEqual(['uno']);
    box.setBusy(false);
    expect(sent).toEqual(['uno', 'tres']);
  });

  it('no repite lo que ya mandó', () => {
    const { sent, box } = open();
    box.put('uno');
    box.setBusy(false);
    box.setBusy(false);
    expect(sent).toEqual(['uno']);
  });

  it('no interrumpe a la persona cuando está hablando', () => {
    const { sent, box } = open();
    box.setBusy(true);
    box.put('uno');
    expect(sent).toEqual([]);
    box.setBusy(false);
    expect(sent).toEqual(['uno']);
  });
});
