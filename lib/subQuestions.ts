import type { InlineOut, StemBlockOut } from '@/lib/types';

// 소문항 나누기(API의 app/sub_questions.py와 같은 규칙).
// 배점 표지(【2점】 [2점] (2점)) 바로 뒤에 소문항 번호(1-2. (2))가 붙어 있으면 그 자리에서 문단을 나눈다.
const SUB_SPLIT = '(?:(?<=점】)|(?<=점\\])|(?<=점\\)))\\s*(?=\\d{1,2}-\\d{1,2}[.)]|\\(\\d{1,2}\\))';
const SUB_HEAD = /^\s*(?:\d{1,2}-\d{1,2}[.)]|\(\d{1,2}\))/;

export function splitSubInlines(inlines: InlineOut[]): InlineOut[][] {
  const out: InlineOut[][] = [[]];
  for (const il of inlines) {
    if (il.t !== 'text' || typeof il.v !== 'string') {
      out[out.length - 1].push(il);
      continue;
    }
    const v = il.v;
    let pos = 0;
    for (const m of v.matchAll(new RegExp(SUB_SPLIT, 'g'))) {
      const at = m.index ?? 0;
      out[out.length - 1].push({ ...il, v: v.slice(pos, at) });
      out.push([]);
      pos = at + m[0].length;
    }
    out[out.length - 1].push({ ...il, v: v.slice(pos) });
  }
  const pieces = out
    .map((p) => p.filter((x) => !(x.t === 'text' && x.v === '')))
    .filter((p) => p.length > 0);
  return pieces.length > 0 ? pieces : [inlines];
}

export function startsWithSubHead(inlines: InlineOut[]): boolean {
  const first = inlines[0];
  return !!first && first.t === 'text' && SUB_HEAD.test(first.v);
}

// 문단 하나를 소문항 블록으로 바꾼다. 소문항 번호로 시작하는 조각은 sub, 나머지는 문단으로 둔다.
// 번호로 시작하는 조각이 하나도 없으면(번호 없이 직접 고른 문단) 전부 sub로 바꾼다.
export function toSubBlocks(inlines: InlineOut[]): StemBlockOut[] {
  const pieces = splitSubInlines(inlines);
  const heads = pieces.map(startsWithSubHead);
  const all = !heads.some(Boolean);
  return pieces.map((p, i) =>
    heads[i] || all ? { type: 'sub', inlines: p } : { type: 'paragraph', inlines: p },
  );
}
