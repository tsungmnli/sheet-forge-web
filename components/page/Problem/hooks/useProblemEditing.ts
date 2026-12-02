'use client';

import { useCallback } from 'react';

import { toSubBlocks } from '@/lib/subQuestions';
import { isBoxBlock, isSubBlock, isTableBlock, isTextBlock, type InlineOut } from '@/lib/types';
import {
  readShade,
  shadeAfterDeleteCol,
  shadeAfterDeleteRow,
  shadeToRaw,
  toggleShadeCol,
  toggleShadeRow,
} from '@/lib/tableShade';
import {
  extendMerge,
  mergesAfterDeleteCol,
  mergesAfterDeleteRow,
  readMerges,
  unmerge,
} from '@/lib/tableMerges';
import type { useProblemData } from './useProblemData';

type ProblemData = ReturnType<typeof useProblemData>;

// 표 제목이 비면 키를 없앤다(서버에는 제목이 없을 때 caption을 보내지 않는다)
function withCaption<T extends { caption?: InlineOut[] }>(blk: T, caption: InlineOut[]): T {
  const { caption: _old, ...rest } = blk;
  void _old;
  return (caption.length > 0 ? { ...rest, caption } : rest) as T;
}

// shade가 비면 키를 없앤다
function withShade<T extends { shade?: { rows?: number[]; cols?: number[] } }>(
  blk: T,
  shade: ReturnType<typeof readShade>,
): T {
  const { shade: _old, ...rest } = blk;
  void _old;
  const raw = shadeToRaw(shade);
  return (raw ? { ...rest, shade: raw } : rest) as T;
}

// merges가 비면 키를 없앤다(서버에는 합친 칸이 없을 때 merges를 보내지 않는다)
function withMerges<T extends { merges?: number[][] }>(blk: T, merges: number[][]): T {
  const { merges: _old, ...rest } = blk;
  void _old;
  return (merges.length > 0 ? { ...rest, merges } : rest) as T;
}

const MAX_BOX_PARAGRAPHS = 30;
const MAX_TABLE_ROWS = 40;
const MAX_TABLE_COLS = 8;

// 목록에서 from번째 조각을 빼서 to번째 자리(뺀 뒤 기준)에 넣는다
function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) return arr;
  const next = [...arr];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

