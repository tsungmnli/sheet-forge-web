'use client';

import { ActionIcon, Button, Group, Menu, Stack, Text } from '@mantine/core';
import { IconPaint, IconPlus, IconTrash } from '@tabler/icons-react';

import { InlineView } from '@/components/common/ProblemInline';
import { useInlineDnd } from '@/components/common/ProblemInline/InlineDnd';
import { stemTableCaptionPath, stemTableCellPath } from '@/lib/stemPath';
import { extendMerge, indexMerges, isCovered, readMerges, spanOf } from '@/lib/tableMerges';
import { isShaded, readShade } from '@/lib/tableShade';
import type { MathResultOut, TableBlockOut } from '@/lib/types';

import classes from './Problem.module.css';
import type { useProblemEditing } from './hooks/useProblemEditing';
import type { useProblemView } from './hooks/useProblemView';

type View = ReturnType<typeof useProblemView>;
type Editing = ReturnType<typeof useProblemEditing>;

const MAX_TABLE_ROWS = 40;
const MAX_TABLE_COLS = 8;

interface Props {
  bi: number;
  block: TableBlockOut;
  hintPaths: Set<string>;
  mathResults: Record<string, MathResultOut>;
  view: View;
  editing: Editing;
  nextBlank: () => string;
}

// 표 블록: 격자로 보여 주고 칸을 눌러 조각을 고친다. 행·열 추가/삭제.
export function TableBlock({ bi, block, hintPaths, mathResults, view, editing, nextBlank }: Props) {
  const { editingInline, setEditingInline, showMathEditor, setShowMathEditor, focusedPath } = view;
  const {
    addTableRow,
    deleteTableRow,
    addTableColumn,
    deleteTableColumn,
    editTableCellInline,
    addTableCellInline,
    deleteTableCellInline,
    extendTableMerge,
    unmergeTableCell,
    toggleTableShade,
    editTableCaptionInline,
    addTableCaptionInline,
    deleteTableCaptionInline,
  } = editing;

  const cols = block.rows[0]?.length ?? 0;
  const merges = readMerges(block.merges);
  const mergeIdx = indexMerges(merges);
  const shade = readShade(block.shade);
  const caption = block.caption ?? [];
  const dnd = useInlineDnd();
  const captionSlot = { kind: 'caption', b: bi } as const;
  const captionZone = dnd.zone(captionSlot, caption.length);
  const cellZone = (r: number, c: number, length: number) =>
    dnd.zone({ kind: 'cell', b: bi, r, c }, length);

  return (
    <Stack gap="xs">
      <Group gap={4} align="center" {...(caption.length > 0 ? captionZone : undefined)}>
        <Text size="xs" c="dimmed">
          표 제목
        </Text>
        {caption.length === 0 && (
          <Button
            size="compact-xs"
            variant="light"
            color="gray"
            leftSection={<IconPlus size={12} />}
            onClick={() => {
              addTableCaptionInline(bi, { t: 'text', v: '' });
              setEditingInline(stemTableCaptionPath(bi, 0));
            }}
          >
            제목 추가
          </Button>
        )}
        {caption.map((il, ii) => {
          const path = stemTableCaptionPath(bi, ii);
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
                editTableCaptionInline(bi, ii, il.t === 'blank' ? { ...il, v } : { t: 'text', v });
                setEditingInline(null);
              }}
              onSaveMath={(latex) => {
                editTableCaptionInline(bi, ii, { t: 'math', latex });
                setShowMathEditor(null);
              }}
              onCancel={() => {
                setEditingInline(null);
                setShowMathEditor(null);
              }}
              onDelete={() => deleteTableCaptionInline(bi, ii)}
              onToggleHwpFix={
                il.t === 'math'
                  ? () =>
                      editTableCaptionInline(bi, ii, {
                        ...il,
                        hwp_fix: il.hwp_fix ? undefined : true,
                      })
                  : undefined
              }
              dnd={dnd.bind(captionSlot, ii)}
            />
          );
        })}
        {caption.length > 0 && (
          <Menu position="bottom-start" withinPortal>
            <Menu.Target>
              <ActionIcon variant="subtle" color="gray" size="xs" aria-label="제목에 추가">
                <IconPlus size={12} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                onClick={() => {
                  addTableCaptionInline(bi, { t: 'text', v: '' });
                  setEditingInline(stemTableCaptionPath(bi, caption.length));
                }}
              >
                글 추가
              </Menu.Item>
              <Menu.Item
                onClick={() => {
                  addTableCaptionInline(bi, { t: 'math', latex: '' });
                  setShowMathEditor(stemTableCaptionPath(bi, caption.length));
                }}
              >
                수식 추가
              </Menu.Item>
              <Menu.Item
                onClick={() => {
                  addTableCaptionInline(bi, { t: 'blank', v: nextBlank() });
                  setEditingInline(stemTableCaptionPath(bi, caption.length));
                }}
              >
                빈칸 추가
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        )}
      </Group>
      <div className={classes.tableScroll}>
        <table className={classes.stemTable}>
          <thead>
            <tr>
              {Array.from({ length: cols }, (_, c) => (
                <th key={c} className={classes.colActionCell}>
                  <ActionIcon
                    variant={shade.cols.includes(c) ? 'filled' : 'subtle'}
                    color="gray"
                    size="xs"
                    aria-label="열 음영"
                    title="열 음영 켜기/끄기"
                    onClick={() => toggleTableShade(bi, 'col', c)}
                  >
                    <IconPaint size={12} />
                  </ActionIcon>
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    size="xs"
                    aria-label="열 삭제"
                    disabled={cols <= 1}
                    onClick={() => deleteTableColumn(bi, c)}
                  >
                    <IconTrash size={12} />
                  </ActionIcon>
                </th>
              ))}
              <th className={classes.rowActionCell} />
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => {
                  if (isCovered(mergeIdx, r, c)) return null; // 합친 칸에 덮인 칸은 그리지 않는다
                  const [rs, cs] = spanOf(mergeIdx, r, c);
                  const canRight = extendMerge(block.rows, merges, r, c, 'right') !== null;
                  const canDown = extendMerge(block.rows, merges, r, c, 'down') !== null;
                  return (
                    <td
                      key={c}
                      className={
                        isShaded(shade, r, c)
                          ? `${classes.stemCell} ${classes.stemCellShaded}`
                          : classes.stemCell
                      }
                      rowSpan={rs}
                      colSpan={cs}
                    >
                      <div
                        {...cellZone(r, c, cell.length)}
                        className={`${classes.cellContent} ${cellZone(r, c, cell.length)?.className ?? ''}`}
                      >
                        {cell.length === 0 && (
                          <Text span size="xs" c="dimmed">
                            (빈 칸)
                          </Text>
                        )}
                        {cell.map((il, ii) => {
                          const path = stemTableCellPath(bi, r, c, ii);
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
                                editTableCellInline(
                                  bi,
                                  r,
                                  c,
                                  ii,
                                  il.t === 'blank' ? { ...il, v } : { t: 'text', v },
                                );
                                setEditingInline(null);
                              }}
                              onSaveMath={(latex) => {
                                editTableCellInline(bi, r, c, ii, {
                                  t: 'math',
                                  latex,
                                });
                                setShowMathEditor(null);
                              }}
                              onCancel={() => {
                                setEditingInline(null);
                                setShowMathEditor(null);
                              }}
                              onDelete={() => deleteTableCellInline(bi, r, c, ii)}
                              onToggleHwpFix={
                                il.t === 'math'
                                  ? () =>
                                      editTableCellInline(bi, r, c, ii, {
                                        ...il,
                                        hwp_fix: il.hwp_fix ? undefined : true,
                                      })
                                  : undefined
                              }
                              dnd={dnd.bind({ kind: 'cell', b: bi, r, c }, ii)}
                            />
                          );
                        })}
                        <Menu position="bottom-start" withinPortal>
                          <Menu.Target>
                            <ActionIcon
                              variant="subtle"
                              color="gray"
                              size="xs"
                              aria-label="칸에 추가"
                            >
                              <IconPlus size={12} />
                            </ActionIcon>
                          </Menu.Target>
                          <Menu.Dropdown>
                            <Menu.Item
                              onClick={() => {
                                addTableCellInline(bi, r, c, {
                                  t: 'text',
                                  v: '',
                                });
                                setEditingInline(stemTableCellPath(bi, r, c, cell.length));
                              }}
                            >
                              글 추가
                            </Menu.Item>
                            <Menu.Item
                              onClick={() => {
                                addTableCellInline(bi, r, c, {
                                  t: 'math',
                                  latex: '',
                                });
                                setShowMathEditor(stemTableCellPath(bi, r, c, cell.length));
                              }}
                            >
                              수식 추가
                            </Menu.Item>
                            <Menu.Item
                              onClick={() => {
                                addTableCellInline(bi, r, c, {
                                  t: 'blank',
                                  v: nextBlank(),
                                });
                                setEditingInline(stemTableCellPath(bi, r, c, cell.length));
                              }}
                            >
                              빈칸 추가
                            </Menu.Item>
                            <Menu.Divider />
                            <Menu.Label>칸 합치기</Menu.Label>
                            <Menu.Item
                              disabled={!canRight}
                              onClick={() => extendTableMerge(bi, r, c, 'right')}
                            >
                              오른쪽 칸과 합치기
                            </Menu.Item>
                            <Menu.Item
                              disabled={!canDown}
                              onClick={() => extendTableMerge(bi, r, c, 'down')}
                            >
                              아래 칸과 합치기
                            </Menu.Item>
                            <Menu.Item
                              disabled={rs * cs === 1}
                              onClick={() => unmergeTableCell(bi, r, c)}
                            >
                              합치기 풀기
                            </Menu.Item>
                          </Menu.Dropdown>
                        </Menu>
                      </div>
                    </td>
                  );
                })}
                <td className={classes.rowActionCell}>
                  <ActionIcon
                    variant={shade.rows.includes(r) ? 'filled' : 'subtle'}
                    color="gray"
                    size="xs"
                    aria-label="줄 음영"
                    title="줄 음영 켜기/끄기"
                    onClick={() => toggleTableShade(bi, 'row', r)}
                  >
                    <IconPaint size={12} />
                  </ActionIcon>
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    size="xs"
                    aria-label="행 삭제"
                    disabled={block.rows.length <= 1}
                    onClick={() => deleteTableRow(bi, r)}
                  >
                    <IconTrash size={12} />
                  </ActionIcon>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Group gap={4}>
        <Button
          size="compact-sm"
          variant="light"
          color="gray"
          leftSection={<IconPlus size={14} />}
          disabled={block.rows.length >= MAX_TABLE_ROWS}
          onClick={() => addTableRow(bi)}
        >
          행 추가
        </Button>
        {block.rows.length >= MAX_TABLE_ROWS && (
          <Text size="xs" c="dimmed">
            최대 {MAX_TABLE_ROWS}행
          </Text>
        )}
        <Button
          size="compact-sm"
          variant="light"
          color="gray"
          leftSection={<IconPlus size={14} />}
          disabled={cols >= MAX_TABLE_COLS}
          onClick={() => addTableColumn(bi)}
        >
          열 추가
        </Button>
        {cols >= MAX_TABLE_COLS && (
          <Text size="xs" c="dimmed">
            최대 {MAX_TABLE_COLS}열
          </Text>
        )}
      </Group>
    </Stack>
  );
}
