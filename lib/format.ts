import type { TodayUsageOut } from '@/lib/types';

// "오늘 3번 남음"
export function remainingText(remaining: number): string {
  return `오늘 ${Math.max(remaining, 0)}번 남음`;
}

// 다시 그리기 버튼 옆 한 줄: "오늘 3번 남음". 선생님에게는 금액이 아니라 횟수만 보여 준다(금액은 개발자 화면에만). 아직 못 불렀으면 빈 문자열.
export function redrawHint(today: TodayUsageOut | null | undefined): string {
  return today ? remainingText(today.redraw.remaining) : '';
}

// 오늘 다 썼는가(버튼을 막아야 한다).
export function isRedrawExhausted(today: TodayUsageOut | null | undefined): boolean {
  return !!today && today.redraw.remaining <= 0;
}

// "3번"
export function timesText(count: number): string {
  return `${count}번`;
}

// 확인창을 띄울 때: 오늘 처음 쓰거나 남은 횟수가 3 이하일 때만
export function shouldConfirmRedraw(today: TodayUsageOut | null | undefined): boolean {
  if (!today) return false;
  return today.redraw.used === 0 || today.redraw.remaining <= 3;
}

// 한도가 다시 차는 시각: "내일 오전 0시" (한국 시간)
export function resetsAtText(iso: string | null | undefined): string {
  const fallback = '내일 오전 0시';
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return fallback;
  const tz = 'Asia/Seoul';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  const ymd = (x: Date) => x.toLocaleDateString('en-CA', { timeZone: tz });
  const dayWord = ymd(d) === ymd(new Date()) ? '오늘' : '내일';
  const hh = h < 12 ? h : h === 12 ? 12 : h - 12;
  return `${dayWord} ${h < 12 ? '오전' : '오후'} ${hh}시${m ? ` ${m}분` : ''}`;
}
