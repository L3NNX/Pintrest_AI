import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

type Position = { x: number; y: number };
type Board = { note: string; positions: Record<string, Position> };

const slots = [
  { x: 17, y: 23 }, { x: 46, y: 18 }, { x: 78, y: 22 },
  { x: 85, y: 53 }, { x: 75, y: 82 }, { x: 46, y: 84 },
  { x: 18, y: 78 }, { x: 13, y: 51 },
];

function threadPath(anchor: Position, end: Position, bow: Position, wave = 0) {
  if (wave !== 0) {
    const dx = end.x - anchor.x;
    const dy = end.y - anchor.y;
    const length = Math.hypot(dx, dy) || 1;
    const rippleX = -dy / length * wave * .7;
    const rippleY = dx / length * wave;
    return `M ${anchor.x} ${anchor.y} C ${anchor.x + dx / 3 + bow.x / 3 + rippleX} ${anchor.y + dy / 3 + bow.y / 3 + rippleY} ${anchor.x + dx * 2 / 3 + bow.x / 3 - rippleX} ${anchor.y + dy * 2 / 3 + bow.y / 3 - rippleY} ${end.x} ${end.y}`;
  }
  const middleX = (anchor.x + end.x) / 2 + bow.x;
  const middleY = (anchor.y + end.y) / 2 + bow.y;
  return `M ${anchor.x} ${anchor.y} Q ${middleX} ${middleY} ${end.x} ${end.y}`;
}

function Thread({ anchorX, anchorY, x, y, pulling }: {
  anchorX: number; anchorY: number; x: number; y: number; pulling: boolean;
}) {
  const path = useRef<SVGPathElement>(null);
  const previous = useRef({ x, y, pulling, bow: { x: 0, y: 0 } });
  const animation = useRef(0);

  useLayoutEffect(() => {
    const last = previous.current;
    const element = path.current;
    if (!element) return;
    const anchor = { x: anchorX, y: anchorY };
    const end = { x, y };
    const dx = x - anchorX;
    const dy = y - anchorY;
    const distance = Math.hypot(dx, dy) || 1;
    const slack = Math.min(5, distance * .14);
    const resting = { x: -dy / distance * slack * .55, y: dx / distance * slack };
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pull = Math.min(12, distance * .45);
    const moving = {
      x: -dy / distance * pull * .62 + Math.max(-4, Math.min(4, (last.x - x) * 1.8)),
      y: dx / distance * pull + Math.max(-7, Math.min(7, (last.y - y) * 1.8)),
    };
    previous.current = { x, y, pulling, bow: pulling ? moving : resting };
    if (!pulling && (reducedMotion || (!last.pulling && last.x === x && last.y === y))) {
      element.setAttribute('d', threadPath(anchor, end, resting));
      return;
    }

    // Keep the wave phase continuous across pointer events and let it decay on release.
    const start = performance.now();
    const from = last.pulling ? last.bow : moving;
    const amplitude = Math.min(distance * .45, 15);
    function animate(now: number) {
      const seconds = (now - start) / 1000;
      const decay = Math.exp(-7 * seconds);
      const swing = decay * Math.cos(seconds * 12);
      const bow = pulling ? moving : {
        x: resting.x + (from.x - resting.x) * swing,
        y: resting.y + (from.y - resting.y) * swing,
      };
      const wave = amplitude * Math.cos(now / 180) * (pulling ? 1 : decay);
      element?.setAttribute('d', threadPath(anchor, end, bow, wave));
      if (pulling || seconds < .65) animation.current = requestAnimationFrame(animate);
      else element?.setAttribute('d', threadPath(anchor, end, resting));
    }
    animate(start);
    return () => cancelAnimationFrame(animation.current);
  }, [anchorX, anchorY, x, y, pulling]);

  return <path ref={path} vectorEffect="non-scaling-stroke" />;
}

