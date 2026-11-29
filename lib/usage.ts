import { API_BASE, apiFetch } from '@/lib/api';
import type {
  ExamCompareOut,
  ExamUsageOut,
  LedgerOut,
  PricesOut,
  TodayUsageOut,
  UserUsageOut,
} from '@/lib/types';

// 오늘 남은 횟수·오늘 쓴 비용(내 것만).
export function getTodayUsage() {
  return apiFetch<TodayUsageOut>('/usage/today');
}

// 시험지 하나가 쓴 양(사진별 포함).
export function getExamUsage(examId: string) {
  return apiFetch<ExamUsageOut>(`/exams/${examId}/usage`);
}

// 기간 안의 시험지별 비교. days는 1~365.
export function compareExamUsage(days = 30, sort: 'cost' | 'tokens' | 'recent' = 'cost') {
  return apiFetch<ExamCompareOut>(`/usage/exams?days=${days}&sort=${sort}`);
}

// ---------- 개발자 전용(아니면 403) ----------
export interface LedgerFilters {
  days?: number; // 최근 며칠. 없으면 전체 기간
  exam_id?: string;
  call?: string; // segment | read | repair | redraw
  status?: string;
  model?: string;
}

function ledgerQuery(
  f: LedgerFilters,
  extra: Record<string, string | number | undefined> = {},
): string {
  const q = new URLSearchParams();
  if (f.days) q.set('since', new Date(Date.now() - f.days * 86_400_000).toISOString());
  for (const k of ['exam_id', 'call', 'status', 'model'] as const) {
    const v = f[k]?.trim();
    if (v) q.set(k, v);
  }
  for (const [k, v] of Object.entries(extra)) if (v !== undefined) q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : '';
}

// 호출 원장 한 쪽(최신순). cursor는 이전 쪽의 next_cursor.
export function getLedger(f: LedgerFilters, cursor?: number | null, limit = 100) {
  return apiFetch<LedgerOut>(
    `/usage/events${ledgerQuery(f, { limit, cursor: cursor ?? undefined })}`,
  );
}

// 최근 며칠 동안 계정(선생님)별 사용량과 원화 환산. 모든 계정이 대상이다.
export function getUserUsage(days = 30) {
  return apiFetch<UserUsageOut>(`/usage/users?days=${days}`);
}

// 비용 계산에 쓰는 단가표와 설정 오류.
export function getPrices() {
  return apiFetch<PricesOut>('/usage/prices');
}

// 같은 조건으로 CSV를 내려받는다. JSON 전용 apiFetch가 아니라 직접 fetch한다.
// truncated가 true면 서버가 최대 줄 수에서 잘랐다.
export async function downloadLedgerCsv(
  f: LedgerFilters,
): Promise<{ ok: boolean; status: number; truncated: boolean }> {
  const res = await fetch(`${API_BASE}/usage/events.csv${ledgerQuery(f)}`);
  if (!res.ok) return { ok: false, status: res.status, truncated: false };
  const truncated = res.headers.get('X-Usage-Truncated') === 'true';
  const name =
    /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ??
    'sheet-forge-usage.csv';
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { ok: true, status: res.status, truncated };
}