// 지문·보기 편집 도우미. 전부 updateContent로 내용만 바꾸고, 저장은 useProblemData의 자동 저장이 맡는다.
export function useProblemEditing(updateContent: ProblemData['updateContent']) {
  // --- 본문 블록 공통 ---
  const addStemParagraph = useCallback(() => {
    updateContent((prev) => ({
      ...prev,
      stem: [...prev.stem, { type: 'paragraph', inlines: [] }],
    }));
  }, [updateContent]);

  // 소문항(1-1. (2) …). 문단과 같이 글·수식을 넣고, 내보낼 때 위에 간격이 붙는다.
  const addStemSub = useCallback(() => {
    updateContent((prev) => ({
      ...prev,
      stem: [...prev.stem, { type: 'sub', inlines: [] }],
    }));
  }, [updateContent]);

  // 문단 → 소문항. 배점 뒤에 붙은 소문항은 나누고, 번호로 시작하는 조각은 소문항 블록이 된다.
  const makeStemSub = useCallback(
    (bi: number) => {
      updateContent((prev) => {
        const blk = prev.stem[bi];
        if (!blk || !isTextBlock(blk)) return prev;
        return {
          ...prev,
          stem: [
            ...prev.stem.slice(0, bi),
            ...toSubBlocks(blk.inlines),
            ...prev.stem.slice(bi + 1),
          ],
        };
      });
    },
    [updateContent],
  );

  // 소문항 → 문단
  const makeStemParagraph = useCallback(
    (bi: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isSubBlock(blk) ? { type: 'paragraph', inlines: blk.inlines } : blk,
        ),
      }));
    },
    [updateContent],
  );

  // 제목 없는 상자(조건 상자). 제목은 상자에서 클릭해 넣는다.
  const addStemBox = useCallback(() => {
    updateContent((prev) => ({
      ...prev,
      stem: [...prev.stem, { type: 'box', title: '', paragraphs: [{ inlines: [] }] }],
    }));
  }, [updateContent]);

  // <보기> 상자(제목 있음)
  const addStemViewBox = useCallback(() => {
    updateContent((prev) => ({
      ...prev,
      stem: [...prev.stem, { type: 'box', title: '<보기>', paragraphs: [{ inlines: [] }] }],
    }));
  }, [updateContent]);

  const addStemTable = useCallback(() => {
    updateContent((prev) => ({
      ...prev,
      stem: [
        ...prev.stem,
        {
          type: 'table',
          rows: [
            [[], []],
            [[], []],
          ],
        },
      ],
    }));
  }, [updateContent]);

  const deleteStemParagraph = useCallback(
    (bi: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.filter((_, b) => b !== bi),
      }));
    },
    [updateContent],
  );

  const moveStemParagraph = useCallback(
    (bi: number, dir: -1 | 1) => {
      updateContent((prev) => {
        const arr = [...prev.stem];
        const ni = bi + dir;
        if (ni < 0 || ni >= arr.length) return prev;
        [arr[bi], arr[ni]] = [arr[ni], arr[bi]];
        return { ...prev, stem: arr };
      });
    },
    [updateContent],
  );

  // --- 문단 조각 ---
  const editStemInline = useCallback(
    (bi: number, ii: number, newInline: InlineOut) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isTextBlock(blk)
            ? {
                ...blk,
                inlines: blk.inlines.map((il, i) => (i === ii ? newInline : il)),
              }
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  const addInlineToParagraph = useCallback(
    (bi: number, inline: InlineOut) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isTextBlock(blk) ? { ...blk, inlines: [...blk.inlines, inline] } : blk,
        ),
      }));
    },
    [updateContent],
  );

  const deleteInline = useCallback(
    (bi: number, ii: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isTextBlock(blk)
            ? { ...blk, inlines: blk.inlines.filter((_, i) => i !== ii) }
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  // 끌어서 순서 바꾸기
  const moveStemInline = useCallback(
    (bi: number, from: number, to: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isTextBlock(blk) ? { ...blk, inlines: moveItem(blk.inlines, from, to) } : blk,
        ),
      }));
    },
    [updateContent],
  );

  // --- 상자 ---
  const editBoxTitle = useCallback(
    (bi: number, title: string) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) => (b === bi && isBoxBlock(blk) ? { ...blk, title } : blk)),
      }));
    },
    [updateContent],
  );

  const addBoxParagraph = useCallback(
    (bi: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isBoxBlock(blk) && blk.paragraphs.length < MAX_BOX_PARAGRAPHS
            ? { ...blk, paragraphs: [...blk.paragraphs, { inlines: [] }] }
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  const deleteBoxParagraph = useCallback(
    (bi: number, p: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isBoxBlock(blk) && blk.paragraphs.length > 1
            ? {
                ...blk,
                paragraphs: blk.paragraphs.filter((_, i) => i !== p),
              }
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  const moveBoxParagraph = useCallback(
    (bi: number, p: number, dir: -1 | 1) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) => {
          if (b !== bi || !isBoxBlock(blk)) return blk;
          const arr = [...blk.paragraphs];
          const ni = p + dir;
          if (ni < 0 || ni >= arr.length) return blk;
          [arr[p], arr[ni]] = [arr[ni], arr[p]];
          return { ...blk, paragraphs: arr };
        }),
      }));
    },
    [updateContent],
  );

  const moveBoxInline = useCallback(
    (bi: number, p: number, from: number, to: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isBoxBlock(blk)
            ? {
                ...blk,
                paragraphs: blk.paragraphs.map((para, pi) =>
                  pi === p ? { ...para, inlines: moveItem(para.inlines, from, to) } : para,
                ),
              }
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  const editBoxInline = useCallback(
    (bi: number, p: number, ii: number, newInline: InlineOut) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isBoxBlock(blk)
            ? {
                ...blk,
                paragraphs: blk.paragraphs.map((para, pi) =>
                  pi === p
                    ? {
                        inlines: para.inlines.map((il, i) => (i === ii ? newInline : il)),
                      }
                    : para,
                ),
              }
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  const addBoxInline = useCallback(
    (bi: number, p: number, inline: InlineOut) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isBoxBlock(blk)
            ? {
                ...blk,
                paragraphs: blk.paragraphs.map((para, pi) =>
                  pi === p ? { inlines: [...para.inlines, inline] } : para,
                ),
              }
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  const deleteBoxInline = useCallback(
    (bi: number, p: number, ii: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isBoxBlock(blk)
            ? {
                ...blk,
                paragraphs: blk.paragraphs.map((para, pi) =>
                  pi === p ? { inlines: para.inlines.filter((_, i) => i !== ii) } : para,
                ),
              }
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  // --- 표 ---
  const addTableRow = useCallback(
    (bi: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) => {
          if (b !== bi || !isTableBlock(blk)) return blk;
          if (blk.rows.length >= MAX_TABLE_ROWS) return blk;
          const colCount = blk.rows[0]?.length ?? 0;
          const newRow = Array.from({ length: colCount }, () => [] as InlineOut[]);
          return { ...blk, rows: [...blk.rows, newRow] };
        }),
      }));
    },
    [updateContent],
  );

  const deleteTableRow = useCallback(
    (bi: number, r: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isTableBlock(blk) && blk.rows.length > 1
            ? withShade(
                withMerges(
                  { ...blk, rows: blk.rows.filter((_, i) => i !== r) },
                  mergesAfterDeleteRow(readMerges(blk.merges), r),
                ),
                shadeAfterDeleteRow(readShade(blk.shade), r),
              )
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  const addTableColumn = useCallback(
    (bi: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) => {
          if (b !== bi || !isTableBlock(blk)) return blk;
          const colCount = blk.rows[0]?.length ?? 0;
          if (colCount >= MAX_TABLE_COLS) return blk;
          return {
            ...blk,
            rows: blk.rows.map((row) => [...row, [] as InlineOut[]]),
          };
        }),
      }));
    },
    [updateContent],
  );

  const deleteTableColumn = useCallback(
    (bi: number, c: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) => {
          if (b !== bi || !isTableBlock(blk)) return blk;
          const colCount = blk.rows[0]?.length ?? 0;
          if (colCount <= 1) return blk;
          return withShade(
            withMerges(
              { ...blk, rows: blk.rows.map((row) => row.filter((_, i) => i !== c)) },
              mergesAfterDeleteCol(readMerges(blk.merges), c),
            ),
            shadeAfterDeleteCol(readShade(blk.shade), c),
          );
        }),
      }));
    },
    [updateContent],
  );

  // 줄(행) 또는 열 단위 회색 음영 켜기/끄기
  const toggleTableShade = useCallback(
    (bi: number, kind: 'row' | 'col', index: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) => {
          if (b !== bi || !isTableBlock(blk)) return blk;
          const cur = readShade(blk.shade);
          return withShade(
            blk,
            kind === 'row' ? toggleShadeRow(cur, index) : toggleShadeCol(cur, index),
          );
        }),
      }));
    },
    [updateContent],
  );

  // 표 제목(caption) 조각 고치기·추가·삭제. 조각이 모두 없어지면 제목이 없어진다.
  const editTableCaptionInline = useCallback(
    (bi: number, ii: number, newInline: InlineOut) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isTableBlock(blk)
            ? { ...blk, caption: (blk.caption ?? []).map((il, i) => (i === ii ? newInline : il)) }
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  const addTableCaptionInline = useCallback(
    (bi: number, newInline: InlineOut) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isTableBlock(blk)
            ? { ...blk, caption: [...(blk.caption ?? []), newInline] }
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  const deleteTableCaptionInline = useCallback(
    (bi: number, ii: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isTableBlock(blk)
            ? withCaption(
                blk,
                (blk.caption ?? []).filter((_, i) => i !== ii),
              )
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  // 왼쪽 위 칸 (r, c)의 합친 묶음을 오른쪽/아래로 한 칸 넓힌다(새로 덮이는 칸의 글은 이 칸 뒤로 옮긴다)
  const extendTableMerge = useCallback(
    (bi: number, r: number, c: number, dir: 'right' | 'down') => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) => {
          if (b !== bi || !isTableBlock(blk)) return blk;
          const res = extendMerge(blk.rows, readMerges(blk.merges), r, c, dir);
          return res ? withMerges({ ...blk, rows: res.rows }, res.merges) : blk;
        }),
      }));
    },
    [updateContent],
  );

  const unmergeTableCell = useCallback(
    (bi: number, r: number, c: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isTableBlock(blk)
            ? withMerges(blk, unmerge(readMerges(blk.merges), r, c))
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  const editTableCellInline = useCallback(
    (bi: number, r: number, c: number, ii: number, newInline: InlineOut) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isTableBlock(blk)
            ? {
                ...blk,
                rows: blk.rows.map((row, ri) =>
                  ri === r
                    ? row.map((cell, ci) =>
                        ci === c ? cell.map((il, i) => (i === ii ? newInline : il)) : cell,
                      )
                    : row,
                ),
              }
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  const addTableCellInline = useCallback(
    (bi: number, r: number, c: number, inline: InlineOut) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isTableBlock(blk)
            ? {
                ...blk,
                rows: blk.rows.map((row, ri) =>
                  ri === r ? row.map((cell, ci) => (ci === c ? [...cell, inline] : cell)) : row,
                ),
              }
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  const deleteTableCellInline = useCallback(
    (bi: number, r: number, c: number, ii: number) => {
      updateContent((prev) => ({
        ...prev,
        stem: prev.stem.map((blk, b) =>
          b === bi && isTableBlock(blk)
            ? {
                ...blk,
                rows: blk.rows.map((row, ri) =>
                  ri === r
                    ? row.map((cell, ci) => (ci === c ? cell.filter((_, i) => i !== ii) : cell))
                    : row,
                ),
              }
            : blk,
        ),
      }));
    },
    [updateContent],
  );

  // --- 보기 ---
  const editChoiceInline = useCallback(
    (ci: number, ii: number, newInline: InlineOut) => {
      updateContent((prev) => {
        const choices = prev.choices || { items: [], layout: 'auto' };
        return {
          ...prev,
          choices: {
            ...choices,
            items: choices.items.map((choice, c) =>
              c === ci ? choice.map((il, i) => (i === ii ? newInline : il)) : choice,
            ),
          },
        };
      });
    },
    [updateContent],
  );

  const addChoice = useCallback(() => {
    updateContent((prev) => {
      const choices = prev.choices || { items: [], layout: 'auto' };
      if (choices.items.length >= 5) return prev;
      return {
        ...prev,
        choices: { ...choices, items: [...choices.items, []] },
      };
    });
  }, [updateContent]);

  const deleteChoice = useCallback(
    (ci: number) => {
      updateContent((prev) => {
        const choices = prev.choices || { items: [], layout: 'auto' };
        return {
          ...prev,
          choices: {
            ...choices,
            items: choices.items.filter((_, c) => c !== ci),
          },
        };
      });
    },
    [updateContent],
  );

  const moveChoice = useCallback(
    (ci: number, dir: -1 | 1) => {
      updateContent((prev) => {
        const choices = prev.choices || { items: [], layout: 'auto' };
        const arr = [...choices.items];
        const ni = ci + dir;
        if (ni < 0 || ni >= arr.length) return prev;
        [arr[ci], arr[ni]] = [arr[ni], arr[ci]];
        return { ...prev, choices: { ...choices, items: arr } };
      });
    },
    [updateContent],
  );

  const addInlineToChoice = useCallback(
    (ci: number, inline: InlineOut) => {
      updateContent((prev) => {
        const choices = prev.choices || { items: [], layout: 'auto' };
        return {
          ...prev,
          choices: {
            ...choices,
            items: choices.items.map((choice, c) => (c === ci ? [...choice, inline] : choice)),
          },
        };
      });
    },
    [updateContent],
  );

  const deleteChoiceInline = useCallback(
    (ci: number, ii: number) => {
      updateContent((prev) => {
        const choices = prev.choices || { items: [], layout: 'auto' };
        return {
          ...prev,
          choices: {
            ...choices,
            items: choices.items.map((choice, c) =>
              c === ci ? choice.filter((_, i) => i !== ii) : choice,
            ),
          },
        };
      });
    },
    [updateContent],
  );

  const setChoicesNone = useCallback(() => {
    updateContent((prev) => ({
      ...prev,
      choices: { items: [], layout: 'auto' },
    }));
  }, [updateContent]);

  return {
    editStemInline,
    addStemParagraph,
    addStemSub,
    makeStemSub,
    makeStemParagraph,
    addStemBox,
    addStemViewBox,
    addStemTable,
    deleteStemParagraph,
    moveStemParagraph,
    addInlineToParagraph,
    deleteInline,
    moveStemInline,
    editBoxTitle,
    addBoxParagraph,
    deleteBoxParagraph,
    moveBoxParagraph,
    editBoxInline,
    moveBoxInline,
    addBoxInline,
    deleteBoxInline,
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
    editChoiceInline,
    addChoice,
    deleteChoice,
    moveChoice,
    addInlineToChoice,
    deleteChoiceInline,
    setChoicesNone,
  };
}
