/** Lo que contesta el servidor cuando alguien quiere llamar. */
export type CallReply =
  | { answer: string }
  | {
      refused: /** No hay línea en este sitio o en este país. */
        | 'closed'
        /** Se acabaron las llamadas por ahora. */
        | 'busy'
        | 'failed';
    };
