/*
  Gemini contesta en fila todo lo que se le manda. A media serie eso lo atrasa: diría la
  tercera cuando la persona ya va en la quinta. Aquí espera un solo mensaje, el más
  nuevo, y sale cuando el coach termina de hablar.
*/
export type Mailbox = {
  put: (message: string) => void;
  setBusy: (busy: boolean) => void;
};

export const createMailbox = (send: (message: string) => void): Mailbox => {
  let busy = false;
  let waiting: string | null = null;

  const deliver = (): void => {
    if (busy || waiting === null) return;
    const message = waiting;
    waiting = null;
    // Google tarda un instante en avisar que ya está ocupado.
    busy = true;
    send(message);
  };

  return {
    put: (message) => {
      waiting = message;
      deliver();
    },
    setBusy: (next) => {
      busy = next;
      deliver();
    },
  };
};
