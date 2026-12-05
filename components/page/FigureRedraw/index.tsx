'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Alert,
  Button,
  Group,
  Image,
  List,
  Loader,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  Title,
} from '@mantine/core';
import { IconArrowLeft, IconInfoCircle, IconSparkles } from '@tabler/icons-react';

import { displayFigureRef, resolveImage } from '@/components/common/FigureEditor/figureUrl';
import { confirmDialog } from '@/lib/confirm';
import { REDRAW_DRIFT_WARN, REDRAW_MEMO_MAX } from '@/lib/constants';
import {
  isRedrawExhausted,
  redrawHint,
  resetsAtText,
  shouldConfirmRedraw,
  timesText,
} from '@/lib/format';
import { getFigureRedrawUsage } from '@/lib/redraw';
import type { FigureRedrawUsageOut } from '@/lib/types';
import { useMe } from '@/lib/useMe';
import { useTodayUsage } from '@/lib/useTodayUsage';
import { FAIL_TIPS, FIX_CHIPS, RedrawGuide } from './RedrawGuide';
import { RedrawPromptViewer } from './RedrawPromptViewer';
import { useFigureRedraw } from './useFigureRedraw';

function ImagePanel({
  title,
  url,
  caption,
}: {
  title: string;
  url: string | null;
  caption?: string;
}) {
  // 그림을 못 불러오면 빈 칸 대신 안내와 다시 불러오기를 보여 준다(주소가 바뀌면 처음 상태로)
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const failed = !!url && failedUrl === url;
  return (
    <Paper withBorder radius="md" p="md">
      <Stack gap="xs" align="center">
        <Text fw={600} size="sm" w="100%">
          {title}
        </Text>
        {url ? (
          failed ? (
            <Stack gap={6} align="center" py={24}>
              <Text size="sm" c="dimmed">
                그림을 불러오지 못했어요.
              </Text>
              <Button
                size="xs"
                variant="default"
                onClick={() => {
                  setFailedUrl(null);
                  setTick((t) => t + 1);
                }}
              >
                다시 불러오기
              </Button>
            </Stack>
          ) : (
            <Image
              src={tick ? `${url}${url.includes('?') ? '&' : '?'}r=${tick}` : url}
              alt={title}
              fit="contain"
              maw="100%"
              mah={320}
              w="auto"
              onError={() => setFailedUrl(url)}
            />
          )
        ) : (
          <Text size="sm" c="dimmed" py={32}>
            그림 없음
          </Text>
        )}
        {caption && (
          <Text size="xs" c="dimmed" w="100%">
            {caption}
          </Text>
        )}
      </Stack>
    </Paper>
  );
}

// 메모 뒤에 이어 붙일 때 앞 문장과 한 칸 띄운다
const appendSpace = (memo: string) => (memo ? `${memo.trimEnd()} ` : '');

