const PATHS = {
  play: "M8 5v14l11-7z",
  pause: "M8 5v14M16 5v14",
  stop: "M7 7h10v10H7z",
  next: "M17 5v14M5 5v14l10-7z",
  previous: "M7 5v14M19 5v14L9 12z",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  close: "M6 6l12 12M18 6L6 18",
  repeat: "M4 11V9a3 3 0 013-3h12M16 3l3 3-3 3M20 13v2a3 3 0 01-3 3H5M8 21l-3-3 3-3",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  sync: "M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5",
  share: "M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2",
  phone: "M7 3h10v18H7zM11 18h2",
  microphone: "M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3",
};

const LINES = new Set<string>([
  "left",
  "right",
  "close",
  "repeat",
  "download",
  "share",
  "sync",
  "phone",
  "microphone",
]);

export default function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className={LINES.has(name) ? "icon lines" : "icon"} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
