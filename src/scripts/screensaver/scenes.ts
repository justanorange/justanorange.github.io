import { BMP_CURSOR, BMP_DOC, BMP_FLOVEN, BMP_HAPPY_MAC, BMP_KRANZ, BMP_RAYLAY, BMP_RMP, BMP_TRASH } from './bitmaps';
import { BitFB } from './framebuffer';
import {
  drawCalculatorWidget,
  drawClockWidget,
  drawDesktopIcon,
  drawInfoWindow,
  drawMenuBar,
  drawOpeningFrames,
  drawWindowFrame,
} from './widgets';

export const WAVE_SEC = 1.4;
export const SHOT_DURATION = 7.7 + 2 * WAVE_SEC;

// The period appears while the wave is shrinking the first letters.
const PERIOD_AT = SHOT_DURATION - WAVE_SEC + 0.35 * WAVE_SEC;
const ADDRESS = 'justanorange.';
const KEY_TIMES = [3.8, 4.18, 4.54, 4.96, 5.49, 5.83, 6.24, 6.68, 7.06, 7.58, 8.01, 8.57, PERIOD_AT];

type Scene = {
  id: string;
  scale: number;
  focusX: number;
  focusY: number;
  focusAt?: number;
  animated: boolean;
  draw: (fb: BitFB, now: Date, elapsed?: number) => void;
};

/** Move in whole framebuffer pixels, easing into and out of a gesture. */
function travel(seconds: number, start: number, duration: number, distance: number): number {
  const t = Math.max(0, Math.min(1, (seconds - start) / duration));
  return Math.round(distance * t * t * (3 - 2 * t));
}

