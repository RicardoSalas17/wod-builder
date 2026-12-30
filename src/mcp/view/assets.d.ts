/** Vite entrega estos archivos como texto `data:` dentro de la vista. */
declare module '*.woff2?inline' {
  const source: string;
  export default source;
}
