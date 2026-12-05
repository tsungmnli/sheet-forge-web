'use client';

import Link from 'next/link';
import { Badge, Button, Group, Paper, SegmentedControl, Text, Title, Tooltip } from '@mantine/core';
import { IconGripVertical, IconSortAscendingNumbers, IconX } from '@tabler/icons-react';

import { renderMixedContent } from '@/lib/katex';
import classes from './Worksheet.module.css';
import { DEFAULT_NUMBER_FORMAT, NUMBER_FORMATS, type NumberMode, type WsItem } from './types';
import { useRowDnd } from './useRowDnd';

interface Props {
  items: WsItem[];
  saving: boolean;
  numberMode: NumberMode | null;
  onNumberModeChange: (mode: NumberMode) => void;
  numberInline: boolean;
  onNumberInlineChange: (inline: boolean) => void;
  numberFormat: string;
  onNumberFormatChange: (format: string) => void;
  onReorder: (from: number, to: number) => void;
  onSortBySourceNumber: () => void;
  onRemove: (index: number) => void;
}

export function ItemList({
  items,
  saving,
  numberMode,
  onNumberModeChange,
  numberInline,
  onNumberInlineChange,
  numberFormat,
  onNumberFormatChange,
  onReorder,
  onSortBySourceNumber,
  onRemove,
}: Props) {
  const dnd = useRowDnd(onReorder, !saving && items.length > 1);
  // 시험지가 하나뿐이면 줄마다 같은 제목을 되풀이하지 않는다
  const showExamTitle = new Set(items.map((it) => it.exam.id)).size > 1;
  // 직접 넣은 다른 형식이면 기본 모양(01)으로 보여 주되, 고르기 전까지는 바꾸지 않는다
  const formatValue = NUMBER_FORMATS.some((f) => f.value === numberFormat)
    ? numberFormat
    : DEFAULT_NUMBER_FORMAT;
  return (
    <Paper withBorder p="md">
      <Title order={4} mb="sm">
        담긴 문제
      </Title>

      {numberMode && items.length > 0 && (
        <Group gap="sm" mb="sm">
          <Text size="sm" fw={500}>
            문항 번호
          </Text>
          <SegmentedControl
            aria-label="문항 번호 방식"
            disabled={saving}
            value={numberMode}
            data={[
              { value: 'sequence', label: '지금 순서대로' },
              { value: 'source', label: '원래 번호 그대로' },
            ]}
            onChange={(v) => {
              if (v !== numberMode) onNumberModeChange(v as NumberMode);
            }}
          />
          {/* 원래 번호 그대로일 때는 시험지에 적힌 번호를 손대지 않으므로 모양 고르기를 숨긴다 */}
          {numberMode === 'sequence' && (
            <SegmentedControl
              aria-label="문항 번호 모양"
              disabled={saving}
              value={formatValue}
              data={NUMBER_FORMATS.map((f) => ({ value: f.value, label: f.label }))}
              onChange={(v) => {
                if (v !== numberFormat) onNumberFormatChange(v);
              }}
            />
          )}
          <SegmentedControl
            aria-label="문항 번호 위치"
            disabled={saving}
            value={numberInline ? 'inline' : 'line'}
            data={[
              { value: 'line', label: '번호 줄 따로' },
              { value: 'inline', label: '번호와 같은 줄' },
            ]}
            onChange={(v) => {
              if ((v === 'inline') !== numberInline) onNumberInlineChange(v === 'inline');
            }}
          />
          {/* 정렬 기준인 원래 번호가 화면에 보일 때만 정렬 단추를 보여 준다 */}
          {numberMode === 'source' && items.length > 1 && (
            <Tooltip label="번호가 작은 문제부터 늘어놓아요. 번호가 없는 문제는 맨 뒤로 가요.">
              <Button
                variant="light"
                size="compact-sm"
                ml="auto"
                leftSection={<IconSortAscendingNumbers size={16} />}
                disabled={saving}
                onClick={onSortBySourceNumber}
              >
                번호순으로 정렬
              </Button>
            </Tooltip>
          )}
        </Group>
      )}

      {items.length === 0 && (
        <Text c="dimmed" py="sm">
          담긴 문제가 없어요.
        </Text>
      )}

      {items.map((it, idx) => (
        <Group
          key={it.problem_id}
          className={`${classes.row} ${it.deleted ? classes.deleted : ''}`}
          align="flex-start"
          wrap="nowrap"
          gap="sm"
          {...dnd.bind(idx)}
        >
          {items.length > 1 && (
            <Tooltip label="끌어서 순서를 바꿔요" openDelay={400}>
              <IconGripVertical size={18} className={classes.grip} aria-hidden />
            </Tooltip>
          )}
          <Text className={classes.number}>{it.number ?? '-'}</Text>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Text
              component="div"
              lineClamp={2}
              dangerouslySetInnerHTML={{ __html: renderMixedContent(it.preview_tex || it.preview) }}
            />
            {showExamTitle && (
              <Text size="xs" c="dimmed" mt={2}>
                {it.exam.title}
              </Text>
            )}
          </div>
          {it.deleted ? (
            <Badge color="gray" variant="light">
              삭제됨
            </Badge>
          ) : it.status !== 'confirmed' ? (
            <Badge color="orange" variant="light">
              확인 필요
            </Badge>
          ) : numberMode === 'source' && !it.source_number ? (
            <Badge color="red" variant="light">
              원래 번호 없음
            </Badge>
          ) : null}
          <Group gap={4} wrap="nowrap">
            {!it.deleted && (
              <Button
                component={Link}
                href={`/exams/${it.exam.id}/problems/${it.problem_id}`}
                variant="subtle"
                size="compact-sm"
                draggable={false}
                aria-label={`${it.number ?? ''}번 문제 전체 보기`}
              >
                보기
              </Button>
            )}
            <Tooltip label="문제지에서만 빼요. 문제는 지워지지 않아요.">
              <Button
                variant="subtle"
                color="gray"
                size="compact-sm"
                leftSection={<IconX size={15} />}
                disabled={saving}
                onClick={() => onRemove(idx)}
              >
                빼기
              </Button>
            </Tooltip>
          </Group>
        </Group>
      ))}
    </Paper>
  );
}
