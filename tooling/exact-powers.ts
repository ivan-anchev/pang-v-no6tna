import type { Plugin } from 'vite';

/** Turns `a ** b` into `Math.pow(a, b)` in all the page loads. They mean the same, but only the second can be worked out alike in every browser: see `src/exact`. */
export function exactPowers(): Plugin {
  return {
    name: 'exact-powers',
    enforce: 'post',
    transform(code, id) {
      if (!code.includes('**') || !/\.[mc]?[jt]s(\?|$)/.test(id)) return undefined;
      const powers = powersIn(this.parse(code));
      return powers.length > 0 ? { code: spelledOut(code, powers), map: null } : undefined;
    },
  };
}

interface Node {
  type: string;
  start: number;
  end: number;
}
interface Power extends Node {
  left: Node;
  right: Node;
}

function powersIn(node: unknown, found: Power[] = []): Power[] {
  if (Array.isArray(node)) for (const each of node) powersIn(each, found);
  else if (typeof node === 'object' && node !== null) {
    if (isAssigned(node)) throw new Error('Write `a **= b` out as `a = a ** b`: exact-powers knows no other way');
    if (isPower(node)) found.push(node);
    for (const each of Object.values(node)) powersIn(each, found);
  }
  return found;
}

const isPower = (node: object): node is Power => 'type' in node && node.type === 'BinaryExpression' && 'operator' in node && node.operator === '**';
const isAssigned = (node: object): boolean => 'operator' in node && node.operator === '**=';

function spelledOut(code: string, powers: readonly Power[]): string {
  const edits = powers.flatMap(({ start, end, left, right }) => {
    const sign = code.indexOf('**', left.end);
    if (sign < 0 || sign >= right.start) throw new Error(`No ** between ${code.slice(start, end)}`);
    return [{ at: start, takes: 0, puts: 'Math.pow(' }, { at: sign, takes: 2, puts: ',' }, { at: end, takes: 0, puts: ')' }];
  });
  // From the end backwards, so that what is still to come stays where it was.
  return edits.sort((one, other) => other.at - one.at).reduce((text, { at, takes, puts }) => text.slice(0, at) + puts + text.slice(at + takes), code);
}
