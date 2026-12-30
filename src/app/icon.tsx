import { ImageResponse } from 'next/og';

export const size = {
  width: 64,
  height: 64,
};

export const contentType = 'image/png';

/** Un disco visto de frente: caucho, banda roja y el hueco de la barra. */
export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        alignItems: 'center',
        background: '#141516',
        border: '11px solid #d92d26',
        borderRadius: 32,
        display: 'flex',
        height: 64,
        justifyContent: 'center',
        width: 64,
      }}
    >
      <div
        style={{
          background: '#f1f1ef',
          borderRadius: 8,
          display: 'flex',
          height: 16,
          width: 16,
        }}
      />
    </div>,
    size,
  );
}
