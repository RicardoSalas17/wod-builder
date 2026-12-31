/*
  Un cuerpo reducido a puntos. Las reglas del juez solo ven esto: nunca el video,
  ni saben qué modelo encontró los puntos.
*/
export type Point = { x: number; y: number; z: number; visibility: number };

export type Pose = {
  /** Sobre la imagen, en pixeles. `y` crece hacia abajo. */
  image: readonly Point[];
  /** En metros, con origen en la cadera. La escala es estimada: sirve para ángulos. */
  world: readonly Point[];
  width: number;
  height: number;
};

export const NOSE = 0;

/** Posición de cada articulación en la lista de 33 puntos que entrega el modelo. */
export const SIDES = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 },
} as const;

export type Side = keyof typeof SIDES;

type Vector = readonly [number, number, number];

const between = (from: Point, to: Point): Vector => [
  to.x - from.x,
  to.y - from.y,
  to.z - from.z,
];

const DEGREES = 180 / Math.PI;

const angle = (a: Vector, b: Vector): number => {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const size = Math.hypot(...a) * Math.hypot(...b);
  // El redondeo puede dejar 1.0000001, y su arcocoseno no existe.
  return size === 0
    ? 0
    : Math.acos(Math.min(1, Math.max(-1, dot / size))) * DEGREES;
};

/** Cuánto está doblada una articulación: 0 es recta. */
export const bend = (above: Point, joint: Point, below: Point): number =>
  180 - angle(between(joint, above), between(joint, below));

const flat = (point: Point): Point => ({ ...point, z: 0 });

/** Lo mismo, medido sobre la imagen y no en el espacio. */
export const flatBend = (above: Point, joint: Point, below: Point): number =>
  bend(flat(above), flat(joint), flat(below));

export const flatDistance = (a: Point, b: Point): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

/** Inclinación del torso sobre la imagen: 0 es vertical. */
export const leanOf = (shoulder: Point, hip: Point): number =>
  Math.atan2(Math.abs(shoulder.x - hip.x), hip.y - shoulder.y) * DEGREES;

/** El lado que da a la cámara: el otro queda tapado y el modelo lo adivina. */
export const nearSide = ({ world }: Pose): Side => {
  const depth = (side: Side): number =>
    world[SIDES[side].shoulder].z + world[SIDES[side].hip].z;
  return depth('left') <= depth('right') ? 'left' : 'right';
};

/** Qué tan de lado está la persona: 0 de frente (o de espaldas), 90 de perfil. */
export const turnOf = ({ world }: Pose): number => {
  const { left, right } = SIDES;
  const shoulders = between(world[left.shoulder], world[right.shoulder]);
  const hips = between(world[left.hip], world[right.hip]);
  return (
    Math.atan2(
      Math.abs(shoulders[2]) + Math.abs(hips[2]),
      Math.abs(shoulders[0]) + Math.abs(hips[0]),
    ) * DEGREES
  );
};

const LEAST_VISIBILITY = 0.5;

/** ¿Se ven estos puntos y caben en la imagen? */
export const canSee = (pose: Pose, joints: readonly number[]): boolean =>
  joints.every((joint) => {
    const { x, y, visibility } = pose.image[joint];
    return (
      visibility >= LEAST_VISIBILITY &&
      x >= 0 &&
      x <= pose.width &&
      y >= 0 &&
      y <= pose.height
    );
  });
