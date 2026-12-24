// The build reads a few things from Node (src/lib/media.ts, the layout, astro.config.mjs). Just
// those are described here, so that `npm run check` needs no package of types for them.
declare module 'node:fs' {
  const fs: { existsSync(path: string): boolean };
  export default fs;
}
declare module 'node:path' {
  const path: { resolve(...parts: string[]): string; join(...parts: string[]): string };
  export default path;
}
declare namespace process {
  const env: Record<string, string | undefined>;
  function cwd(): string;
}
