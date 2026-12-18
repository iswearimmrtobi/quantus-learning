/**
 * An expression of the lessons' dialect written as LaTeX (spec/lesson.md § Workings): `u / (2 * r)`
 * as `\frac{\sym{u}}{2 \cdot \sym{r}}`, for a station's Lösungsweg, its solution and the hint
 * `formula`. Each name is written by the caller (as `\sym{…}` or as its value).
 */

export type Node =
  | { op: 'number'; text: string }
  | { op: 'name'; name: string }
  | { op: 'word'; word: string }
  | { op: 'neg' | 'not'; of: Node }
  | { op: '+' | '-' | '*' | '/' | '^' | '<' | '<=' | '>' | '>=' | '==' | '!=' | 'and' | 'or'; left: Node; right: Node }
  | { op: 'call'; name: string; args: Node[] };

const TOKEN = /\s*(\d+(?:\.\d+)?(?:e-?\d+)?|[a-z_][a-z0-9_]*(?:\.[a-z_#][a-z0-9_-]*)*|'[^']*'|<=|>=|==|!=|[-+*/^()<>,])/iy;

function tokens(source: string): string[] {
  const out: string[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < source.length) {
    const at = TOKEN.lastIndex;
    const match = TOKEN.exec(source);
    if (!match) {
      if (/^\s*$/.test(source.slice(at))) break;
      throw new Error(`${source}: cannot read "${source.slice(at)}"`);
    }
    out.push(match[1]);
  }
  return out;
}

/** The expression as a tree, by the dialect's precedence. */
export function parseFormula(source: string): Node {
  const list = tokens(source);
  let k = 0;
  const peek = () => list[k];
  const take = (want?: string) => {
    const token = list[k++];
    if (want !== undefined && token !== want) throw new Error(`${source}: ${want} expected`);
    return token;
  };
  const binary = (next: () => Node, ops: string[]) => (): Node => {
    let left = next();
    while (ops.includes(peek())) {
      const op = take() as '+';
      left = { op, left, right: next() };
    }
    return left;
  };
  const atom = (): Node => {
    const token = take();
    if (token === undefined) throw new Error(`${source}: ends too soon`);
    if (token === '(') {
      const inner = or();
      take(')');
      return inner;
    }
    if (token === '-') return { op: 'neg', of: power() };
    if (token === 'not') return { op: 'not', of: power() };
    if (/^\d/.test(token)) return { op: 'number', text: token };
    if (token.startsWith("'")) return { op: 'word', word: token.slice(1, -1) };
    if (peek() === '(') {
      take('(');
      const args: Node[] = [];
      if (peek() !== ')') {
        args.push(or());
        while (peek() === ',') {
          take(',');
          args.push(or());
        }
      }
      take(')');
      return { op: 'call', name: token, args };
    }
    return { op: 'name', name: token };
  };
  const power = (): Node => {
    const base = atom();
    if (peek() === '^') {
      take();
      return { op: '^', left: base, right: unary() };
    }
    return base;
  };
  const unary = (): Node => (peek() === '-' ? (take(), { op: 'neg', of: unary() }) : power());
  const product = binary(unary, ['*', '/']);
  const sum = binary(product, ['+', '-']);
  const comparison = binary(sum, ['<', '<=', '>', '>=', '==', '!=']);
  const negation = (): Node => (peek() === 'not' ? (take(), { op: 'not', of: negation() }) : comparison());
  const and = binary(negation, ['and']);
  const or = binary(and, ['or']);
  const tree = or();
  if (k < list.length) throw new Error(`${source}: "${list[k]}" not expected`);
  return tree;
}

const RANK: Record<string, number> = { or: 1, and: 2, '<': 3, '<=': 3, '>': 3, '>=': 3, '==': 3, '!=': 3, '+': 4, '-': 4, '*': 5, '/': 5, neg: 6, '^': 7 };
const rank = (node: Node) => RANK[node.op] ?? 9;

const RELATIONS: Record<string, string> = { '<': '<', '<=': '\\le', '>': '>', '>=': '\\ge', '==': '=', '!=': '\\ne', and: '\\land', or: '\\lor' };
const FUNCTIONS: Record<string, string> = { log: '\\ln', exp: '\\exp', sin: '\\sin', cos: '\\cos', min: '\\min', max: '\\max' };

/**
 * The tree as LaTeX, each name written by `name` (`\sym{u}`, or the value put in), a list's sum by
 * `sum` where it is given (`P_1 + P_2 + P_3`).
 */
export function formulaLatex(node: Node, name: (name: string) => string, sum?: (name: string) => string | undefined): string {
  const write = (n: Node): string => formulaLatex(n, name, sum);
  // A list's sum written out is a sum: bracketed where a sum would be, not in a fraction.
  const written = (n: Node) => n.op === 'call' && n.name === 'sum' && n.args[0]?.op === 'name' && !!sum?.(n.args[0].name);
  const bracket = (n: Node, below: number) => ((written(n) ? RANK['+'] : rank(n)) < below ? `\\left(${write(n)}\\right)` : write(n));
  switch (node.op) {
    case 'number':
      return node.text;
    case 'name':
      return name(node.name);
    case 'word':
      return `\\text{${node.word}}`;
    case 'neg':
      return `-${bracket(node.of, 6)}`;
    case 'not':
      return `\\lnot ${bracket(node.of, 6)}`;
    case '/':
      return `\\frac{${write(node.left)}}{${write(node.right)}}`;
    case '*': {
      const right = bracket(node.right, 5);
      return `${bracket(node.left, 5)} \\cdot ${right}`;
    }
    case '+':
      return `${bracket(node.left, 4)} + ${bracket(node.right, 4)}`;
    case '-':
      return `${bracket(node.left, 4)} - ${bracket(node.right, 5)}`;
    case '^':
      return `{${bracket(node.left, 8)}}^{${write(node.right)}}`;
    case 'call': {
      const [first] = node.args;
      if (node.name === 'sqrt') return `\\sqrt{${write(first)}}`;
      if (node.name === 'abs') return `\\left|${write(first)}\\right|`;
      if ((node.name === 'sum' || node.name === 'count') && first?.op === 'name') {
        const terms = node.name === 'sum' ? sum?.(first.name) : undefined;
        if (terms) return terms;
      }
      const fn = FUNCTIONS[node.name] ?? `\\operatorname{${node.name}}`;
      return `${fn}\\left(${node.args.map(write).join(', ')}\\right)`;
    }
    default:
      return `${bracket(node.left, rank(node))} ${RELATIONS[node.op]} ${bracket(node.right, rank(node) + 1)}`;
  }
}

/** The names a formula reads, each once, in order. */
export function formulaNames(node: Node): string[] {
  const found: string[] = [];
  const visit = (n: Node) => {
    if (n.op === 'name') {
      if (!found.includes(n.name)) found.push(n.name);
    } else if ('of' in n) visit(n.of);
    else if ('left' in n) {
      visit(n.left);
      visit(n.right);
    } else if (n.op === 'call') n.args.forEach(visit);
  };
  visit(node);
  return found;
}

/** A name as a key `\sym{…}` takes: dots and dashes as underscores. */
export const symKey = (name: string) => name.replace(/[.-]/g, '_');
