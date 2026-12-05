'use client';

import { ActionIcon, Button, Group, Paper, Stack, Text } from '@mantine/core';
import { IconArrowDown, IconArrowUp, IconPlus, IconTrash } from '@tabler/icons-react';

import { confirmDialog } from '@/lib/confirm';
import { stemBlockPrefix, stemInlinePath } from '@/lib/stemPath';
import {
  isBoxBlock,
  isSubBlock,
  isTableBlock,
  isTextBlock,
  type InlineOut,
  type MathResultOut,
  type StemBlockOut,
} from '@/lib/types';

import { BoxBlock } from './BoxBlock';
import { InlineRow } from './InlineRow';
import { TableBlock } from './TableBlock';
import classes from './Problem.module.css';
import type { useProblemEditing } from './hooks/useProblemEditing';
import type { useProblemView } from './hooks/useProblemView';

type View = ReturnType<typeof useProblemView>;
type Editing = ReturnType<typeof useProblemEditing>;

interface Props {
  stem: StemBlockOut[];
  hintPaths: Set<string>;
  mathResults: Record<string, MathResultOut>;
  view: View;
  editing: Editing;
}

const BLOCK_LABEL: Record<string, string> = {
  paragraph: '문단',
  sub: '소문항',
  box: '상자',
  table: '표',
};

function blockHasContent(blk: StemBlockOut): boolean {
  if (isTextBlock(blk)) return blk.inlines.length > 0;
  if (isBoxBlock(blk)) return blk.paragraphs.some((p) => p.inlines.length > 0);
  if (isTableBlock(blk)) return blk.rows.some((row) => row.some((cell) => cell.length > 0));
  return false;
}

// 빈칸 이름 순서. 다 쓰면 다시 (가)부터 쓴다
const BLANK_NAMES = ['(가)', '(나)', '(다)', '(라)', '(마)', '(바)', '(사)', '(아)'];

// 본문 전체의 빈칸 조각에 쓰인 이름을 모아 아직 안 쓴 첫 이름을 고른다
function nextBlankName(stem: StemBlockOut[]): string {
  const used = new Set<string>();
  const collect = (inlines: InlineOut[]) =>
    inlines.forEach((il) => {
      if (il.t === 'blank') used.add(il.v);
    });
  stem.forEach((blk) => {
    if (isTextBlock(blk)) collect(blk.inlines);
    if (isBoxBlock(blk)) blk.paragraphs.forEach((p) => collect(p.inlines));
  });
  return BLANK_NAMES.find((n) => !used.has(n)) ?? BLANK_NAMES[0];
}

