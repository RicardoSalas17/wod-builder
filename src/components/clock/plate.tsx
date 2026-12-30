import type { ClockKind } from '@/domain/clock';
import { cn } from '@/lib/utils';

import { buildFlecks } from './flecks';

const FLECKS: Record<ClockKind, string> = {
  forTime: buildFlecks(11, 260, 400),
  amrap: buildFlecks(29, 260, 400),
  emom: buildFlecks(47, 260, 400),
  tabata: buildFlecks(83, 260, 400),
};

type PlateProps = {
  kind: ClockKind;
  /** Letras moldeadas en el caucho, como la marca y el peso de un disco real. */
  top: string;
  bottom: string;
  /** El hueco de la barra; se oculta cuando encima va el tiempo. */
  hub?: boolean;
  className?: string;
};

/** Un disco bumper visto de frente. La banda de color es el avance del reloj. */
export const Plate = ({
  kind,
  top,
  bottom,
  hub = false,
  className,
}: PlateProps) => {
  const id = `plate-${kind}-${hub ? 'rack' : 'face'}`;

  return (
    <div className={cn('plate', className)} data-kind={kind} aria-hidden="true">
      <svg viewBox="0 0 400 400" className="plate-body">
        <defs>
          <radialGradient id={`${id}-rubber`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1f2022" />
            <stop offset="78%" stopColor="#18191a" />
            <stop offset="100%" stopColor="#101112" />
          </radialGradient>
          <clipPath id={`${id}-clip`}>
            <circle cx="200" cy="200" r="160" />
          </clipPath>
          <path id={`${id}-top`} d="M66 200a134 134 0 0 1 268 0" />
          <path id={`${id}-bottom`} d="M53 200a147 147 0 0 0 294 0" />
        </defs>

        <circle cx="200" cy="200" r="198" fill="#0f1011" />
        <circle cx="200" cy="200" r="197" className="plate-edge" />
        <circle cx="200" cy="200" r="178" className="plate-track" />
        <circle
          cx="200"
          cy="200"
          r="178"
          pathLength="1"
          transform="rotate(-90 200 200)"
          className="plate-band"
        />
        <circle cx="200" cy="200" r="163" fill={`url(#${id}-rubber)`} />
        <path
          d={FLECKS[kind]}
          clipPath={`url(#${id}-clip)`}
          className="plate-flecks"
        />
        <circle cx="200" cy="200" r="162" className="plate-groove" />
        <circle cx="200" cy="200" r="118" className="plate-groove" />

        <text className="plate-letters">
          <textPath href={`#${id}-top`} startOffset="50%" textAnchor="middle">
            {top.toUpperCase()}
          </textPath>
        </text>
        <text className="plate-letters">
          <textPath
            href={`#${id}-bottom`}
            startOffset="50%"
            textAnchor="middle"
          >
            {bottom.toUpperCase()}
          </textPath>
        </text>

        {hub ? (
          <>
            <circle cx="200" cy="200" r="46" className="plate-steel" />
            <circle cx="200" cy="200" r="27" fill="#0b0b0c" />
          </>
        ) : null}
      </svg>
    </div>
  );
};
