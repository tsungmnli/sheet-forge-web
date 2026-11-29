import type { Metadata } from 'next';
import { Suspense } from 'react';

import { PageLoader } from '@/components/common/PageLoader';
import { DevToolsClient } from '@/components/page/DevTools';

export const metadata: Metadata = { title: '개발자 도구' };

// 필터를 주소(쿼리)에 담으므로 useSearchParams를 읽는 부분이 Suspense 안에 있어야 한다.
export default function DevToolsPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <DevToolsClient />
    </Suspense>
  );
}
