import './view.css';

import { createRoot } from 'react-dom/client';

import { ChatClock } from './chat-clock';
import saira from './saira-latin.woff2?inline';

// La fuente viaja dentro de la vista y se entrega ya leída: por dirección, cada
// chat decide si la deja pasar, y en el celular no pasó.
const loadSaira = async (): Promise<void> => {
  const bytes = Uint8Array.from(atob(saira.split(',')[1]), (letter) =>
    letter.charCodeAt(0),
  );
  const face = new FontFace('Saira', bytes, {
    weight: '100 900',
    stretch: '50% 125%',
  });
  document.fonts.add(await face.load());
  // Los números están medidos para Saira. Mientras llega, el CSS angosta la
  // fuente de respaldo para que las cifras no se encimen.
  document.documentElement.dataset.font = 'ready';
};
loadSaira().catch(() => undefined);

const root = document.getElementById('root');
if (root) createRoot(root).render(<ChatClock />);
