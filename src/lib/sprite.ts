import type { Status, Who } from '../../shared/types.ts';

/** Where a person sits, which decides how much of them shows. */
export type View = 'front' | 'far' | 'left' | 'right' | 'near';
type Rect = [x: number, y: number, w: number, h: number];
interface Look {
  skin: string; hair: string; robe: string; hat: string;
  hairs: Rect[]; hats: Rect[];
  trim?: Rect[]; wrap?: Rect[]; veil?: Rect[]; scalp?: Rect[];
}
export interface Layer { d: string; fill: string; opacity?: number; anim?: 'tapA' | 'tapB' }
export interface Sprite { body: Layer[]; head: Layer[]; front: Layer[]; mood: 'still' | 'snooze' | 'shake' }

const CREAM = '#fff4e0', INK = '#1d1830';
const COLLAR: Rect[] = [[8, 13, 4, 1]];

// Everyone is drawn on a 20 x 22 grid. The face fills x 6-13 and y 5-12.
const looks: Record<Who, Look> = {
  ada: { skin: '#f3c9a5', hair: '#4a2b20', robe: '#7a3fa0', hat: '#ff6f61', hairs: [[5, 3, 10, 3], [5, 6, 1, 4], [14, 6, 1, 4], [3, 7, 2, 4], [15, 7, 2, 4], [6, 6, 2, 1], [12, 6, 2, 1]], hats: [[13, 2, 2, 2]], trim: COLLAR },
  leonardo: { skin: '#eebd95', hair: '#d9d3c7', robe: '#2f6d62', hat: '#b8352f', hairs: [[4, 5, 2, 9], [14, 5, 2, 9], [6, 10, 8, 1], [6, 11, 3, 2], [11, 11, 3, 2], [7, 13, 6, 2], [8, 15, 4, 1]], hats: [[4, 3, 12, 2], [5, 2, 9, 1], [3, 4, 2, 1]] },
  hypatia: { skin: '#c98d62', hair: '#22161a', robe: '#f0e2c4', hat: '#f2b632', hairs: [[5, 2, 10, 3], [4, 4, 2, 9], [14, 4, 2, 9], [7, 1, 6, 1]], hats: [[5, 5, 10, 1], [9, 14, 2, 1]] },
  gutenberg: { skin: '#efc09a', hair: '#7b4a26', robe: '#8c2f39', hat: '#3f2b56', hairs: [[5, 6, 1, 5], [14, 6, 1, 5], [6, 10, 3, 1], [11, 10, 3, 1], [6, 11, 2, 2], [12, 11, 2, 2], [7, 13, 6, 3], [9, 16, 2, 1]], hats: [[5, 2, 10, 3], [6, 1, 8, 1]], wrap: [[4, 4, 12, 1]] },
  hokusai: { skin: '#edbe8e', hair: '#efeae2', robe: '#1f5fa8', hat: '#efeae2', hairs: [[5, 7, 1, 3], [14, 7, 1, 3], [9, 2, 2, 2], [8, 3, 4, 1], [9, 13, 2, 2]], hats: [], trim: [[8, 13, 1, 2], [11, 13, 1, 2]], scalp: [[7, 4, 6, 1]] },
  curie: { skin: '#f6d2b4', hair: '#9a7350', robe: '#2b2d3a', hat: '#6ff2b0', hairs: [[5, 3, 10, 3], [7, 1, 6, 2], [5, 6, 1, 3], [14, 6, 1, 3], [4, 4, 1, 3], [15, 4, 1, 3]], hats: [[13, 14, 1, 2]], trim: COLLAR },
  jazari: { skin: '#b97a4d', hair: '#2a1a16', robe: '#c9762b', hat: '#d8343f', hairs: [[5, 8, 1, 3], [14, 8, 1, 3], [6, 10, 3, 2], [11, 10, 3, 2], [6, 12, 8, 2], [8, 14, 4, 1]], hats: [[9, 3, 2, 2]], wrap: [[4, 2, 12, 3], [5, 1, 10, 1], [5, 5, 10, 1]] },
  sorjuana: { skin: '#e3ad83', hair: '#1f1b2b', robe: '#f3ead8', hat: '#c98a2b', veil: [[4, 2, 12, 13], [3, 5, 14, 10]], hairs: [[5, 2, 10, 2]], hats: [[9, 16, 2, 2]], wrap: [[5, 4, 10, 1], [5, 5, 1, 8], [14, 5, 1, 8], [6, 12, 8, 1]] },
  mozart: { skin: '#f5cfb0', hair: '#f4f1ea', robe: '#c22f3d', hat: '#23407a', hairs: [[5, 2, 10, 4], [4, 7, 2, 2], [14, 7, 2, 2], [4, 10, 2, 2], [14, 10, 2, 2], [6, 6, 1, 1], [13, 6, 1, 1]], hats: [[3, 12, 2, 2], [15, 12, 2, 2]], trim: [[8, 13, 4, 2], [9, 15, 2, 2]] },
  shakespeare: { skin: '#efc5a0', hair: '#5a3a25', robe: '#33363f', hat: '#d9a441', hairs: [[4, 5, 2, 8], [14, 5, 2, 8], [6, 4, 2, 1], [12, 4, 2, 1], [8, 10, 4, 1], [9, 12, 2, 1]], hats: [[14, 10, 1, 1]], scalp: [[7, 3, 6, 2]], trim: [[4, 13, 12, 2]] },
  nefertiti: { skin: '#b5764a', hair: '#1c1a24', robe: '#f2e6cf', hat: '#2a63b8', hairs: [[5, 5, 1, 2], [14, 5, 1, 2]], hats: [[4, -1, 12, 4], [5, 3, 10, 2], [6, 14, 8, 1]], wrap: [[4, 1, 12, 1]] },
  tesla: { skin: '#f1cbab', hair: '#17151d', robe: '#4d5566', hat: '#8fe3ff', hairs: [[5, 3, 4, 3], [11, 3, 4, 3], [9, 3, 2, 1], [5, 6, 1, 3], [14, 6, 1, 3], [8, 10, 4, 1]], hats: [[9, 15, 2, 1]], trim: [[7, 13, 6, 1], [9, 14, 2, 1]] },
  mansamusa: { skin: '#6f452c', hair: '#1a1214', robe: '#2f7a4f', hat: '#f4c430', hairs: [[5, 5, 1, 5], [14, 5, 1, 5], [6, 12, 8, 1], [8, 13, 4, 1]], hats: [[5, 3, 10, 2], [5, 1, 2, 2], [9, 0, 2, 3], [13, 1, 2, 2], [7, 15, 6, 1]] },
  zhangheng: { skin: '#eec39a', hair: '#1c1820', robe: '#a33a6b', hat: '#1c1820', hairs: [[5, 6, 1, 3], [14, 6, 1, 3], [7, 10, 2, 1], [11, 10, 2, 1], [9, 13, 2, 3]], hats: [[6, 1, 8, 2], [5, 3, 10, 2], [1, 4, 4, 1], [15, 4, 4, 1]], trim: [[7, 13, 2, 2], [11, 13, 2, 2]] },
  newton: { skin: '#f0c8a8', hair: '#b9aa97', robe: '#6b4a2f', hat: '#e2574c', hairs: [[5, 2, 10, 3], [3, 4, 3, 10], [14, 4, 3, 10], [4, 14, 2, 1], [14, 14, 2, 1]], hats: [[17, 15, 2, 2]], trim: [[8, 13, 4, 3]] },
  joan: { skin: '#f4cba9', hair: '#8a4a22', robe: '#aab4c4', hat: '#3f6fd1', hairs: [[5, 3, 10, 3], [4, 5, 2, 6], [14, 5, 2, 6], [6, 6, 6, 1]], hats: [[9, 15, 2, 4], [8, 16, 4, 1]], trim: [[6, 13, 8, 1]] },
  apprentice: { skin: '#e8b48a', hair: '#54331f', robe: '#7d6a58', hat: '', hairs: [[5, 6, 1, 3], [14, 6, 1, 3], [6, 6, 8, 1]], hats: [[5, 3, 10, 3], [6, 2, 8, 1], [4, 5, 12, 1], [8, 14, 4, 2]] },
};

