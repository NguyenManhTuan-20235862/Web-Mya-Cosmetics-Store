const iconShapes = {
  cart: <><path d="M2.8 4.8h2.7l2.2 10h10.7l2.5-7.2H6.2" /><circle cx="9.4" cy="19.2" r="1.1" /><circle cx="17.6" cy="19.2" r="1.1" /></>,
  refresh: <><path d="M19 8a7.5 7.5 0 0 0-12.5-2L4 8.6m0 0V4m0 4.6h4.6M5 16a7.5 7.5 0 0 0 12.5 2l2.5-2.6m0 0V20m0-4.6h-4.6" /></>,
  zoomIn: <><circle cx="10" cy="10" r="5.5" /><path d="m14 14 5 5M7.5 10h5M10 7.5v5" /></>,
  zoomOut: <><circle cx="10" cy="10" r="5.5" /><path d="m14 14 5 5M7.5 10h5" /></>,
  fitWidth: <path d="M3.5 5v14M20.5 5v14M7 12h10m-7-3-3 3 3 3m4-6 3 3-3 3" />,
  fullscreen: <path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5" />,
  print: <path d="M7 8V4h10v4M7 17H4V8h16v9h-3M7 14h10v6H7zm10-3h.01" />,
  search: <><circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 4 4" /></>,
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  sliders: <path d="M4 7h7m4 0h5M4 17h3m4 0h9M11 4v6m-4 4v6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  user: <><circle cx="12" cy="8" r="3.5" /><path d="M5.5 20v-2a6.5 6.5 0 0 1 13 0v2z" /></>,
  back: <path d="M19 12H5m7-7-7 7 7 7" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  trash: <path d="M4 7h16m-14 0 1 13h10l1-13M9 7V4h6v3m-5 4v5m4-5v5" />,
  lock: <path d="M6 11h12v9H6zm2 0V8a4 4 0 0 1 8 0v3m-4 4v2" />,
  chevron: <path d="m8 10 4 4 4-4" />,
  chevronUp: <path d="m8 14 4-4 4 4" />,
  chevronLeft: <path d="m14 8-4 4 4 4" />,
  chevronRight: <path d="m10 8 4 4-4 4" />,
  calendar: <path d="M5 6h14v14H5zM5 10h14M8.5 3.5V8m7-4.5V8M9 14h6" />,
  doubleChevron: <path d="m8 7 5 5-5 5m5-10 5 5-5 5" />,
  parcel: <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3zm0 9 8-4.5M4 7.5l8 4.5v9m-4-15.75 8 4.5" />,
  pencil: <path d="m4 20 4.65-1.1L20 7.55a2.15 2.15 0 0 0-3.05-3.05L5.6 15.85 4 20zm11.4-13.95 3.05 3.05" />,
  copy: <path d="M9 9h11v11H9zM15 9V4H4v11h5" />,
  note: <path d="M12 5H5v14h14v-7m-9 3 3-.75 7-7-2.25-2.25-7 7L10 15z" />,
  check: <path d="m5 12 4.5 4.5L19 7" />,
  import: <path d="M9 7V4h6l4 4v12H9v-3m6-13v4h4M4 12h10m-3-3 3 3-3 3" />,
  export: <path d="M14 17v3H5V4h5l4 4v1m-4-5v4h4m-3 5h9m-3-3 3 3-3 3" />,
  columns: <path d="M4 6h6m4 0h6M4 12h6m4 0h6M4 18h6m4 0h6" />,
  more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" />,
  settings: <><path d="m9.5 3-.6 3-2.2 1.3-2.8-1-2.1 3.6L4 12l-2.2 2.1 2.1 3.6 2.8-1 2.2 1.3.6 3h4.2l.6-3 2.2-1.3 2.8 1 2.1-3.6L19.2 12l2.2-2.1-2.1-3.6-2.8 1-2.2-1.3-.6-3z" /><circle cx="11.6" cy="12" r="2.7" /></>,
  arrowUp: <path d="M12 19V5m-5 5 5-5 5 5" />,
  arrowDown: <path d="M12 5v14m-5-5 5 5 5-5" />,
  grid: <path d="M4.5 4.5h5.5V10H4.5zm9.5 0h5.5V10H14zM4.5 14h5.5v5.5H4.5zm9.5 0h5.5v5.5H14z" />,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  tag: <path d="M4 4h7.5l8.5 8.5-7.5 7.5L4 11.5zM8 8h.01" />,
  bulb: <path d="M9 16.5c0-1.6-3-3-3-6.5a6 6 0 0 1 12 0c0 3.5-3 4.9-3 6.5zM9.5 19.5h5" />,
  info: <path d="M12 5v9m0 4.5v.1" />,
  save: <path d="M5 5h11l3 3v11H5zm3 0v4.5h7V5m-7 14v-6h8v6" />,
  bag: <path d="M5 9h14v11H5zm3.5 0V7a3.5 3.5 0 0 1 7 0v2M9 13.5h6" />,
  swap: <path d="M5 8h14m-3.5-3.5L19 8l-3.5 3.5M19 16H5m3.5-3.5L5 16l3.5 3.5" />,
  wallet: <path d="M4 6h16v13H4zm0 4h16m-5 4.5h2" />,
  truck: <><path d="M3 6h11v10H3zm11 4h4l3 3.5V16h-7z" /><circle cx="7.5" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></>,
  store: <path d="M4 10 5.5 4.5h13L20 10M4 10a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0M5.5 13v7h13v-7M10 20v-4.5h4V20" />,
  money: <><path d="M3.5 6.5h17v11h-17zm3 3v5m11-5v5" /><circle cx="12" cy="12" r="2.3" /></>,
  badge: <><path d="M6 3.5h12v17H6zm3 13a3 3 0 0 1 6 0" /><circle cx="12" cy="10" r="2.2" /></>,
  history: <path d="M4.5 12A7.5 7.5 0 1 0 7 6.5L4.5 8.8m0-4.3v4.3h4.3M12 8v4.5l3 1.8" />,
  formula: <path d="M12 5h-1a3 3 0 0 0-3 3v11M5 11h7m3 2 5 6m0-6-5 6" />,
  help: <><circle cx="12" cy="12" r="8.5" /><path d="M9.8 9.5a2.2 2.2 0 1 1 3.2 2c-.8.4-1 1-1 1.9m0 2.7v.1" /></>,
  bolt: <path d="M13 3 5.5 13.5H11L10 21l8-11h-5.5z" />,
  undo: <path d="M9 5 4.5 9.5 9 14M4.5 9.5H14a5.5 5.5 0 0 1 0 11h-3" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  barcode: <path d="M4 8V4.5h3.5m9 0H20V8m0 8v3.5h-3.5m-9 0H4V16M8 8.5v7m2.7-7v7m2.6-7v7m2.7-7v7" />,
  star: <path d="m12 3 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9L12 3Z" />,
};

export type ToolbarIconName = keyof typeof iconShapes;

export function ListToolbarIcon({ name }: { name: ToolbarIconName }) {
  return (
    <svg className="list-toolbar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {iconShapes[name]}
    </svg>
  );
}
