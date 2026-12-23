import React from 'react';
import { canUserAccessRefu, openInRefu } from '../utils/refuBridge';

/**
 * Pulsante per aprire un appuntamento di Upoint direttamente in RefU.
 * Visibile SOLO a gbadano (CEO) e agli utenti abilitati con can_use_refu = true.
 * Mostra il badge "✓ Refertato" se il referto è già stato salvato da RefU.
 */
export default function RefuLaunchButton({
  profile,
  appointment,
  clinicName = '',
  roomName = '',
  compact = false,
}) {
  if (!canUserAccessRefu(profile)) return null;
  if (!appointment) return null;

  const isCompleted = appointment.refu_status === 'completed';

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openInRefu({ appointment, clinicName, roomName });
      }}
      title={
        isCompleted && appointment.refu_summary
          ? `Referto completato: ${appointment.refu_summary}`
          : 'Apri la scheda di refertazione in RefU'
      }
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: compact ? '4px 9px' : '7px 12px',
        borderRadius: 6,
        border: `1px solid ${isCompleted ? '#16a34a' : '#dc2626'}`,
        background: isCompleted ? '#f0fdf4' : '#fef2f2',
        color: isCompleted ? '#15803d' : '#b91c1c',
        fontWeight: 700,
        fontSize: compact ? 11.5 : 12.5,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      }}
    >
      <span>{isCompleted ? '✓ Refertato (RefU)' : '✎ Apri in RefU'}</span>
    </button>
  );
}