// AI로 깨끗하게 다시 그리기: 편집본을 AI에 보내고, 미리보기를 보고 적용·버리기·다시 만들기를 고른다.
export function FigureRedrawClient({
  examId,
  problemId,
  figureId,
}: {
  examId: string;
  problemId: string;
  figureId: string;
}) {
  const { today, refresh } = useTodayUsage();
  const { isDeveloper } = useMe();
  // 개발자 계정도 기본으로는 선생님과 같은 화면을 본다. 주소 끝에 ?dev=1을 붙이면 개발자용 패널이 나온다.
  const devParam = useSearchParams().get('dev') === '1'; // 훅은 조건 없이 부른다
  const showDevPanel = isDeveloper && devParam;
  const r = useFigureRedraw(examId, problemId, figureId, refresh);
  const [memo, setMemo] = useState('');
  const [memoSeeded, setMemoSeeded] = useState(false);

  const { problem, figure, loadError, busy, problemUrl } = r;
  const rd = figure?.redraw ?? null;

  // 상태가 바뀌어 누르던 단추가 사라질 때 키보드 초점을 다음 자리로 옮긴다(화면을 처음 열 때는 옮기지 않는다)
  const progressRef = useRef<HTMLDivElement>(null);
  const applyRef = useRef<HTMLButtonElement>(null);
  const failedRef = useRef<HTMLDivElement>(null);
  const memoRef = useRef<HTMLTextAreaElement>(null);
  const seen = useRef(false);
  const prevState = useRef<string | undefined>(undefined);
  const curState = rd?.state;
  const hasFigure = !!figure;
  useEffect(() => {
    if (!hasFigure) return;
    if (!seen.current) {
      seen.current = true;
      prevState.current = curState;
      return;
    }
    const prev = prevState.current;
    prevState.current = curState;
    if (prev === curState) return;
    if (curState === 'running') progressRef.current?.focus();
    else if (curState === 'preview') applyRef.current?.focus();
    else if (curState === 'failed') failedRef.current?.focus();
    else if (prev === 'running') memoRef.current?.focus(); // 취소한 뒤
  }, [hasFigure, curState]);

  // 이 그림을 지금까지 몇 번 만들었는지(만들기·적용 등으로 상태가 바뀔 때마다 다시 읽는다)
  const [history, setHistory] = useState<FigureRedrawUsageOut | null>(null);
  useEffect(() => {
    let alive = true;
    void getFigureRedrawUsage(problemId, figureId).then((res) => {
      if (alive && res.data) setHistory(res.data);
    });
    return () => {
      alive = false;
    };
  }, [problemId, figureId, rd?.state, figure?.redrawn]);

  // 미리보기·실패 뒤 다시 들어오면 지난 메모를 채워 둔다(처음 한 번만)
  if (figure && !memoSeeded) {
    setMemoSeeded(true);
    if (rd?.memo && (rd.state === 'preview' || rd.state === 'failed')) setMemo(rd.memo);
  }

  const back = (
    <Button
      component={Link}
      href={problemUrl}
      variant="subtle"
      color="gray"
      leftSection={<IconArrowLeft size={18} />}
    >
      문제로 돌아가기
    </Button>
  );

  if (!problem) {
    return loadError ? (
      <Stack gap="md" align="flex-start">
        <Alert color="red" variant="light">
          {loadError}
        </Alert>
        {back}
      </Stack>
    ) : (
      <Group justify="center" py={64}>
        <Loader size="sm" />
      </Group>
    );
  }

  if (!figure) {
    return (
      <Stack gap="md" align="flex-start">
        <Alert color="yellow" variant="light">
          이 그림을 찾을 수 없어요. 지웠거나 다른 문제의 그림일 수 있어요.
        </Alert>
        {back}
      </Stack>
    );
  }

  const state = rd?.state;
  const redrawn = !!figure.redrawn;
  const ready = figure.state === 'ready';
  const running = state === 'running';
  const preview = state === 'preview' && !!rd?.preview_ref;
  const failed = state === 'failed';
  // 미리보기를 만든 뒤에 그림을 고쳤으면 그 미리보기는 지금 그림과 맞지 않는다(서버도 적용을 막는다)
  const stale = preview && !!rd?.source_ref && displayFigureRef(figure) !== rd.source_ref;
  const exhausted = isRedrawExhausted(today);
  const hint = redrawHint(today);
  const canAsk = ready && !redrawn && !running; // 메모를 쓰고 요청할 수 있는 때
  const sentUrl = resolveImage(rd?.source_ref);
  const nowUrl = resolveImage(displayFigureRef(figure));
  const rawUrl = resolveImage(figure.raw_ref);
  const drift = rd?.ratio_drift ?? null;
  // 칩의 빈칸(___)을 안 채운 채 보내면 그 문장이 그대로 유료 호출로 나가므로 막는다
  const hasBlank = /_{3,}/.test(memo);

  // 오늘 처음이거나 남은 횟수가 적으면 한 번 확인받고 보낸다
  const onRequest = async () => {
    if (hasBlank) {
      memoRef.current?.focus();
      return;
    }
    if (shouldConfirmRedraw(today) && today) {
      const ok = await confirmDialog({
        title: 'AI로 다시 그리기',
        message: `그림과 메모를 AI 서비스로 보내요. 오늘 ${Math.max(today.redraw.remaining, 0)}번 남았어요. 계속할까요?`,
        confirmLabel: '다시 그리기',
      });
      if (!ok) return;
    }
    void r.request(memo);
  };

  // 칩 문장을 메모 끝에 붙이고, 채워야 할 빈칸(___)이 있으면 바로 골라 두어 입력하면 대신 들어가게 한다
  const addChip = (text: string) => {
    const base = appendSpace(memo);
    const next = (base + text).slice(0, REDRAW_MEMO_MAX);
    setMemo(next);
    const at = next.indexOf('___', base.length); // 빈칸이 둘이면 앞의 것부터
    window.setTimeout(() => {
      const el = memoRef.current;
      if (!el) return;
      el.focus();
      if (at >= 0) el.setSelectionRange(at, at + 3);
    }, 0);
  };

  return (
    <Stack gap="md" pb={64}>
      <Paper withBorder radius="md" px="md" py="sm">
        <Group justify="space-between" gap="xs" wrap="wrap">
          {back}
          <Title order={3} size="h4">
            AI로 깨끗하게 다시 그리기
          </Title>
        </Group>
      </Paper>

      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
        <Stack gap="md">
          {!ready && (
            <Alert color="yellow" variant="light">
              {figure.state === 'processing'
                ? '그림을 정리하는 중이에요. 끝난 뒤에 다시 해 주세요.'
                : '그림을 정리하지 못해서 AI로 다시 그릴 수 없어요.'}
            </Alert>
          )}

          {/* 정리하면서 흐린 선이 사라질 수 있어, 보낸 그림만이 아니라 원본과도 비교하게 한다 */}
          {rawUrl && (
            <ImagePanel
              title="원본 사진의 그림"
              url={rawUrl}
              caption="곡선 모양, 점선, 번호가 원본과 같은지 비교해 보세요."
            />
          )}

          {/* 그림 영역: 보낸 그림과 결과를 같은 크기로 나란히 */}
          {(running || preview || redrawn) && (
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
              {sentUrl && <ImagePanel title="AI에 보낸 그림" url={sentUrl} />}
              {running && (
                <Paper withBorder radius="md" p="md" ref={progressRef} tabIndex={-1}>
                  <Stack gap="sm" align="center" py={32}>
                    <Loader size="sm" />
                    <div aria-live="polite">
                      <Text size="sm">
                        {loadError
                          ? '연결이 불안정해요. 계속 확인하고 있어요.'
                          : 'AI가 그림을 만들고 있어요. 보통 1분 안에 끝나요.'}
                      </Text>
                    </div>
                    <Text size="xs" c="dimmed" ta="center">
                      다른 화면으로 나가도 계속 만들어요. 이 그림 칸에서 다시 들어오면 돼요.
                    </Text>
                  </Stack>
                </Paper>
              )}
              {preview && <ImagePanel title="AI가 그린 그림" url={resolveImage(rd?.preview_ref)} />}
              {redrawn && <ImagePanel title="지금 쓰는 그림 (AI가 그린 그림)" url={nowUrl} />}
            </SimpleGrid>
          )}
          {!running && !preview && !redrawn && (
            <ImagePanel
              title="AI에 보낼 그림"
              url={nowUrl}
              caption="지금 보이는 그림 그대로 보내요. 지우개로 고친 것도 반영돼요."
            />
          )}

          {running && (
            <Group gap="sm">
              <Button variant="default" disabled={busy} onClick={() => r.discard(false)}>
                취소
              </Button>
              <Text size="xs" c="dimmed">
                이미 보낸 호출은 과금돼요.
              </Text>
            </Group>
          )}

          {preview && drift != null && drift >= REDRAW_DRIFT_WARN && (
            <Alert color="yellow" variant="light" title="모양이 달라졌을 수 있어요">
              보낸 그림과 가로세로 비율이 {drift}% 달라요. 바꾸기 전에 두 그림을 비교해 보세요.
            </Alert>
          )}
          {stale && (
            <Alert color="yellow" variant="light">
              미리보기를 만든 뒤에 그림을 고쳤어요. 이 결과는 쓸 수 없으니 다시 만들어 주세요.
            </Alert>
          )}
          {preview && (
            <Group gap="sm">
              <Button ref={applyRef} disabled={busy || stale} onClick={() => r.apply()}>
                이걸로 바꾸기
              </Button>
              <Button variant="default" color="red" disabled={busy} onClick={() => r.discard(true)}>
                버리기
              </Button>
            </Group>
          )}

          {failed && rd?.error && (
            <Alert
              color="red"
              variant="light"
              title="AI가 그림을 만들지 못했어요"
              ref={failedRef}
              tabIndex={-1}
            >
              <Stack gap={6}>
                <Text size="sm">{rd.error.message}</Text>
                {FAIL_TIPS[rd.error.code] && (
                  <>
                    <Text size="sm" fw={600}>
                      이렇게 해 보세요
                    </Text>
                    <List size="sm" spacing={2}>
                      {FAIL_TIPS[rd.error.code].map((t) => (
                        <List.Item key={t}>{t}</List.Item>
                      ))}
                    </List>
                  </>
                )}
              </Stack>
            </Alert>
          )}

          {redrawn && (
            <Alert color="blue" variant="light" icon={<IconSparkles size={18} />}>
              <Stack gap="xs" align="flex-start">
                <Text size="sm">
                  이미 AI로 다시 그린 그림이에요. 다시 만들려면 먼저 되돌려 주세요.
                </Text>
                <Button variant="default" size="xs" disabled={busy} onClick={() => r.undo()}>
                  되돌리기
                </Button>
              </Stack>
            </Alert>
          )}

          {/* 메모 + 요청 */}
          {canAsk && (
            <Stack gap="xs">
              <Textarea
                ref={memoRef}
                label="메모 (필요할 때만)"
                placeholder="예: 삼각형 ABC가 색칠된 영역이야. (없으면 비워 두세요)"
                autosize
                minRows={1}
                maxRows={4}
                maxLength={REDRAW_MEMO_MAX}
                value={memo}
                // 서버가 줄바꿈을 한 칸으로 합치므로 줄바꿈은 처음부터 공백으로 둔다
                onChange={(e) => setMemo(e.currentTarget.value.replace(/\s*\n+\s*/g, ' '))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.preventDefault();
                }}
                disabled={busy}
              />
              <Text size="xs" c="dimmed" ta="right">
                {memo.length}/{REDRAW_MEMO_MAX}
              </Text>
              {hasBlank && (
                <Text size="sm" c="red.7" role="alert">
                  메모에 빈칸(___)이 남아 있어요. 내용을 채우거나 그 문장을 지워 주세요.
                </Text>
              )}
              {preview && (
                <Stack gap={6}>
                  <Text size="sm" fw={600}>
                    이럴 땐 이렇게 덧붙여요
                  </Text>
                  <Group gap={6}>
                    {FIX_CHIPS.map((c) => (
                      <Button
                        key={c.label}
                        size="compact-sm"
                        variant="light"
                        disabled={busy || exhausted}
                        onClick={() => addChip(c.text)}
                      >
                        {c.label}
                      </Button>
                    ))}
                  </Group>
                  <Text size="xs" c="dimmed">
                    틀린 곳을 한 줄로 알려 주면 더 잘 고쳐요. 같은 메모로 다시 만들면 비슷한 결과가
                    나오기 쉬워요.
                  </Text>
                </Stack>
              )}
              <Group gap={6} wrap="nowrap" align="flex-start" c="dimmed">
                <IconInfoCircle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                <Text size="xs">그림과 메모가 AI 서비스로 전송돼요.</Text>
              </Group>
              <Group gap="sm" align="center">
                <Button
                  variant={preview ? 'default' : 'filled'}
                  leftSection={<IconSparkles size={16} />}
                  loading={busy}
                  disabled={exhausted || hasBlank}
                  onClick={() => void onRequest()}
                >
                  {preview ? '다시 만들기' : failed ? '다시 시도' : 'AI로 다시 그리기'}
                </Button>
                {!exhausted && hint && (
                  <Text size="sm" c="dimmed">
                    {hint}
                  </Text>
                )}
              </Group>
              {exhausted && (
                <Text size="sm" c="dimmed">
                  오늘 다 썼어요. {resetsAtText(today?.resets_at)}에 다시 생겨요. 지우개는 계속 쓸
                  수 있어요.
                </Text>
              )}
            </Stack>
          )}
          {history && history.total.calls > 0 && (
            <Text size="sm" c="dimmed">
              이 그림은 {timesText(history.total.calls)} 만들었어요.
            </Text>
          )}

          {showDevPanel && ready && (
            <RedrawPromptViewer problemId={problemId} figureId={figureId} memo={memo} />
          )}
        </Stack>

        <RedrawGuide onPickChip={addChip} disabled={!canAsk || busy || exhausted} />
      </SimpleGrid>
    </Stack>
  );
}
