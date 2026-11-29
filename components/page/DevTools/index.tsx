'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { notFound, usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Collapse,
  Group,
  Loader,
  Paper,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';

import { friendlyError } from '@/lib/api';
import { notify } from '@/lib/notify';
import type { LedgerItemOut, PricesOut, TokenTotalOut, UserUsageOut } from '@/lib/types';
import {
  downloadLedgerCsv,
  getLedger,
  getPrices,
  getUserUsage,
  type LedgerFilters,
} from '@/lib/usage';
import { useMe } from '@/lib/useMe';

const DAY_OPTIONS = [
  { value: '1', label: '최근 1일' },
  { value: '7', label: '최근 7일' },
  { value: '30', label: '최근 30일' },
  { value: '90', label: '최근 90일' },
  { value: 'all', label: '전체 기간' },
];
const CALL_OPTIONS = [
  { value: 'segment', label: 'segment' },
  { value: 'read', label: 'read' },
  { value: 'repair', label: 'repair' },
  { value: 'redraw', label: 'redraw' },
];

// 주소의 쿼리에서 원장 필터를 읽는다(없으면 최근 7일)
function parseFilters(qs: string): LedgerFilters {
  const sp = new URLSearchParams(qs);
  const days = sp.get('days') ?? '7';
  return {
    days: days === 'all' ? undefined : Number(days) || 7,
    exam_id: sp.get('exam_id') ?? '',
    call: sp.get('call') ?? '',
    status: sp.get('status') ?? '',
    model: sp.get('model') ?? '',
  };
}

// 1달러 이상은 센트까지, 그보다 작으면 소수 넷째 자리까지. 아주 작은 값은 0으로 보이지 않게 따로 적는다
const usd = (v: number | null) => {
  if (v == null) return '-';
  if (v === 0) return '$0';
  if (v < 0.0001) return '<$0.0001';
  return `$${v.toFixed(v >= 1 ? 2 : 4)}`;
};
const when = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