export const SHOTS: Scene[] = [
  {
    id: 'raylay',
    animated: true,
    scale: 0.86,
    focusX: 107,
    focusY: 93,
    draw(fb, now, t = 9) {
      fb.clear();
      drawMenuBar(fb, now, 53);
      drawWindowFrame(fb, 115, 99, 138, 85, 'Finder', t < 6.2);
      const x = 145 - travel(t, 1.9, 1, 47) + travel(t, 3.4, 1.3, 39);
      const y = 110 - travel(t, 1.9, 1, 48) + travel(t, 3.4, 1.3, 55);
      if (t >= 3.1 && t < 5.6) {
        fb.fillRect(58, 53, fb.textWidth('Projects') + 12, 18, 1);
        fb.drawText(64, 54, 'Projects', 0);
        fb.fillRect(60, 73, 146, 96, 1);
        fb.fillRect(58, 71, 146, 96, 0);
        fb.rect(58, 71, 146, 96, 1);
        const names = ['Kranz', 'Floven', 'Raylay', 'RMP'];
        for (let i = 0; i < names.length; i++) {
          const row = 72 + i * 18;
          const selected = y >= row && y < row + 18;
          if (selected) fb.fillRect(59, row, 144, 18, 1);
          fb.drawText(76, row + 1, names[i], selected ? 0 : 1);
        }
        fb.hline(59, 146, 144, 1);
        fb.drawText(76, 148, 'Browse Live Sites', 1);
      }
      const bounds = [49, 75, 161, 121] as const;
      if (drawOpeningFrames(fb, t - 5.6, [59, 108, 144, 18], bounds)) {
        drawInfoWindow(fb, ...bounds, 'Raylay', BMP_RAYLAY,
          ['Rooms, WebRTC &', 'P2P in TypeScript.'], 'Open');
      }
      // Once the window settles, head down to the Open button.
      fb.blit(BMP_CURSOR, x + travel(t, 6.8, 1.15, 36), y + travel(t, 6.65, 1.35, 64));
    },
  },
  {
    id: 'floven',
    animated: true,
    scale: 0.86,
    focusX: 130,
    focusY: 108,
    draw(fb, now, t = 9) {
      fb.clear();
      drawMenuBar(fb, now);
      drawWindowFrame(fb, 42, 57, 230, 99, 'Projects', t < 4.7);
      fb.hline(42, 89, 215, 1);
      fb.hline(42, 91, 215, 1);
      fb.drawText(88, 75, '4 items   Open Source');
      drawDesktopIcon(fb, BMP_KRANZ, 'Kranz', 62, 103);
      drawDesktopIcon(fb, BMP_FLOVEN, 'Floven', 114, 105, t >= 3.6);
      drawDesktopIcon(fb, BMP_RAYLAY, 'Raylay', 164, 105);
      drawDesktopIcon(fb, BMP_RMP, 'RMP', 214, 107);
      const bounds = [94, 70, 170, 127] as const;
      if (drawOpeningFrames(fb, t - 4.1, [114, 105, 16, 13], bounds)) {
        drawInfoWindow(fb, ...bounds, 'Floven', BMP_FLOVEN,
          ['One contract from', 'track() to TTL.', 'ClickHouse SDK.']);
      }
      // Arc clear of the heading and continue to the scroll thumb.
      const x = 168 - travel(t, 2.2, 1.2, 48) + travel(t, 5.2, 1.65, 135);
      const y = 95 + travel(t, 2.2, 1.2, 18) - travel(t, 5.1, 0.8, 25) + travel(t, 6, 0.9, 29);
      fb.blit(BMP_CURSOR, x, y);
    },
  },
  {
    id: 'kranz',
    animated: true,
    scale: 0.87,
    focusX: 119,
    focusY: 100,
    draw(fb, now, t = 7.6) {
      fb.clear();
      drawMenuBar(fb, now);
      drawWindowFrame(fb, 64, 51, 164, 101, 'Terminal', true);
      const command = 'kranz up';
      const count = Math.max(0, Math.floor((t - 2) * 3));
      const line = '$ ' + command.slice(0, count);
      fb.drawText(80, 84, line);
      if (t >= 5.1) {
        const status = t < 6.9 ? 'Starting' + '.'.repeat(Math.floor((t - 5.1) / 0.45) % 4) : 'Running';
        fb.drawText(80 + fb.textWidth('$ '), 105, status);
      } else if (Math.floor(t * 2) % 2 === 0 || (count > 0 && count < command.length)) {
        fb.fillRect(81 + fb.textWidth(line), 87, 6, 11, 1);
      }
      fb.blit(BMP_CURSOR, 181, 114);
    },
  },
  {
    id: 'calculator',
    animated: true,
    scale: 0.7,
    focusX: 140,
    focusY: 100,
    draw(fb, now, t = 8) {
      fb.clear();
      drawMenuBar(fb, now);
      drawCalculatorWidget(fb, 70, 23, t);
      fb.blit(BMP_CURSOR, 199, 118);
    },
  },
  {
    id: 'rmp',
    animated: false,
    scale: 0.91,
    focusX: 115,
    focusY: 96,
    draw(fb, now) {
      fb.clear();
      drawMenuBar(fb, now);
      drawInfoWindow(fb, 61, 48, 174, 138, 'RMP', BMP_RMP,
        ['Reverse Meat Proxy', 'Agent Skill for', 'Claude & Codex.'], 'Open');
      fb.blit(BMP_CURSOR, 164, 81);
    },
  },
  {
    id: 'hello',
    animated: false,
    scale: 1.18,
    focusX: 137,
    focusY: 100,
    draw(fb, now) {
      fb.clear();
      drawMenuBar(fb, now);
      fb.fillRect(81, 78, 122, 48, 1);
      fb.rect(79, 76, 122, 48, 1);
      fb.fillRect(80, 77, 120, 46, 0);
      fb.rect(82, 79, 116, 42, 1);
      fb.blit(BMP_HAPPY_MAC, 103, 92);
      fb.drawText(132, 93, 'Hello.');
      fb.blit(BMP_CURSOR, 176, 107);
    },
  },
  {
    id: 'clock',
    animated: false,
    scale: 1.06,
    focusX: 140,
    focusY: 103,
    draw(fb, now) {
      fb.clear();
      drawMenuBar(fb, now);
      drawClockWidget(fb, 66, 58, now, true);
      fb.blit(BMP_CURSOR, 183, 76);
    },
  },
  {
    id: 'trash',
    animated: false,
    scale: 0.84,
    focusX: 162,
    focusY: 106,
    draw(fb, now) {
      fb.clear();
      drawMenuBar(fb, now);
      drawWindowFrame(fb, 32, 36, 138, 106, 'Trash', true, false);
      fb.drawText(32 + Math.floor((138 - fb.textWidth('1 item')) / 2), 55, '1 item');
      fb.hline(32, 71, 138, 1);
      fb.hline(32, 73, 138, 1);
      drawDesktopIcon(fb, BMP_DOC, 'todo-app.zip', 94, 89);
      drawDesktopIcon(fb, BMP_TRASH, 'Trash', 186, 103);
      fb.blit(BMP_CURSOR, 176, 84);
    },
  },
  {
    id: 'file',
    animated: false,
    scale: 0.91,
    focusX: 103,
    focusY: 94,
    draw(fb, now) {
      fb.clear();
      drawMenuBar(fb, now, 43);
      drawWindowFrame(fb, 102, 89, 148, 91, 'Finder', true);
      fb.fillRect(27, 43, 33, 18, 1);
      fb.drawText(32, 44, 'File', 0);
      fb.fillRect(29, 63, 165, 82, 1);
      fb.fillRect(27, 61, 165, 82, 0);
      fb.rect(27, 61, 165, 82, 1);
      fb.drawText(45, 63, 'Open');
      fb.drawText(141, 63, 'Return');
      fb.drawText(45, 82, 'Preview in Web');
      fb.hline(28, 101, 163, 1);
      fb.fillRect(28, 104, 163, 18, 1);
      fb.drawText(45, 105, 'Close Window', 0);
      fb.drawText(160, 105, 'Esc', 0);
      fb.drawText(45, 124, 'Close All');
      fb.blit(BMP_CURSOR, 140, 111);
    },
  },
  {
    id: 'web',
    animated: true,
    scale: 0.8,
    focusX: 126.5,
    focusY: 99,
    focusAt: PERIOD_AT,
    draw(fb, now, t) {
      fb.clear();
      drawMenuBar(fb, now);
      drawWindowFrame(fb, 32, 66, 216, 125, 'Web 1.0', true);
      fb.drawText(41, 91, 'URL:');
      fb.rect(74, 90, 149, 20, 1);
      const count = t === undefined ? ADDRESS.length : KEY_TIMES.findIndex((at) => t < at);
      const text = count < 0 ? ADDRESS : ADDRESS.slice(0, count);
      fb.drawText(80, 92, text);
      if (t !== undefined && (count !== 0 || Math.floor(t * 2) % 2 === 0)) {
        fb.vline(81 + fb.textWidth(text), 93, 13, 1);
      }
      fb.hline(32, 113, 201, 1);
    },
  },
  {
    id: 'display',
    animated: false,
    scale: 1.02,
    focusX: 144,
    focusY: 102,
    draw(fb, now) {
      fb.clear();
      drawMenuBar(fb, now);
      const dx = 52;
      const dy = 40;
      const dw = 176;
      const dh = 118;
      drawWindowFrame(fb, dx, dy, dw, dh, 'Display', true, false);
      fb.drawText(dx + 12, dy + 24, 'PRESETS', 1);
      const presets = ['Paper', 'Bondi', 'Midnight', 'Amber'];
      for (let i = 0; i < presets.length; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const px = dx + 12 + col * 78;
        const py = dy + 42 + row * 24;
        const active = i === 0;
        fb.fillRect(px, py, 72, 19, active ? 1 : 0);
        fb.rect(px, py, 72, 19, 1);
        fb.drawText(px + 6, py + 2, presets[i], active ? 0 : 1);
      }
      fb.rect(dx + 110, dy + 94, 52, 16, 1);
      fb.drawText(dx + 120, dy + 94, 'Done', 1);
      fb.blit(BMP_CURSOR, dx + 71, dy + 55);
    },
  },
  {
    id: 'sound',
    animated: false,
    scale: 0.96,
    focusX: 136,
    focusY: 102,
    draw(fb, now) {
      fb.clear();
      drawMenuBar(fb, now);
      drawWindowFrame(fb, 16, 26, 248, 164, 'Sound', true, false);
      fb.drawText(28, 51, 'Volume');
      fb.rect(42, 71, 7, 107, 1);
      for (let i = 0; i < 8; i++) {
        fb.hline(51, 75 + i * 14, 5, 1);
        fb.drawText(60, 67 + i * 14, String(7 - i));
      }
      fb.rect(94, 58, 12, 12, 1);
      for (let i = 0; i < 10; i++) {
        fb.set(95 + i, 59 + i, 1);
        fb.set(95 + i, 68 - i, 1);
      }
      fb.drawText(113, 56, 'Keyboard sounds');
      fb.drawText(94, 80, 'Mouse clicks');
      fb.rect(100, 102, 140, 7, 1);
      const labels = ['Off', 'Soft', 'Medium', 'Loud'];
      for (let i = 0; i < labels.length; i++) {
        const x = 104 + i * 44;
        fb.vline(x, 116, 4, 1);
        fb.drawText(x - Math.floor(fb.textWidth(labels[i]) / 2), 122, labels[i]);
      }
      // Match the proportions of the real Sound panel thumbs (horizontal on volume, vertical on mouse).
      fb.fillRect(45 - 9, 103 - 5, 19, 11, 0);
      fb.rect(45 - 9, 103 - 5, 19, 11, 1);
      fb.hline(45 - 5, 103 - 2, 11, 1);
      fb.hline(45 - 5, 103 + 2, 11, 1);
      fb.fillRect(192 - 5, 105 - 9, 11, 19, 0);
      fb.rect(192 - 5, 105 - 9, 11, 19, 1);
      fb.vline(192 - 2, 105 - 5, 11, 1);
      fb.vline(192 + 2, 105 - 5, 11, 1);
      fb.rect(174, 153, 70, 22, 1);
      fb.rect(176, 155, 66, 18, 1);
      fb.drawText(200, 156, 'OK');
      fb.blit(BMP_CURSOR, 151, 142);
    },
  },
];

