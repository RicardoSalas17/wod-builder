'use client';

import { useEffect, useRef } from 'react';

import { PHOTO } from '../../ui/album';
import { drawPerson } from '../../ui/figure';
import type { PointId } from '../technique';
import type { Photo } from './album';
import styles from './coach.module.css';
import { drawPoint } from './figure';

type RepPhotoProps = {
  photo: Photo;
  point: PointId;
  ok: boolean;
  /** El mismo cuerpo un momento antes, para enseñar cuánto se movió. */
  before?: Photo;
  label: string;
};

/** La foto de una repetición con el cuerpo encima y marcado lo que se revisó. */
export const RepPhoto = ({
  photo,
  point,
  ok,
  before,
  label,
}: RepPhotoProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let closed = false;
    const picture = new Image();
    picture.src = photo.image;
    picture
      .decode()
      .then(() => {
        const brush = canvasRef.current?.getContext('2d');
        if (closed || !brush) return;
        drawPerson(brush, picture, photo.pose);
        drawPoint(brush, photo.pose, point, ok, before?.pose);
      })
      // Sin foto quedan las palabras, que dicen lo mismo.
      .catch(() => undefined);
    return () => {
      closed = true;
    };
  }, [photo, point, ok, before]);

  return (
    <canvas
      ref={canvasRef}
      {...PHOTO}
      className={styles.photo}
      data-wrong={!ok || undefined}
      role="img"
      aria-label={label}
    />
  );
};
