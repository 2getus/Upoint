import React from 'react';
import XwayIcon from './XwayIcon';
import { isUserAuthorizedForXway, openXwayInNewTab, resolveXwayParamsFromRoom } from './xwayRoomsMap';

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

  // Variante compatta accanto al paziente chiamato ("Chiama in visita")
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
          border: '1px solid rgba(245, 158, 11, 0.55)',
          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.35)',
          padding: 0,
          cursor: 'pointer',
          flexShrink: 0
        }}
      >
        <XwayIcon size={19} accentColor="#f59e0b" strokeColor="#f2f0eb" />
      </button>
    );
  }

  // Variante standard 42x42 nella barra superiore di Upoint (solo pittogramma X con tratteggio)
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
        border: '1px solid rgba(245, 158, 11, 0.48)',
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
      <XwayIcon size={25} accentColor="#f59e0b" strokeColor="#f2f0eb" />
    </button>
  );
}
