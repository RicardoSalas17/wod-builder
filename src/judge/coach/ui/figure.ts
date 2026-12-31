import type { MovementId } from '../../rules/movement';
import {
  flatDistance,
  nearSide,
  type Point,
  type Pose,
  SIDES,
} from '../../rules/pose';
import { type Brush, CHALK, drawStandard, scaleOf } from '../../ui/figure';
import type { PointId } from '../technique';

/** El amarillo de la cinta con que se marca el piso del box: aquí se fija la vista. */
export const TAPE = '#ffc83d';

const line = (
  brush: Brush,
  from: Pick<Point, 'x' | 'y'>,
  to: Pick<Point, 'x' | 'y'>,
): void => {
  brush.beginPath();
  brush.moveTo(from.x, from.y);
  brush.lineTo(to.x, to.y);
  brush.stroke();
};

/**
 * El torso contra donde debería estar: la vertical, o el torso de `before` cuando lo que
 * importa es cuánto se cayó desde entonces.
 */
const drawTrunk = (
  brush: Brush,
  { image, ...pose }: Pose,
  color: string,
  before?: Pose,
): void => {
  const { shoulder, hip } = SIDES[nearSide({ image, ...pose })];
  const meter = scaleOf({ image, ...pose });
  const [from, to] = [image[hip], image[shoulder]];
  const length = flatDistance(from, to);
  const angleOf = (a: Point, b: Point): number =>
    Math.atan2(b.y - a.y, b.x - a.x);
  const start = before
    ? angleOf(before.image[hip], before.image[shoulder])
    : -Math.PI / 2;
  const end = angleOf(from, to);

  brush.strokeStyle = CHALK;
  brush.lineWidth = 0.02 * meter;
  brush.setLineDash([0.06 * meter, 0.05 * meter]);
  line(brush, from, {
    x: from.x + Math.cos(start) * length * 1.15,
    y: from.y + Math.sin(start) * length * 1.15,
  });
  brush.setLineDash([]);

  brush.strokeStyle = color;
  brush.lineWidth = 0.03 * meter;
  brush.beginPath();
  brush.arc(from.x, from.y, length * 0.62, start, end, end < start);
  brush.stroke();
  brush.lineWidth = 0.06 * meter;
  line(brush, from, to);
};

/** Una mano contra la altura de la otra. */
const drawHands = (brush: Brush, pose: Pose, color: string): void => {
  const { image } = pose;
  const meter = scaleOf(pose);
  const [low, high] = [image[SIDES.left.wrist], image[SIDES.right.wrist]].sort(
    (a, b) => b.y - a.y,
  );
  brush.strokeStyle = CHALK;
  brush.lineWidth = 0.02 * meter;
  brush.setLineDash([0.06 * meter, 0.05 * meter]);
  line(brush, high, { x: low.x, y: high.y });
  brush.setLineDash([]);
  brush.strokeStyle = color;
  brush.lineWidth = 0.03 * meter;
  line(brush, low, { x: low.x, y: high.y });
  for (const { x, y } of [low, high]) {
    brush.beginPath();
    brush.arc(x, y, 0.04 * meter, 0, Math.PI * 2);
    brush.fillStyle = color;
    brush.fill();
  }
};

/** Marca sobre el cuerpo lo que se está revisando, y en amarillo si hay que corregirlo. */
export const drawPoint = (
  brush: Brush,
  pose: Pose,
  point: PointId,
  ok: boolean,
  before?: Pose,
): void => {
  const color = ok ? CHALK : TAPE;
  const standard = (movement: MovementId, fault: 'short' | 'unfinished') =>
    drawStandard(brush, pose, movement, ok ? 'met' : fault, CHALK, TAPE);

  brush.save();
  brush.lineCap = 'round';
  switch (point) {
    case 'chest':
      drawTrunk(brush, pose, color);
      break;
    case 'together':
      drawTrunk(brush, pose, color, before);
      break;
    case 'even':
      drawHands(brush, pose, color);
      break;
    case 'depth':
      standard('squat', 'short');
      break;
    case 'finish':
      standard('squat', 'unfinished');
      break;
    case 'lockout':
      standard('press', 'short');
      break;
    case 'rack':
      standard('press', 'unfinished');
      break;
    // La velocidad no se ve en una foto.
    case 'descent':
    case 'lowering':
      break;
  }
  brush.restore();
};
