'use client';

import { RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';

import type { Mark } from '@/domain/workout-run';
import { useClockStore } from '@/stores/use-clock-store';

import { type ClockCopy, configText, fill, markResult } from './copy';

type MarksListProps = {
  copy: ClockCopy;
  locale: 'es' | 'en';
  onRepeat: (mark: Mark) => void;
};

const FIRST = 6;

export const MarksList = ({ copy, locale, onRepeat }: MarksListProps) => {
  const ready = useClockStore((state) => state.ready);
  const marks = useClockStore((state) => state.marks);
  const removeMark = useClockStore((state) => state.removeMark);
  const [showAll, setShowAll] = useState(false);

  const dates = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
  });
  const visible = showAll ? marks : marks.slice(0, FIRST);

  return (
    <section className="marks" aria-labelledby="marks-title">
      <div className="marks-head">
        <h2 id="marks-title">{copy.marksTitle}</h2>
        <p>{copy.marksNote}</p>
      </div>

      {ready && marks.length === 0 ? (
        <p className="marks-empty">{copy.marksEmpty}</p>
      ) : (
        <ul>
          {visible.map((mark) => {
            const name = mark.name || copy.untitled;
            const date = dates.format(mark.finishedAt);
            return (
              <li key={mark.id} className="mark" data-kind={mark.config.kind}>
                <span className="mini-plate" aria-hidden="true" />
                <div className="mark-what">
                  <p className="mark-name">{name}</p>
                  <p className="mark-meta">
                    {date} · {copy.kinds[mark.config.kind]} ·{' '}
                    {configText(mark.config, copy)}
                  </p>
                </div>
                <p className="mark-result">
                  {markResult(mark)}
                  {mark.capped ? <small>{copy.fields.cap}</small> : null}
                </p>
                <div className="mark-actions">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={fill(copy.marksRepeat, { name })}
                    onClick={() => onRepeat(mark)}
                  >
                    <RotateCcw aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={fill(copy.marksRemove, { name, date })}
                    onClick={() => removeMark(mark.id)}
                  >
                    <Trash2 aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {marks.length > FIRST && !showAll ? (
        <button
          type="button"
          className="text-button"
          onClick={() => setShowAll(true)}
        >
          {fill(copy.marksShowAll, { n: marks.length })}
        </button>
      ) : null}
    </section>
  );
};
