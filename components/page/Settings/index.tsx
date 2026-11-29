'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Anchor,
  Badge,
  Group,
  Loader,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  Title,
} from '@mantine/core';

import { friendlyError } from '@/lib/api';
import { resetsAtText, timesText } from '@/lib/format';
import type { ExamCompareOut } from '@/lib/types';
import { compareExamUsage } from '@/lib/usage';
import { useMe } from '@/lib/useMe';
import { useTodayUsage } from '@/lib/useTodayUsage';

type Sort = 'tokens' | 'recent';

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });
}

// 설정 > 사용량: 오늘 남은 횟수와 시험지별 AI 사용 비교. 금액은 추정값이고 강조색을 쓰지 않는다.
export function SettingsClient() {
  const { today } = useTodayUsage();
  const { isDeveloper } = useMe();
  const [days, setDays] = useState('30');
  const [sort, setSort] = useState<Sort>('tokens');
  const [data, setData] = useState<ExamCompareOut | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 지금 조건의 응답을 받았는지로 '불러오는 중'을 정한다(effect 안에서 setState를 바로 부르지 않게)
  const key = `${days}|${sort}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loading = loadedKey !== key;

  useEffect(() => {
    let alive = true;
    void compareExamUsage(Number(days), sort).then((res) => {
      if (!alive) return;
      setLoadedKey(`${days}|${sort}`);
      if (res.data) {
        setData(res.data);
        setError(null);
      } else if (res.error) {
        setError(friendlyError(res.error));
      }
    });
    return () => {
      alive = false;
    };
  }, [days, sort]);

  // 선생님에게는 금액·토큰이 아니라 하루 한도와 같은 단위(그림 다시 그리기 횟수)만 보여 준다. 원화는 개발자 도구에서 본다.
  const redraws = (e: ExamCompareOut['exams'][number]) =>
    e.by_call.find((c) => c.call === 'redraw')?.calls ?? 0;
  const empty = !!data && data.total.calls === 0 && data.exams.length === 0;

  return (
    <Stack gap="lg" maw={720} pb={64}>
      <Group justify="space-between" align="baseline">
        <Title order={3} size="h4">
          설정
        </Title>
        {isDeveloper && (
          <Anchor component={Link} href="/settings/dev" size="sm">
            개발자 도구 ›
          </Anchor>
        )}
      </Group>

      <Paper withBorder radius="md" p="md">
        <Stack gap={6}>
          <Text fw={600} size="sm">
            오늘
          </Text>
          {today ? (
            <>
              <Text size="sm">
                그림 다시 그리기 {timesText(today.redraw.remaining)} 남음 ({today.redraw.limit}번
                중)
              </Text>
              <Text size="sm">
                읽기 {timesText(today.read.remaining)} 남음 ({today.read.limit}번 중)
              </Text>
              <Text size="sm" c="dimmed">
                {resetsAtText(today.resets_at)}에 다시 생겨요.
              </Text>
            </>
          ) : (
            <Loader size="xs" />
          )}
        </Stack>
      </Paper>

      <Stack gap="sm">
        <Group justify="space-between" gap="sm" wrap="wrap">
          <Text fw={600} size="sm">
            시험지별 사용량
          </Text>
          <Group gap="xs">
            <SegmentedControl
              size="xs"
              value={days}
              onChange={setDays}
              data={[
                { value: '7', label: '7일' },
                { value: '30', label: '30일' },
                { value: '90', label: '90일' },
              ]}
            />
            <SegmentedControl
              size="xs"
              value={sort}
              onChange={(v) => setSort(v as Sort)}
              data={[
                { value: 'tokens', label: '많이 쓴 순' },
                { value: 'recent', label: '최근순' },
              ]}
            />
          </Group>
        </Group>

        {error && (
          <Alert color="gray" variant="light">
            {error}
          </Alert>
        )}
        {loading && !data && (
          <Group justify="center" py={32}>
            <Loader size="sm" />
          </Group>
        )}
        {empty && (
          <Text size="sm" c="dimmed" py="md">
            아직 AI를 쓴 시험지가 없어요.
          </Text>
        )}

        {data && !empty && (
          <Stack gap="xs" style={{ opacity: loading ? 0.6 : 1 }} aria-busy={loading}>
            {data.exams.map((e) => {
              const opened = e.state === 'active';
              const last = formatDate(e.last_used_at);
              const body = (
                <Group justify="space-between" wrap="nowrap" gap="md" align="flex-start">
                  <Stack gap={2} style={{ minWidth: 0 }}>
                    <Group gap={6} wrap="nowrap">
                      <Text size="sm" fw={500} truncate>
                        {e.title ?? '삭제된 시험지'}
                      </Text>
                      {e.state === 'trash' && (
                        <Badge size="xs" variant="light" color="gray">
                          휴지통
                        </Badge>
                      )}
                      {e.state === 'purged' && (
                        <Badge size="xs" variant="light" color="gray">
                          삭제됨
                        </Badge>
                      )}
                    </Group>
                    <Text size="sm" c="dimmed">
                      {[e.student, last && `마지막 사용 ${last}`].filter(Boolean).join(' · ')}
                    </Text>
                  </Stack>
                  <Text size="sm" style={{ flexShrink: 0 }}>
                    {redraws(e) > 0 ? `그림 다시 그리기 ${timesText(redraws(e))}` : '읽기만 사용'}
                  </Text>
                </Group>
              );
              return opened ? (
                <Paper
                  key={e.exam_id}
                  withBorder
                  radius="md"
                  p="sm"
                  component={Link}
                  href={`/exams/${e.exam_id}`}
                >
                  {body}
                </Paper>
              ) : (
                <Paper key={e.exam_id} withBorder radius="md" p="sm">
                  {body}
                </Paper>
              );
            })}
            {data.others.exam_count > 0 && (
              <Text size="sm" c="dimmed" px="sm">
                그 밖의 시험지 {data.others.exam_count}개
              </Text>
            )}
          </Stack>
        )}

        <Text size="xs" c="dimmed">
          최근 {data?.days ?? days}일 동안 그림 다시 그리기를 쓴 횟수예요.
        </Text>
      </Stack>
    </Stack>
  );
}
