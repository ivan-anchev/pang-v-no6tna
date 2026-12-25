import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { build, minifySync, runnerImport, type Plugin, type Rolldown } from 'vite';

export const ROOT = join(import.meta.dirname, '..');

/** Everything that makes a fighter's parts, as one script for Node. */
export interface PartBuilders {
  code: string;
  /** Every source file that has a say in them. */
  sources: string[];
  /** Changes whenever the parts would come out different, and not when he only moves differently: most of his moves have no part in how his clothes were draped. */
  key: string;
}

/** Says which poses a fighter's clothes are draped in, and nothing else. How he gets into them is up to his moves. */
const DRAPE_POSES = 'drape-poses.ts';

export async function bundleBuilders(fighter: string): Promise<PartBuilders> {
  const entry = join(ROOT, 'src/fighters', fighter, 'parts.ts');
  const decides = new Map<string, string>();
  const { output } = await build({
    root: ROOT, configFile: false, logLevel: 'warn',
    resolve: { alias: { 'virtual:part-builders': entry } },
    ssr: { noExternal: true },
    plugins: [whatDecides(entry, decides)],
    build: { ssr: join(import.meta.dirname, 'part-worker.ts'), write: false, minify: false, rolldownOptions: { output: { codeSplitting: false } } },
  }) as Rolldown.RolldownOutput;
  const [chunk] = output;
  const sources = chunk.moduleIds.filter((id) => id.startsWith(join(ROOT, 'src')));
  const key = createHash('sha256').update(JSON.stringify([...decides].sort())).update(await posesIn(sources)).digest('hex').slice(0, 16);
  return { code: chunk.code, sources, key };
}

/** Collects what each module from `entry` on does, whatever it is written like, but for what only the poses need. */
function whatDecides(entry: string, decides: Map<string, string>): Plugin {
  return {
    name: 'what-decides',
    buildEnd() {
      const follow = (id: string) => {
        const name = relative(ROOT, id);
        if (decides.has(name) || id.endsWith(DRAPE_POSES)) return;
        const { code, importedIds } = this.getModuleInfo(id)!;
        // The name of a package's file has its version in it.
        decides.set(name, name.startsWith('node_modules') ? '' : minifySync('module.js', code ?? readFileSync(id, 'utf8')).code);
        for (const imported of importedIds) follow(imported);
      };
      follow(entry);
    },
  };
}

/** The poses in numbers, as finely as anybody could see. */
async function posesIn(sources: readonly string[]): Promise<string> {
  const { module } = await runnerImport<Record<string, unknown>>(sources.find((id) => id.endsWith(DRAPE_POSES))!);
  return JSON.stringify(Object.entries(module).sort(), (_, value: unknown) => (typeof value === 'number' ? Math.round(value * 1e5) / 1e5 + 0 : value));
}
