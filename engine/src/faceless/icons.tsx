import React from "react";

// Generic, original line/solid icons (no third-party logos). For a real product logo, put the file in
// public/faceless/logos/ and use a `tool` or `image` card instead.
const P: Record<string, (c: string) => React.ReactNode> = {
  chat: (c) => (
    <path
      fill={c}
      d="M12 2a10 10 0 0 0-8.66 15l-1.3 4.76 4.88-1.28A10 10 0 1 0 12 2Zm-4 9.2a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6Zm4 0a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6Zm4 0a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6Z"
    />
  ),
  sheet: (c) => (
    <>
      <path fill={c} d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" />
      <path fill="#fff" d="M7.5 11h9v7h-9z" opacity=".95" />
      <path fill={c} d="M7.5 13.2h9v.9h-9zM7.5 15.6h9v.9h-9zM11.6 11h.9v7h-.9z" />
    </>
  ),
  sparkle: (c) => (
    <path fill={c} d="M12 1.5 14.2 9.8 22.5 12l-8.3 2.2L12 22.5l-2.2-8.3L1.5 12l8.3-2.2L12 1.5Zm7 0 .8 2.7 2.7.8-2.7.8L19 8.5l-.8-2.7-2.7-.8 2.7-.8.8-2.7Z" />
  ),
  bell: (c) => (
    <path fill={c} d="M12 2a6 6 0 0 0-6 6v4.2L4 16v1h16v-1l-2-3.8V8a6 6 0 0 0-6-6Zm-2.5 16.5a2.5 2.5 0 0 0 5 0h-5Z" />
  ),
  pin: (c) => <path fill={c} d="m14.5 2 7.5 7.5-2 .9-3.6 3.6.6 4.4-1.4 1.4-4.2-4.2L5 21.9 2.1 19l6.3-6.4-4.2-4.2L5.6 7l4.4.6L13.6 4l.9-2Z" />,
  doc: (c) => (
    <>
      <path fill={c} d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" />
      <path fill="#fff" d="M8 11h8v1.4H8zM8 14h8v1.4H8zM8 17h5v1.4H8z" />
    </>
  ),
  mic: (c) => (
    <path fill={c} d="M12 2a3.5 3.5 0 0 0-3.5 3.5v6a3.5 3.5 0 0 0 7 0v-6A3.5 3.5 0 0 0 12 2Zm-7 9.5h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.93V21h3v1.5H8V21h3v-2.57a7 7 0 0 1-6-6.93Z" />
  ),
  bolt: (c) => <path fill={c} d="M13.5 1.5 4 13.5h6.5L9.5 22.5 20 9.5h-6.6l.1-8Z" />,
  check: (c) => <path fill={c} d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.3 14.2-4.4-4.4 1.4-1.4 3 3 6-6 1.4 1.4-7.4 7.4Z" />,
  play: (c) => <path fill={c} d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-2 6 6 4-6 4V8Z" />,
  link: (c) => (
    <path fill={c} d="M10.6 13.4a1 1 0 0 1 0-1.4l3.5-3.5a1 1 0 1 1 1.4 1.4L12 13.4a1 1 0 0 1-1.4 0Zm-2.8 5.7a4.5 4.5 0 0 1-3.2-7.7l2.1-2.1 1.4 1.4L6 12.8a2.5 2.5 0 0 0 3.5 3.5l2.1-2.1 1.4 1.4-2.1 2.1a4.5 4.5 0 0 1-3.1 1.4Zm8.6-5.4-1.4-1.4 2.1-2.1a2.5 2.5 0 0 0-3.5-3.5l-2.1 2.1-1.4-1.4 2.1-2.1a4.5 4.5 0 0 1 6.4 6.4l-2.2 2Z" />
  ),
  fire: (c) => (
    <path fill={c} d="M12.5 1.5s1 3.3-1.4 6.2C9 10.3 6 12 6 16a6 6 0 0 0 12 0c0-2.6-1.2-4.4-2.3-5.6.1 1.8-.6 3.2-1.9 3.6.6-3.8-.6-8.6-1.3-12.5Z" />
  ),
};

export const ICONS = Object.keys(P);

export const Icon: React.FC<{ name: string; size: number; color: string; style?: React.CSSProperties }> = ({
  name,
  size,
  color,
  style,
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0, ...style }}>
    {(P[name] ?? P.sparkle)(color)}
  </svg>
);
