/** Where the geometry made by a fighter's `parts.ts` is, in as many pieces as it is served in, as in `virtual:baked-parts/xiao-pang`. See `tooling/vite-plugins.ts`. */
declare module 'virtual:baked-parts/*' {
  const urls: readonly string[];
  export default urls;
}
