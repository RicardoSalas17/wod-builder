import type { Fault } from '../rules/judge';
import type { MovementId } from '../rules/movement';
import {
  flatDistance,
  nearSide,
  type Point,
  type Pose,
  type Side,
  SIDES,
  turnOf,
} from '../rules/pose';

/*
  El cuerpo dibujado con tiza, y encima lo único que el juez toma en cuenta: así se
  entiende por qué decidió lo que decidió.
*/

export const CHALK = '#f1f1ef';
export const FLOOR = '#0b0b0c';
export const RED = '#ff4a40';

/** `open`: todavía no cumple. `met`: ya cumplió. Una falta marca dónde estuvo. */
export type Verdict = 'open' | 'met' | Fault;

export type Brush = CanvasRenderingContext2D;

const EARS = [7, 8] as const;
const TOES: Record<Side, number> = { left: 31, right: 32 };

/** Con menos que esto, el modelo está inventando dónde queda el punto. */
const LEAST_VISIBILITY = 0.4;

/** De perfil, el lado que queda atrás se dibuja más tenue. */
const SIDE_ON = 35;

/** Pixeles por metro: los trazos miden lo mismo cerca o lejos de la cámara. */
export const scaleOf = ({ image, world }: Pose): number => {
  const torsos = (points: readonly Point[]): number =>
    [SIDES.left, SIDES.right].reduce(
      (sum, { shoulder, hip }) =>
        sum + flatDistance(points[shoulder], points[hip]),
      0,
    );
  return torsos(image) / torsos(world);
};

const middle = (a: Point, b: Point): { x: number; y: number } => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

const line = (brush: Brush, points: readonly Point[]): void => {
  brush.beginPath();
  let drawing = false;
  for (const { x, y, visibility } of points) {
    if (visibility < LEAST_VISIBILITY) drawing = false;
    else if (drawing) brush.lineTo(x, y);
    else {
      brush.moveTo(x, y);
      drawing = true;
    }
  }
  brush.stroke();
};

/** Sobre un video claro la tiza se pierde: `outline` le pone una sombra detrás. */
export const drawBody = (
  brush: Brush,
  pose: Pose,
  color: string,
  outline?: string,
): void => {
  const { image } = pose;
  const meter = scaleOf(pose);
  const near = nearSide(pose);
  const sideOn = turnOf(pose) > SIDE_ON;
  const head = middle(image[EARS[0]], image[EARS[1]]);

  const strokes = (side: Side): void => {
    const { shoulder, elbow, wrist, hip, knee, ankle } = SIDES[side];
    line(brush, [image[wrist], image[elbow], image[shoulder]]);
    line(
      brush,
      [shoulder, hip, knee, ankle, TOES[side]].map((joint) => image[joint]),
    );
  };
  const body = (): void => {
    const alpha = brush.globalAlpha;
    if (sideOn) brush.globalAlpha = alpha * 0.45;
    strokes(near === 'left' ? 'right' : 'left');
    line(brush, [image[SIDES.left.shoulder], image[SIDES.right.shoulder]]);
    line(brush, [image[SIDES.left.hip], image[SIDES.right.hip]]);
    brush.globalAlpha = alpha;
    strokes(near);
    brush.beginPath();
    brush.arc(head.x, head.y, 0.11 * meter, 0, Math.PI * 2);
    brush.stroke();
  };

  brush.save();
  brush.lineCap = 'round';
  brush.lineJoin = 'round';
  if (outline) {
    brush.strokeStyle = outline;
    brush.lineWidth = 0.075 * meter;
    body();
  }
  brush.strokeStyle = color;
  brush.lineWidth = 0.045 * meter;
  body();
  brush.restore();
};

/** Marca el estándar: la línea de la rodilla en la sentadilla, los codos en el press. */
export const drawStandard = (
  brush: Brush,
  pose: Pose,
  movement: MovementId,
  verdict: Verdict,
  color: string,
  wrong: string = RED,
): void => {
  const { image } = pose;
  const meter = scaleOf(pose);
  const failed = verdict === 'short' || verdict === 'unfinished';
  const ink = failed ? wrong : color;

  const joint = ({ x, y }: Point): void => {
    brush.beginPath();
    brush.arc(x, y, 0.04 * meter, 0, Math.PI * 2);
    brush.fillStyle = verdict === 'open' ? FLOOR : ink;
    brush.fill();
    brush.strokeStyle = ink;
    brush.lineWidth = 0.025 * meter;
    brush.stroke();
  };
  const level = (y: number, from: number, to: number): void => {
    brush.beginPath();
    brush.setLineDash(verdict === 'met' ? [] : [0.06 * meter, 0.05 * meter]);
    brush.moveTo(from - 0.35 * meter, y);
    brush.lineTo(to + 0.35 * meter, y);
    brush.strokeStyle = color;
    brush.lineWidth = 0.02 * meter;
    brush.stroke();
    brush.setLineDash([]);
  };

  brush.save();
  if (movement === 'squat') {
    const { hip, knee } = SIDES[nearSide(pose)];
    const [from, to] = [image[hip].x, image[knee].x].sort((a, b) => a - b);
    level(image[knee].y, from, to);
    if (verdict === 'short') {
      // Lo que faltó por bajar.
      brush.beginPath();
      brush.moveTo(image[hip].x, image[hip].y);
      brush.lineTo(image[hip].x, image[knee].y);
      brush.strokeStyle = wrong;
      brush.lineWidth = 0.03 * meter;
      brush.stroke();
    }
    joint(image[hip]);
    if (verdict === 'unfinished') joint(image[knee]);
  } else {
    const arms = [SIDES.left, SIDES.right];
    arms.forEach(({ elbow, wrist }) =>
      joint(image[verdict === 'unfinished' ? wrist : elbow]),
    );
  }
  brush.restore();
};

/** El cuadro que se juzgó, oscurecido para que resalte el cuerpo. */
export const drawPerson = (
  brush: Brush,
  frame: CanvasImageSource,
  pose: Pose,
): void => {
  brush.drawImage(frame, 0, 0);
  brush.fillStyle = 'rgb(11 11 12 / 0.3)';
  brush.fillRect(0, 0, pose.width, pose.height);
  drawBody(brush, pose, CHALK, 'rgb(11 11 12 / 0.4)');
};

/** Lo que vio el juez en un cuadro y lo que tomó en cuenta. */
export const drawScene = (
  brush: Brush,
  frame: ImageBitmap,
  pose: Pose | null,
  movement: MovementId,
  verdict: Verdict,
): void => {
  if (!pose) {
    brush.drawImage(frame, 0, 0);
    return;
  }
  drawPerson(brush, frame, pose);
  drawStandard(brush, pose, movement, verdict, CHALK);
};
