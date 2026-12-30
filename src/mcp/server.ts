import { readFile } from 'node:fs/promises';
import path from 'node:path';

import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/server';

import { readLink, readLinkInput, showClock, showClockInput } from './tools';

/** Al cambiar la vista se sube el número: los chats guardan la copia anterior por dirección. */
const VIEW_URI = 'ui://wod-builder/clock-v4.html';
/** Quien conectó WOD Builder antes sigue pidiendo estas hasta que actualice su conector. */
const OLD_VIEW_URIS = [
  'ui://wod-builder/clock-v1.html',
  'ui://wod-builder/clock-v2.html',
  'ui://wod-builder/clock-v3.html',
];
const VIEW_FILE = path.join(process.cwd(), 'src/generated/mcp/clock.html');

export const INSTRUCTIONS = [
  'WOD Builder runs the clock for CrossFit-style workouts: For Time, AMRAP, EMOM and Tabata.',
  'Agree on the workout with the person first, then call show_workout_clock once.',
  'If they share a WOD Builder link, call read_workout_link to see it before giving an opinion.',
  'If someone mentions pain or an injury, do not diagnose: suggest checking with their coach or a health professional.',
].join(' ');

// Todo es de solo lectura: no guarda nada ni toca cuentas. Decirlo evita que el
// chat pida permiso en cada uso.
const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

export const registerWodBuilder = (server: McpServer, origin: string): void => {
  registerAppTool(
    server,
    'show_workout_clock',
    {
      title: 'Show the workout clock',
      description:
        'Shows a working clock for a workout, right in the chat, with the movements next to it. Use it when the person wants to do, time or see a WOD. It also returns a link with the whole workout.',
      inputSchema: showClockInput,
      annotations: READ_ONLY,
      _meta: { ui: { resourceUri: VIEW_URI } },
    },
    async (input) => showClock(input, origin),
  );

  server.registerTool(
    'read_workout_link',
    {
      title: 'Read a WOD Builder link',
      description:
        'Reads the workout inside a WOD Builder link, for example one made with another assistant, so you can review or adapt it. When you suggest changes, say which line changes and why, and let the person decide before showing a new clock.',
      inputSchema: readLinkInput,
      annotations: READ_ONLY,
    },
    async (input) => readLink(input),
  );

  for (const uri of [VIEW_URI, ...OLD_VIEW_URIS]) {
    registerAppResource(
      server,
      uri === VIEW_URI ? 'WOD Builder clock' : `Previous address: ${uri}`,
      uri,
      { mimeType: RESOURCE_MIME_TYPE },
      async () => ({
        contents: [
          {
            uri,
            mimeType: RESOURCE_MIME_TYPE,
            text: await readFile(VIEW_FILE, 'utf8'),
            _meta: {
              ui: {
                // Todo viaja en el archivo: la vista no pide nada a internet.
                csp: { connectDomains: [], resourceDomains: [] },
                permissions: { clipboardWrite: {} },
                availableDisplayModes: ['inline', 'fullscreen'],
                prefersBorder: false,
              },
            },
          },
        ],
      }),
    );
  }
};
