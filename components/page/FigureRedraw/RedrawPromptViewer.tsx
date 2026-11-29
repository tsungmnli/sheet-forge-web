'use client';

import { useState } from 'react';
import { Badge, Button, Code, Collapse, Group, Loader, Paper, Stack, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';

import { friendlyError } from '@/lib/api';
import { getRedrawPrompt } from '@/lib/redraw';
import type { RedrawPromptOut } from '@/lib/types';

// 개발자 전용: 지금 누르면 AI에 보낼 내용을 과금 없이 본다. 열 때와 [새로 읽기]를 누를 때만 불러온다.
// 개발자가 아니면 서버가 403을 주므로 이 칸 자체를 그리지 않는다.
export function RedrawPromptViewer({
  problemId,
  figureId,
  memo,
}: {
  problemId: string;
  figureId: string;
  memo: string;
}) {
  const [opened, { toggle }] = useDisclosure(false);
  const [data, setData] = useState<RedrawPromptOut | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hidden, setHidden] = useState(false);

  const load = async () => {
    setLoading(true);
    const res = await getRedrawPrompt(problemId, figureId, memo).catch(() => null);
    setLoading(false);
    if (!res) return setError('불러오지 못했어요. 연결을 확인해 주세요.');
    if (res.status === 403) return setHidden(true);
    if (res.data) {
      setData(res.data);
      setError(null);
    } else if (res.error) {
      setError(friendlyError(res.error));
    }
  };

  const onToggle = () => {
    if (!opened && !data) void load();
    toggle();
  };

  if (hidden) return null;

  return (
    <Paper withBorder radius="md" p="sm">
      <Group justify="space-between">
        <Text size="sm" fw={600}>
          보낼 내용 보기 (개발자)
        </Text>
        <Button size="compact-xs" variant="subtle" onClick={onToggle} aria-expanded={opened}>
          {opened ? '접기' : '보기'}
        </Button>
      </Group>
      <Collapse expanded={opened}>
        <Stack gap="xs" pt="xs">
          <Group gap="xs">
            <Button
              size="compact-xs"
              variant="default"
              loading={loading}
              onClick={() => void load()}
            >
              새로 읽기
            </Button>
            <Text size="xs" c="dimmed">
              지금 적은 메모로 다시 만들어 봐요. 과금되지 않아요.
            </Text>
          </Group>
          {error && (
            <Text size="xs" c="dimmed">
              {error}
            </Text>
          )}
          {!data && loading && <Loader size="xs" />}
          {data && (
            <>
              <Group gap={6}>
                {data.engine === 'fake' && (
                  <Badge size="sm" variant="light" color="yellow">
                    실제 호출이 아니에요
                  </Badge>
                )}
                <Badge size="sm" variant="light" color="gray">
                  {data.model}
                </Badge>
                <Badge size="sm" variant="light" color="gray">
                  prompt {data.prompt_version}
                </Badge>
              </Group>
              <Text size="xs" c="dimmed">
                글 {data.prompt_chars.toLocaleString('ko-KR')}자
                {data.image &&
                  ` · 그림 ${data.image.width ?? '?'}×${data.image.height ?? '?'} (${Math.round(data.image.bytes / 1024)}KB)`}
                {` · ${data.would_bill ? '과금돼요' : '과금 안 돼요'}`}
                {` · 오늘 ${data.remaining_today}번 남음`}
              </Text>
              {!data.can_request && data.blockers.length > 0 && (
                <Text size="xs" c="dimmed">
                  지금은 요청할 수 없어요: {data.blockers.join(', ')}
                </Text>
              )}
              <Code block style={{ maxHeight: 260, overflow: 'auto', whiteSpace: 'pre-wrap' }}>
                {data.prompt}
              </Code>
            </>
          )}
        </Stack>
      </Collapse>
    </Paper>
  );
}
