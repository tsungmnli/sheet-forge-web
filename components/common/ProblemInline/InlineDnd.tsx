'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type DragEvent,
  type ReactNode,
} from 'react';

import { resolveMove, slotKey, type InlineAddr, type InlineSlot } from '@/lib/inlineSlots';

import classes from './ProblemInline.module.css';

// 조각(글·수식·그림)을 끌어서 옮기는 공용 장치. 브라우저 기본 끌기(HTML5 drag & drop)만 쓴다.
// 문단·상자 줄·표 칸·표 제목·선택지가 모두 같은 "칸"이라서, 칸 사이로도 옮길 수 있다.

export interface InlineDndProps {
  draggable: boolean;
  onDragStart: (e: DragEvent<HTMLElement>) => void;
  onDragOver: (e: DragEvent<HTMLElement>) => void;
  onDrop: (e: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  'data-dragging'?: true;
  'data-drop'?: 'before' | 'after';
}

// 칸(조각들을 담은 영역)에 펼쳐 줄 속성: 끌고 있을 때 놓을 수 있는 자리를 보여 주고, 빈 칸이나 맨 뒤에도 놓을 수 있게 한다.
export interface InlineZoneProps {
  className: string;
  onDragOver: (e: DragEvent<HTMLElement>) => void;
  onDrop: (e: DragEvent<HTMLElement>) => void;
  'data-active'?: true;
  'data-over'?: true;
}

interface Over {
  slot: InlineSlot;
  pos: number; // 놓으면 들어갈 틈(원래 목록 기준)
  chip: number | null; // 막대를 그릴 조각
  after: boolean; // 그 조각의 오른쪽에 그리는지
}

interface Api {
  bind: (slot: InlineSlot, index: number) => InlineDndProps | undefined;
  zone: (slot: InlineSlot, length: number) => InlineZoneProps | undefined;
}

const Ctx = createContext<Api | null>(null);

// 화면 가장자리 근처에서 끌면 페이지를 스크롤한다. 본문과 선택지는 떨어져 있어서 끌면서 내려가야 한다.
// 아래쪽은 하단 고정 바(약 80px)에 가려지므로 그만큼 안쪽에서 시작한다.
const SCROLL_EDGE_TOP = 110;
const SCROLL_EDGE_BOTTOM = 150;
const SCROLL_MAX = 22;

interface ProviderProps {
  children: ReactNode;
  // 글이나 수식을 고치는 중에는 끌지 못하게 한다(경로가 위치 번호라서 순서가 바뀌면 고치던 조각이 어긋난다).
  enabled: boolean;
  onMove: (from: InlineAddr, to: InlineAddr) => void;
  // 옮긴 뒤 조각이 놓인 자리. 그 조각으로 스크롤해 잠깐 강조하는 데 쓴다.
  onMoved?: (dest: InlineAddr) => void;
}

export function InlineDndProvider({ children, enabled, onMove, onMoved }: ProviderProps) {
  const [drag, setDrag] = useState<InlineAddr | null>(null);
  const [over, setOver] = useState<Over | null>(null);

  const reset = () => {
    setDrag(null);
    setOver(null);
  };

  const commit = (to: InlineAddr) => {
    const from = drag;
    reset();
    if (!from) return;
    const dest = resolveMove(from, to);
    if (!dest) return;
    onMove(from, to);
    onMoved?.(dest);
  };

  const hover = (next: Over) => {
    setOver((cur) =>
      cur &&
      cur.pos === next.pos &&
      cur.chip === next.chip &&
      cur.after === next.after &&
      slotKey(cur.slot) === slotKey(next.slot)
        ? cur
        : next,
    );
  };

  // 제자리에 놓는 자리는 표시하지 않는다
  const valid =
    drag && over && resolveMove(drag, { slot: over.slot, index: over.pos }) !== null ? over : null;

  // 끄는 동안 가장자리 자동 스크롤
  useEffect(() => {
    if (!drag) return;
    const onOver = (e: globalThis.DragEvent) => {
      const y = e.clientY;
      const h = window.innerHeight;
      if (y < SCROLL_EDGE_TOP) {
        const speed = Math.ceil(((SCROLL_EDGE_TOP - y) / SCROLL_EDGE_TOP) * SCROLL_MAX);
        window.scrollBy({ top: -speed, behavior: 'instant' });
      } else if (y > h - SCROLL_EDGE_BOTTOM) {
        const speed = Math.ceil(((y - (h - SCROLL_EDGE_BOTTOM)) / SCROLL_EDGE_BOTTOM) * SCROLL_MAX);
        window.scrollBy({ top: speed, behavior: 'instant' });
      }
    };
    // Esc로 끌기를 취소하면 dragend가 오지 않는 경우가 있어 함께 정리한다
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') reset();
    };
    document.addEventListener('dragover', onOver);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('dragover', onOver);
      document.removeEventListener('keydown', onKey);
    };
  }, [drag]);

  const api: Api = {
    bind: (slot, index) => {
      if (!enabled) return undefined;
      const key = slotKey(slot);
      return {
        draggable: true,
        onDragStart: (e) => {
          e.stopPropagation();
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', `${key}#${index}`); // 파이어폭스는 데이터가 있어야 끌기가 시작된다
          setDrag({ slot, index });
        },
        onDragOver: (e) => {
          if (!drag) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'move';
          const r = e.currentTarget.getBoundingClientRect();
          const after = e.clientX > r.left + r.width / 2;
          hover({ slot, pos: index + (after ? 1 : 0), chip: index, after });
        },
        onDrop: (e) => {
          if (!drag) return;
          e.preventDefault();
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          const after = e.clientX > r.left + r.width / 2;
          commit({ slot, index: index + (after ? 1 : 0) });
        },
        onDragEnd: reset,
        'data-dragging':
          drag && slotKey(drag.slot) === key && drag.index === index ? true : undefined,
        'data-drop':
          valid && slotKey(valid.slot) === key && valid.chip === index
            ? valid.after
              ? 'after'
              : 'before'
            : undefined,
      };
    },
    zone: (slot, length) => {
      if (!enabled) return undefined;
      const key = slotKey(slot);
      return {
        className: classes.dropZone,
        onDragOver: (e) => {
          if (!drag) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          hover({ slot, pos: length, chip: length > 0 ? length - 1 : null, after: true });
        },
        onDrop: (e) => {
          if (!drag) return;
          e.preventDefault();
          commit({ slot, index: length });
        },
        'data-active': drag ? true : undefined,
        'data-over': valid && slotKey(valid.slot) === key ? true : undefined,
      };
    },
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

const NONE: Api = { bind: () => undefined, zone: () => undefined };

// 칸마다 훅을 부르지 않고 한 번만 불러서, 반복문 안에서 bind/zone을 쓴다.
export function useInlineDnd(): Api {
  return useContext(Ctx) ?? NONE;
}
