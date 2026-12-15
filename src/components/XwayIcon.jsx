import React from 'react';

export default function XwayIcon({ size = 24, accentColor = '#f59e0b', strokeColor = '#f2f0eb' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {/* X maiuscola geometrica */}
      <path
        d="M5 4L27 28"
        stroke={strokeColor}
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M27 4L5 28"
        stroke={strokeColor}
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      {/* Trattini verticali autostradali nel triangolo inferiore della X */}
      <line
        x1="16"
        y1="19.5"
        x2="16"
        y2="22.5"
        stroke={accentColor}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <line
        x1="16"
        y1="25.5"
        x2="16"
        y2="28.5"
        stroke={accentColor}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
