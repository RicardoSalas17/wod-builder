import type { Judging } from '../rules/judge';
import { MOVEMENTS, type MovementId } from '../rules/movements';
import type { Point, Pose } from '../rules/pose';
import type { Role } from '../rules/role';
import { loadTakes, type Moment, type Take } from './demo-takes';
import { CHALK, drawBody, drawStandard, FLOOR, scaleOf } from './figure';

export type DemoPlayer = {
  setPlaying: (playing: boolean) => void;
  close: () => void;
};

type Box = { left: number; right: number; top: number; bottom: number };
type Lamp = { x: number; y: number; radius: number };

/** La luz se queda encendida un momento y luego se apaga sola. */
const LIT_MS = 420;
const FADE_MS = 480;
const DISSOLVE_MS = 260;
/** Pausa entre una persona y otra, y antes de volver a empezar. */
const GAP_MS = 500;
const LAST_GAP_MS = 1700;

/** Todo lo que ocupa la persona durante la toma, para que quepa sin moverse. */
const boundsOf = ({ moments }: Take): Box => {
  const box = {
    left: Infinity,
    right: -Infinity,
    top: Infinity,
    bottom: -Infinity,
  };
  // Unas piernas que casi no se ven no deben hacer chica a la persona sentada.
  const visible = moments[0].pose.image.map(
    (_, joint) =>
      moments.reduce((sum, { pose }) => sum + pose.image[joint].visibility, 0) >
      moments.length * 0.6,
  );
  for (const { pose } of moments) {
    // Cabe la cabeza completa, no solo sus puntos.
    const head = 0.12 * scaleOf(pose);
    pose.image.forEach(({ x, y }, joint) => {
      if (!visible[joint]) return;
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x);
      box.top = Math.min(box.top, joint < 11 ? y - head : y);
      box.bottom = Math.max(box.bottom, y);
    });
  }
  return box;
};

const mix = (from: number, to: number, share: number): number =>
  from + (to - from) * share;

/** Las grabaciones van a 15 cuadros por segundo; lo de en medio se calcula. */
const between = (from: Moment, to: Moment, playMs: number): Pose => {
  const length = to.playMs - from.playMs;
  const share = length > 0 ? (playMs - from.playMs) / length : 1;
  const points = (a: readonly Point[], b: readonly Point[]): Point[] =>
    b.map((point, joint) => ({
      x: mix(a[joint].x, point.x, share),
      y: mix(a[joint].y, point.y, share),
      z: mix(a[joint].z, point.z, share),
      visibility: point.visibility,
    }));
  return {
    ...to.pose,
    image: points(from.pose.image, to.pose.image),
    world: points(from.pose.world, to.pose.world),
  };
};

const drawLamp = (
  brush: CanvasRenderingContext2D,
  { x, y, radius }: Lamp,
  /** Hasta dónde puede llegar el resplandor sin cortarse en la orilla. */
  reach: number,
  light: number,
  color: string,
): void => {
  const disc = (size: number): void => {
    brush.beginPath();
    brush.arc(x, y, size, 0, Math.PI * 2);
  };
  if (light > 0) {
    const halo = brush.createRadialGradient(x, y, radius * 0.9, x, y, reach);
    halo.addColorStop(0, `rgb(${color} / ${0.45 * light})`);
    halo.addColorStop(0.55, `rgb(${color} / ${0.12 * light})`);
    halo.addColorStop(1, `rgb(${color} / 0)`);
    brush.fillStyle = halo;
    disc(reach);
    brush.fill();
  }

  const rubber = brush.createRadialGradient(
    x,
    y - radius * 0.5,
    radius * 0.1,
    x,
    y,
    radius,
  );
  rubber.addColorStop(0, '#26282b');
  rubber.addColorStop(1, '#141517');
  brush.fillStyle = rubber;
  disc(radius);
  brush.fill();

  brush.save();
  brush.globalAlpha *= light;
  brush.fillStyle = `rgb(${color})`;
  disc(radius);
  brush.fill();
  brush.restore();

  brush.strokeStyle = 'rgb(241 241 239 / 0.2)';
  brush.lineWidth = 1;
  disc(radius - 0.5);
  brush.stroke();
  brush.strokeStyle = `rgb(11 11 12 / ${0.5 - 0.36 * light})`;
  brush.lineWidth = Math.max(3, radius * 0.016);
  disc(radius * 0.93);
  brush.stroke();
};

/** Una luz del juez y con qué color se ve la persona enfrente. */
export type Light = {
  /** Rojo, verde y azul de 0 a 255, separados por espacios. */
  color: string;
  ink: string;
};

/** Contra la luz blanca, la tiza se vuelve silueta. */
const GOOD: Light = { color: '241 241 239', ink: FLOOR };

export type DemoOptions<S extends Judging> = {
  movementId: MovementId;
  role: Role<S>;
  /** La luz de una repetición que no salió bien. */
  wrong: Light;
  /** Las tomas que se ven, en el orden en que se cuentan. */
  arrange?: (takes: Take[]) => Take[];
  onState: (state: S) => void;
};

/**
 * Una persona grabada frente a la luz del juez. No es una animación: cada cuadro pasa
 * por las mismas reglas que la cámara, y ellas deciden cuándo se enciende la luz.
 */
