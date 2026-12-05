'use client';

import { useEffect, useRef, useState } from 'react';
import { Text, TextInput, Textarea, Tooltip, UnstyledButton } from '@mantine/core';
import { IconFlag, IconGripVertical, IconX } from '@tabler/icons-react';

import { MathEditor } from '@/components/common/MathEditor';
import { renderLatex } from '@/lib/katex';
import type { InlineOut, MathResultOut } from '@/lib/types';

import classes from './ProblemInline.module.css';
import type { InlineDndProps } from './InlineDnd';

// 선택지 그림 조각: 나눈 그림에서 상자(rect 비율)만큼 잘라 보인다. 그림을 고치면 주소가 바뀌어 바로 따라간다.
function CropImg({ url, rect }: { url: string; rect: number[] }) {
  const [nat, setNat] = useState<[number, number] | null>(null);
  const w = rect[2] - rect[0];
  const h = rect[3] - rect[1];
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt=""
        style={{ display: 'none' }}
        onLoad={(e) => setNat([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])}
      />
      <span
        className={classes.image}
        role="img"
        aria-label="그림"
        style={{
          height: 80,
          aspectRatio: nat ? `${w * nat[0]} / ${h * nat[1]}` : '1 / 1',
          backgroundColor: '#fff',
          backgroundImage: `url("${url}")`,
          backgroundRepeat: 'no-repeat',
          backgroundSize: `${100 / w}% ${100 / h}%`,
          backgroundPosition: `${w < 1 ? (rect[0] / (1 - w)) * 100 : 0}% ${h < 1 ? (rect[1] / (1 - h)) * 100 : 0}%`,
        }}
      />
    </>
  );
}

interface Props {
  inline: InlineOut;
  path: string;
  isFocused: boolean;
  mathResult?: MathResultOut;
  isHint: boolean;
  isEditing: boolean;
  isMathEditing: boolean;
  onEdit: () => void;
  onEditMath: () => void;
  onSaveText: (v: string) => void;
  onSaveMath: (latex: string) => void;
  onCancel: () => void;
  onDelete: () => void;
  // 수식을 '한글에서 직접 고칠 것'으로 표시하거나 해제한다. 수식 조각에만 쓴다.
  onToggleHwpFix?: () => void;
  // 끌어서 순서 바꾸기(문단 안). 없으면 끌 수 없다.
  dnd?: InlineDndProps;
}

// 정상(ok)인 수식에는 아무것도 붙이지 않는다. 주의·지원 안 함만 눈에 띄게 표시한다.
const STATUS_LABEL: Record<Exclude<MathResultOut['status'], 'ok'>, string> = {
  warn: '주의',
  unsupported: '지원 안 함',
};

const STATUS_COLOR: Record<Exclude<MathResultOut['status'], 'ok'>, string> = {
  warn: 'yellow.8',
  unsupported: 'red.7',
};

