import { isBoxBlock, isTextBlock } from '@/lib/types';
import type { ContentOut, InlineOut, StemBlockOut } from '@/lib/types';

// 번호 표식 (i) (ii)가 `(` 글 + 수식 i + `)` 글로 쪼개져 온 것을 글 `(i)`로 합친다.
// API의 app/export/hwpx/list_marker.py fold_paren_roman과 같은 규칙이다.
// `(`가 문단 맨 앞이거나 공백 바로 뒤일 때만, 수식이 i·ii·iii·iv일 때만 합친다(f(i), (x)는 그대로).
const FOLD = new Set(['i', 'ii', 'iii', 'iv']);
const CMD = /\\(?:mathrm|text|rm|mathbf|textbf|operatorname)(?![A-Za-z])/g;

const isText = (x: InlineOut | undefined): x is Extract<InlineOut, { t: 'text' }> =>
  !!x && x.t === 'text' && typeof x.v === 'string';

function atBoundary(a: InlineOut, out: InlineOut[]): boolean {
  if (!isText(a) || !a.v.endsWith('(')) return false;
  if (a.v.length > 1) return /\s/.test(a.v[a.v.length - 2]);
  const prev = out[out.length - 1];
  return !prev || (isText(prev) && /\s$/.test(prev.v));
}

export function foldParenRoman(inlines: InlineOut[]): InlineOut[] {
  const out: InlineOut[] = [];
  for (let i = 0; i < inlines.length; i++) {
    const a = inlines[i];
    const b = inlines[i + 1];
    const c = inlines[i + 2];
    if (b && c && atBoundary(a, out) && b.t === 'math' && isText(c) && c.v.startsWith(')')) {
      const tok = b.latex.replace(CMD, '').replace(/[{}\s\\]/g, '');
      if (FOLD.has(tok) && isText(a)) {
        out.push({ ...a, v: a.v + tok + c.v });
        i += 2;
        continue;
      }
    }
    out.push(a);
  }
  return out;
}

// 문항 내용 전체(본문 문단·소문항·상자 줄·선택지)에 적용한다. 바뀐 것이 없으면 같은 객체를 돌려준다.
export function foldContentRoman(content: ContentOut): ContentOut {
  let changed = false;
  const fold = (xs: InlineOut[]): InlineOut[] => {
    const r = foldParenRoman(xs);
    if (r.length !== xs.length) changed = true;
    return r;
  };
  const stem = content.stem.map((blk): StemBlockOut => {
    if (isTextBlock(blk)) return { ...blk, inlines: fold(blk.inlines) };
    if (isBoxBlock(blk)) {
      return {
        ...blk,
        paragraphs: blk.paragraphs.map((p) => ({ ...p, inlines: fold(p.inlines) })),
      };
    }
    return blk;
  });
  const choices = content.choices
    ? { ...content.choices, items: content.choices.items.map(fold) }
    : content.choices;
  return changed ? { ...content, stem, choices } : content;
}
