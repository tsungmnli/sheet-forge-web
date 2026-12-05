'use client';

import { Text } from '@mantine/core';

import { InlineView } from '@/components/common/ProblemInline';
import { useInlineDnd } from '@/components/common/ProblemInline/InlineDnd';
import type { InlineSlot } from '@/lib/inlineSlots';
import type { InlineOut, MathResultOut } from '@/lib/types';

import classes from './Problem.module.css';
import type { useProblemView } from './hooks/useProblemView';

type View = ReturnType<typeof useProblemView>;

interface Props {
  // 이 문단(줄)이 어느 칸인지. 칸 사이로 조각을 끌어 옮길 때 쓴다.
  slot: InlineSlot;
  inlines: InlineOut[];
  pathOf: (ii: number) => string;
  hintPaths: Set<string>;
  mathResults: Record<string, MathResultOut>;
  view: View;
  onEdit: (ii: number, inline: InlineOut) => void;
  onDelete: (ii: number) => void;
}

// 문단 하나(또는 상자의 한 줄)의 조각들. 글·수식·그림을 끌어서 순서를 바꾸거나 다른 칸으로 옮길 수 있다.
export function InlineRow({
  slot,
  inlines,
  pathOf,
  hintPaths,
  mathResults,
  view,
  onEdit,
  onDelete,
}: Props) {
  const { editingInline, setEditingInline, showMathEditor, setShowMathEditor, focusedPath } = view;
  const dnd = useInlineDnd();
  const zone = dnd.zone(slot, inlines.length);

  return (
    <div {...zone} className={`${classes.stemInlines} ${zone?.className ?? ''}`}>
      {inlines.length === 0 && (
        <Text span size="sm" c="dimmed">
          내용을 추가해 주세요
        </Text>
      )}
      {inlines.map((il, ii) => {
        const path = pathOf(ii);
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
              // 빈칸은 종류를 유지하고, 비워서 저장하면 조각을 지운다
              if (il.t === 'blank' && !v.trim()) {
                onDelete(ii);
              } else {
                onEdit(ii, il.t === 'blank' ? { ...il, v } : { t: 'text', v });
              }
              setEditingInline(null);
            }}
            onSaveMath={(latex) => {
              onEdit(ii, { t: 'math', latex });
              setShowMathEditor(null);
            }}
            onCancel={() => {
              setEditingInline(null);
              setShowMathEditor(null);
            }}
            onDelete={() => onDelete(ii)}
            onToggleHwpFix={
              il.t === 'math'
                ? () => onEdit(ii, { ...il, hwp_fix: il.hwp_fix ? undefined : true })
                : undefined
            }
            dnd={dnd.bind(slot, ii)}
          />
        );
      })}
    </div>
  );
}
