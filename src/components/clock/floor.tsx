import { buildFlecks } from './flecks';

const TILE = 260;
const FLECKS = buildFlecks(5, 70, TILE);

/** Piso de caucho del box, detrás de todo. */
export const Floor = () => (
  <svg className="floor" aria-hidden="true">
    <pattern
      id="floor-flecks"
      width={TILE}
      height={TILE}
      patternUnits="userSpaceOnUse"
    >
      <path d={FLECKS} fill="currentColor" />
    </pattern>
    <rect width="100%" height="100%" fill="url(#floor-flecks)" />
  </svg>
);