// 개발자 도구: 호출 원장, CSV, 단가표. 접근은 서버가 403으로 막고, 화면은 403이면 없는 페이지처럼 보인다.
export function DevToolsClient() {
  const { loaded, isDeveloper } = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const qs = sp.toString();

  // 필터는 주소에서 읽는다(새로고침·공유해도 유지)
  const [draft, setDraft] = useState(() => {
    const f = parseFilters(qs);
    return {
      days: sp.get('days') ?? '7',
      exam_id: f.exam_id ?? '',
      call: f.call ?? '',
      status: f.status ?? '',
      model: f.model ?? '',
    };
  });

  const [items, setItems] = useState<LedgerItemOut[]>([]);
  const [total, setTotal] = useState<TokenTotalOut | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [loadedQs, setLoadedQs] = useState<string | null>(null); // 응답을 받은 조건. qs와 다르면 불러오는 중
  const loading = loadedQs !== qs;
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [csvBusy, setCsvBusy] = useState(false);
  const [prices, setPrices] = useState<PricesOut | null>(null);
  const [priceOpen, { toggle: togglePrice }] = useDisclosure(false);
  const seq = useRef(0);

  // 계정별 사용량(기간은 원장과 따로 고른다)
  const [userDays, setUserDays] = useState('30');
  const [userUsage, setUserUsage] = useState<UserUsageOut | null>(null);
  const [loadedUserDays, setLoadedUserDays] = useState<string | null>(null);
  const userLoading = loadedUserDays !== userDays;
  const [userError, setUserError] = useState<string | null>(null);
  useEffect(() => {
    if (!isDeveloper) return;
    let alive = true;
    void getUserUsage(Number(userDays)).then((res) => {
      if (!alive) return;
      setLoadedUserDays(userDays);
      if (res.status === 403) return setForbidden(true);
      if (res.data) {
        setUserUsage(res.data);
        setUserError(null);
      } else if (res.error) {
        setUserError(friendlyError(res.error));
      }
    });
    return () => {
      alive = false;
    };
  }, [userDays, isDeveloper]);

  // 조건이 바뀌면 첫 쪽부터 다시 읽는다(늦게 도착한 이전 요청은 버린다)
  useEffect(() => {
    if (!isDeveloper) return;
    const id = ++seq.current;
    void getLedger(parseFilters(qs)).then((res) => {
      if (id !== seq.current) return;
      setLoadedQs(qs);
      if (res.status === 403) return setForbidden(true);
      if (res.data) {
        setItems(res.data.items);
        setTotal(res.data.total);
        setCursor(res.data.next_cursor);
        setError(null);
      } else if (res.error) {
        setError(friendlyError(res.error));
      }
    });
  }, [qs, isDeveloper]);

  useEffect(() => {
    if (!isDeveloper) return;
    void getPrices().then((res) => {
      if (res.status === 403) return setForbidden(true);
      if (res.data) setPrices(res.data);
    });
  }, [isDeveloper]);

  const loadMore = useCallback(async () => {
    if (cursor == null) return;
    const id = seq.current;
    setMore(true);
    const res = await getLedger(parseFilters(qs), cursor);
    if (id !== seq.current) return;
    setMore(false);
    if (res.data) {
      setItems((prev) => [...prev, ...res.data!.items]);
      setCursor(res.data.next_cursor);
    } else if (res.error) {
      notify.error(friendlyError(res.error));
    }
  }, [cursor, qs]);

  const apply = () => {
    const q = new URLSearchParams();
    if (draft.days !== '7') q.set('days', draft.days);
    for (const k of ['exam_id', 'call', 'status', 'model'] as const) {
      const v = draft[k].trim();
      if (v) q.set(k, v);
    }
    const s = q.toString();
    router.replace(s ? `${pathname}?${s}` : pathname);
  };

  const csv = async () => {
    setCsvBusy(true);
    const res = await downloadLedgerCsv(parseFilters(qs));
    setCsvBusy(false);
    if (res.status === 403) return setForbidden(true);
    if (!res.ok) return notify.error('CSV를 내려받지 못했어요. 잠시 후 다시 시도해 주세요.');
    if (res.truncated) notify.warn('5만 줄에서 잘렸어요. 기간을 나눠서 받아 주세요.');
  };

  // 개발자가 아니면 없는 페이지처럼 보인다
  if ((loaded && !isDeveloper) || forbidden) notFound();
  if (!loaded) {
    return (
      <Group justify="center" py={64}>
        <Loader size="sm" />
      </Group>
    );
  }

  const unpriced = prices?.models.filter((m) => !m.priced) ?? [];

  return (
    <Stack gap="lg" pb={64}>
      <Group justify="space-between" align="baseline">
        <Title order={3} size="h4">
          개발자 도구
        </Title>
        <Anchor component={Link} href="/settings" size="sm">
          ‹ 설정으로
        </Anchor>
      </Group>

      {prices?.config_error && (
        <Alert color="yellow" variant="light" title="단가 설정 오류">
          {prices.config_error}
        </Alert>
      )}
      {unpriced.length > 0 && (
        <Alert color="yellow" variant="light" title="단가가 없는 모델이 있어요">
          {unpriced.map((m) => `${m.use}: ${m.model}`).join(', ')} — 이 호출의 비용은 계산에서
          빠져요.
        </Alert>
      )}

      <Paper withBorder radius="md" p="md">
        <Stack gap="sm">
          <Group justify="space-between" align="flex-end">
            <Text fw={600} size="sm">
              계정별 사용량
            </Text>
            <Select
              size="xs"
              w={130}
              allowDeselect={false}
              aria-label="기간"
              data={DAY_OPTIONS.filter((o) => o.value !== 'all' && o.value !== '1')}
              value={userDays}
              onChange={(v) => setUserDays(v ?? '30')}
            />
          </Group>
          {userError && (
            <Alert color="gray" variant="light">
              {userError}
            </Alert>
          )}
          {userLoading && !userUsage && <Loader size="xs" />}
          {userUsage && (
            <Stack gap="xs" style={{ opacity: userLoading ? 0.6 : 1 }} aria-busy={userLoading}>
              <Text size="sm" aria-live="polite">
                최근 {userUsage.days}일 합계{' '}
                {`${userUsage.unpriced.length > 0 ? '최소 ' : '약 '}${usd(userUsage.total.cost_usd)}`}{' '}
                · {userUsage.total.calls.toLocaleString('ko-KR')}건
              </Text>
              {userUsage.unpriced.length > 0 && (
                <Alert
                  color="yellow"
                  variant="light"
                  title="단가가 없어 합계에서 빠진 호출이 있어요"
                >
                  {userUsage.unpriced
                    .map((u) => `${u.call}: ${u.model} ${u.calls.toLocaleString('ko-KR')}건`)
                    .join(', ')}
                  {' — 실제 비용은 이 금액보다 커요.'}
                </Alert>
              )}
              {userUsage.users.length === 0 ? (
                <Text size="sm" c="dimmed" py="xs">
                  이 기간에 AI를 쓴 계정이 없어요.
                </Text>
              ) : (
                <Table.ScrollContainer minWidth={560}>
                  <Table fz="xs" withRowBorders>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>계정</Table.Th>
                        <Table.Th ta="right">다시 그리기</Table.Th>
                        <Table.Th ta="right">호출</Table.Th>
                        <Table.Th ta="right">토큰</Table.Th>
                        <Table.Th ta="right">비용</Table.Th>
                        <Table.Th>마지막 사용</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {userUsage.users.map((u) => (
                        <Table.Tr key={u.owner_id}>
                          <Table.Td title={u.owner_id}>
                            {u.email ?? u.owner_id.slice(0, 8)}
                            {u.role === 'developer' && (
                              <Badge size="xs" color="gray" ml={6}>
                                개발자
                              </Badge>
                            )}
                          </Table.Td>
                          <Table.Td ta="right">{u.redraw_calls}</Table.Td>
                          <Table.Td ta="right">{u.total.calls.toLocaleString('ko-KR')}</Table.Td>
                          <Table.Td ta="right">
                            {u.total.total_tokens.toLocaleString('ko-KR')}
                          </Table.Td>
                          <Table.Td ta="right">
                            {usd(u.total.cost_usd)}
                            {u.total.unpriced_calls > 0 && (
                              <Tooltip
                                label={`단가 없는 호출 ${u.total.unpriced_calls}건은 빠진 금액이에요`}
                                withArrow
                              >
                                <Text span inherit c="yellow.8" style={{ cursor: 'help' }}>
                                  {' +'}
                                </Text>
                              </Tooltip>
                            )}
                          </Table.Td>
                          <Table.Td>{u.last_used_at ? when(u.last_used_at) : '-'}</Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </Table.ScrollContainer>
              )}
              {userUsage.others_users > 0 && (
                <Text size="xs" c="dimmed">
                  그 밖의 계정 {userUsage.others_users}개는 목록에서 빠졌어요(합계에는 들어 있어요).
                </Text>
              )}
              <Text size="xs" c="dimmed">
                서버가 기록한 호출만 센 추정값이고, 청구액은 Google 콘솔이 기준이에요.
                {' 비용 칸의 +는 단가 없는 호출이 있어 더 클 수 있다는 뜻이에요.'}
              </Text>
            </Stack>
          )}
        </Stack>
      </Paper>

      <Paper withBorder radius="md" p="md">
        <Stack gap="sm">
          <Text fw={600} size="sm">
            호출 원장
          </Text>
          <Group gap="xs" align="flex-end" wrap="wrap">
            <Select
              label="기간"
              size="xs"
              w={130}
              allowDeselect={false}
              data={DAY_OPTIONS}
              value={draft.days}
              onChange={(v) => setDraft((d) => ({ ...d, days: v ?? '7' }))}
            />
            <TextInput
              label="시험지 ID"
              size="xs"
              w={190}
              value={draft.exam_id}
              onChange={(e) => setDraft((d) => ({ ...d, exam_id: e.currentTarget.value }))}
            />
            <Select
              label="호출 종류"
              size="xs"
              w={120}
              clearable
              data={CALL_OPTIONS}
              value={draft.call || null}
              onChange={(v) => setDraft((d) => ({ ...d, call: v ?? '' }))}
            />
            <TextInput
              label="결과"
              size="xs"
              w={110}
              placeholder="예: ok"
              value={draft.status}
              onChange={(e) => setDraft((d) => ({ ...d, status: e.currentTarget.value }))}
            />
            <TextInput
              label="모델"
              size="xs"
              w={190}
              value={draft.model}
              onChange={(e) => setDraft((d) => ({ ...d, model: e.currentTarget.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) apply();
              }}
            />
            <Button size="xs" onClick={apply}>
              적용
            </Button>
            <Button size="xs" variant="default" loading={csvBusy} onClick={() => void csv()}>
              CSV 받기
            </Button>
          </Group>

          {total && (
            <Text size="sm" aria-live="polite">
              총 {total.calls.toLocaleString('ko-KR')}건 ·{' '}
              {total.total_tokens.toLocaleString('ko-KR')} 토큰 · {usd(total.cost_usd)}
              {total.failed_calls > 0 && ` · 실패 ${total.failed_calls}건`}
              {total.unpriced_calls > 0 && ` · 단가 없음 ${total.unpriced_calls}건`}
            </Text>
          )}

          {error && (
            <Alert color="gray" variant="light">
              {error}
            </Alert>
          )}
          {loading && items.length === 0 ? (
            <Group justify="center" py={32}>
              <Loader size="sm" />
            </Group>
          ) : items.length === 0 ? (
            <Text size="sm" c="dimmed" py="md">
              조건에 맞는 기록이 없어요.
            </Text>
          ) : (
            <Table.ScrollContainer minWidth={820}>
              <Table fz="xs" highlightOnHover withRowBorders style={{ opacity: loading ? 0.6 : 1 }}>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>시각</Table.Th>
                    <Table.Th>작업 / 호출</Table.Th>
                    <Table.Th>모델</Table.Th>
                    <Table.Th>결과</Table.Th>
                    <Table.Th>시험지</Table.Th>
                    <Table.Th ta="right">입력</Table.Th>
                    <Table.Th ta="right">출력</Table.Th>
                    <Table.Th ta="right">생각</Table.Th>
                    <Table.Th ta="right">지연</Table.Th>
                    <Table.Th ta="right">비용</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {items.map((it) => (
                    <Table.Tr key={it.id}>
                      <Table.Td>{when(it.created_at)}</Table.Td>
                      <Table.Td>
                        {it.job_kind} / {it.call}
                      </Table.Td>
                      <Table.Td>{it.model}</Table.Td>
                      <Table.Td>
                        {it.status === 'ok' ? (
                          it.status
                        ) : (
                          <Badge size="xs" color="gray">
                            {it.status}
                          </Badge>
                        )}
                      </Table.Td>
                      <Table.Td title={it.exam_id ?? undefined}>
                        {it.exam_id ? it.exam_id.slice(0, 8) : '-'}
                      </Table.Td>
                      <Table.Td ta="right">{it.input_tokens.toLocaleString('ko-KR')}</Table.Td>
                      <Table.Td ta="right">{it.output_tokens.toLocaleString('ko-KR')}</Table.Td>
                      <Table.Td ta="right">{it.thinking_tokens.toLocaleString('ko-KR')}</Table.Td>
                      <Table.Td ta="right">{(it.latency_ms / 1000).toFixed(1)}s</Table.Td>
                      <Table.Td ta="right">
                        {it.cost_usd == null ? '단가 없음' : usd(it.cost_usd)}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
          {cursor != null && (
            <Group justify="center">
              <Button size="xs" variant="default" loading={more} onClick={() => void loadMore()}>
                더 보기
              </Button>
            </Group>
          )}
        </Stack>
      </Paper>

      <Paper withBorder radius="md" p="md">
        <Stack gap="xs">
          <Group justify="space-between">
            <Text fw={600} size="sm">
              단가표
            </Text>
            <Button
              size="compact-xs"
              variant="subtle"
              onClick={togglePrice}
              aria-expanded={priceOpen}
            >
              {priceOpen ? '접기' : '보기'}
            </Button>
          </Group>
          <Collapse expanded={priceOpen}>
            {prices ? (
              <Stack gap="xs">
                <Text size="xs" c="dimmed">
                  {prices.unit}
                </Text>
                <Table.ScrollContainer minWidth={480}>
                  <Table fz="xs" withRowBorders>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>모델</Table.Th>
                        <Table.Th ta="right">입력</Table.Th>
                        <Table.Th ta="right">출력</Table.Th>
                        <Table.Th ta="right">이미지 출력</Table.Th>
                        <Table.Th>출처</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {prices.prices.map((p) => (
                        <Table.Tr key={p.model}>
                          <Table.Td>{p.model}</Table.Td>
                          <Table.Td ta="right">{p.input}</Table.Td>
                          <Table.Td ta="right">{p.output}</Table.Td>
                          <Table.Td ta="right">{p.image_output ?? '출력 단가'}</Table.Td>
                          <Table.Td>{p.source === 'env' ? '설정값' : '기본값'}</Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </Table.ScrollContainer>
              </Stack>
            ) : (
              <Loader size="xs" />
            )}
          </Collapse>
        </Stack>
      </Paper>

      <Text size="xs" c="dimmed">
        원장에는 시험지·사진 ID가 들어 있어요. 화면을 캡처해 공유할 때 주의해 주세요. AI에 보낼
        내용을 미리 보려면 그림 다시 그리기 화면 주소 끝에 ?dev=1을 붙이세요.
      </Text>
    </Stack>
  );
}
