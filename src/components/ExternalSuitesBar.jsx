import React from 'react';
import DmtFlightLauncher from './DmtFlightLauncher';
import XwayLauncher from './XwayLauncher';

export default function ExternalSuitesBar({ profile, theme = 'blackboard', activeRoomName = '' }) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        flexShrink: 0
      }}
    >
      {/* 1. DMTdesk */}
      <DmtFlightLauncher profile={profile} theme={theme} />

      {/* 2. XWAY (immediatamente dopo DMTdesk; zero spazi vuoti se DMTdesk non è visibile) */}
      <XwayLauncher profile={profile} roomName={activeRoomName} variant="topbar" />

      {/* 3. Predisposizione futura: RefU / altri pacchetti esterni */}
    </div>
  );
}
