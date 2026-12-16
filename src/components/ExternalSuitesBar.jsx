import React from 'react';
import DmtFlightLauncher from './DmtFlightLauncher';
import XwayLauncher from './XwayLauncher';

export default function ExternalSuitesBar({
  profile,
  theme,
  activeRoomName = ''
}) {
  return (
    <div
      className="up-external-suites-bar"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        flexShrink: 0,
        position: 'relative',
        zIndex: 5
      }}
    >
      {/* 1. DMTdesk (aereo giallo) */}
      <DmtFlightLauncher profile={profile} theme={theme} />

      {/* 2. XWAY (icona X con tratteggio autostradale — visibile solo a Radiologia o xway_deroga) */}
      <XwayLauncher
        profile={profile}
        roomName={activeRoomName}
        variant="topbar"
      />
    </div>
  );
}
