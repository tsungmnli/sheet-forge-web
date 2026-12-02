import type { InlineOut } from './types';

// 표 칸 합치기. 서버 규칙(app/table_merges.py)과 같다:
// merges = [[행, 열, 세로 칸 수, 가로 칸 수], ...] (0부터). rows는 늘 직사각형이고, 합친 묶음의 왼쪽 위 칸에만 글이 있다.
export type Merge = [number, number, number, number];
type Rows = InlineOut[][][];

export function readMerges(raw: unknown): Merge[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (m): m is Merge => Array.isArray(m) && m.length === 4 && m.every((x) => Number.isInteger(x)),
  );
}

export interface MergeIndex {
  // "r,c" → 합친 묶음의 [세로, 가로] (왼쪽 위 칸에만)
  span: Map<string, [number, number]>;
  // 다른 칸에 덮여 그리지 않는 칸
  covered: Set<string>;
}

const key = (r: number, c: number) => `${r},${c}`;

export function indexMerges(merges: Merge[]): MergeIndex {
  const span = new Map<string, [number, number]>();
  const covered = new Set<string>();
  for (const [r, c, rs, cs] of merges) {
    span.set(key(r, c), [rs, cs]);
    for (let i = r; i < r + rs; i++) {
      for (let j = c; j < c + cs; j++) {
        if (i !== r || j !== c) covered.add(key(i, j));
      }
    }
  }
  return { span, covered };
}

export function spanOf(idx: MergeIndex, r: number, c: number): [number, number] {
  return idx.span.get(key(r, c)) ?? [1, 1];
}

export function isCovered(idx: MergeIndex, r: number, c: number): boolean {
  return idx.covered.has(key(r, c));
}

// 행을 지운 뒤의 merges: 위쪽은 한 줄 당기고, 걸친 묶음은 한 칸 줄이고, 1×1이 되면 없앤다.
export function mergesAfterDeleteRow(merges: Merge[], r: number): Merge[] {
  const out: Merge[] = [];
  for (const [mr, mc, rs, cs] of merges) {
    let next: Merge;
    if (r < mr) next = [mr - 1, mc, rs, cs];
    else if (r < mr + rs) next = [mr, mc, rs - 1, cs];
    else next = [mr, mc, rs, cs];
    if (next[2] * next[3] > 1) out.push(next);
  }
  return out;
}

export function mergesAfterDeleteCol(merges: Merge[], c: number): Merge[] {
  const out: Merge[] = [];
  for (const [mr, mc, rs, cs] of merges) {
    let next: Merge;
    if (c < mc) next = [mr, mc - 1, rs, cs];
    else if (c < mc + cs) next = [mr, mc, rs, cs - 1];
    else next = [mr, mc, rs, cs];
    if (next[2] * next[3] > 1) out.push(next);
  }
  return out;
}

// 왼쪽 위 칸 (r, c)의 묶음을 오른쪽(right) 또는 아래(down)로 한 칸 넓힌다. 안 되면 null.
// 새로 덮이는 칸의 글은 왼쪽 위 칸 뒤로 옮겨 글이 사라지지 않게 한다(글 사이는 공백 하나로 띄운다).
export function extendMerge(
  rows: Rows,
  merges: Merge[],
  r: number,
  c: number,
  dir: 'right' | 'down',
): { rows: Rows; merges: Merge[] } | null {
  const idx = indexMerges(merges);
  if (isCovered(idx, r, c)) return null;
  const [rs, cs] = spanOf(idx, r, c);
  const nrows = rows.length;
  const ncols = rows[0]?.length ?? 0;
  const cells: [number, number][] = [];
  if (dir === 'right') {
    if (c + cs >= ncols) return null;
    for (let i = r; i < r + rs; i++) cells.push([i, c + cs]);
  } else {
    if (r + rs >= nrows) return null;
    for (let j = c; j < c + cs; j++) cells.push([r + rs, j]);
  }
  // 이미 다른 묶음에 속한 칸(덮인 칸이나 다른 묶음의 왼쪽 위 칸)이 끼면 안 된다
  if (cells.some(([i, j]) => isCovered(idx, i, j) || idx.span.has(key(i, j)))) return null;

  const groups = [rows[r][c], ...cells.map(([i, j]) => rows[i][j])].filter((g) => g.length > 0);
  const joined: InlineOut[] = groups.flatMap((g, k) =>
    k === 0 ? g : [{ t: 'text', v: ' ' } as InlineOut, ...g],
  );
  const nextRows = rows.map((row, i) =>
    row.map((cell, j) => {
      if (i === r && j === c) return joined;
      return cells.some(([ci, cj]) => ci === i && cj === j) ? [] : cell;
    }),
  );
  const nextSpan: Merge = dir === 'right' ? [r, c, rs, cs + 1] : [r, c, rs + 1, cs];
  const nextMerges = [...merges.filter(([mr, mc]) => !(mr === r && mc === c)), nextSpan];
  return { rows: nextRows, merges: nextMerges };
}

// (r, c)를 왼쪽 위 칸으로 가진 묶음을 푼다.
export function unmerge(merges: Merge[], r: number, c: number): Merge[] {
  return merges.filter(([mr, mc]) => !(mr === r && mc === c));
}
