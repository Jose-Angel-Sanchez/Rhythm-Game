const FLOW = {
  title: ['select', 'countdown'],
  select: ['title', 'countdown'],
  countdown: ['playing', 'pause', 'title', 'select'],
  playing: ['pause', 'ending', 'failing'],
  pause: ['countdown', 'title', 'select'],
  ending: ['results'],
  failing: ['failed'],
  results: ['countdown', 'select', 'title'],
  failed: ['countdown', 'select', 'title'],
};

export const SCREENS = Object.keys(FLOW);

export function canTransition(from, to) {
  return from === to || Boolean(FLOW[from]?.includes(to));
}

export function nextState(from, to) {
  if (!canTransition(from, to)) throw new Error(`Invalid screen transition: ${from} -> ${to}`);
  return to;
}
