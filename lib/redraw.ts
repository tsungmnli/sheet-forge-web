import { apiFetch } from '@/lib/api';
import type { FigureOut, FigureRedrawUsageOut, ProblemOut, RedrawPromptOut } from '@/lib/types';

// 그림 AI 복원 호출. 결과는 모두 문제 전체(ProblemOut)로 돌아온다(요청·적용·버리기·되돌리기).
// 남은 횟수는 응답 헤더가 아니라 GET /usage/today(lib/usage.ts)로 읽는다.
const base = (pid: string, fid: string) => `/problems/${pid}/figures/${fid}/redraw`;
const JSON_HEADERS = { 'Content-Type': 'application/json' };

// 이미지 모델을 1번 부른다(과금, 하루 횟수 한도). 메모가 비었으면 보내지 않는다.
export function requestRedraw(pid: string, fid: string, memo: string) {
  const text = memo.trim();
  return apiFetch<ProblemOut>(base(pid, fid), {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ memo: text || null }),
  });
}

// 미리보기를 그림으로 적용한다.
export function applyRedraw(pid: string, fid: string) {
  return apiFetch<ProblemOut>(`${base(pid, fid)}/apply`, { method: 'POST' });
}

// 미리보기·실패 기록을 버린다. 만드는 중이면 취소다(이미 보낸 호출은 과금된다).
export function discardRedraw(pid: string, fid: string) {
  return apiFetch<ProblemOut>(base(pid, fid), { method: 'DELETE' });
}

// 적용한 복원을 버리고 적용 직전의 편집본으로 돌아간다.
export function undoRedraw(pid: string, fid: string) {
  return apiFetch<ProblemOut>(`${base(pid, fid)}/undo`, { method: 'POST' });
}

// 이 그림을 만들 때마다 쓴 토큰·추정 비용.
export function getFigureRedrawUsage(pid: string, fid: string) {
  return apiFetch<FigureRedrawUsageOut>(`${base(pid, fid)}/usage`);
}

// 개발자 전용(아니면 403). 과금 없이 "지금 누르면 보낼 내용"을 본다.
export function getRedrawPrompt(pid: string, fid: string, memo: string) {
  const text = memo.trim();
  const q = text ? `?memo=${encodeURIComponent(text)}` : '';
  return apiFetch<RedrawPromptOut>(`${base(pid, fid)}/prompt${q}`);
}

// 그림 중 AI가 만드는 중인 것이 있는가(있으면 문제를 다시 불러 확인해야 한다).
export function isRedrawRunning(figures?: FigureOut[] | null): boolean {
  return (figures ?? []).some((f) => f.redraw?.state === 'running');
}
