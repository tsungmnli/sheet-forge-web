'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { apiFetch, friendlyError } from '@/lib/api';
import { notify } from '@/lib/notify';
import { undoRedraw } from '@/lib/redraw';
import type { ProblemOut } from '@/lib/types';
import { notifyChanged, type useProblemData } from './useProblemData';

type ProblemData = ReturnType<typeof useProblemData>;

const CONFIRMED_MESSAGE = '확인 완료한 문제는 그림을 바꿀 수 없어요.';
const BUSY_MESSAGE = '문제를 불러오는 중이에요. 잠시 후 다시 시도해 주세요.';

// 그림 동작의 안내는 알림으로 띄운다
const warnFigure = (message: string) => notify.warn(message);

// 그림 동작: 정리 세기, 낙서 지우개 저장·되돌리기, 범위 고치기, 추가, 되살리기, 삭제.
// 로직은 Vite 버전 그대로다. 같은 문구는 위 상수로만 모았다.
export function useProblemFigures(problemId: string, data: ProblemData) {
  const { problem, setProblem, etag, updateEtag, setBlockers, loadProblem, pollTimerRef } = data;

  const [figureBusy, setFigureBusy] = useState(false);
  // 그림을 지운 직후 잠깐 보이는 "되돌리기" 알림(지운 그림은 서버가 보관하므로 이후에도 목록에서 되살릴 수 있다)
  const undoToastRef = useRef<string | null>(null);
  const dismissUndo = useCallback(() => {
    if (undoToastRef.current) notify.dismiss(undoToastRef.current);
    undoToastRef.current = null;
  }, []);

  // 다른 문제로 넘어가거나 화면을 나가면 알림을 거둔다(되살리기가 엉뚱한 문제에 적용되는 것을 막는다)
  useEffect(() => dismissUndo, [problemId, dismissUndo]);

  // --- 그림 정리(세기·색 처리 고르기): 즉시 반영. color를 안 보내면 서버가 지금 값을 그대로 둔다 ---
  const pickFigureLevel = useCallback(
    async (fid: string, level: number, color?: 'keep' | 'erase', hues?: number[]) => {
      if (!problem || !etag) return;
      setFigureBusy(true);
      const res = await apiFetch<ProblemOut>(
        `/problems/${problem.id}/figures/${fid}/${hues ? 'erase-colors' : 'clean-level'}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'If-Match': etag },
          body: JSON.stringify(hues ? { level, hues } : color ? { level, color } : { level }),
        },
      );
      setFigureBusy(false);
      if (res.status === 409) {
        if (res.error?.code === 'PROBLEM_CONFIRMED') {
          warnFigure(CONFIRMED_MESSAGE);
        } else {
          warnFigure(BUSY_MESSAGE);
        }
        return;
      }
      if (res.status === 412) {
        notifyChanged();
        await loadProblem();
        return;
      }
      if (res.data) {
        updateEtag(res.etag || res.data.version.toString());
        setProblem(res.data);
        setBlockers(res.data.checks.blockers);
      } else if (res.error) {
        warnFigure(friendlyError(res.error));
      }
    },
    [problem, etag, loadProblem, updateEtag, setProblem, setBlockers],
  );

  // --- 낙서 지우개: 지운 결과 저장·되돌리기. 즉시 반영하고, 성공하면 true ---
  const callFigureErased = useCallback(
    async (fid: string, init: RequestInit): Promise<boolean> => {
      if (!problem || !etag) return false;
      setFigureBusy(true);
      const res = await apiFetch<ProblemOut>(`/problems/${problem.id}/figures/${fid}/erased`, {
        ...init,
        headers: { 'If-Match': etag },
      });
      setFigureBusy(false);
      if (res.status === 409) {
        if (res.error?.code === 'PROBLEM_CONFIRMED') {
          warnFigure(CONFIRMED_MESSAGE);
        } else if (res.error?.code === 'PROBLEM_BUSY') {
          warnFigure(BUSY_MESSAGE);
        } else if (res.error) {
          warnFigure(friendlyError(res.error));
        }
        return false;
      }
      if (res.status === 412) {
        notifyChanged();
        await loadProblem();
        return false;
      }
      if (res.data) {
        updateEtag(res.etag || res.data.version.toString());
        setProblem(res.data);
        setBlockers(res.data.checks.blockers);
        return true;
      }
      if (res.error) warnFigure(friendlyError(res.error));
      return false;
    },
    [problem, etag, loadProblem, updateEtag, setProblem, setBlockers],
  );

  const saveFigureErased = useCallback(
    (fid: string, blob: Blob) => {
      const form = new FormData();
      form.append('image', blob, 'erased.png');
      return callFigureErased(fid, { method: 'PUT', body: form });
    },
    [callFigureErased],
  );

  const resetFigureErased = useCallback(
    (fid: string) => callFigureErased(fid, { method: 'DELETE' }),
    [callFigureErased],
  );

  // --- 그림 범위 고치기: 202 + 폴링 ---
  const editFigureRegion = useCallback(
    async (fid: string, bbox: number[]) => {
      if (!problem || !etag) return;
      setFigureBusy(true);
      const res = await apiFetch<ProblemOut>(`/problems/${problem.id}/figures/${fid}/region`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'If-Match': etag },
        body: JSON.stringify({ bbox }),
      });
      if (res.status === 409) {
        setFigureBusy(false);
        if (res.error?.code === 'PROBLEM_CONFIRMED') {
          warnFigure(CONFIRMED_MESSAGE);
        } else {
          warnFigure(BUSY_MESSAGE);
        }
        return;
      }
      if (res.status === 412) {
        setFigureBusy(false);
        notifyChanged();
        await loadProblem();
        return;
      }
      if (res.data) {
        updateEtag(res.etag || res.data.version.toString());
        setProblem(res.data);
        setBlockers(res.data.checks.blockers);
      } else if (res.error) {
        setFigureBusy(false);
        warnFigure(friendlyError(res.error));
        return;
      }
      // 202 + poll_after_ms 로 ready까지 폴링
      const pollData = res.data || problem;
      const pollAfter = pollData?.poll_after_ms ?? 1500;
      const pollFig = async () => {
        const r = await apiFetch<ProblemOut>(`/problems/${problem.id}`);
        if (r.data) {
          updateEtag(r.etag || r.data.version.toString());
          setProblem(r.data);
          setBlockers(r.data.checks.blockers);
          const fig = r.data.content.figures?.find((f) => f.id === fid);
          if (fig && fig.state === 'processing') {
            pollTimerRef.current = setTimeout(() => pollFig(), r.data?.poll_after_ms ?? pollAfter);
          } else {
            setFigureBusy(false);
          }
        } else {
          setFigureBusy(false);
        }
      };
      pollTimerRef.current = setTimeout(() => pollFig(), pollAfter);
    },
    [problem, etag, loadProblem, updateEtag, setProblem, setBlockers, pollTimerRef],
  );

  // --- 그림 추가: 202 + 폴링 ---
  const addFigure = useCallback(
    async (placement: 'after_stem' | 'after_choices') => {
      if (!problem || !etag) return;
      setFigureBusy(true);
      const res = await apiFetch<ProblemOut>(`/problems/${problem.id}/figures`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'If-Match': etag },
        body: JSON.stringify({
          bbox: [0.1, 0.1, 0.9, 0.9],
          placement,
          width_mm: 60,
        }),
      });
      if (res.status === 409) {
        setFigureBusy(false);
        if (res.error?.code === 'PROBLEM_CONFIRMED') {
          warnFigure(CONFIRMED_MESSAGE);
        } else {
          warnFigure(BUSY_MESSAGE);
        }
        return;
      }
      if (res.status === 412) {
        setFigureBusy(false);
        notifyChanged();
        await loadProblem();
        return;
      }
      if (res.data) {
        updateEtag(res.etag || res.data.version.toString());
        setProblem(res.data);
        setBlockers(res.data.checks.blockers);
      } else if (res.error) {
        setFigureBusy(false);
        warnFigure(friendlyError(res.error));
        return;
      }
      const pollData = res.data || problem;
      const pollAfter = pollData?.poll_after_ms ?? 1500;
      const pollAll = async () => {
        const r = await apiFetch<ProblemOut>(`/problems/${problem.id}`);
        if (r.data) {
          updateEtag(r.etag || r.data.version.toString());
          setProblem(r.data);
          setBlockers(r.data.checks.blockers);
          const anyProcessing = r.data.content.figures?.some((f) => f.state === 'processing');
          if (anyProcessing) {
            pollTimerRef.current = setTimeout(() => pollAll(), r.data?.poll_after_ms ?? pollAfter);
          } else {
            setFigureBusy(false);
          }
        } else {
          setFigureBusy(false);
        }
      };
      pollTimerRef.current = setTimeout(() => pollAll(), pollAfter);
    },
    [problem, etag, loadProblem, updateEtag, setProblem, setBlockers, pollTimerRef],
  );

  // --- 지운 그림 되살리기 ---
  const restoreFigure = useCallback(
    async (fid: string) => {
      if (!problem) return;
      setFigureBusy(true);
      const res = await apiFetch<ProblemOut>(`/problems/${problem.id}/figures/${fid}/restore`, {
        method: 'POST',
      });
      setFigureBusy(false);
      if (res.error) {
        warnFigure(friendlyError(res.error));
        return;
      }
      if (res.data) {
        updateEtag(res.etag || res.data.version.toString());
        setProblem(res.data);
        setBlockers(res.data.checks.blockers);
        dismissUndo();
      }
    },
    [problem, updateEtag, setProblem, setBlockers, dismissUndo],
  );

  // --- 지운 그림을 목록에서 완전히 없애기(되살릴 수 없다) ---
  const discardRemovedFigure = useCallback(
    async (fid: string) => {
      if (!problem) return;
      setFigureBusy(true);
      const res = await apiFetch<ProblemOut>(`/problems/${problem.id}/removed-figures/${fid}`, {
        method: 'DELETE',
      });
      setFigureBusy(false);
      if (res.error) {
        warnFigure(friendlyError(res.error));
        return;
      }
      if (res.data) {
        updateEtag(res.etag || res.data.version.toString());
        setProblem(res.data);
        setBlockers(res.data.checks.blockers);
      }
    },
    [problem, updateEtag, setProblem, setBlockers],
  );

  // --- AI로 다시 그린 그림 되돌리기: 적용 직전의 편집본(지우개 작업 포함)으로 돌아간다. 성공하면 true ---
  const undoFigureRedraw = useCallback(
    async (fid: string): Promise<boolean> => {
      if (!problem) return false;
      setFigureBusy(true);
      const res = await undoRedraw(problem.id, fid);
      setFigureBusy(false);
      if (res.data) {
        updateEtag(res.etag || res.data.version.toString());
        setProblem(res.data);
        setBlockers(res.data.checks.blockers);
        return true;
      }
      if (res.error) warnFigure(friendlyError(res.error));
      return false;
    },
    [problem, updateEtag, setProblem, setBlockers],
  );

  // --- 선택지 그림 나누기 / 풀기: 응답은 갱신된 문제. 성공하면 true ---
  const callChoiceSplit = useCallback(
    async (path: string, method: 'PUT' | 'DELETE', body?: unknown): Promise<boolean> => {
      if (!problem || !etag) return false;
      setFigureBusy(true);
      const res = await apiFetch<ProblemOut>(`/problems/${problem.id}${path}`, {
        method,
        headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), 'If-Match': etag },
        body: body ? JSON.stringify(body) : undefined,
      });
      setFigureBusy(false);
      if (res.status === 409) {
        warnFigure(res.error?.code === 'PROBLEM_CONFIRMED' ? CONFIRMED_MESSAGE : BUSY_MESSAGE);
        return false;
      }
      if (res.status === 412) {
        notifyChanged();
        await loadProblem();
        return false;
      }
      if (res.data) {
        updateEtag(res.etag || res.data.version.toString());
        setProblem(res.data);
        setBlockers(res.data.checks.blockers);
        return true;
      }
      if (res.error) warnFigure(friendlyError(res.error));
      return false;
    },
    [problem, etag, loadProblem, updateEtag, setProblem, setBlockers],
  );

  const splitFigureIntoChoices = useCallback(
    (fid: string, boxes: number[][], widthMm?: number) =>
      callChoiceSplit(`/figures/${fid}/choice-split`, 'PUT', {
        boxes,
        ...(widthMm ? { width_mm: widthMm } : {}),
      }),
    [callChoiceSplit],
  );

  const clearChoiceSplit = useCallback(
    () => callChoiceSplit('/choice-split', 'DELETE'),
    [callChoiceSplit],
  );

  // --- 그림 삭제 ---
  const deleteFigure = useCallback(
    async (fid: string) => {
      if (!problem || !etag) return;
      setFigureBusy(true);
      const res = await apiFetch<ProblemOut>(`/problems/${problem.id}/figures/${fid}`, {
        method: 'DELETE',
        headers: { 'If-Match': etag },
      });
      setFigureBusy(false);
      if (res.status === 409) {
        if (res.error?.code === 'PROBLEM_CONFIRMED') {
          warnFigure(CONFIRMED_MESSAGE);
        } else {
          warnFigure(BUSY_MESSAGE);
        }
        return;
      }
      if (res.status === 412) {
        notifyChanged();
        await loadProblem();
        return;
      }
      if (res.data) {
        updateEtag(res.etag || res.data.version.toString());
        setProblem(res.data);
        setBlockers(res.data.checks.blockers);
        dismissUndo();
        undoToastRef.current = notify.undo('그림을 지웠어요', () => restoreFigure(fid));
      } else if (res.error) {
        warnFigure(friendlyError(res.error));
      }
    },
    [problem, etag, loadProblem, updateEtag, setProblem, setBlockers, restoreFigure, dismissUndo],
  );

  return {
    figureBusy,
    pickFigureLevel,
    saveFigureErased,
    resetFigureErased,
    editFigureRegion,
    addFigure,
    restoreFigure,
    discardRemovedFigure,
    deleteFigure,
    undoFigureRedraw,
    splitFigureIntoChoices,
    clearChoiceSplit,
  };
}
