import type { RefObject } from 'react';

import type { ClockKind } from '@/domain/clock';

import { Digits } from './digits';
import { Plate } from './plate';

type FaceProps = {
  kind: ClockKind;
  /** El disco mismo dice la ronda (arriba) y el estado (abajo). */
  top: string;
  bottom: string;
  value: string;
  /** Texto más largo que mostrará: fija el tamaño para que no salte a media cuenta. */
  fit: string;
  beat?: boolean;
  faceRef?: RefObject<HTMLDivElement | null>;
};

/** El disco con el tiempo encima. Los números cruzan la banda para verse de lejos. */
export const Face = ({
  kind,
  top,
  bottom,
  value,
  fit,
  beat = false,
  faceRef,
}: FaceProps) => (
  <div className="face" ref={faceRef} data-kind={kind}>
    <Plate kind={kind} top={top} bottom={bottom} />
    <div className="face-reading">
      <div className={beat ? 'beat' : undefined} key={beat ? value : 'steady'}>
        <Digits value={value} fit={fit} />
      </div>
    </div>
  </div>
);
