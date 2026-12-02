// 구간 종류. essay(논술형) | normal(일반) | null(모름, 내보낼 때 글 모양으로 판단).
export type SegmentKind = 'essay' | 'normal';

export function isEssay(kind: SegmentKind | null | undefined): boolean {
  return kind === 'essay';
}

// 화면에 보일 번호 이름: 논술형이면 앞에 "논술"을 붙인다.
export function kindNumberLabel(
  number: string | number | null | undefined,
  kind: SegmentKind | null | undefined,
): string {
  const n = number == null ? '' : String(number);
  if (!isEssay(kind)) return n;
  return n ? `논술 ${n}` : '논술';
}
