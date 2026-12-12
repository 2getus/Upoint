import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '../services/supabaseClient';

const DAYS = [
  { id: 1, label: 'Lun' },
  { id: 2, label: 'Mar' },
  { id: 3, label: 'Mer' },
  { id: 4, label: 'Gio' },
  { id: 5, label: 'Ven' },
  { id: 6, label: 'Sab' },
  { id: 7, label: 'Dom' },
];

const COLORS = [
  '#1d4ed8', '#0284c7', '#0d9488', '#16a34a', '#eab308',
  '#ea580c', '#dc2626', '#db2777', '#9333ea', '#4f46e5',
];

const isAdminRole = (r) => r === 'CEO' || r === 'Admin';

export default function InterdisciplinaryDmtPanel({
  profile,
  departments = [],
  activeDepartmentId,
  onRefreshClinics,
}) {
  const isAdmin = isAdminRole(profile?.role);
  const canManage = isAdmin || profile?.role === 'Medico Master';

  // --- STATO DMT OSPEDALIERI ---
  const [dmtBoards, setDmtBoards] = useState([]);
  const [newDmtName, setNewDmtName] = useState('');
  const [newDmtUrl, setNewDmtUrl] = useState('');
  const [newDmtDeptIds, setNewDmtDeptIds] = useState(
    activeDepartmentId ? [activeDepartmentId] : []
  );
  const [creatingDmt, setCreatingDmt] = useState(false);

  const [editingDmtId, setEditingDmtId] = useState(null);
  const [editDmtName, setEditDmtName] = useState('');
  const [editDmtUrl, setEditDmtUrl] = useState('');
  const [editDmtActive, setEditDmtActive] = useState(true);
  const [editDmtDeptIds, setEditDmtDeptIds] = useState([]);
  const [savingDmtId, setSavingDmtId] = useState(null);
  const [deletingDmtId, setDeletingDmtId] = useState(null);
  const [dmtMsg, setDmtMsg] = useState('');
  const [dmtErr, setDmtErr] = useState('');

  // --- STATO AMBULATORI INTERDISCIPLINARI ---
  const [allRooms, setAllRooms] = useState([]);
  const [interClinics, setInterClinics] = useState([]);
  const [clinicSharesMap, setClinicSharesMap] = useState({});

  const [editInterId, setEditInterId] = useState(null);
  const [interName, setInterName] = useState('');
  const [interDeptIds, setInterDeptIds] = useState(
    activeDepartmentId ? [activeDepartmentId] : []
  );
  const [interRoomId, setInterRoomId] = useState('');
  const [interColor, setInterColor] = useState(COLORS[4]);
  const [interDays, setInterDays] = useState([1, 3, 5]);
  const [interStart, setInterStart] = useState('08:30');
  const [interEnd, setInterEnd] = useState('13:00');
  const [interSlot, setInterSlot] = useState(30);
  const [savingInter, setSavingInter] = useState(false);
  const [interMsg, setInterMsg] = useState('');
  const [interErr, setInterErr] = useState('');

  const deptMap = useMemo(
    () => Object.fromEntries(departments.map((d) => [d.id, d.name])),
    [departments]
  );

  const roomMap = useMemo(
    () => Object.fromEntries(allRooms.map((r) => [r.id, r])),
    [allRooms]
  );

  // Stanze filtrabili solo tra i reparti flaggati nell'ambulatorio interdisciplinare
  const availableRoomsForSelectedDepts = useMemo(() => {
    if (interDeptIds.length === 0) return [];
    return allRooms.filter((r) => interDeptIds.includes(r.department_id));
  }, [allRooms, interDeptIds]);

  useEffect(() => {
    loadAll();
  }, []);

  // Se la stanza selezionata non appartiene più ai reparti flaggati, la azzera
  useEffect(() => {
    if (!interRoomId) return;
    const stillValid = availableRoomsForSelectedDepts.some((r) => r.id === interRoomId);
    if (!stillValid) setInterRoomId('');
  }, [availableRoomsForSelectedDepts, interRoomId]);

  async function loadAll() {
    const [{ data: boards }, { data: roomsData }, { data: clinicsData }, { data: sharesData }] =
      await Promise.all([
        supabase.from('dmt_boards').select('*').order('name', { ascending: true }),
        supabase.from('rooms').select('*').eq('active', true).order('name', { ascending: true }),
        supabase.from('clinics').select('*').order('name', { ascending: true }),
        supabase.from('clinic_departments').select('clinic_id, department_id'),
      ]);

    setDmtBoards(boards || []);
    setAllRooms(roomsData || []);

    const shareMap = {};
    (sharesData || []).forEach((s) => {
      shareMap[s.clinic_id] = [...(shareMap[s.clinic_id] || []), s.department_id];
    });
    setClinicSharesMap(shareMap);

    // Mostra come interdisciplinari gli ambulatori condivisi tra 2+ reparti
    const sharedClinics = (clinicsData || []).filter(
      (c) => (shareMap[c.id] || []).length > 0
    );
    setInterClinics(sharedClinics);
  }

  function toggleIdInList(list, id) {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  // --- FUNZIONI DMT ---
  async function handleCreateDmt(e) {
    e.preventDefault();
    if (!isAdmin) return;
    setDmtMsg('');
    setDmtErr('');

    const cleanName = newDmtName.trim();
    const cleanUrl = newDmtUrl.trim();
    if (!cleanName || !cleanUrl) return;

    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    setCreatingDmt(true);
    const { data, error } = await supabase
      .from('dmt_boards')
      .insert({
        name: cleanName,
        slug: slug || `dmt-${Date.now()}`,
        checkin_url: cleanUrl,
        department_ids: newDmtDeptIds,
        active: true,
      })
      .select()
      .single();

    setCreatingDmt(false);
    if (error) {
      setDmtErr(error.message || 'Impossibile creare il DMT.');
      return;
    }

    setDmtBoards((prev) => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
    setNewDmtName('');
    setNewDmtUrl('');
    setNewDmtDeptIds(activeDepartmentId ? [activeDepartmentId] : []);
    setDmtMsg(`DMT "${cleanName}" creato correttamente.`);
  }

  function startEditDmt(board) {
    setEditingDmtId(board.id);
    setEditDmtName(board.name || '');
    setEditDmtUrl(board.checkin_url || '');
    setEditDmtActive(Boolean(board.active));
    setEditDmtDeptIds(Array.isArray(board.department_ids) ? board.department_ids : []);
    setDmtMsg('');
    setDmtErr('');
  }

  async function handleSaveDmtEdit(e, board) {
    e.preventDefault();
    if (!isAdmin) return;
    setDmtMsg('');
    setDmtErr('');

    setSavingDmtId(board.id);
    const { data, error } = await supabase
      .from('dmt_boards')
      .update({
        name: editDmtName.trim(),
        checkin_url: editDmtUrl.trim(),
        active: editDmtActive,
        department_ids: editDmtDeptIds,
      })
      .eq('id', board.id)
      .select()
      .single();

    setSavingDmtId(null);
    if (error) {
      setDmtErr(error.message || 'Errore durante il salvataggio del DMT.');
      return;
    }

    setDmtBoards((prev) =>
      prev.map((b) => (b.id === board.id ? data : b)).sort((a, b) => a.name.localeCompare(b.name))
    );
    setEditingDmtId(null);
    setDmtMsg(`DMT "${data.name}" aggiornato.`);
  }

  async function handleDeleteDmt(board) {
    if (!isAdmin || !board?.id) return;
    const ok = window.confirm(
      `Eliminare definitivamente il DMT "${board.name}"? Verrà rimosso anche dagli accessi dei medici.`
    );
    if (!ok) return;

    setDeletingDmtId(board.id);
    setDmtMsg('');
    setDmtErr('');

    try {
      await supabase.from('profile_dmt_boards').delete().eq('dmt_board_id', board.id);
      const { error } = await supabase.from('dmt_boards').delete().eq('id', board.id);
      if (error) {
        setDmtErr(error.message || 'Impossibile eliminare il DMT.');
        return;
      }
      setDmtBoards((prev) => prev.filter((b) => b.id !== board.id));
      if (editingDmtId === board.id) setEditingDmtId(null);
      setDmtMsg(`DMT "${board.name}" eliminato.`);
    } finally {
      setDeletingDmtId(null);
    }
  }

  // --- FUNZIONI AMBULATORI INTERDISCIPLINARI ---
  function resetInterForm() {
    setEditInterId(null);
    setInterName('');
    setInterDeptIds(activeDepartmentId ? [activeDepartmentId] : []);
    setInterRoomId('');
    setInterColor(COLORS[4]);
    setInterDays([1, 3, 5]);
    setInterStart('08:30');
    setInterEnd('13:00');
    setInterSlot(30);
    setInterErr('');
  }

  function startEditInterClinic(c) {
    const allDepts = Array.from(
      new Set([c.department_id, ...(clinicSharesMap[c.id] || [])].filter(Boolean))
    );
    setEditInterId(c.id);
    setInterName(c.name || '');
    setInterDeptIds(allDepts);
    setInterRoomId(c.room_id || '');
    setInterColor(c.color || COLORS[4]);
    setInterDays(c.open_days || [1, 3, 5]);
    setInterStart(String(c.start_time || '08:30').slice(0, 5));
    setInterEnd(String(c.end_time || '13:00').slice(0, 5));
    setInterSlot(c.slot_duration || 30);
    setInterMsg('');
    setInterErr('');
  }

  async function handleSaveInterClinic(e) {
    e.preventDefault();
    if (!canManage) return;
    setInterMsg('');
    setInterErr('');

    if (interDeptIds.length < 2) {
      setInterErr('Seleziona almeno 2 reparti per un ambulatorio interdisciplinare.');
      return;
    }

    const selectedRoom = roomMap[interRoomId] || null;
    const primaryDeptId = selectedRoom?.department_id || interDeptIds[0];
    const extraDeptIds = interDeptIds.filter((id) => id !== primaryDeptId);

    setSavingInter(true);
    const payload = {
      name: interName.trim(),
      department_id: primaryDeptId,
      room_id: interRoomId || null,
      color: interColor,
      open_days: interDays,
      start_time: interStart,
      end_time: interEnd,
      slot_duration: Number(interSlot),
      allow_extra_slots: true,
      active: true,
    };

    let savedId = editInterId;
    if (editInterId) {
      const { error } = await supabase.from('clinics').update(payload).eq('id', editInterId);
      if (error) {
        setSavingInter(false);
        setInterErr(error.message || 'Errore aggiornamento ambulatorio interdisciplinare.');
        return;
      }
    } else {
      const { data, error } = await supabase.from('clinics').insert(payload).select().single();
      if (error) {
        setSavingInter(false);
        setInterErr(error.message || 'Errore creazione ambulatorio interdisciplinare.');
        return;
      }
      savedId = data?.id;
    }

    if (savedId) {
      await supabase.from('clinic_departments').delete().eq('clinic_id', savedId);
      if (extraDeptIds.length > 0) {
        await supabase
          .from('clinic_departments')
          .insert(extraDeptIds.map((dId) => ({ clinic_id: savedId, department_id: dId })));
      }
    }

    setSavingInter(false);
    setInterMsg(
      editInterId
        ? 'Ambulatorio interdisciplinare aggiornato.'
        : 'Ambulatorio interdisciplinare creato.'
    );
    resetInterForm();
    await loadAll();
    if (onRefreshClinics) await onRefreshClinics();
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* SEZIONE 1: DMT OSPEDALIERI */}
      {isAdmin && (
        <div className="up-card" style={{ borderColor: 'rgba(250, 204, 21, 0.35)' }}>
          <h3 style={{ marginTop: 0 }}>DMT Ospedalieri ({dmtBoards.length})</h3>
          <p className="up-muted" style={{ fontSize: 12, marginTop: -4 }}>
            Crea o modifica i Board Multidisciplinari e seleziona i reparti che vi partecipano.
          </p>

          <form onSubmit={handleCreateDmt} className="up-form">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label className="up-label">
                Nome DMT
                <input
                  className="up-input"
                  placeholder="es. DMT Uro-Oncologico"
                  value={newDmtName}
                  onChange={(e) => setNewDmtName(e.target.value)}
                  required
                />
              </label>
              <label className="up-label">
                URL Check-in DMT
                <input
                  type="url"
                  className="up-input"
                  placeholder="https://dmtdesk-2getus.vercel.app/checkin.html"
                  value={newDmtUrl}
                  onChange={(e) => setNewDmtUrl(e.target.value)}
                  required
                />
              </label>
            </div>

            <div
              style={{
                padding: 10,
                background: '#18181d',
                borderRadius: 10,
                border: '1px solid #27272a',
              }}
            >
              <span className="up-label" style={{ marginBottom: 6 }}>
                Reparti appartenenti a questo DMT
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {departments.map((d) => (
                  <label
                    key={d.id}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}
                  >
                    <input
                      type="checkbox"
                      checked={newDmtDeptIds.includes(d.id)}
                      onChange={() => setNewDmtDeptIds((prev) => toggleIdInList(prev, d.id))}
                    />
                    {d.name}
                  </label>
                ))}
              </div>
            </div>

            {dmtErr && <div className="up-alert error">{dmtErr}</div>}
            {dmtMsg && <div className="up-alert success">{dmtMsg}</div>}

            <button type="submit" className="up-btn gold full" disabled={creatingDmt}>
              {creatingDmt ? 'Salvataggio...' : '+ Aggiungi DMT Ospedaliero'}
            </button>
          </form>

          {dmtBoards.length > 0 && (
            <div
              style={{
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid #27272a',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {dmtBoards.map((board) => {
                const isEditing = editingDmtId === board.id;
                const boardDepts = Array.isArray(board.department_ids) ? board.department_ids : [];
                return (
                  <div
                    key={board.id}
                    style={{
                      padding: 10,
                      borderRadius: 10,
                      background: '#18181d',
                      border: '1px solid #27272a',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div className="patient-header" style={{ gap: 8 }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <strong>{board.name}</strong>
                          <span
                            className="tag"
                            style={{
                              background: board.active
                                ? 'rgba(34, 197, 94, 0.16)'
                                : 'rgba(161, 161, 170, 0.16)',
                              color: board.active ? '#86efac' : '#a1a1aa',
                            }}
                          >
                            {board.active ? 'Attivo' : 'Disattivato'}
                          </span>
                        </div>
                        <div className="up-muted" style={{ fontSize: 12, wordBreak: 'break-all', marginTop: 2 }}>
                          {board.checkin_url}
                        </div>
                        {boardDepts.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                            {boardDepts.map((dId) => (
                              <span
                                key={dId}
                                className="tag"
                                style={{ background: 'rgba(250, 204, 21, 0.14)', color: '#fde047' }}
                              >
                                {deptMap[dId] || 'Reparto'}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                        <button
                          type="button"
                          className="up-btn outline"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          onClick={() => (isEditing ? setEditingDmtId(null) : startEditDmt(board))}
                        >
                          {isEditing ? 'Chiudi' : 'Modifica'}
                        </button>
                        <button
                          type="button"
                          className="up-btn outline"
                          style={{
                            padding: '5px 10px',
                            fontSize: 12,
                            color: '#fca5a5',
                            borderColor: 'rgba(248, 113, 113, 0.45)',
                          }}
                          disabled={deletingDmtId === board.id}
                          onClick={() => handleDeleteDmt(board)}
                        >
                          {deletingDmtId === board.id ? '...' : 'Elimina'}
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <form
                        onSubmit={(e) => handleSaveDmtEdit(e, board)}
                        className="up-form"
                        style={{ paddingTop: 8, borderTop: '1px solid #27272a' }}
                      >
                        <label className="up-label">
                          Nome DMT
                          <input
                            className="up-input"
                            value={editDmtName}
                            onChange={(e) => setEditDmtName(e.target.value)}
                            required
                          />
                        </label>
                        <label className="up-label">
                          URL Check-in DMT
                          <input
                            type="url"
                            className="up-input"
                            value={editDmtUrl}
                            onChange={(e) => setEditDmtUrl(e.target.value)}
                            required
                          />
                        </label>
                        <div
                          style={{
                            padding: 8,
                            background: '#111115',
                            borderRadius: 8,
                            border: '1px solid #27272a',
                          }}
                        >
                          <span className="up-label" style={{ marginBottom: 6 }}>
                            Reparti appartenenti al DMT
                          </span>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                            {departments.map((d) => (
                              <label
                                key={d.id}
                                style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}
                              >
                                <input
                                  type="checkbox"
                                  checked={editDmtDeptIds.includes(d.id)}
                                  onChange={() =>
                                    setEditDmtDeptIds((prev) => toggleIdInList(prev, d.id))
                                  }
                                />
                                {d.name}
                              </label>
                            ))}
                          </div>
                        </div>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                          <input
                            type="checkbox"
                            checked={editDmtActive}
                            onChange={(e) => setEditDmtActive(e.target.checked)}
                          />
                          DMT attivo
                        </label>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="submit"
                            className="up-btn primary"
                            style={{ padding: '6px 12px', fontSize: 12 }}
                            disabled={savingDmtId === board.id}
                          >
                            {savingDmtId === board.id ? 'Salvataggio...' : '✓ Salva modifiche DMT'}
                          </button>
                          <button
                            type="button"
                            className="up-btn outline"
                            style={{ padding: '6px 12px', fontSize: 12 }}
                            onClick={() => setEditingDmtId(null)}
                          >
                            Annulla
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SEZIONE 2: AMBULATORI INTERDISCIPLINARI */}
      {canManage && (
        <div className="up-card">
          <h3 style={{ marginTop: 0 }}>
            {editInterId
              ? 'Modifica Ambulatorio Interdisciplinare'
              : `Ambulatori Interdisciplinari (${interClinics.length})`}
          </h3>
          <p className="up-muted" style={{ fontSize: 12, marginTop: -4 }}>
            Flagga i reparti coinvolti: potrai scegliere la stanza fisica direttamente tra quelle dei reparti selezionati.
          </p>

          <form onSubmit={handleSaveInterClinic} className="up-form">
            <label className="up-label">
              Nome Ambulatorio Interdisciplinare
              <input
                className="up-input"
                placeholder="es. Ambulatorio Congiunto Uro-Oncologico"
                value={interName}
                onChange={(e) => setInterName(e.target.value)}
                required
              />
            </label>

            <div
              style={{
                padding: 10,
                background: '#18181d',
                borderRadius: 10,
                border: '1px solid #27272a',
              }}
            >
              <span className="up-label" style={{ marginBottom: 6 }}>
                Reparti interessati (seleziona almeno 2)
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {departments.map((d) => (
                  <label
                    key={d.id}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}
                  >
                    <input
                      type="checkbox"
                      checked={interDeptIds.includes(d.id)}
                      onChange={() => setInterDeptIds((prev) => toggleIdInList(prev, d.id))}
                    />
                    {d.name}
                  </label>
                ))}
              </div>
            </div>

            <label className="up-label">
              Stanza fisica (filtrata dai reparti flaggati sopra)
              <select
                className="up-select"
                value={interRoomId}
                onChange={(e) => setInterRoomId(e.target.value)}
              >
                <option value="">
                  {interDeptIds.length === 0
                    ? '— Seleziona prima i reparti —'
                    : availableRoomsForSelectedDepts.length === 0
                    ? '— Nessuna stanza nei reparti selezionati —'
                    : '— Nessuna stanza assegnata —'}
                </option>
                {availableRoomsForSelectedDepts.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({deptMap[r.department_id] || 'Reparto'})
                  </option>
                ))}
              </select>
            </label>

            <div>
              <span className="up-label" style={{ marginBottom: 6 }}>
                Giorni di apertura
              </span>
              <div className="day-pills">
                {DAYS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={`day-pill ${interDays.includes(d.id) ? 'active' : ''}`}
                    onClick={() =>
                      setInterDays((p) =>
                        p.includes(d.id) ? p.filter((x) => x !== d.id) : [...p, d.id].sort()
                      )
                    }
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              <label className="up-label">
                Inizio
                <input
                  type="time"
                  className="up-input"
                  value={interStart}
                  onChange={(e) => setInterStart(e.target.value)}
                />
              </label>
              <label className="up-label">
                Fine
                <input
                  type="time"
                  className="up-input"
                  value={interEnd}
                  onChange={(e) => setInterEnd(e.target.value)}
                />
              </label>
              <label className="up-label">
                Slot (min)
                <select
                  className="up-select"
                  value={interSlot}
                  onChange={(e) => setInterSlot(e.target.value)}
                >
                  {[15, 20, 30, 45, 60].map((m) => (
                    <option key={m} value={m}>
                      {m} min
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="up-muted" style={{ fontSize: 12, marginRight: 4 }}>Colore:</span>
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setInterColor(c)}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    background: c,
                    border: interColor === c ? '3px solid #facc15' : '1px solid #27272a',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                />
              ))}
            </div>

            {interErr && <div className="up-alert error">{interErr}</div>}
            {interMsg && <div className="up-alert success">{interMsg}</div>}

            <div style={{ display: 'flex', gap: 8 }}>
              {editInterId && (
                <button type="button" className="up-btn outline" onClick={resetInterForm}>
                  Annulla
                </button>
              )}
              <button type="submit" className="up-btn primary" style={{ flex: 1 }} disabled={savingInter}>
                {savingInter
                  ? 'Salvataggio...'
                  : editInterId
                  ? 'Salva modifiche ambulatorio'
                  : '+ Crea Ambulatorio Interdisciplinare'}
              </button>
            </div>
          </form>

          {interClinics.length > 0 && (
            <div
              style={{
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid #27272a',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {interClinics.map((c) => {
                const room = roomMap[c.room_id];
                const allDeptIds = Array.from(
                  new Set([c.department_id, ...(clinicSharesMap[c.id] || [])].filter(Boolean))
                );
                return (
                  <div
                    key={c.id}
                    style={{
                      padding: 10,
                      borderRadius: 10,
                      background: '#18181d',
                      border: '1px solid #27272a',
                    }}
                  >
                    <div className="patient-header" style={{ gap: 8 }}>
                      <div>
                        <strong>{c.name}</strong>
                        {room && (
                          <span
                            className="tag"
                            style={{ marginLeft: 8, background: 'rgba(250,204,21,0.14)', color: '#facc15' }}
                          >
                            {room.name}
                          </span>
                        )}
                        <div className="up-muted" style={{ fontSize: 12, marginTop: 2 }}>
                          {String(c.start_time).slice(0, 5)}–{String(c.end_time).slice(0, 5)} • {c.slot_duration} min
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                          {allDeptIds.map((dId) => (
                            <span key={dId} className="tag done">
                              {deptMap[dId] || 'Reparto'}
                            </span>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="up-btn outline"
                        style={{ padding: '5px 10px', fontSize: 12 }}
                        onClick={() => startEditInterClinic(c)}
                      >
                        Modifica
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