export const createDemoPlayer = <S extends Judging>(
  canvas: HTMLCanvasElement,
  { movementId, role, wrong, arrange, onState }: DemoOptions<S>,
): DemoPlayer => {
  const movement = MOVEMENTS[movementId];
  const brush = canvas.getContext('2d');
  let takes: Take[] = [];
  let boxes: Box[] = [];

  let takeIndex = 0;
  let momentIndex = 0;
  let playMs = 0;
  let judgedMs = 0;
  let state = role.start;
  /** Milisegundos desde la última decisión. */
  let sinceCall = Infinity;

  let playing = false;
  let onScreen = true;
  let closed = false;
  let request = 0;
  let lastAt: number | null = null;

  const step = (elapsedMs: number): void => {
    const take = takes[takeIndex];
    playMs += elapsedMs;
    sinceCall += elapsedMs;

    while (
      momentIndex < take.moments.length &&
      take.moments[momentIndex].playMs <= playMs
    ) {
      const { pose, judgeMs } = take.moments[momentIndex];
      const atMs = judgedMs + judgeMs;
      const next = role.see(state, movement.look(pose), pose, atMs);
      if (role.marks(next).length > role.marks(state).length) {
        sinceCall = 0;
        onState(next);
      }
      state = next;
      momentIndex += 1;
    }

    const isLast = takeIndex === takes.length - 1;
    if (playMs < take.lengthMs + (isLast ? LAST_GAP_MS : GAP_MS)) return;
    // El hueco entre tomas hace que el juez vuelva a esperar la posición inicial.
    judgedMs += (take.moments.at(-1)?.judgeMs ?? 0) + 2000;
    takeIndex = isLast ? 0 : takeIndex + 1;
    momentIndex = 0;
    playMs = 0;
    if (isLast) {
      state = role.start;
      sinceCall = Infinity;
      onState(state);
    }
  };

  const draw = (): void => {
    if (!brush) return;
    const { clientWidth: width, clientHeight: height } = canvas;
    // Al cambiar de página todavía llega un aviso de tamaño, ya con cero.
    if (width === 0 || height === 0) return;
    const density = Math.min(window.devicePixelRatio, 2);
    const size = {
      width: Math.round(width * density),
      height: Math.round(height * density),
    };
    if (canvas.width !== size.width || canvas.height !== size.height) {
      Object.assign(canvas, size);
    }
    brush.setTransform(density, 0, 0, density, 0, 0);
    brush.clearRect(0, 0, width, height);

    // El lienzo se sale del renglón hacia la derecha, para que quepa el resplandor.
    const column = canvas.parentElement?.clientWidth ?? width;
    const radius = Math.min(height * 0.43, column * 0.36);
    const lamp = { x: column - radius, y: height / 2, radius };
    const reach = Math.min(width - lamp.x, height / 2);
    const lit = role.marks(state).at(-1) ? GOOD : wrong;
    const light = Math.min(1, Math.max(0, 1 - (sinceCall - LIT_MS) / FADE_MS));
    drawLamp(brush, lamp, reach, light, lit.color);

    const take = takes[takeIndex];
    if (!take) return;
    const to = take.moments[Math.min(momentIndex, take.moments.length - 1)];
    const from = take.moments[Math.max(0, momentIndex - 1)];
    const pose = between(from, to, Math.min(playMs, to.playMs));
    const { left, right, top, bottom } = boxes[takeIndex];
    const scale = Math.min(
      (radius * 1.66) / (bottom - top),
      (radius * 1.45) / (right - left),
    );
    const met = movement.look(pose).reading?.atStandard ?? false;

    const person = (ink: string): void => {
      brush.save();
      brush.translate(lamp.x, lamp.y);
      brush.scale(scale, scale);
      brush.translate(-(left + right) / 2, -(top + bottom) / 2);
      drawBody(brush, pose, ink);
      drawStandard(brush, pose, movementId, met ? 'met' : 'open', ink);
      brush.restore();
    };

    const ending = (take.lengthMs + GAP_MS - playMs) / DISSOLVE_MS;
    const isLast = takeIndex === takes.length - 1;
    const fade = Math.min(playMs / DISSOLVE_MS, isLast ? 1 : ending);
    brush.save();
    // Quieto, el primer cuadro se ve completo.
    brush.globalAlpha = playing ? Math.min(1, Math.max(0, fade)) : 1;
    person(CHALK);
    if (lit.ink !== CHALK && light > 0.5) {
      brush.globalAlpha = 1;
      brush.beginPath();
      brush.arc(lamp.x, lamp.y, lamp.radius, 0, Math.PI * 2);
      brush.clip();
      person(lit.ink);
    }
    brush.restore();
  };

  const loop = (now: number): void => {
    request = 0;
    // Al volver de otra pestaña no debe brincar todo lo que pasó.
    if (takes.length > 0 && playing) step(Math.min(100, now - (lastAt ?? now)));
    lastAt = now;
    draw();
    if (playing && onScreen && !closed) request = requestAnimationFrame(loop);
  };
  const wake = (): void => {
    if (request || closed) return;
    lastAt = null;
    request = requestAnimationFrame(loop);
  };

  const resizing = new ResizeObserver(wake);
  resizing.observe(canvas);
  const watching = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    wake();
  });
  watching.observe(canvas);

  loadTakes(movementId)
    .then((loaded) => {
      if (closed) return;
      takes = arrange ? arrange(loaded) : loaded;
      boxes = takes.map(boundsOf);
      onState(state);
      wake();
    })
    // Sin el ejemplo la página sirve igual.
    .catch(() => undefined);

  return {
    setPlaying: (next) => {
      playing = next;
      wake();
    },
    close: () => {
      closed = true;
      cancelAnimationFrame(request);
      resizing.disconnect();
      watching.disconnect();
    },
  };
};
