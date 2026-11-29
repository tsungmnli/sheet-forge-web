import type { Metadata } from 'next';
import { Suspense } from 'react';

import { PageLoader } from '@/components/common/PageLoader';
import { FigureRedrawClient } from '@/components/page/FigureRedraw';

export const metadata: Metadata = { title: 'AI로 깨끗하게 다시 그리기' };

type Params = Promise<{ id: string; problemId: string; figureId: string }>;

// Cache Components에서는 경로 변수(params)를 읽는 부분이 Suspense 안에 있어야 한다.
export default function FigureRedrawPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PageLoader />}>
      <FigureRedrawContent params={params} />
    </Suspense>
  );
}

async function FigureRedrawContent({ params }: { params: Params }) {
  const { id, problemId, figureId } = await params;
  return <FigureRedrawClient examId={id} problemId={problemId} figureId={figureId} />;
}
