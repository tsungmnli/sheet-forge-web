'use client';

import { useEffect, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { Button, Group, NumberInput, SegmentedControl, Stack, Switch, Text } from '@mantine/core';
import { IconArrowBackUp, IconCheck } from '@tabler/icons-react';

import { applyDrag, BoxHandles } from '@/components/common/BoxHandles';
import type { DragMode } from '@/components/common/BoxHandles';
import classes from './ChoiceSplit.module.css';

const NUMS = '①②③④⑤⑥⑦⑧⑨⑩';
const MIN = 0.05;
const GAP = 0.02;

interface Props {
  srcUrl: string | null;
  choiceCount: number; // 지금 선택지 개수(처음 상자 개수로 쓴다)
  split: boolean; // 이미 나눠져 있는지
  initial?: { boxes: number[][]; width_mm?: number | null } | null; // 저장된 상자(있으면 거기서 시작)
  disabled: boolean;
  // auto: 나눈 뒤 상자를 고칠 때의 자동 저장(확인창 없이)
  onSplit: (boxes: number[][], widthMm?: number, auto?: boolean) => Promise<boolean>;
  onClear: () => Promise<boolean>;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round4 = (v: number) => Math.round(v * 10000) / 10000;

// 기본 배치: 2열 격자, 상자 크기는 모두 같다.
function gridBoxes(n: number): number[][] {
  const rows = Math.ceil(n / 2);
  const w = (1 - GAP * 3) / 2;
  const h = (1 - GAP * (rows + 1)) / rows;
  return Array.from({ length: n }, (_, i) => {
    const x = GAP + (i % 2) * (w + GAP);
    const y = GAP + Math.floor(i / 2) * (h + GAP);
    return [x, y, x + w, y + h];
  });
}

// idx번 상자를 next로 바꾼다. 크기를 맞추는 중(lock)이고 크기가 바뀐 거라면 나머지 상자도 같은 크기로 맞춘다.
function reshape(boxes: number[][], idx: number, next: number[], lock: boolean, moveOnly: boolean) {
  const w = next[2] - next[0];
  const h = next[3] - next[1];
  return boxes.map((b, i) => {
    if (i === idx) return next;
    if (moveOnly || !lock) return b;
    const x0 = Math.min(b[0], 1 - w);
    const y0 = Math.min(b[1], 1 - h);
    return [x0, y0, x0 + w, y0 + h];
  });
}

const MOVES: [string, number, number][] = [
  ['←', -0.01, 0],
  ['→', 0.01, 0],
  ['↑', 0, -0.01],
  ['↓', 0, 0.01],
];
const SIZES: [string, number, number][] = [
  ['◀', -0.01, 0],
  ['▶', 0.01, 0],
  ['▲', 0, -0.01],
  ['▼', 0, 0.01],
];

// 그림 한 장을 같은 크기 상자 여러 개로 나눠 선택지 ①~에 넣는다. 자르기는 서버가 하고 AI는 부르지 않는다.
export function ChoiceSplitEditor({
  srcUrl,
  choiceCount,
  split,
  initial,
  disabled,
  onSplit,
  onClear,
}: Props) {
  const start = choiceCount >= 2 && choiceCount <= 5 ? choiceCount : 5;
  const [boxes, setBoxes] = useState<number[][]>(() =>
    initial?.boxes?.length ? initial.boxes.map((b) => [...b]) : gridBoxes(start),
  );
  const [sel, setSel] = useState(0);
  const [lock, setLock] = useState(true);
  const [widthMm, setWidthMm] = useState<number | ''>(initial?.width_mm ?? '');
  const [dirty, setDirty] = useState(false); // 사용자가 상자나 폭을 고쳤는지(자동 저장 대상)
  const [natural, setNatural] = useState<[number, number] | null>(null);
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<{
    x: number;
    y: number;
    start: number[][];
    idx: number;
    mode: DragMode;
  } | null>(null);

  // 이미 나눈 그림은 상자를 고치면 잠깐 뒤 저장한다(선택지와 미리보기가 바로 따라온다).
  useEffect(() => {
    if (!split || !dirty || drag || disabled) return;
    const t = setTimeout(() => {
      setDirty(false);
      void onSplit(
        boxes.map((b) => b.map(round4)),
        typeof widthMm === 'number' ? widthMm : undefined,
        true,
      );
    }, 700);
    return () => clearTimeout(t);
    // onSplit은 매 렌더 새로 만들어지므로 의존성에서 뺀다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [split, dirty, drag, disabled, boxes, widthMm]);

  const setCount = (n: number) => {
    setDirty(true);
    setBoxes((prev) => {
      if (n <= prev.length) return prev.slice(0, n);
      const w = prev[0][2] - prev[0][0];
      const h = prev[0][3] - prev[0][1];
      const add = gridBoxes(n)
        .slice(prev.length)
        .map(([x, y]) => {
          const x0 = Math.min(x, 1 - w);
          const y0 = Math.min(y, 1 - h);
          return [x0, y0, x0 + w, y0 + h];
        });
      return [...prev, ...add];
    });
    setSel((s) => Math.min(s, n - 1));
  };

  const setLockOn = (on: boolean) => {
    setLock(on);
    if (on) setDirty(true);
    if (on) setBoxes((prev) => reshape(prev, sel, prev[sel], true, false));
  };

  const down = (mode: DragMode, idx: number) => (e: PointerEvent) => {
    if (disabled || !wrap) return;
    e.stopPropagation();
    setSel(idx);
    setDirty(true);
    setDrag({ x: e.clientX, y: e.clientY, start: boxes.map((b) => [...b]), idx, mode });
    (e.target as Element).setPointerCapture(e.pointerId);
  };

  const onMove = (e: PointerEvent) => {
    if (!drag || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const dx = (e.clientX - drag.x) / rect.width;
    const dy = (e.clientY - drag.y) / rect.height;
    const next = applyDrag(drag.start[drag.idx], drag.mode, dx, dy, MIN);
    setBoxes(reshape(drag.start, drag.idx, next, lock, drag.mode === 'move'));
  };

  const onUp = (e: PointerEvent) => {
    setDrag(null);
    try {
      (e.target as Element).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const nudge = (dx: number, dy: number, dw: number, dh: number) => {
    setDirty(true);
    setBoxes((prev) => {
      const [x0, y0, x1, y1] = prev[sel];
      const w = clamp(x1 - x0 + dw, MIN, 1);
      const h = clamp(y1 - y0 + dh, MIN, 1);
      const nx = clamp(x0 + dx, 0, 1 - w);
      const ny = clamp(y0 + dy, 0, 1 - h);
      return reshape(prev, sel, [nx, ny, nx + w, ny + h], lock, !dw && !dh);
    });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (disabled) return;
    const s = e.shiftKey ? 0.03 : 0.01;
    if (e.key === 'ArrowLeft') nudge(-s, 0, 0, 0);
    else if (e.key === 'ArrowRight') nudge(s, 0, 0, 0);
    else if (e.key === 'ArrowUp') nudge(0, -s, 0, 0);
    else if (e.key === 'ArrowDown') nudge(0, s, 0, 0);
    else return;
    e.preventDefault();
  };

  const buttons = (items: [string, number, number][], resize: boolean) =>
    items.map(([label, a, b]) => (
      <Button
        key={label}
        w={40}
        h={36}
        px={0}
        variant="light"
        color="gray"
        disabled={disabled}
        onClick={() => (resize ? nudge(0, 0, a, b) : nudge(a, b, 0, 0))}
      >
        {label}
      </Button>
    ));

  const save = () =>
    onSplit(
      boxes.map((b) => b.map(round4)),
      typeof widthMm === 'number' ? widthMm : undefined,
    );

  return (
    <Stack gap="sm" style={{ borderTop: '1px solid var(--mantine-color-gray-2)', paddingTop: 8 }}>
      <Text size="sm" c="dimmed">
        그림 위에 선택지마다 네모를 놓아요. 네모를 끌어 옮기고, 모서리를 잡아 크기를 바꾸면 모든
        네모가 같이 바뀌어요. 번호(①②…)는 빼고 그래프만 감싸 주세요. 나눈 뒤에는 고치는 대로 저절로
        저장돼요.
      </Text>

      <Group gap="md">
        <SegmentedControl
          value={String(boxes.length)}
          onChange={(v) => setCount(Number(v))}
          data={[2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n}개` }))}
          disabled={disabled}
        />
        <Switch
          label="크기 같게"
          checked={lock}
          onChange={(e) => setLockOn(e.currentTarget.checked)}
          disabled={disabled}
        />
      </Group>

      <div
        tabIndex={0}
        onKeyDown={onKeyDown}
        style={{
          display: 'flex',
          justifyContent: 'center',
          background: 'var(--mantine-color-dark-9)',
          borderRadius: 8,
          overflow: 'hidden',
        }}
      >
        {srcUrl ? (
          <div
            ref={setWrap}
            style={{ position: 'relative', display: 'inline-block', touchAction: 'none' }}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={srcUrl}
              alt="그림"
              draggable={false}
              style={{ display: 'block', maxWidth: '100%', maxHeight: '45vh', userSelect: 'none' }}
              onLoad={(e) =>
                setNatural([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])
              }
            />
            {boxes.map((b, i) => (
              <div
                key={i}
                className={`${classes.box} ${i === sel ? classes.boxSel : ''}`}
                style={{
                  left: `${b[0] * 100}%`,
                  top: `${b[1] * 100}%`,
                  width: `${(b[2] - b[0]) * 100}%`,
                  height: `${(b[3] - b[1]) * 100}%`,
                }}
                onPointerDown={down('move', i)}
              >
                <span className={classes.num}>{NUMS[i]}</span>
                {i === sel && <BoxHandles anchor="corner" onDown={(m) => down(m, i)} />}
              </div>
            ))}
          </div>
        ) : (
          <Text size="sm" c="dimmed" py={32}>
            그림이 없어요.
          </Text>
        )}
      </div>

      {/* 저장 전 미리보기: 잘린 모양 그대로(축 이름이 잘리지 않는지 본다) */}
      {srcUrl && natural && (
        <div className={classes.thumbs}>
          {boxes.map((b, i) => {
            const w = b[2] - b[0];
            const h = b[3] - b[1];
            return (
              <div
                key={i}
                className={classes.thumb}
                title={`${NUMS[i]} 미리보기`}
                style={{
                  aspectRatio: `${w * natural[0]} / ${h * natural[1]}`,
                  backgroundImage: `url("${srcUrl}")`,
                  backgroundSize: `${100 / w}% ${100 / h}%`,
                  backgroundPosition: `${w < 1 ? (b[0] / (1 - w)) * 100 : 0}% ${h < 1 ? (b[1] / (1 - h)) * 100 : 0}%`,
                }}
              />
            );
          })}
        </div>
      )}

      <Group gap="lg" align="flex-start">
        <Stack gap={4}>
          <Text size="sm" c="dimmed">
            위치 ({NUMS[sel]})
          </Text>
          <Group gap={4}>{buttons(MOVES, false)}</Group>
        </Stack>
        <Stack gap={4}>
          <Text size="sm" c="dimmed">
            크기
          </Text>
          <Group gap={4}>{buttons(SIZES, true)}</Group>
        </Stack>
        <NumberInput
          label="출력 폭(mm)"
          placeholder="자동(두 칸)"
          min={5}
          max={400}
          allowDecimal={false}
          w={130}
          value={widthMm}
          onChange={(v) => {
            setWidthMm(typeof v === 'number' ? v : '');
            setDirty(true);
          }}
          disabled={disabled}
        />
      </Group>

      <Group>
        <Button
          h={44}
          px="lg"
          leftSection={<IconCheck size={16} />}
          disabled={disabled || !srcUrl}
          onClick={save}
        >
          {split ? '지금 상태로 저장' : '선택지로 나누기'}
        </Button>
        {split && (
          <Button
            h={44}
            px="sm"
            variant="default"
            leftSection={<IconArrowBackUp size={14} />}
            disabled={disabled}
            onClick={onClear}
          >
            나누기 풀기
          </Button>
        )}
      </Group>
    </Stack>
  );
}