// 본문(stem): 문단·상자·표 블록을 보여 주고 고친다. 위·아래 이동·삭제는 모든 블록에 같음.
export function StemSection({ stem, hintPaths, mathResults, view, editing }: Props) {
  const {
    addStemParagraph,
    addStemSub,
    makeStemSub,
    makeStemParagraph,
    addStemBox,
    addStemViewBox,
    addStemTable,
    moveStemParagraph,
    deleteStemParagraph,
    editStemInline,
    addInlineToParagraph,
    deleteInline,
  } = editing;

  const onDeleteBlock = (bi: number, blk: StemBlockOut) => {
    if ((isBoxBlock(blk) || isTableBlock(blk)) && blockHasContent(blk)) {
      confirmDialog({
        message: '이 블록을 삭제할까요?',
        confirmLabel: '삭제',
        cancelLabel: '취소',
        danger: true,
      }).then((ok) => {
        if (ok) deleteStemParagraph(bi);
      });
    } else {
      deleteStemParagraph(bi);
    }
  };

  // 소문항 머리부터 다음 소문항 머리 앞까지가 한 소문항이다(표·상자·문단이 사이에 있어도 이어진다)
  const firstSubBlockIndex = stem.findIndex(isSubBlock);
  const scopes = stem.map((blk, index) => {
    if (isSubBlock(blk)) {
      return 'head';
    }
    return firstSubBlockIndex !== -1 && index > firstSubBlockIndex ? 'inner' : 'none';
  });

  return (
    <Stack gap="sm">
      <Group justify="space-between">
        <Text fw={600} c="dimmed">
          본문
        </Text>
        <Group gap={4}>
          <Button
            size="compact-sm"
            variant="light"
            color="gray"
            leftSection={<IconPlus size={15} />}
            onClick={addStemParagraph}
          >
            문단 추가
          </Button>
          <Button
            size="compact-sm"
            variant="light"
            color="blue"
            leftSection={<IconPlus size={15} />}
            onClick={addStemSub}
          >
            소문항 추가
          </Button>
          <Button
            size="compact-sm"
            variant="light"
            color="gray"
            leftSection={<IconPlus size={15} />}
            onClick={addStemBox}
          >
            상자 추가
          </Button>
          <Button
            size="compact-sm"
            variant="light"
            color="gray"
            leftSection={<IconPlus size={15} />}
            onClick={addStemViewBox}
          >
            {'<보기>'} 추가
          </Button>
          <Button
            size="compact-sm"
            variant="light"
            color="gray"
            leftSection={<IconPlus size={15} />}
            onClick={addStemTable}
          >
            표 추가
          </Button>
        </Group>
      </Group>

      {stem.map((blk, bi) => {
        const prefix = stemBlockPrefix(bi);
        const blockHinted = [...hintPaths].some((p) => p.startsWith(prefix));
        return (
          <Paper
            key={bi}
            className={classes.stemBlock}
            data-hint={blockHinted}
            data-sub={isSubBlock(blk)}
            data-scope={scopes[bi]}
          >
            <Group gap="xs" mb="xs">
              <Text size="xs" fw={600} c={isSubBlock(blk) ? 'blue' : 'dimmed'}>
                {BLOCK_LABEL[blk.type] ?? '알 수 없음'}
              </Text>
              {isTextBlock(blk) && (
                <Button
                  size="compact-xs"
                  variant="subtle"
                  color="gray"
                  onClick={() => (isSubBlock(blk) ? makeStemParagraph(bi) : makeStemSub(bi))}
                >
                  {isSubBlock(blk) ? '문단으로' : '소문항으로'}
                </Button>
              )}
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                aria-label="위로"
                disabled={bi === 0}
                onClick={() => moveStemParagraph(bi, -1)}
              >
                <IconArrowUp size={15} />
              </ActionIcon>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                aria-label="아래로"
                disabled={bi === stem.length - 1}
                onClick={() => moveStemParagraph(bi, 1)}
              >
                <IconArrowDown size={15} />
              </ActionIcon>
              <ActionIcon
                variant="subtle"
                color="red"
                size="sm"
                aria-label="블록 삭제"
                onClick={() => onDeleteBlock(bi, blk)}
              >
                <IconTrash size={15} />
              </ActionIcon>
            </Group>

            {isTextBlock(blk) && (
              <>
                <InlineRow
                  slot={{ kind: 'stem', b: bi }}
                  inlines={blk.inlines}
                  pathOf={(ii) => stemInlinePath(bi, ii)}
                  hintPaths={hintPaths}
                  mathResults={mathResults}
                  view={view}
                  onEdit={(ii, il) => editStemInline(bi, ii, il)}
                  onDelete={(ii) => deleteInline(bi, ii)}
                />
                <Group gap={4} mt="xs">
                  <Button
                    size="compact-sm"
                    variant="light"
                    color="gray"
                    onClick={() => addInlineToParagraph(bi, { t: 'text', v: '' })}
                  >
                    글 추가
                  </Button>
                  <Button
                    size="compact-sm"
                    variant="light"
                    color="gray"
                    onClick={() => addInlineToParagraph(bi, { t: 'math', latex: '' })}
                  >
                    수식 추가
                  </Button>
                  <Button
                    size="compact-sm"
                    variant="light"
                    color="gray"
                    onClick={() => {
                      const v = nextBlankName(stem);
                      addInlineToParagraph(bi, { t: 'blank', v });
                      view.setEditingInline(stemInlinePath(bi, blk.inlines.length));
                    }}
                  >
                    빈칸 추가
                  </Button>
                </Group>
              </>
            )}

            {isBoxBlock(blk) && (
              <BoxBlock
                bi={bi}
                block={blk}
                hintPaths={hintPaths}
                mathResults={mathResults}
                view={view}
                editing={editing}
              />
            )}

            {isTableBlock(blk) && (
              <TableBlock
                bi={bi}
                block={blk}
                hintPaths={hintPaths}
                mathResults={mathResults}
                view={view}
                editing={editing}
              />
            )}

            {!isTextBlock(blk) && !isBoxBlock(blk) && !isTableBlock(blk) && (
              <Text size="sm" c="dimmed">
                지원하지 않는 블록이에요
              </Text>
            )}
          </Paper>
        );
      })}
    </Stack>
  );
}
