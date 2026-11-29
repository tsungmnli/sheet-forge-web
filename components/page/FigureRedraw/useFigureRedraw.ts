'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { apiFetch, friendlyError } from '@/lib/api';
import { notify } from '@/lib/notify';
import { applyRedraw, discardRedraw, requestRedraw, undoRedraw } from '@/lib/redraw';
import type { ProblemOut } from '@/lib/types';

const DEFAULT_POLL_MS = 2000;
const RETRY_MS = 3000;
const NETWORK_MSG = '인터넷 연결이 불안정해요. 연결을 확인하고 다시 시도해 주세요.';

// 네트워크가 끊기면 fetch가 던져서 busy가 풀리지 않거나 확인이 멈춘다. 같은 모양의 오류로 바꿔 돌려준다.
async function guarded<T extends { data: unknown; error: unknown; status: number }>(
  call: () => Promise<T>,
): Promise<
  T | { data: null; error: { code: string; message: string; retryable: boolean }; status: number }
> {
  try {
    return await call();
  } catch {
    return {
      data: null,
      error: { code: 'NETWORK', message: NETWORK_MSG, retryable: true },
      status: 0,
    };
  }
}

// AI 복원 페이지의 데이터·동작. 그림 하나의 redraw 상태를 읽고(만드는 중이면 서버가 알려 준 시간마다 다시 읽는다),
// 요청·적용·버리기·되돌리기를 부른다. 문제 화면의 편집 상태(etag·자동 저장)와는 따로 일한다.
// onChanged: 하루 횟수나 비용이 바뀌었을 수 있는 동작 뒤에 부른다(오늘 사용량 다시 읽기).
export function useFigureRedraw(
  examId: string,
  problemId: string,
  figureId: string,
  onChanged: () => void,
) {
  const router = useRouter();
  const [problem, setProblem] = useState<ProblemOut | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const problemRef = useRef<ProblemOut | null>(null);
  const loadRef = useRef<() => Promise<void>>(async () => {});

  const figureOf = useCallback(
    (p: ProblemOut | null) => p?.content.figures?.find((f) => f.id === figureId) ?? null,
    [figureId],
  );

  // 받은 문제를 화면에 올리고, 만드는 중이면 다음 확인을 예약한다
  const accept = useCallback(
    (p: ProblemOut) => {
      problemRef.current = p;
      setProblem(p);
      setLoadError(null);
      if (timer.current) clearTimeout(timer.current);
      if (figureOf(p)?.redraw?.state === 'running') {
        timer.current = setTimeout(
          () => void loadRef.current(),
          p.poll_after_ms ?? DEFAULT_POLL_MS,
        );
      }
    },
    [figureOf],
  );

  const load = useCallback(async () => {
    const res = await guarded(() => apiFetch<ProblemOut>(`/problems/${problemId}`));
    if (!alive.current) return;
    if (res.data) {
      accept(res.data);
      return;
    }
    if (res.error) setLoadError(friendlyError(res.error));
    // 만드는 중에 연결이 잠깐 끊겨도 포기하지 않고 다시 확인한다
    if (figureOf(problemRef.current)?.redraw?.state === 'running') {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void loadRef.current(), RETRY_MS);
    }
  }, [problemId, accept, figureOf]);

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useEffect(() => {
    alive.current = true;
    // load는 응답을 기다린 뒤(await 다음)에만 setState를 부른다. 규칙이 비동기 경계를 보지 못해 끈다
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    return () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [load]);

  const problemUrl = `/exams/${examId}/problems/${problemId}`;

  // 동작 하나를 부르고 결과(문제 전체)를 반영한다. 성공하면 true.
  const act = useCallback(
    async (
      call: () => Promise<{
        data: ProblemOut | null;
        error: { message: string; code?: string } | null;
        status: number;
      }>,
    ) => {
      setBusy(true);
      const res = await guarded(call);
      if (!alive.current) return false;
      setBusy(false);
      onChanged(); // 횟수·비용이 달라졌을 수 있다(실패해도 한도가 돌아왔을 수 있다)
      if (res.data) {
        accept(res.data);
        return true;
      }
      const code = (res.error as { code?: string } | null)?.code;
      if (code === 'REDRAW_BUSY') {
        notify.info(
          '다른 화면(또는 다른 탭)에서 이미 AI가 만드는 중이에요. 진행 상황을 보여 드릴게요.',
        );
      } else if (res.error) {
        notify.error(friendlyError(res.error as Parameters<typeof friendlyError>[0]));
      }
      if (res.status === 409 || code === 'REDRAW_BUSY') void load(); // 다른 곳에서 상태가 바뀐 경우: 최신 상태로 다시 그린다
      return false;
    },
    [accept, load, onChanged],
  );

  const request = useCallback(
    (memo: string) => act(() => requestRedraw(problemId, figureId, memo)),
    [act, problemId, figureId],
  );

  // 적용하면 문제 화면으로 간다(문제 화면이 새로 불러온다)
  const apply = useCallback(async () => {
    if (await act(() => applyRedraw(problemId, figureId))) router.push(problemUrl);
  }, [act, problemId, figureId, router, problemUrl]);

  // 미리보기를 버린다. leave가 true면 문제 화면으로 간다. 만드는 중이면 취소다.
  const discard = useCallback(
    async (leave: boolean) => {
      if ((await act(() => discardRedraw(problemId, figureId))) && leave) router.push(problemUrl);
    },
    [act, problemId, figureId, router, problemUrl],
  );

  const undo = useCallback(
    () => act(() => undoRedraw(problemId, figureId)),
    [act, problemId, figureId],
  );

  return {
    problem,
    figure: figureOf(problem),
    loadError,
    busy,
    problemUrl,
    request,
    apply,
    discard,
    undo,
  };
}