export function MoodBoard({ owner, prints }: { owner: string; prints: { id: string; label: string; card: ReactNode }[] }) {
  const storageKey = 'atelier:mood-board:' + owner;
  const [board, setBoard] = useState<Board>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved);
    } catch { /* Storage can be unavailable in private sessions. */ }
    return { note: '', positions: {} };
  });
  const canvas = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState(660);
  const drag = useRef<{ id: string; pointer: number; x: number; y: number } | null>(null);
  const [activePrint, setActivePrint] = useState<string | null>(null);
  const [draggingPrint, setDraggingPrint] = useState<string | null>(null);
  const rows = Math.ceil(Math.max(0, prints.length - slots.length) / 4);
  const height = 650 + rows * 205;

  function update(next: Board, persist = true) {
    setBoard(next);
    if (persist) {
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep changes in memory. */ }
    }
  }

  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element) return;
    setCanvasWidth(element.clientWidth);
    const observer = new ResizeObserver(([entry]) => setCanvasWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function keepOnBoard({ x, y }: Position): Position {
    const horizontalInset = (Math.min(canvasWidth * .2, 206) / 2 + 10) * 100 / canvasWidth;
    const verticalInset = 118 * 100 / height;
    return {
      x: Math.min(100 - horizontalInset, Math.max(horizontalInset, x)),
      y: Math.min(100 - verticalInset, Math.max(verticalInset, y)),
    };
  }

  function defaultPosition(id: string, index: number): Position {
    if (board.positions[id]) return board.positions[id];
    if (prints.length === 1) return { x: 73, y: 52 };
    if (prints.length === 2) return { x: index ? 80 : 20, y: index ? 55 : 43 };
    if (index < slots.length) return { x: slots[index].x, y: slots[index].y * 650 / height };
    const extra = index - slots.length;
    return { x: 14 + (extra % 4) * 24, y: (750 + Math.floor(extra / 4) * 205) * 100 / height };
  }

  function positionFor(id: string, index: number): Position {
    return keepOnBoard(defaultPosition(id, index));
  }

  function move(id: string, x: number, y: number, persist: boolean) {
    update({ ...board, positions: { ...board.positions, [id]: keepOnBoard({ x, y }) } }, persist);
  }

  function start(event: PointerEvent<HTMLButtonElement>, id: string, point: Position) {
    if (event.button !== 0 || !canvas.current || drag.current) return;
    const rect = canvas.current.getBoundingClientRect();
    drag.current = { id, pointer: event.pointerId, x: point.x - (event.clientX - rect.left) * 100 / rect.width, y: point.y - (event.clientY - rect.top) * 100 / rect.height };
    event.currentTarget.setPointerCapture(event.pointerId);
    setActivePrint(id);
    setDraggingPrint(id);
  }

  function follow(event: PointerEvent<HTMLButtonElement>, persist: boolean) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId || !canvas.current) return;
    const rect = canvas.current.getBoundingClientRect();
    move(current.id, current.x + (event.clientX - rect.left) * 100 / rect.width, current.y + (event.clientY - rect.top) * 100 / rect.height, persist);
  }

  function moveWithKeys(event: KeyboardEvent<HTMLButtonElement>, id: string, point: Position) {
    const offsets: Record<string, Position> = {
      ArrowLeft: { x: -2, y: 0 }, ArrowRight: { x: 2, y: 0 },
      ArrowUp: { x: 0, y: -2 }, ArrowDown: { x: 0, y: 2 },
    };
    const offset = offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    setActivePrint(id);
    move(id, point.x + offset.x, point.y + offset.y, true);
  }

  const noteX = prints.length === 1 ? 31 : 51;
  const noteY = 325 * 100 / height;

  return (
    <section aria-label="Mood board">
      <p className="site-width board-instructions">Drag a pin or use the arrow keys to move a print.</p>
      <div className="board-scroll" tabIndex={0} aria-label="Scrollable mood board">
        <div className="mood-board" ref={canvas} style={{ height }}>
          <svg className="board-threads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {prints.map(({ id }, index) => {
              const { x, y } = positionFor(id, index);
              return <Thread key={id} anchorX={noteX} anchorY={noteY} x={x} y={y} pulling={draggingPrint === id} />;
            })}
          </svg>
          <div className="board-note" style={{ left: noteX + '%', top: noteY + '%' }}>
            <label htmlFor="board-note">Board note</label>
            <textarea id="board-note" maxLength={120} value={board.note} placeholder="What ties these together?" onChange={(event) => update({ ...board, note: event.target.value })} />
          </div>
          {prints.map(({ id, label, card }, index) => {
            const point = positionFor(id, index);
            return (
              <div key={id} className="board-print" data-active={activePrint === id} style={{ left: point.x + '%', top: point.y + '%' }}>
                {card}
                <button type="button" className="board-pin" aria-label={'Move ' + label}
                  onPointerDown={(event) => start(event, id, point)}
                  onPointerMove={(event) => follow(event, false)}
                  onPointerUp={(event) => follow(event, true)}
                  onLostPointerCapture={() => { drag.current = null; setDraggingPrint(null); }}
                  onKeyDown={(event) => moveWithKeys(event, id, point)}>
                  <span className="board-pin-body" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
