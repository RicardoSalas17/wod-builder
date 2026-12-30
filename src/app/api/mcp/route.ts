import { createMcpHandler } from 'mcp-handler';

import { INSTRUCTIONS, registerWodBuilder } from '@/mcp/server';

/*
  Puerta para asistentes como Claude y ChatGPT. No pide cuenta porque no guarda
  ni muestra datos de nadie: recibe un WOD y lo regresa convertido en reloj.
*/
const handle = (request: Request): Promise<Response> => {
  // Los enlaces salen con el dominio desde el que se llamó: así sirve igual en
  // local, en una versión de prueba y en producción.
  const { origin } = new URL(request.url);

  return createMcpHandler((server) => registerWodBuilder(server, origin), {
    serverInfo: { name: 'wod-builder', version: '1.0.0' },
    instructions: INSTRUCTIONS,
    maxSubscriptions: 0,
  })(request);
};

export { handle as GET, handle as POST };
