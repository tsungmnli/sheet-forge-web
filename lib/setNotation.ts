// MathLive가 내는 \nsubset·\nsupset은 KaTeX가 모른다(미리보기 실패).
// 저장값과 미리보기를 둘 다 통과하는 \not\… 꼴로 바꾼다. 서버 변환기는 두 꼴을 모두 받는다.
export function normalizeSetLatex(s: string): string {
  return s
    .replace(/\\nsubset(?![A-Za-z])/g, '\\not\\subset ')
    .replace(/\\nsupset(?![A-Za-z])/g, '\\not\\supset ')
    .replace(/\\not\s*\{\s*(\\[A-Za-z]+)\s*\}/g, '\\not$1 ');
}
