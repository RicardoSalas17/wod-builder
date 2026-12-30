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
const VIEW_URI = 'ui://wod-builder/clock-v1.html';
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

/** La fuente se sirve desde el mismo sitio; el iframe del chat no la trae. */
const fontFace = (origin: string): string =>
  `<style>@font-face{font-family:Saira;font-weight:100 900;font-stretch:50% 125%;font-display:swap;src:url(${origin}/fonts/saira-latin.woff2) format('woff2')}</style>`;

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

  registerAppResource(
    server,
    'WOD Builder clock',
    VIEW_URI,
    { mimeType: RESOURCE_MIME_TYPE },
    async () => {
      const html = await readFile(VIEW_FILE, 'utf8');
      return {
        contents: [
          {
            uri: VIEW_URI,
            mimeType: RESOURCE_MIME_TYPE,
            text: html.replace('<!--font-->', fontFace(origin)),
            _meta: {
              ui: {
                csp: { resourceDomains: [origin] },
                permissions: { clipboardWrite: {} },
                availableDisplayModes: ['inline', 'fullscreen'],
                prefersBorder: false,
              },
            },
          },
        ],
      };
    },
  );
};