// Six screen-space half-glides, each off both axes of the tilted UI.
const DIRECTIONS = [[110, 0], [-110, 0], [0, 78], [0, -78], [102, -59], [-102, 59]] as const;
const GROUP_SIZE = 3; // One action and two stills.
const HISTORY_LIMIT = 12;
export type Shot = { scene: Scene; direction: typeof DIRECTIONS[number] };
export type ShotHistory = { readonly current: Shot; move: (step: 1 | -1) => void };
type HistorySide = { visited: Shot[]; upcoming: Shot[] };

function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** Shuffle a cycle in traversal order. Phase zero places an action first. */
export function nextShuffledBag(last?: Shot, step: 1 | -1 = 1, phase = 0): Shot[] {
  const windows = SHOTS.filter((s) => s.id === 'raylay' || s.id === 'floven');
  const quietWindow = windows[Math.floor(Math.random() * windows.length)];
  const actions = shuffle(SHOTS.filter((s) => s.animated && s !== quietWindow));
  const projects = shuffle([SHOTS.find((s) => s.id === 'rmp')!, { ...quietWindow, animated: false }]);
  const stills = shuffle(SHOTS.filter((s) => !s.animated && s.id !== 'rmp'));
  const scenes = actions.flatMap((scene) => [
    scene,
    scene.id === 'calculator' || scene.id === 'web' ? projects.pop()! : stills.pop()!,
    stills.pop()!,
  ]);

  // A history eviction can leave either end partway through an action and its two stills.
  if (step < 0) scenes.reverse();
  const offset = step > 0 ? phase : GROUP_SIZE - 1 - phase;
  scenes.push(...scenes.splice(0, offset));
  if (scenes[0].id === last?.scene.id) scenes.push(...scenes.splice(0, GROUP_SIZE));

  // Shuffling copies the list but preserves the direction tuples across bags.
  let previous = last?.direction;
  const directions: Shot['direction'][] = [];
  return scenes.map((scene) => {
    if (!directions.length) {
      directions.push(...shuffle([...DIRECTIONS]));
      if (directions[0] === previous) [directions[0], directions[1]] = [directions[1], directions[0]];
    }
    const direction = directions.shift()!;
    previous = direction;
    return { scene, direction };
  });
}

/** Keep the current shot and eleven neighbours. Each end draws its own shuffled sequence. */
export function createShotHistory(): ShotHistory {
  const past: HistorySide = { visited: [], upcoming: [] };
  const future: HistorySide = { visited: [], upcoming: nextShuffledBag() };
  let current = future.upcoming.shift()!;
  let phase = 0;

  function move(step: 1 | -1): void {
    const from = step > 0 ? future : past;
    const to = step > 0 ? past : future;
    phase = (phase + step + GROUP_SIZE) % GROUP_SIZE;
    to.visited.push(current);
    if (to.visited.length === HISTORY_LIMIT) {
      to.visited.shift();
      // Beyond this new edge the next shuffle must match a different phase and direction.
      to.upcoming = [];
    }
    if (!from.visited.length && !from.upcoming.length) {
      from.upcoming = nextShuffledBag(current, step, phase);
    }
    current = from.visited.pop() ?? from.upcoming.shift()!;
  }

  return {
    get current() { return current; },
    move,
  };
}
