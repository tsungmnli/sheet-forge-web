// 글·수식·그림 조각이 들어 있는 "칸"의 주소와, 칸 사이로 조각을 옮기는 순수 함수.
// 문단·상자 줄·표 칸·표 제목·선택지 어디든 같은 방식으로 다룬다.

import type { ContentOut, InlineOut } from '@/lib/types';
import { isBoxBlock, isTableBlock, isTextBlock } from '@/lib/types';
import {
  choiceInlinePath,
  stemBoxPath,
  stemInlinePath,
  stemTableCaptionPath,
  stemTableCellPath,
} from '@/lib/stemPath';

export type InlineSlot =
  | { kind: 'stem'; b: number } // 문단·소문항
  | { kind: 'box'; b: number; p: number } // 상자의 한 줄
  | { kind: 'cell'; b: number; r: number; c: number } // 표 칸
  | { kind: 'caption'; b: number } // 표 제목
  | { kind: 'choice'; c: number }; // 선택지 하나

export interface InlineAddr {
  slot: InlineSlot;
  index: number;
}

export function slotKey(s: InlineSlot): string {
  switch (s.kind) {
    case 'stem':
      return `stem/${s.b}`;
    case 'box':
      return `box/${s.b}/${s.p}`;
    case 'cell':
      return `cell/${s.b}/${s.r}/${s.c}`;
    case 'caption':
      return `caption/${s.b}`;
    case 'choice':
      return `choice/${s.c}`;
  }
}

// 힌트·수식 점검·포커스가 쓰는 경로 문자열(stemPath.ts)과 같은 값
export function slotPath(s: InlineSlot, i: number): string {
  switch (s.kind) {
    case 'stem':
      return stemInlinePath(s.b, i);
    case 'box':
      return stemBoxPath(s.b, s.p, i);
    case 'cell':
      return stemTableCellPath(s.b, s.r, s.c, i);
    case 'caption':
      return stemTableCaptionPath(s.b, i);
    case 'choice':
      return choiceInlinePath(s.c, i);
  }
}

export function getSlot(content: ContentOut, s: InlineSlot): InlineOut[] | null {
  if (s.kind === 'choice') return content.choices?.items[s.c] ?? null;
  const blk = content.stem[s.b];
  if (!blk) return null;
  switch (s.kind) {
    case 'stem':
      return isTextBlock(blk) ? blk.inlines : null;
    case 'box':
      return isBoxBlock(blk) ? (blk.paragraphs[s.p]?.inlines ?? null) : null;
    case 'cell':
      return isTableBlock(blk) ? (blk.rows[s.r]?.[s.c] ?? null) : null;
    case 'caption':
      return isTableBlock(blk) ? (blk.caption ?? null) : null;
  }
}

export function setSlot(content: ContentOut, s: InlineSlot, inlines: InlineOut[]): ContentOut {
  if (s.kind === 'choice') {
    const choices = content.choices;
    if (!choices) return content;
    return {
      ...content,
      choices: { ...choices, items: choices.items.map((it, c) => (c === s.c ? inlines : it)) },
    };
  }
  return {
    ...content,
    stem: content.stem.map((blk, b) => {
      if (b !== s.b) return blk;
      if (s.kind === 'stem' && isTextBlock(blk)) return { ...blk, inlines };
      if (s.kind === 'box' && isBoxBlock(blk)) {
        return {
          ...blk,
          paragraphs: blk.paragraphs.map((para, p) => (p === s.p ? { ...para, inlines } : para)),
        };
      }
      if (s.kind === 'cell' && isTableBlock(blk)) {
        return {
          ...blk,
          rows: blk.rows.map((row, r) =>
            r === s.r ? row.map((cell, c) => (c === s.c ? inlines : cell)) : row,
          ),
        };
      }
      if (s.kind === 'caption' && isTableBlock(blk)) {
        // 표 제목이 비면 키를 없앤다(서버에는 제목이 없을 때 caption을 보내지 않는다)
        const { caption: _old, ...rest } = blk;
        void _old;
        return (inlines.length > 0 ? { ...rest, caption: inlines } : rest) as typeof blk;
      }
      return blk;
    }),
  };
}

// 목록에서 from번째를 빼서 to번째 자리(뺀 뒤 기준)에 넣는다
function moveItem<T>(arr: T[], from: number, to: number): T[] {
  const next = [...arr];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

// to.index는 "원래 목록 기준으로 index번째 조각 앞"이라는 틈 번호다.
// 옮긴 뒤 조각이 놓이는 자리를 돌려주고, 제자리면 null.
export function resolveMove(from: InlineAddr, to: InlineAddr): InlineAddr | null {
  if (slotKey(from.slot) === slotKey(to.slot)) {
    if (to.index === from.index || to.index === from.index + 1) return null;
    return { slot: to.slot, index: to.index > from.index ? to.index - 1 : to.index };
  }
  return to;
}

// 조각 하나를 다른 칸(또는 같은 칸의 다른 자리)으로 옮긴다. 한 번의 내용 변경이라 되돌리기도 한 번에 된다.
export function moveInlineAcross(
  content: ContentOut,
  from: InlineAddr,
  to: InlineAddr,
): ContentOut {
  const dest = resolveMove(from, to);
  if (!dest) return content;
  const src = getSlot(content, from.slot);
  const dst = getSlot(content, to.slot);
  if (!src || !dst || from.index < 0 || from.index >= src.length) return content;

  if (slotKey(from.slot) === slotKey(to.slot)) {
    return setSlot(content, from.slot, moveItem(src, from.index, dest.index));
  }
  const item = src[from.index];
  const at = Math.min(Math.max(to.index, 0), dst.length);
  const withoutSrc = setSlot(
    content,
    from.slot,
    src.filter((_, i) => i !== from.index),
  );
  return setSlot(withoutSrc, to.slot, [...dst.slice(0, at), item, ...dst.slice(at)]);
}