/** A table takes the robe color of the person who leads it. */
export const robeColor = (who: Who): string => (who === 'apprentice' ? '#e2574c' : who === 'sorjuana' ? '#c98a2b' : who === 'hypatia' ? '#f2b632' : who === 'nefertiti' ? '#2a63b8' : looks[who].robe);

const cache = new Map<string, Sprite>();
export function sprite(who: Who, status: Status, view: View, cap: string): Sprite {
  const key = `${who}|${status}|${view}|${cap}`;
  let made = cache.get(key);
  if (!made) cache.set(key, (made = draw(who, status, view, cap)));
  return made;
}

function draw(who: Who, status: Status, view: View, cap: string): Sprite {
  const look = looks[who];
  const hatColor = who === 'apprentice' ? cap : look.hat;
  const turn = view === 'left' ? 1 : view === 'right' ? -1 : 0;
  const asleep = status === 'sleeping';
  const away = view === 'near' && (status === 'working' || asleep);
  // On the far side the table hides everything below this row.
  const cut = view === 'far' ? (asleep ? 20 : 19) : 99;
  const dx = asleep ? turn * 6 : 0, dy = away ? (asleep ? 2 : 0) : asleep ? 5 : 0;

  const path = (rects: Rect[], x = 0, y = 0) => rects.map(([a, b, w, h]) => `M${a + x} ${b + y}h${w}v${h}h-${w}z`).join('');
  const layer = (rects: Rect[] | undefined, fill: string, extra: Partial<Layer> = {}): Layer => ({
    d: path((rects ?? []).map(([a, b, w, h]): Rect => [a, b, w, Math.min(h, cut - b)]).filter((r) => r[3] > 0)), fill, ...extra,
  });
  const onHead = (rects: Rect[] | undefined, fill: string, x = 0): Layer => ({ d: path(rects ?? [], dx + x, dy), fill });
  const finish = (body: Layer[], head: Layer[], front: Layer[], mood: Sprite['mood']): Sprite => {
    const used = (l: Layer) => l.d !== '';
    return { body: body.filter(used), head: head.filter(used), front: front.filter(used), mood };
  };
  const shade = { opacity: 0.22 };
  const stool = layer(turn ? [[5, 22, 10, 1], [6, 23, 1, 2], [13, 23, 1, 2]] : [], '#5f3420');
  const torso: Rect[] = [[5, 14, 10, 1], [4, 15, 12, 7]];

  if (away) {
    const bald = who === 'hokusai';
    const back = look.veil
      ? [onHead([[4, 2, 12, 14], [3, 6, 14, 10]], look.hair)]
      : [
          onHead([[8, 12, 4, 2], ...(bald ? [[6, 4, 8, 7] as Rect] : [])], look.skin),
          onHead(bald ? [[5, 7, 10, 5], [9, 2, 2, 2]] : [[5, 3, 10, 10], ...look.hairs.filter(([x, y]) => y < 9 && (x < 5 || x > 13 || y < 3))], look.hair),
          onHead(look.hats.filter(([, y]) => y < 8), hatColor),
          onHead(look.wrap, CREAM),
        ];
    const typing = !asleep;
    return finish(
      [layer(torso, look.robe), layer(typing ? [[2, 16, 2, 3], [16, 16, 2, 3]] : [], look.robe), layer([[9, 15, 2, 7]], '#000', shade), layer(typing ? [[4, -5, 12, 7]] : [], '#3a4663'), layer(typing ? [[5, -4, 10, 5]] : [], '#8fe3ff')],
      back,
      typing ? [layer([[2, 14, 2, 2]], look.skin, { anim: 'tapA' }), layer([[16, 14, 2, 2]], look.skin, { anim: 'tapB' })] : [layer([[14, 0, 4, 1], [16, 1, 1, 1], [15, 2, 1, 1], [14, 3, 4, 1]], '#b9b4e0')],
      asleep ? 'snooze' : 'still',
    );
  }

  let arms: Rect[] = [], folds: Rect[] = [[5, 19, 10, 3], [14, 16, 2, 6]], face: Rect[], hands: Layer[] = [], front: Layer[] = [], body = torso;
  let mood: Sprite['mood'] = 'still';
  if (status === 'working') {
    const x = turn * 12, y = turn ? -3 : 0;
    const [a, b] = turn > 0 ? [14, 16] : turn < 0 ? [4, 2] : [4, 14];
    face = [[8, 8, 1, 2], [11, 8, 1, 2], [9, 11, 2, 1]];
    front = [{ d: path([[6 + x, 16 + y, 8, 5], [5 + x, 21 + y, 10, 1]]), fill: '#3a4663' }, { d: path([[9 + x, 18 + y, 2, 1]]), fill: '#8fe3ff' }];
    hands = [{ d: path([[a, turn ? 17 : 18, 2, 2]]), fill: look.skin, anim: 'tapA' }, { d: path([[b, 18, 2, 2]]), fill: look.skin, anim: 'tapB' }];
  } else if (status === 'blocked') {
    mood = 'shake';
    arms = [[2, 8, 2, 7], [3, 14, 2, 2], [16, 8, 2, 7], [15, 14, 2, 2]];
    face = [[7, 7, 1, 1], [8, 8, 1, 2], [12, 7, 1, 1], [11, 8, 1, 2], [9, 11, 2, 1], [8, 12, 1, 1], [11, 12, 1, 1]];
    hands = [layer([[2, 6, 3, 2], [15, 6, 3, 2]], look.skin), layer([[18, 0, 2, 4], [18, 5, 2, 1]], '#ff7a45')];
  } else if (status === 'done') {
    arms = [[16, 9, 2, 6], [15, 14, 2, 2]];
    face = [[8, 8, 1, 2], [11, 8, 1, 2], [8, 11, 1, 1], [9, 12, 2, 1], [11, 11, 1, 1]];
    hands = [layer([[16, 7, 2, 2]], look.skin), layer([[2, 4, 1, 1], [1, 3, 1, 1], [3, 3, 1, 1], [4, 2, 1, 1], [5, 1, 1, 1]], '#ffd84d')];
  } else {
    mood = 'snooze';
    face = [[7, 9, 2, 1], [11, 9, 2, 1], [9, 11, 2, 1]];
    if (turn) arms = [[turn > 0 ? 12 : 2, 17, 6, 3]];
    else body = [[2, 18, 16, 4], [3, 17, 14, 1]];
    folds = turn ? [[5, 19, 10, 3]] : [[2, 21, 16, 1]];
    hands = [{ d: path([[12, 4, 4, 1], [14, 5, 1, 1], [13, 6, 1, 1], [12, 7, 4, 1], [16, -1, 4, 1], [18, 0, 1, 1], [17, 1, 1, 1], [16, 2, 4, 1]], dx), fill: '#b9b4e0' }];
  }
  const low = asleep ? [] : look.hats.filter(([, y]) => y >= 13);
  return finish(
    [stool, onHead(look.veil, look.hair), layer(body, look.robe), layer(arms, look.robe), layer(folds, '#000', shade), layer(asleep ? [] : look.trim, CREAM), layer(low, hatColor)],
    [onHead([[6, 5, 8, 8], [8, 13, 4, 1], ...(look.scalp ?? [])], look.skin), onHead(look.hairs, look.hair), onHead(look.hats.filter(([, y]) => y < 13), hatColor), onHead(look.wrap, CREAM), onHead(face, INK, turn)],
    [...front, ...hands],
    mood,
  );
}
