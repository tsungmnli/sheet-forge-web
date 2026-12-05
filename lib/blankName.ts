// 빈칸 조각의 이름. 문제 전체(본문 문단·상자 줄·표 제목·표 칸·선택지)에서 쓰인 이름을 모아
// 아직 안 쓴 첫 이름을 고른다. 다 쓰면 다시 (가)부터 쓴다.

import type { ChoicesOut, InlineOut, StemBlockOut } from '@/lib/types';
import { isBoxBlock, isTableBlock, isTextBlock } from '@/lib/types';

export const BLANK_NAMES = ['(가)', '(나)', '(다)', '(라)', '(마)', '(바)', '(사)', '(아)'];

export function nextBlankName(stem: StemBlockOut[], choices?: ChoicesOut | null): string {
  const used = new Set<string>();
  const collect = (inlines: InlineOut[] | undefined) =>
    inlines?.forEach((il) => {
      if (il.t === 'blank') used.add(il.v);
    });

  stem.forEach((blk) => {
    if (isTextBlock(blk)) collect(blk.inlines);
    if (isBoxBlock(blk)) blk.paragraphs.forEach((p) => collect(p.inlines));
    if (isTableBlock(blk)) {
      collect(blk.caption);
      blk.rows.forEach((row) => row.forEach((cell) => collect(cell)));
    }
  });
  choices?.items.forEach((item) => collect(item));

  return BLANK_NAMES.find((n) => !used.has(n)) ?? BLANK_NAMES[0];
}
