import './view.css';

import { createRoot } from 'react-dom/client';

import { ChatClock } from './chat-clock';

// Los números están medidos para Saira. Mientras llega (o si el chat la bloquea)
// el CSS angosta la fuente de respaldo para que las cifras no se encimen.
void document.fonts.load('700 1em Saira').then((faces) => {
  if (faces.length > 0) document.documentElement.dataset.font = 'ready';
});

const root = document.getElementById('root');
if (root) createRoot(root).render(<ChatClock />);
