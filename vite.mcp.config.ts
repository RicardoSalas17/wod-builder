import path from 'node:path';

import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/*
  La vista que se muestra dentro del chat. Va en un solo archivo porque el chat
  la carga en un marco aislado que no puede pedirle nada más al sitio.
*/
export default defineConfig({
  root: path.resolve(__dirname, 'src/mcp/view'),
  publicDir: false,
  plugins: [viteSingleFile()],
  define: { 'process.env.NODE_ENV': '"production"' },
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  build: {
    outDir: path.resolve(__dirname, 'src/generated/mcp'),
    emptyOutDir: true,
    rollupOptions: {
      // "use client" es para Next; aquí todo es cliente y solo mete ruido.
      onwarn: (warning, warn) => {
        if (warning.code !== 'MODULE_LEVEL_DIRECTIVE') warn(warning);
      },
      input: path.resolve(__dirname, 'src/mcp/view/clock.html'),
    },
  },
});
