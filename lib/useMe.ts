'use client';

import { useEffect, useState } from 'react';

import { getMe } from '@/lib/auth';
import type { MeOut } from '@/lib/types';

// 로그인한 사람. 계정이 바뀌어도 이전 값이 남지 않도록 화면마다 새로 읽는다(저장해 두지 않는다).
// role은 화면에서 무엇을 보일지만 정한다. 실제 접근은 서버가 403으로 막는다.
export function useMe() {
  const [me, setMe] = useState<MeOut | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await getMe();
      if (cancelled) return;
      setMe(res.data ?? null);
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { me, loaded, isDeveloper: me?.role === 'developer' };
}
