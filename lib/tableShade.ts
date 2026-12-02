// 표 음영(회색 칠). 서버 규칙(app/table_merges.py clean_shade)과 같다:
// shade = {rows: [행 번호...], cols: [열 번호...]} (0부터). 칸 (r, c)는 r이 rows에 있거나 c가 cols에 있으면 회색이다.
// 합친 칸은 왼쪽 위 칸이 놓인 줄·열을 따른다.
export interface Shade {
  rows: number[];
  cols: number[];
}

export function readShade(raw: unknown): Shade {
  const pick = (v: unknown): number[] =>
    Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : [];
  const o = (raw ?? {}) as { rows?: unknown; cols?: unknown };
  return { rows: pick(o.rows), cols: pick(o.cols) };
}

export function isShaded(shade: Shade, r: number, c: number): boolean {
  return shade.rows.includes(r) || shade.cols.includes(c);
}

function toggle(list: number[], i: number): number[] {
  return list.includes(i) ? list.filter((x) => x !== i) : [...list, i].sort((a, b) => a - b);
}

export function toggleShadeRow(shade: Shade, r: number): Shade {
  return { ...shade, rows: toggle(shade.rows, r) };
}

export function toggleShadeCol(shade: Shade, c: number): Shade {
  return { ...shade, cols: toggle(shade.cols, c) };
}

// 행·열을 지운 뒤: 지운 번호는 빼고, 그보다 큰 번호는 하나씩 당긴다.
function afterDelete(list: number[], i: number): number[] {
  return list.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x));
}

export function shadeAfterDeleteRow(shade: Shade, r: number): Shade {
  return { ...shade, rows: afterDelete(shade.rows, r) };
}

export function shadeAfterDeleteCol(shade: Shade, c: number): Shade {
  return { ...shade, cols: afterDelete(shade.cols, c) };
}

// 서버로 보내는 모양. 비어 있으면 undefined(키를 보내지 않는다).
export function shadeToRaw(shade: Shade): { rows?: number[]; cols?: number[] } | undefined {
  const out: { rows?: number[]; cols?: number[] } = {};
  if (shade.rows.length > 0) out.rows = shade.rows;
  if (shade.cols.length > 0) out.cols = shade.cols;
  return out.rows || out.cols ? out : undefined;
}
