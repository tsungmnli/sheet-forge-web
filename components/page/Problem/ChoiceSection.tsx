'use client';

import { ActionIcon, Button, Group, Paper, Stack, Text } from '@mantine/core';
import { IconArrowDown, IconArrowUp, IconPlus, IconTrash } from '@tabler/icons-react';

import { InlineView } from '@/components/common/ProblemInline';
import { useInlineDnd } from '@/components/common/ProblemInline/InlineDnd';
import { confirmDialog } from '@/lib/confirm';
import { choiceBlockPrefix, choiceInlinePath } from '@/lib/stemPath';
import type { ChoicesOut, MathResultOut } from '@/lib/types';

import classes from './Problem.module.css';
import type { useProblemEditing } from './hooks/useProblemEditing';
import type { useProblemView } from './hooks/useProblemView';

type View = ReturnType<typeof useProblemView>;
type Editing = ReturnType<typeof useProblemEditing>;

const CHOICE_LABELS = ['①', '②', '③', '④', '⑤'];
const MAX_CHOICES = 5;

interface Props {
  choices: ChoicesOut | null | undefined;
  hintPaths: Set<string>;
  mathResults: Record<string, MathResultOut>;
  view: View;
  editing: Editing;
  // 선택지가 그림 안에 들어 있는 문제인지
  inFigure: boolean;
  nextBlank: () => string;
}

// 선택지: 추가(최대 5개)·없음, 순서 바꾸기·삭제, 선택지 안의 글/수식 조각 편집
export function ChoiceSection({
  choices,
  hintPaths,
  mathResults,
  view,
  editing,
  inFigure,
  nextBlank,
}: Props) {
  const { editingInline, setEditingInline, showMathEditor, setShowMathEditor, focusedPath } = view;
  const {
    addChoice,
    setChoicesNone,
    moveChoice,
    deleteChoice,
    editChoiceInline,
    deleteChoiceInline,
    addInlineToChoice,
  } = editing;

  const items = choices?.items ?? [];
  const dnd = useInlineDnd();

  // 선택지가 그림에 있는데 직접 추가하면 출력물에 선택지가 두 번 나올 수 있어 한 번 확인한다.
  const addFirstChoice = async () => {
    if (inFigure) {
      const yes = await confirmDialog({
        message:
          '선택지는 이미 그림에 들어 있어요. 직접 추가하면 출력물에 두 번 나올 수 있어요. 그래도 추가할까요?',
        confirmLabel: '추가하기',
      });
      if (!yes) return;
    }
    addChoice();
  };

  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Text fw={600} c="dimmed">
          선택지
        </Text>
        <Group gap={4}>
          {items.length === 0 ? (
            <Button
              size="compact-sm"
              variant="light"
              color="gray"
              leftSection={<IconPlus size={15} />}
              onClick={() => void addFirstChoice()}
            >
              선택지 추가
            </Button>
          ) : (
            <>
              <Button
                size="compact-sm"
                variant="light"
                color="gray"
                leftSection={<IconPlus size={15} />}
                disabled={items.length >= MAX_CHOICES}
                onClick={addChoice}
              >
                추가
              </Button>
              <Button size="compact-sm" variant="subtle" color="gray" onClick={setChoicesNone}>
                없음
              </Button>
            </>
          )}
        </Group>
      </Group>

      {inFigure && (
        <Text size="sm" c="dimmed">
          선택지는 위의 그림에 들어 있어요. 따로 입력하지 않아도 돼요.
        </Text>
      )}

      {items.map((choice, ci) => (
        <Paper
          key={ci}
          className={classes.stemBlock}
          data-hint={[...hintPaths].some((p) => p.startsWith(choiceBlockPrefix(ci)))}
        >
          <Group gap="xs" mb="xs">
            <Text fw={600} c="dimmed" w={24}>
              {CHOICE_LABELS[ci]}
            </Text>
            <ActionIcon
              variant="subtle"
              color="gray"
              size="sm"
              aria-label="위로"
              disabled={ci === 0}
              onClick={() => moveChoice(ci, -1)}
            >
              <IconArrowUp size={15} />
            </ActionIcon>
            <ActionIcon
              variant="subtle"
              color="gray"
              size="sm"
              aria-label="아래로"
              disabled={ci === items.length - 1}
              onClick={() => moveChoice(ci, 1)}
            >
              <IconArrowDown size={15} />
            </ActionIcon>
            <ActionIcon
              variant="subtle"
              color="red"
              size="sm"
              aria-label="선택지 삭제"
              onClick={() => deleteChoice(ci)}
            >
              <IconTrash size={15} />
            </ActionIcon>
          </Group>

          <div
            {...dnd.zone({ kind: 'choice', c: ci }, choice.length)}
            className={`${classes.stemInlines} ${classes.choiceBody} ${dnd.zone({ kind: 'choice', c: ci }, choice.length)?.className ?? ''}`}
          >
            {choice.length === 0 && (
              <Text span size="sm" c="dimmed">
                내용을 추가해 주세요
              </Text>
            )}
            {choice.map((il, ii) => {
              const path = choiceInlinePath(ci, ii);
              return (
                <InlineView
                  key={ii}
                  inline={il}
                  path={path}
                  isFocused={focusedPath === path}
                  mathResult={mathResults[path]}
                  isHint={hintPaths.has(path)}
                  isEditing={editingInline === path}
                  isMathEditing={showMathEditor === path}
                  onEdit={() => setEditingInline(path)}
                  onEditMath={() => {
                    setShowMathEditor(path);
                    setEditingInline(null);
                  }}
                  onSaveText={(v) => {
                    editChoiceInline(ci, ii, il.t === 'blank' ? { ...il, v } : { t: 'text', v });
                    setEditingInline(null);
                  }}
                  onSaveMath={(latex) => {
                    editChoiceInline(ci, ii, { t: 'math', latex });
                    setShowMathEditor(null);
                  }}
                  onCancel={() => {
                    setEditingInline(null);
                    setShowMathEditor(null);
                  }}
                  onDelete={() => deleteChoiceInline(ci, ii)}
                  onToggleHwpFix={
                    il.t === 'math'
                      ? () =>
                          editChoiceInline(ci, ii, {
                            ...il,
                            hwp_fix: il.hwp_fix ? undefined : true,
                          })
                      : undefined
                  }
                  dnd={dnd.bind({ kind: 'choice', c: ci }, ii)}
                />
              );
            })}
          </div>

          <Group gap={4} mt="xs" className={classes.choiceBody}>
            <Button
              size="compact-sm"
              variant="light"
              color="gray"
              onClick={() => {
                addInlineToChoice(ci, { t: 'text', v: '' });
                setEditingInline(choiceInlinePath(ci, choice.length));
              }}
            >
              글 추가
            </Button>
            <Button
              size="compact-sm"
              variant="light"
              color="gray"
              onClick={() => {
                addInlineToChoice(ci, { t: 'math', latex: '' });
                setShowMathEditor(choiceInlinePath(ci, choice.length));
              }}
            >
              수식 추가
            </Button>
            <Button
              size="compact-sm"
              variant="light"
              color="gray"
              onClick={() => {
                addInlineToChoice(ci, { t: 'blank', v: nextBlank() });
                setEditingInline(choiceInlinePath(ci, choice.length));
              }}
            >
              빈칸 추가
            </Button>
          </Group>
        </Paper>
      ))}
    </Stack>
  );
}