// 문제의 글·수식·그림 조각 하나. 클릭하면 고치고, X로 지운다.
// 포커스 경로가 이 조각과 같으면 화면 가운데로 스크롤하고 강조한다.
export function InlineView({
  inline,
  path,
  isFocused,
  mathResult,
  isHint,
  isEditing,
  isMathEditing,
  onEdit,
  onEditMath,
  onSaveText,
  onSaveMath,
  onCancel,
  onDelete,
  onToggleHwpFix,
  dnd,
}: Props) {
  const [textVal, setTextVal] = useState(isEditing && inline.t === 'text' ? inline.v : '');
  const ref = useRef<HTMLSpanElement>(null);
  // Esc로 닫을 때 뒤따르는 blur가 입력 중이던 글을 저장하지 않게 한다
  const cancelledRef = useRef(false);

  // 고치는 상태나 조각이 바뀌면 입력 중인 글을 조각의 글로 맞춘다
  // (effect 안에서 setState를 부르지 않고, 렌더 중에 맞추는 방식)
  const [prevSync, setPrevSync] = useState({ isEditing, isMathEditing, inline });
  if (
    prevSync.isEditing !== isEditing ||
    prevSync.isMathEditing !== isMathEditing ||
    prevSync.inline !== inline
  ) {
    setPrevSync({ isEditing, isMathEditing, inline });
    if (isEditing && inline.t === 'text') setTextVal(inline.v);
    if (isEditing && inline.t === 'blank') setTextVal(inline.v);
  }

  useEffect(() => {
    if (isFocused && ref.current) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      ref.current.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'center',
        inline: 'center',
      });
    }
  }, [isFocused]);

  if (inline.t === 'image') {
    return (
      <span
        ref={ref}
        className={classes.imageWrap}
        data-path={path}
        data-focused={isFocused}
        {...dnd}
      >
        {inline.url && inline.rect ? (
          <CropImg url={inline.url} rect={inline.rect} />
        ) : (
          (inline.url || inline.ref) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={inline.url || inline.ref || undefined}
              alt="그림"
              className={classes.image}
              draggable={false}
            />
          )
        )}
      </span>
    );
  }

  if (isEditing && inline.t === 'blank') {
    // 한 줄 입력. Enter나 포커스를 잃으면 저장, Esc는 취소. 빈 글로 저장하면 조각을 지운다.
    return (
      <span ref={ref} className={classes.blankEdit} data-path={path} data-focused={isFocused}>
        <TextInput
          size="xs"
          value={textVal}
          styles={{ input: { fontSize: 'inherit', lineHeight: 'inherit' } }}
          onChange={(e) => setTextVal(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              onSaveText(textVal);
            }
            if (e.key === 'Escape') {
              cancelledRef.current = true;
              onCancel();
            }
          }}
          onFocus={() => {
            cancelledRef.current = false;
          }}
          onBlur={() => {
            if (!cancelledRef.current) onSaveText(textVal);
          }}
          autoFocus
        />
      </span>
    );
  }

  if (isEditing && inline.t === 'text') {
    // 줄 전체 너비로 열고, 글이 길면 아래로 늘어난다. Enter 저장, Shift+Enter 줄바꿈, Esc 취소.
    return (
      <span ref={ref} className={classes.textEdit} data-path={path} data-focused={isFocused}>
        <Textarea
          size="sm"
          autosize
          minRows={1}
          maxRows={14}
          value={textVal}
          styles={{ input: { fontSize: 'inherit', lineHeight: 'inherit' } }}
          onChange={(e) => setTextVal(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              onSaveText(textVal);
            }
            if (e.key === 'Escape') {
              cancelledRef.current = true;
              onCancel();
            }
          }}
          onFocus={(e) => {
            // 고치기 시작하면 글 맨 뒤에서 이어 쓴다
            cancelledRef.current = false;
            const n = e.currentTarget.value.length;
            e.currentTarget.setSelectionRange(n, n);
          }}
          onBlur={() => {
            if (!cancelledRef.current) onSaveText(textVal);
          }}
          autoFocus
        />
        <Text span fz={11} c="dimmed">
          Enter 저장 · Shift+Enter 줄바꿈 · Esc 취소
        </Text>
      </span>
    );
  }

  if (isMathEditing && inline.t === 'math') {
    return (
      <span ref={ref} className={classes.inline} data-path={path} data-focused={isFocused}>
        <MathEditor
          initialLatex={inline.latex}
          anchor={
            inline.latex ? (
              <span dangerouslySetInnerHTML={{ __html: renderLatex(inline.latex) }} />
            ) : (
              <Text span c="dimmed">
                (빈 수식)
              </Text>
            )
          }
          onSave={onSaveMath}
          onCancel={onCancel}
        />
      </span>
    );
  }

  const hwpFix = inline.t === 'math' && !!inline.hwp_fix;
  // 정상(ok)이면 표시하지 않는다. 한글에서 고치기로 표시한 수식은 그 표시가 상태를 대신한다.
  const mathStatus =
    inline.t === 'math' && !hwpFix && mathResult && mathResult.status !== 'ok'
      ? mathResult
      : undefined;

  return (
    <span
      ref={ref}
      className={classes.inline}
      data-path={path}
      data-hint={isHint}
      data-focused={isFocused}
      onClick={() => (inline.t === 'math' ? onEditMath() : onEdit())}
      {...dnd}
    >
      {dnd?.draggable && <IconGripVertical size={12} className={classes.grip} aria-hidden />}
      {inline.t === 'text' && (
        <span style={{ whiteSpace: 'pre-wrap' }}>{inline.v || '(빈 글)'}</span>
      )}
      {inline.t === 'blank' && <span className={classes.blank}>{inline.v || '(빈칸)'}</span>}
      {inline.t === 'math' &&
        (inline.latex ? (
          <span dangerouslySetInnerHTML={{ __html: renderLatex(inline.latex) }} />
        ) : (
          <Text span c="dimmed">
            (빈 수식)
          </Text>
        ))}
      {mathStatus && mathStatus.status !== 'ok' && (
        <Tooltip
          label={mathStatus.message || STATUS_LABEL[mathStatus.status]}
          multiline
          maw={260}
          withArrow
        >
          <Text span fz={11} c={STATUS_COLOR[mathStatus.status]}>
            {STATUS_LABEL[mathStatus.status]}
          </Text>
        </Tooltip>
      )}
      {hwpFix && (
        <Text span fz={11} c="orange.8" fw={600}>
          한글에서 수정
        </Text>
      )}
      {inline.t === 'math' && onToggleHwpFix && (
        <Tooltip
          label={
            hwpFix
              ? '한글에서 고치기 표시 해제'
              : '한글에서 직접 고칠 수식으로 표시 (내보내면 원본이 글자로 들어가요)'
          }
          multiline
          maw={240}
          withArrow
        >
          <UnstyledButton
            className={classes.flag}
            data-on={hwpFix || undefined}
            data-alert={mathStatus?.status === 'unsupported' || undefined}
            aria-label={hwpFix ? '한글에서 고치기 표시 해제' : '한글에서 고치기로 표시'}
            aria-pressed={hwpFix}
            onClick={(e) => {
              e.stopPropagation();
              onToggleHwpFix();
            }}
          >
            <IconFlag size={13} />
          </UnstyledButton>
        </Tooltip>
      )}
      <UnstyledButton
        className={classes.delete}
        aria-label="삭제"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
      >
        <IconX size={13} />
      </UnstyledButton>
    </span>
  );
}
