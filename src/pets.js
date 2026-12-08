const INK = '#1b1433';
const COLORS = {
  beat: { body: '#33d6ff', light: '#c4f6ff', dark: '#1479b8', belly: '#e2fbff' },
  nota: { body: '#ff8fcf', light: '#ffdcf0', dark: '#c2408f', belly: '#fff2f9' },
  robo: { body: '#b9c6e4', light: '#f4f7ff', dark: '#5f6e94', belly: '#e2e8f8' },
  draco: { body: '#59d98a', light: '#cfffe0', dark: '#1f8f52', belly: '#f6f2bd' },
  astro: { body: '#ffae4d', light: '#ffe6c2', dark: '#c76a12', belly: '#fff3e0' },
  rey: { body: '#7d74ff', light: '#d8d4ff', dark: '#3c32b8', belly: '#efedff' },
};
const MOUTHS = { idle: 'M53 81q7 5 14 0', happy: 'M50 79q10 13 20 0Z', sad: 'M52 87q8-6 16 0' };
const line = `stroke="${INK}" stroke-linejoin="round" stroke-linecap="round"`;
const mirror = (svg) => `${svg}<g transform="matrix(-1 0 0 1 120 0)">${svg}</g>`;

const PARTS = {
  beat: {
    back: `<path d="M24 64a36 36 0 0 1 72 0" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M24 64a36 36 0 0 1 72 0" fill="none" stroke="#ff4fd8" stroke-width="4.5" stroke-linecap="round"/>`,
    front: `${mirror(`<rect x="15" y="55" width="17" height="27" rx="8" fill="#ff4fd8" ${line} stroke-width="3"/><rect x="19.5" y="61" width="8" height="15" rx="4" fill="#ffd1f5"/>`)}<g fill="${INK}"><circle cx="101" cy="34" r="4.5"/><rect x="103.2" y="16" width="2.6" height="18"/><path d="M105.8 16q9 3 6 11q-2-5-6-5Z"/></g>`,
  },
  nota: {
    back: `<path d="M88 94q26 4 21-22q-2-8 5-11" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M88 94q26 4 21-22q-2-8 5-11" fill="none" stroke="#ff8fcf" stroke-width="5" stroke-linecap="round"/>${mirror(`<path d="M33 50 30 17 56 38Z" fill="#ff8fcf" ${line} stroke-width="3"/><path d="M37 42 35.5 26 48 36Z" fill="#ffd0ea"/>`)}`,
    front: `${mirror(`<path d="M31 77H17M31 82l-12 5" fill="none" ${line} stroke-width="2"/>`)}<path d="M50 40l10 6 10-6v12l-10-6-10 6Z" fill="#ffe14d" ${line} stroke-width="2.5"/>`,
  },
  robo: {
    back: `<path d="M60 36V17" fill="none" ${line} stroke-width="4"/><circle cx="60" cy="13" r="6.5" fill="#ff3d6e" ${line} stroke-width="2.5"/><circle cx="58" cy="11" r="2" fill="#fff"/>${mirror(`<rect x="19" y="57" width="9" height="20" rx="3" fill="#5f6e94" ${line} stroke-width="2.5"/>`)}`,
    mid: `<rect x="33" y="53" width="54" height="22" rx="11" fill="#141a33" ${line} stroke-width="3"/>`,
    front: `<path d="M50 95h20M50 99h20" fill="none" stroke="#5f6e94" stroke-width="2"/>${mirror(`<circle cx="40" cy="92" r="2.4" fill="#5f6e94"/>`)}`,
    leds: true,
  },
  draco: {
    back: `${mirror(`<path d="M31 64 5 40q1 19 7 26-6 5-2 14 11-2 23-10Z" fill="#9b6bff" ${line} stroke-width="3"/><path d="M28 66 11 52M29 70 13 72" fill="none" stroke="#6a3fd1" stroke-width="2"/>`)}${mirror(`<path d="M43 40 36 13 53 34Z" fill="#ffd24a" ${line} stroke-width="2.5"/>`)}`,
    mid: `<path d="M47 90h26M49 96h22" fill="none" stroke="#1f8f52" stroke-width="2" opacity=".5"/>`,
    front: `<path d="M63 83l2.5 5 2.5-5Z" fill="#fff" ${line} stroke-width="1.2"/>`,
  },
  astro: {
    back: `<path d="M96 20l2 5 5 .5-4 3 1.5 5-4.5-3-4.5 3 1.5-5-4-3 5-.5Z" fill="#ffe066" ${line} stroke-width="1.5"/>`,
    front: `<circle cx="60" cy="66" r="46" fill="#9fe8ff" fill-opacity=".16" stroke="#e8fbff" stroke-width="3.5"/><path d="M27 50a37 37 0 0 1 21-21" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/><rect x="34" y="94" width="52" height="9" rx="4.5" fill="#e6ecff" ${line} stroke-width="2.5"/><circle cx="60" cy="98.5" r="2.5" fill="#ff3d6e"/>`,
  },
  rey: {
    back: `<path d="M30 70q-7 36 8 40h44q15-4 8-40Z" fill="#e0304f" ${line} stroke-width="3"/>`,
    mid: `<rect x="42" y="89" width="36" height="9" fill="#fff" ${line} stroke-width="2"/><path d="M48 89v9M54 89v9M60 89v9M66 89v9M72 89v9" fill="none" stroke="${INK}" stroke-width="1.4"/><path d="M46.6 89h3v5.5h-3ZM52.6 89h3v5.5h-3ZM64.6 89h3v5.5h-3ZM70.6 89h3v5.5h-3Z" fill="${INK}"/>`,
    front: `<path d="M37 39 39 15 50 28 60 9 70 28 81 15 83 39Z" fill="#ffd24a" ${line} stroke-width="3"/><circle cx="60" cy="30" r="3.6" fill="#ff3d6e"/><circle cx="46" cy="33" r="2.6" fill="#3de0ff"/><circle cx="74" cy="33" r="2.6" fill="#3de0ff"/>`,
  },
};

