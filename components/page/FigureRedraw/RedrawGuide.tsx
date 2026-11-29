import { Accordion, Anchor, Button, Group, Paper, Stack, Text } from '@mantine/core';
import { IconAlertTriangle, IconCheck } from '@tabler/icons-react';

const AUTO = ['흐린 격자·선을 또렷하게', '색칠된 영역은 연한 회색으로', '얼룩·낙서 자국 정리'];

// 칩을 누르면 문장이 메모에 들어가고, ___만 채우면 된다
export const MEMO_CHIPS = [
  { label: '색칠 영역', text: '___가 색칠된 영역이야.' },
  { label: '가로축 숫자', text: '가로축은 ___이 있어.' },
  { label: '세로축 숫자', text: '세로축은 ___이 있어.' },
  { label: '사라진 점선', text: '___는 점선이야.' },
  { label: '말풍선 글자', text: '말풍선 안 글자는 ___야.' },
  { label: '가려진 글자', text: '낙서에 가려진 글자는 ___야.' },
  { label: '사선으로 칠하기', text: '색칠은 사선으로 해 줘.' },
];

// 미리보기가 틀렸을 때 덧붙이는 교정 문장. 틀린 모습별로 하나씩(도움말 가이드의 '결과가 마음에 들지 않을 때' 표와 같은 순서·말)
export const FIX_CHIPS = [
  { label: '일부만 칠해졌어요', text: '___ 전체를 빠짐없이 색칠해 줘.' },
  { label: '엉뚱한 곳이 칠해졌어요', text: '색칠은 ___ 안쪽만 해 줘.' },
  { label: '칠하면 안 될 곳이 칠해졌어요', text: '___ 부분은 칠하지 마.' },
  { label: '없던 기호가 생겼어요', text: '원래 그림에 없는 ___는 빼 줘.' },
  { label: '숫자가 틀렸어요', text: '___는 ___로 고쳐 줘.' },
  { label: '실선이 점선으로 나왔어요', text: '___는 실선이야.' },
  { label: '점선이 실선으로 나왔어요', text: '___는 점선이야.' },
];

// 실패 종류별로 선생님이 해 볼 수 있는 일(서버 문장 아래에 덧붙인다). 메모나 그림으로 바뀌지 않는 실패(시간 초과·연결 등)는 두지 않는다
export const FAIL_TIPS: Record<string, string[]> = {
  llm_blocked: [
    '낙서·손글씨가 많으면 지우개로 먼저 정리한 뒤 다시 해 보세요.',
    '그림 둘레의 글자나 다른 문제가 함께 들어가 있으면 그림 영역을 좁혀 보세요.',
    '메모에 그림과 상관없는 말이 있으면 지워 주세요.',
  ],
  llm_empty: [
    '메모를 짧게, 그림에 보이는 사실만 남겨 보세요. 예: 부채꼴 ODB가 색칠된 영역이야.',
    '그림에 없는 것을 그려 달라는 말이 있으면 지워 주세요.',
  ],
};

// 복원 페이지의 가이드. 한 화면에 들어올 만큼만 둔다.
export function RedrawGuide({
  onPickChip,
  disabled,
}: {
  onPickChip: (text: string) => void;
  disabled: boolean;
}) {
  return (
    <Paper withBorder radius="md" p="md">
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          지우개로 안 되는 흐린 그림을 인쇄용으로 다시 그려 줘요.
        </Text>

        <Stack gap={6}>
          <Text fw={600} size="sm">
            자동으로 해 줘요
          </Text>
          {AUTO.map((t) => (
            <Group key={t} gap={6} wrap="nowrap">
              <IconCheck size={16} color="var(--mantine-color-teal-7)" style={{ flexShrink: 0 }} />
              <Text size="sm">{t}</Text>
            </Group>
          ))}
        </Stack>

        <Stack gap={6}>
          <Text fw={600} size="sm">
            메모에 적어 주세요 (필요할 때만)
          </Text>
          <Group gap={6}>
            {MEMO_CHIPS.map((c) => (
              <Button
                key={c.label}
                size="compact-sm"
                variant="light"
                color="gray"
                disabled={disabled}
                onClick={() => onPickChip(c.text)}
              >
                {c.label}
              </Button>
            ))}
          </Group>
        </Stack>

        <Accordion variant="default" chevronPosition="left">
          <Accordion.Item value="tip">
            <Accordion.Control>
              <Text size="sm">도형 이름이 헷갈리면</Text>
            </Accordion.Control>
            <Accordion.Panel>
              <Text size="sm">선분 OD, 호 DB, 선분 OB로 둘러싸인 부분이 색칠된 영역이야.</Text>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>

        <Group gap={6} wrap="nowrap" align="flex-start" c="yellow.8">
          <IconAlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <Text size="sm">없는 것을 그려 달라거나 문제를 풀라는 말은 반영되지 않아요.</Text>
        </Group>

        {/* 새 탭으로 연다: 쓰던 메모가 지워지지 않게 */}
        <Anchor href="/help#redraw" target="_blank" rel="noopener" size="sm">
          메모 쓰는 법 자세히 보기 ↗
        </Anchor>
      </Stack>
    </Paper>
  );
}
