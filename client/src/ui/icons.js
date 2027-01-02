/** Simple line icons, drawn on a 24 × 24 grid. */
const PATHS = {
  crouch: 'M13 5.5a1.8 1.8 0 1 0 0-.1M6 20h5l1-5-4-2 3-5 4 3h4M12 15l5 1v4',
  run: 'M15 4.5a1.8 1.8 0 1 0 0-.1M4 20l4-3 2-4-2-2 3-4 4 1 2 3h3M10 13l4 2 1 5M8 11l-3 1',
  hammer: 'M4.500 20.500 13 12M9.500 6.500l6-3.500 6 6-3.500 6zM12 5l7 7',
  hand: 'M8 12V6a1.5 1.5 0 0 1 3 0v5V4.5a1.5 1.5 0 0 1 3 0V11V6a1.5 1.5 0 0 1 3 0v8c0 4-2 6.500-5.500 6.500S7 18.500 5 15l-1-2a1.500 1.500 0 0 1 2.700-1.200L8 13.500',
  chat: 'M4 5h16v11H9l-5 4z',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6z',
  smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M8.500 14.500c1 1.700 6 1.700 7 0M9 9.500v.1M15 9.500v.1',
  pause: 'M9 5v14M15 5v14',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 17a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7',
  list: 'M9 6h11M9 12h11M9 18h11M4.500 6v.1M4.500 12v.1M4.500 18v.1',
  drop: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  close: 'M6 6l12 12M18 6 6 18',
  anger: 'M9 3v4a2 2 0 0 1-2 2H3M15 3v4a2 2 0 0 0 2 2h4M9 21v-4a2 2 0 0 0-2-2H3M15 21v-4a2 2 0 0 1 2-2h4',
  back: 'M14 5l-7 7 7 7',
  star: 'M12 3.500l2.600 5.500 6 .8-4.400 4.200 1.100 6L12 17l-5.300 3 1.100-6L3.400 9.800l6-.8z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3.500 2',
  people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 20c0-4 2.500-6 6-6s6 2 6 6M16 11a2.500 2.500 0 1 0-1-4.800M17 14c2.700.4 4 2.400 4 5',
  book: 'M5 4h13v16H6.500A1.500 1.500 0 0 1 5 18.500zM5 17h13M9 8h5',
  folder: 'M3 6h6l2 2.500h10V19H3z',
  loop: 'M7 8a5 5 0 1 0 5-1.500M12 3v4H8',
  cup: 'M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 9h2a2.500 2.500 0 0 1 0 5h-2M8 5V3M12 5V3',
  badge: 'M6 7h12v14H6zM10 3h4v4h-4zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4M9 18c.500-2 5.500-2 6 0',
  gear: 'M12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9.500 9.500c0-3 5-3 5 0 0 2-2.500 2-2.500 4.200M12 17v.1',
  full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  sound: 'M4 9v6h4l5 4V5L8 9zM16.500 9c1.500 1.500 1.500 4.500 0 6M19 6.500c3 3 3 8 0 11',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  map: 'M9 4 3 6.500v13.500l6-2.500 6 2.500 6-2.500V4l-6 2.500zM9 4v13.500M15 6.500V20',
  pin: 'M12 21s6.500-6.300 6.500-11a6.500 6.500 0 0 0-13 0c0 4.700 6.500 11 6.500 11M12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 5 3.500 5M17 6h3c0 3-1 5-3.500 5M12 14v4M8 20h8',
};

export function icon(name, size = 24) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const settings = { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' };
  for (const [key, value] of Object.entries(settings)) svg.setAttribute(key, value);
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', PATHS[name] ?? PATHS.help);
  svg.append(path);
  return svg;
}
