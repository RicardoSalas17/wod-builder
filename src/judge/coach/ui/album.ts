import type { Movement } from '../../rules/movement';
import type { Pose } from '../../rules/pose';
import type { Album } from '../../session';
import { cropAround, PHOTO, type Shot } from '../../ui/album';
import { type Coaching, TECHNIQUES } from '../coach';
import type { PointId } from '../technique';

/*
  Cada falla se nota en un momento distinto: la profundidad en el fondo, pero la cadera
  que se adelanta, al subir. De cada repetición se guardan esos momentos.
*/

/** La foto, y los puntos ya acomodados sobre ella. */
export type Photo = { image: string; pose: Pose };

type Instant =
  /** En lo más lejos: el fondo, o los brazos arriba. */
  | 'far'
  /** A medio camino, cuando peor iba. */
  | 'drift'
  /** Lo más cerca que estuvo de volver al inicio. */
  | 'near';

export type RepPhotos = Partial<Record<Instant, Photo>>;

const INSTANTS: Record<PointId, Instant> = {
  chest: 'far',
  depth: 'far',
  together: 'drift',
  finish: 'near',
  descent: 'far',
  even: 'drift',
  lockout: 'far',
  rack: 'near',
  lowering: 'far',
};

export const photoOf = (
  photos: RepPhotos | undefined,
  point: PointId,
): Photo | undefined => photos?.[INSTANTS[point]] ?? photos?.far;

export type CoachAlbum = Album<Coaching> & {
  /** Las fotos de cada repetición, en orden. */
  photos: readonly RepPhotos[];
};

const develop = ({ frame, pose }: Shot, mirrored: boolean): Photo => {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, PHOTO);
  const brush = canvas.getContext('2d');
  const { x, y, height } = cropAround(pose);
  const scale = PHOTO.height / height;
  if (mirrored) brush?.setTransform(-1, 0, 0, 1, PHOTO.width, 0);
  brush?.scale(scale, scale);
  brush?.drawImage(frame, -x, -y);

  const image = pose.image.map((point) => {
    const across = (point.x - x) * scale;
    return {
      ...point,
      x: mirrored ? PHOTO.width - across : across,
      y: (point.y - y) * scale,
    };
  });
  return {
    image: canvas.toDataURL('image/jpeg', 0.82),
    pose: { ...pose, ...PHOTO, image },
  };
};

export const createCoachAlbum = (
  movement: Movement,
  isMirrored: () => boolean,
): CoachAlbum => {
  const { drift } = TECHNIQUES[movement.id];
  const photos: RepPhotos[] = [];
  const held = new Map<Instant, Shot>();
  let worst = -Infinity;

  /** Un mismo cuadro puede servir para dos momentos: se suelta cuando ya nadie lo usa. */
  const release = ({ frame }: Shot): void => {
    if (![...held.values()].some((shot) => shot.frame === frame)) frame.close();
  };
  const hold = (instant: Instant, shot: Shot | null): void => {
    const old = held.get(instant);
    if (shot) held.set(instant, shot);
    else held.delete(instant);
    if (old) release(old);
  };
  const forget = (): void => {
    worst = -Infinity;
    for (const instant of [...held.keys()]) hold(instant, null);
  };
  const save = (before: Coaching, after: Coaching): void => {
    if (after.reviews.length === before.reviews.length) return;
    const all = [...held].map(([instant, shot]) => [
      instant,
      develop(shot, isMirrored()),
    ]);
    photos.push(Object.fromEntries(all));
    forget();
  };

  const choose = (shot: Shot, before: Coaching, after: Coaching): void => {
    const farther =
      after.phase === 'going' && after.farthest !== before.farthest;
    if (farther) {
      hold('far', shot);
      // Lo que se cae al subir solo cuenta desde el último fondo.
      if (drift.on === 'return') worst = -Infinity;
    }
    if (after.phase === 'returning' && after.nearest !== before.nearest) {
      hold('near', shot);
    }
    const onPart = drift.on === 'way' ? farther : !farther;
    if (after.phase !== 'going' || !onPart) return;
    const value = drift.of(shot.pose);
    if (value <= worst) return;
    worst = value;
    hold('drift', shot);
  };

  return {
    photos,
    keep: (frame, pose, before, after) => {
      save(before, after);
      if (!pose) {
        frame.close();
        return;
      }
      const starting = after.phase === 'going' && before.phase !== 'going';
      if (starting) forget();
      const shot = { frame, pose };
      choose(shot, before, after);
      release(shot);
    },
    close: (before, after) => {
      save(before, after);
      forget();
    },
  };
};
