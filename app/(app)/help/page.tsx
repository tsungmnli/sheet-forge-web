import type { Metadata } from 'next';

import { HelpClient } from '@/components/page/Help';

export const metadata: Metadata = { title: '도움말' };

export default function HelpPage() {
  return <HelpClient />;
}
