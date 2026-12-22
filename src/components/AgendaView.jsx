import { useState } from 'react';
import { printRoomPatientsA4 } from '../utils/printRoomBarcodeA4';

export default function AgendaView({
  appointments = [],
  permissions,
  onToggleMissing,
  onToggleScheduled,
  onDelete,
}) {
  const [notesDraft, setNotesDraft] = useState({});
  const [includeSlash, setIncludeSlash] = useState(true);

  const getNoteValue = (app) =>
    notesDraft[app.id] !== undefined ? notesDraft[app.id] : (app.nurseNote || '');

  const handlePrintByRoom = () => {
    const grouped = appointments.reduce((acc, app) => {
      const room = app.roomName || 'Stanza non assegnata';
      if (!acc[room]) acc[room] = [];
      acc[room].push({
        ora: app.start
          ? new Date(app.start).toLocaleTimeString('it-IT', {
              hour: '2-digit',
              minute: '2-digit',
            })
          : '—',
        fullName: app.patientDisplay || 'PAZIENTE',
        dob: app.birthDate || app.dataNascita || app.dob || app.patientDob || '',
        pathwayName: app.pathwayName || '',
        doctorName: app.doctorName || '',
      });
      return acc;
    }, {});

    const rooms = Object.keys(grouped);
    if (rooms.length === 0) return;

    // Se c'è una sola stanza apre direttamente quel foglio A4;
    // se ce ne sono più di una, stampa il foglio per ciascuna stanza.
    rooms.forEach((roomName) => {
      printRoomPatientsA4({
        roomName,
        patients: grouped[roomName],
        dateLabel: new Date().toLocaleDateString('it-IT'),
        includeSlashInDob: includeSlash,
      });
    });
  };

  if (appointments.length === 0) {
    return (
      <section style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-secondary)' }}>
        Nessun appuntamento in agenda.
      </section>
    );
  }

  return (
    <section style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {/* Barra stampa A4 con barcode */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '10px 12px',
          borderRadius: '10px',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
        }}
      >
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '12px',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={includeSlash}
            onChange={(e) => setIncludeSlash(e.target.checked)}
          />
          Data con barre (<code>GG/MM/AAAA</code>) nel barcode
        </label>

        <button
          type="button"
          onClick={handlePrintByRoom}
          style={{
            height: '36px',
            padding: '0 14px',
            borderRadius: '8px',
            border: '1px solid var(--border-color)',
            backgroundColor: 'var(--btn-primary-bg)',
            color: 'var(--btn-primary-text)',
            fontWeight: '700',
            cursor: 'pointer',
            fontSize: '13px',
          }}
        >
          🖨️ Stampa fogli A4 (barcode)
        </button>
      </div>

      {appointments.map((app) => {
        const startDate = app.start ? new Date(app.start) : null;
        const dateStr = startDate
          ? startDate.toLocaleDateString('it-IT', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })
          : 'Orizzonte da confermare';

        return (
          <div
            key={app.id}
            style={{
              padding: '12px',
              borderRadius: '10px',
              backgroundColor: 'var(--bg-card)',
              border: app.missingRequest
                ? '2px solid var(--slot-force-border)'
                : '1px solid var(--border-color)',
              opacity: app.isScheduled ? 0.65 : 1,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '16px' }}>{app.patientDisplay}</strong>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{dateStr}</span>
            </div>

            <div style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '4px' }}>
              {app.pathwayName} • {app.roomName}
            </div>

            {app.doctorName && (
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Medico: {app.doctorName}
              </div>
            )}

            {/* Controlli Infermiera e Master */}
            {permissions.canFlagMissingRequest && (
              <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <input
                  type="text"
                  placeholder="Messaggio opzionale al medico (es. manca esenzione)"
                  value={getNoteValue(app)}
                  onChange={(e) =>
                    setNotesDraft((prev) => ({ ...prev, [app.id]: e.target.value }))
                  }
                  style={{
                    width: '100%',
                    height: '40px',
                    padding: '0 10px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() =>
                      onToggleMissing(app.id, !app.missingRequest, getNoteValue(app))
                    }
                    style={{
                      flex: 1,
                      height: '40px',
                      borderRadius: '8px',
                      border: '1px solid var(--slot-force-border)',
                      backgroundColor: app.missingRequest
                        ? 'var(--slot-force-border)'
                        : 'transparent',
                      color: app.missingRequest ? '#ffffff' : 'var(--text-primary)',
                      fontWeight: '600',
                      cursor: 'pointer',
                      fontSize: '13px',
                    }}
                  >
                    {app.missingRequest ? 'Richiesta mancante ✓' : 'Manca richiesta'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleScheduled(app.id, !app.isScheduled)}
                    style={{
                      flex: 1,
                      height: '40px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      backgroundColor: app.isScheduled
                        ? '#16a34a'
                        : 'var(--btn-primary-bg)',
                      color: app.isScheduled ? '#ffffff' : 'var(--btn-primary-text)',
                      fontWeight: '600',
                      cursor: 'pointer',
                      fontSize: '13px',
                    }}
                  >
                    {app.isScheduled ? 'Schedulato ✓' : 'Segna schedulato'}
                  </button>
                </div>
              </div>
            )}

            {/* Pulsante elimina solo per Medico (propri) o Master */}
            {app.canEditOrDelete && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(app.id)}
                style={{
                  marginTop: '10px',
                  width: '100%',
                  height: '36px',
                  borderRadius: '8px',
                  border: '1px solid #ef4444',
                  backgroundColor: 'transparent',
                  color: '#ef4444',
                  fontWeight: '600',
                  cursor: 'pointer',
                  fontSize: '13px',
                }}
              >
                Elimina appuntamento
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}
