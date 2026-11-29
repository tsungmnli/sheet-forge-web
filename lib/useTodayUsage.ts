'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { friendlyError } from '@/lib/api';
import { getTodayUsage } from '@/lib/usage';
import type { TodayUsageOut } from '@/lib/types';

// 오늘 남은 횟수·비용. 화면에 들어올 때, 탭이 다시 보일 때 알아서 읽고,
// 요청·취소처럼 값이 바뀌는 동작 뒤에는 호출한 쪽이 refresh()를 부른다.
// 읽기에 실패해도 마지막으로 받은 값은 그대로 둔다.
export function useTodayUsage() {
  const [today, setToday] = useState<TodayUsageOut | null>(null);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  const inflight = useRef(false);

  const refresh = useCallback(async () => {
    if (inflight.current) return;
    inflight.current = true;
    try {
      const res = await getTodayUsage();
      if (!alive.current) return;
      if (res.data) {
        setToday(res.data);
        setError(null);
      } else if (res.error) {
        setError(friendlyError(res.error));
      }
    } finally {
      inflight.current = false;
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    void refresh();
    const onBack = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onBack);
    window.addEventListener('focus', onBack);
    return () => {
      alive.current = false;
      document.removeEventListener('visibilitychange', onBack);
      window.removeEventListener('focus', onBack);
    };
  }, [refresh]);

  return { today, error, refresh };
}
