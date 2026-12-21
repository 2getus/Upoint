import React from 'react';
import {
  isUserAuthorizedForXway,
  openXwayInNewTab,
  resolveXwayParamsFromRoom
} from './xwayRoomsMap';

function XwYellowLogo({ width = 28 }) {
  const height = Math.round((width * 28) / 42);
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 42 28"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0, pointerEvents: 'none' }}
    >
      <path
        d="M16 5L4 23"
        stroke="#facc15"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M4 5L16 23L22 11L28 23L38 5"
        stroke="#facc15"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function XwayLauncher({
  profile,
  roomName = '',
  mod = '',
  distretto = '',
  variant = 'topbar' // 'topbar' | 'patient-row'
}) {
  if (!isUserAuthorizedForXway(profile)) {
    return null;
  }

  const resolved = resolveXwayParamsFromRoom(roomName);
  const activeMod = mod || resolved.mod;
  const activeDistretto = distretto || resolved.distretto;

  const scopeHint = activeMod
    ? ` (${activeMod}${activeDistretto ? ' · ' + activeDistretto : ''})`
    : '';

  function handleLaunch(e) {
    if (e) e.stopPropagation();
    openXwayInNewTab({
      roomName,
      mod: activeMod,
      distretto: activeDistretto
    });
  }

  if (variant === 'patient-row') {
    return (
      <button
        type="button"
        onClick={handleLaunch}
        title={`Apri refertazione rapida XWAY${scopeHint}`}
        aria-label={`Apri XWAY${scopeHint}`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 30,
          height: 30,
          borderRadius: 8,
          background: 'linear-gradient(180deg, #1d1e24 0%, #121316 100%)',
          border: '1px solid rgba(250, 204, 21, 0.55)',
          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.35)',
          padding: 0,
          cursor: 'pointer',
          flexShrink: 0
        }}
      >
        <XwYellowLogo width={21} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleLaunch}
      title={`Apri XWAY — Refertazione Radiologica Veloce${scopeHint}`}
      aria-label="Apri XWAY"
      style={{
        position: 'relative',
        width: 42,
        height: 42,
        borderRadius: 12,
        background: 'linear-gradient(180deg, #1d1e24 0%, #121316 100%)',
        border: '1px solid rgba(250, 204, 21, 0.48)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 3px 0 #070709, 0 6px 14px rgba(0, 0, 0, 0.55)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 0,
        cursor: 'pointer',
        flexShrink: 0
      }}
    >
      <XwYellowLogo width={28} />
    </button>
  );
}
