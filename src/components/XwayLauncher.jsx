import React from 'react';

export default function XwayIcon({
  size = 24,
  color = '#facc15'
}) {
  const w = Math.round(size * 1.15);
  const h = Math.round((w * 28) / 42);

  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 42 28"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {/* Barra obliqua della X */}
      <path
        d="M16 5L4 23"
        stroke={color}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Fusione continua X + W */}
      <path
        d="M4 5L16 23L22 11L28 23L38 5"
        stroke={color}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