function eyes(mood, leds) {
  if (leds) return `<g class="mascot-eye"><rect x="40" y="59" width="15" height="10" rx="5" fill="#5ff3ff"/><rect x="65" y="59" width="15" height="10" rx="5" fill="#5ff3ff"/></g>`;
  const low = mood === 'sad' ? 2 : 0;
  const eye = (cx) => `<ellipse cx="${cx}" cy="64" rx="7" ry="8.5" fill="#fff" ${line} stroke-width="2"/><circle cx="${cx + 1}" cy="${65 + low}" r="4.6" fill="${INK}"/><circle cx="${cx + 2.6}" cy="${63 + low}" r="1.7" fill="#fff"/>`;
  const brows = mood === 'sad' ? `<path d="M40 51l12 4M80 51l-12 4" fill="none" ${line} stroke-width="2.5"/>` : '';
  return `<g class="mascot-eye">${eye(48)}${eye(72)}</g>${brows}`;
}

export function petSvg(id, mood = 'idle', uid = 'pet') {
  const c = COLORS[id] ?? COLORS.beat;
  const p = PARTS[id] ?? PARTS.beat;
  const gid = `${uid}-${id}-g`;
  return `<defs><radialGradient id="${gid}" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="${c.light}"/><stop offset=".55" stop-color="${c.body}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient></defs>`
    + `<ellipse cx="60" cy="112" rx="26" ry="4.5" fill="#000" opacity=".22"/>${p.back || ''}`
    + mirror(`<ellipse cx="46" cy="101" rx="10" ry="6.5" fill="${c.dark}" ${line} stroke-width="2.5"/><ellipse cx="27" cy="78" rx="7" ry="10" transform="rotate(25 27 78)" fill="${c.body}" ${line} stroke-width="2.5"/>`)
    + `<circle cx="60" cy="68" r="34" fill="url(#${gid})" ${line} stroke-width="3"/><ellipse cx="60" cy="86" rx="19" ry="12" fill="${c.belly}" opacity=".75"/>`
    + `<path d="M36 52a28 28 0 0 1 18-14" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/>${p.mid || ''}${eyes(mood, p.leds)}`
    + mirror(`<ellipse cx="38" cy="77" rx="5" ry="3" fill="#ff6f9f" opacity=".55"/>`)
    + `<path d="${MOUTHS[mood] ?? MOUTHS.idle}" fill="${mood === 'happy' ? '#7a1f3d' : 'none'}" ${line} stroke-width="3"/>${p.front || ''}`;
}

export function petImageUrl(id) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${petSvg(id, 'happy', 'img')}</svg>`)}`;
}
