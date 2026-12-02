import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, friendlyError } from '@/lib/api';
import type { ExamOut, PageListOut, ProblemListOut, ProblemListItemOut } from '@/lib/types';
import type { Exam, Problem, ProblemStatus } from '@/lib/examData';

const STATUS: Record<ProblemListItemOut['state'], ProblemStatus> = {
  not_read: 'unread',
  recognizing: 'reading',
  needs_review: 'needs_review',
  confirmed: 'confirmed',
  failed: 'failed',
};

export function useExam(examId: string) {
  const [exam, setExam] = useState<Exam | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 제목 같은 고치기는 If-Match에 이 값을 실어 보낸다
  const [etag, setEtag] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);

  // 이름 붙은 함수(run)로 만들어, 다음 읽기를 예약할 때 자기 자신을 가리킬 수 있게 한다
  const load = useCallback(
    async function run(): Promise<void> {
      if (timer.current) clearTimeout(timer.current);
      const [e, p, q] = await Promise.all([
        apiFetch<ExamOut>(`/exams/${examId}`),
        apiFetch<PageListOut>(`/exams/${examId}/pages`),
        apiFetch<ProblemListOut>(`/exams/${examId}/problems`),
      ]);
      if (!alive.current) return;
      if (!e.data) {
        setError(e.error ? friendlyError(e.error) : '시험지를 불러오지 못했어요.');
        return;
      }
      setError(null);
      setEtag(e.etag ?? null);
      setExam({
        id: e.data.id,
        title: e.data.title,
        studentName: e.data.student,
        memo: e.data.memo,
        sourceLabel: e.data.source_label ?? '',
        photos: (p.data?.items ?? []).map((pg, pi) => ({
          id: pg.id,
          name: `${pi + 1}쪽`,
          url: pg.thumb_url,
          regions: (q.data?.items ?? [])
            .filter((it) => it.page_id === pg.id)
            .map((it) => ({
              id: it.segment_id,
              number: it.number || '',
              kind: it.kind ?? null,
              bbox: it.bbox,
              status: STATUS[it.state],
            })),
        })),
        problems: (q.data?.items ?? []).map((it, i): Problem => ({
          id: it.segment_id,
          number: it.number || i + 1,
          kind: it.kind ?? null,
          status: STATUS[it.state],
          content: it.preview_tex || it.preview,
          problemId: it.problem_id,
          failReason: it.fail_reason ?? null,
        })),
      });
      const wait = q.data?.poll_after_ms ?? p.data?.poll_after_ms ?? e.data.poll_after_ms;
      if (wait) timer.current = setTimeout(run, wait);
    },
    [examId],
  );

  useEffect(() => {
    alive.current = true;
    load();
    return () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [load]);

  return { exam, error, etag, reload: load };
}
