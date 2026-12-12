import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '../services/supabaseClient';
import { formatDateIT, formatDateISO } from '../engine/scheduling';
import UsersPanel from './user';
import InterdisciplinaryDmtPanel from './InterdisciplinaryDmtPanel';

const DAYS = [
  { id: 1, label: 'Lun' }, { id: 2, label: 'Mar' }, { id: 3, label: 'Mer' },
  { id: 4, label: 'Gio' }, { id: 5, label: 'Ven' }, { id: 6, label: 'Sab' }, { id: 7, label: 'Dom' },
];

const MONTH_WEEKS = [
  { id: 1, label: '1°' },
  { id: 2, label: '2°' },
  { id: 3, label: '3°' },
  { id: 4, label: '4°' },
  { id: 5, label: '5°' },
];

const COLORS = [
  '#1d4ed8', '#2563eb', '#3b82f6', '#0284c7', '#06b6d4', '#0891b2',
  '#0d9488', '#14b8a6', '#059669', '#16a34a', '#22c55e', '#65a30d',
  '#84cc16', '#eab308', '#ca8a04', '#d97706', '#f59e0b', '#ea580c',
  '#f97316', '#dc2626', '#ef4444', '#e11d48', '#f43f5e', '#db2777',
  '#ec4899', '#c026d3', '#d946ef', '#9333ea', '#a855f7', '#7c3aed',
  '#6366f1', '#4f46e5', '#475569', '#64748b', '#78716c', '#a16207',
];

const INSTRUCTION_PRESETS = [
  {
    label: '+ Tessera Sanitaria / CF',
    text: 'Portare Codice Fiscale / Tessera Sanitaria e Impegnativa del Medico.',
  },
  {
    label: '+ Documentazione ed esami',
    text: 'Portare documentazione clinica ed esami richiesti in visita (referti recenti, esami ematici, TC/RM).',
  },
  {
    label: '+ Digiuno da almeno 6 ore',
    text: 'Presentarsi a digiuno da almeno 6 ore (è consentito bere modiche quantità di acqua).',
  },
  {
    label: '+ Non occorre digiuno',
    text: 'Non occorre digiuno prima della prestazione.',
  },
  {
    label: '+ Vescica piena',
    text: 'Presentarsi a vescica confortrevolmente piena (bere 500 ml di acqua 1 ora prima senza urinare).',
  },
  {
    label: '+ Terapia anticoagulante',
    text: 'Segnalare al medico eventuale terapia anticoagulante o antiaggregante in corso.',
  },
];

const APP_URL =
  typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://upoint-zeta.vercel.app/';
const isAdminRole = (r) => r === 'CEO' || r === 'Admin';

const toMin = (t) => {
  if (!t) return 0;
  const [h, m] = String(t).slice(0, 5).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

const fmtDays = (ids = []) =>
  DAYS.filter((d) => ids.includes(d.id)).map((d) => d.label).join(', ');

function getEffectiveDayWeeks(clinic, dayId) {
  const key = String(dayId);
  if (clinic.day_weeks && typeof clinic.day_weeks === 'object' && Array.isArray(clinic.day_weeks[key])) {
    const arr = clinic.day_weeks[key].map(Number).filter((n) => n >= 1 && n <= 5);
    return arr.length > 0 && arr.length < 5 ? arr : [1, 2, 3, 4, 5];
  }
  if (Array.isArray(clinic.monthly_weeks) && clinic.monthly_weeks.length > 0 && clinic.monthly_weeks.length < 5) {
    return clinic.monthly_weeks;
  }
  return [1, 2, 3, 4, 5];
}

function fmtClinicScheduleSummary(c) {
  const days = c.open_days || [];
  if (days.length === 0) return 'Nessun giorno';

  const hasPerDayCustom =
    c.day_weeks &&
    typeof c.day_weeks === 'object' &&
    days.some((d) => {
      const w = getEffectiveDayWeeks(c, d);
      return w.length < 5;
    });

  let baseStr = '';
  if (hasPerDayCustom) {
    baseStr = DAYS.filter((d) => days.includes(d.id))
      .map((d) => {
        const w = getEffectiveDayWeeks(c, d.id);
        return w.length < 5 ? `${d.label} (${w.map((x) => `${x}°`).join('-')})` : d.label;
      })
      .join(', ');
  } else if (Array.isArray(c.monthly_weeks) && c.monthly_weeks.length > 0 && c.monthly_weeks.length < 5) {
    baseStr = `${fmtDays(days)} (${c.monthly_weeks.map((w) => `${w}°`).join('-')} del mese)`;
  } else {
    baseStr = fmtDays(days);
  }

  if (c.biweekly_anchor_date) {
    baseStr += ` • ogni 15 gg (dal ${formatDateIT(c.biweekly_anchor_date)})`;
  }
  return baseStr;
}

function ColorPickerField({ label, value, onChange }) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <span className="up-label" style={{ margin: 0 }}>{label}</span>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#a1a1aa', cursor: 'pointer' }}>
          <span>Sfumatura libera:</span>
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            style={{ width: 28, height: 22, border: 'none', background: 'transparent', cursor: 'pointer', padding: 0 }}
          />
        </label>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {COLORS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              background: c,
              border: value?.toLowerCase() === c.toLowerCase() ? '3px solid #facc15' : '1px solid #27272a',
              cursor: 'pointer',
              padding: 0,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export default function AdminPanel({
  clinics,
  profile,
  departments = [],
  accessibleDepartments = [],
  activeDepartmentId,
  onSelectDepartment,
  onRefreshDepartments,
  onRefreshClinics,
}) {
  const isAdmin = isAdminRole(profile?.role);
  const isPrimario =
    profile?.role === 'Medico Master' && Boolean(profile?.can_efficiency) && !isAdmin;
  const isMedicoMaster = profile?.role === 'Medico Master';

  const canManageStructure = isAdmin || isPrimario || isMedicoMaster;
  const canCustomizePatientPrint = isAdmin || isMedicoMaster;

  const defaultTab = isAdmin
    ? 'departments'
    : canManageStructure
    ? 'rooms'
    : 'users';

  const [tab, setTab] = useState(defaultTab);
  const [copied, setCopied] = useState(false);

  // Reparti (solo Admin)
  const [deptHospital, setDeptHospital] = useState('AOM');
  const [deptSite, setDeptSite] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptMsg, setDeptMsg] = useState('');
  const [deptErr, setDeptErr] = useState('');

  // Stanze
  const [rooms, setRooms] = useState([]);
  const [editRoomId, setEditRoomId] = useState(null);
  const [roomName, setRoomName] = useState('');
  const [roomDesc, setRoomDesc] = useState('');
  const [roomColor, setRoomColor] = useState(COLORS[1]);
  const [roomMsg, setRoomMsg] = useState('');

  // Prestazioni / Ambulatori
  const [editId, setEditId] = useState(null);
  const [name, setName] = useState('');
  const [roomId, setRoomId] = useState('');
  const [roomOccupants, setRoomOccupants] = useState([]);
  const [color, setColor] = useState(COLORS[17]);
  const [gridPos, setGridPos] = useState(1);
  const [openDays, setOpenDays] = useState([1, 2, 3, 4, 5]);
  const [recurrenceMode, setRecurrenceMode] = useState('all');
  const [dayWeeksMap, setDayWeeksMap] = useState({});
  const [isBiweekly, setIsBiweekly] = useState(false);
  const [biweeklyAnchorDate, setBiweeklyAnchorDate] = useState(() => formatDateISO(new Date()));
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('13:00');
  const [slotDur, setSlotDur] = useState(15);
  const [allowExtra, setAllowExtra] = useState(true);
  const [cupOnlyImport, setCupOnlyImport] = useState(false);
  const [active, setActive] = useState(true);
  const [patientInstructions, setPatientInstructions] = useState('');
  const [bookingContactInfo, setBookingContactInfo] = useState('');
  const [applyingContactAll, setApplyingContactAll] = useState(false);
  const [sharedDeptIds, setSharedDeptIds] = useState([]);
  const [allSharedMap, setAllSharedMap] = useState({});
  const [msg, setMsg] = useState('');
  const [saveErr, setSaveErr] = useState('');

  // Chiusure
  const [closures, setClosures] = useState([]);
  const [closureClinicId, setClosureClinicId] = useState('');
  const [closureDate, setClosureDate] = useState('');
  const [closureReason, setClosureReason] = useState('');

  useEffect(() => {
    if (activeDepartmentId && canManageStructure) {
      loadRooms();
      loadClinicShares();
    }
  }, [activeDepartmentId, clinics, canManageStructure]);

  useEffect(() => {
    if (!roomId) {
      setRoomOccupants([]);
      return;
    }
    supabase
      .from('clinics')
      .select('id, name, open_days, monthly_weeks, day_weeks, biweekly_anchor_date, start_time, end_time, active')
      .eq('room_id', roomId)
      .eq('active', true)
      .then(({ data }) => setRoomOccupants(data || []));
  }, [roomId, clinics]);

  useEffect(() => {
    if (tab === 'closures' && canManageStructure) loadClosures();
  }, [tab, activeDepartmentId, canManageStructure]);

  function getFormWeeksForDay(dayId) {
    if (recurrenceMode === 'all') return [1, 2, 3, 4, 5];
    const arr = dayWeeksMap[String(dayId)];
    if (Array.isArray(arr) && arr.length > 0 && arr.length < 5) {
      return arr;
    }
    return [1, 2, 3, 4, 5];
  }

  const { blockingConflict, preemptionNotice } = useMemo(() => {
    if (toMin(endTime) <= toMin(startTime)) {
      return {
        blockingConflict: 'L’orario di fine deve essere successivo a quello di inizio.',
        preemptionNotice: null,
      };
    }
    if (!roomId || !active) {
      return { blockingConflict: null, preemptionNotice: null };
    }

    const s = toMin(startTime);
    const e = toMin(endTime);
    const others = roomOccupants.filter((c) => c.id !== editId && c.active);
    const notices = [];

    for (const o of others) {
      if (!(s < toMin(o.end_time) && toMin(o.start_time) < e)) continue;

      for (const d of openDays) {
        if (!(o.open_days || []).includes(d)) continue;

        const dayLabel = DAYS.find((x) => x.id === d)?.label || '';
        const myW = getFormWeeksForDay(d);
        const otherW = getEffectiveDayWeeks(o, d);

        const myHasCustom = myW.length < 5 || isBiweekly;
        const otherHasCustom = otherW.length < 5 || Boolean(o.biweekly_anchor_date);

        if (!myHasCustom && otherHasCustom) {
          notices.push(
            `${dayLabel}: nei giorni occupati da "${o.name}" (${otherW
              .map((w) => `${w}°`)
              .join('-')}), questa prestazione verrà sospesa automaticamente.`
          );
          continue;
        }

        if (myHasCustom && !otherHasCustom) {
          notices.push(
            `${dayLabel}: priorità attiva rispetto a "${o.name}" nelle settimane selezionate (${myW
              .map((w) => `${w}°`)
              .join('-')}).`
          );
          continue;
        }

        const sharedWeeks = otherW.filter((w) => myW.includes(w));
        if (sharedWeeks.length > 0) {
          const weekNote =
            sharedWeeks.length < 5
              ? ` (${sharedWeeks.map((w) => `${w}°`).join('-')} del mese)`
              : '';
          return {
            blockingConflict: `Sovrapposizione rilevata: "${o.name}" occupa già questa stanza il ${dayLabel}${weekNote} dalle ${String(
              o.start_time
            ).slice(0, 5)} alle ${String(o.end_time).slice(0, 5)}.`,
            preemptionNotice: null,
          };
        }
      }
    }

    return {
      blockingConflict: null,
      preemptionNotice: notices.length > 0 ? notices.join(' ') : null,
    };
  }, [
    roomId,
    active,
    startTime,
    endTime,
    openDays,
    recurrenceMode,
    dayWeeksMap,
    isBiweekly,
    roomOccupants,
    editId,
  ]);

  async function createDepartment(e) {
    e.preventDefault();
    if (!isAdmin) return;
    setDeptMsg('');
    setDeptErr('');
    const fullName = `${deptName.trim()} — ${deptSite.trim()} (${deptHospital.trim()})`;
    const { data, error } = await supabase
      .from('departments')
      .insert({
        name: fullName,
        hospital: deptHospital.trim(),
        site: deptSite.trim(),
        description: `${deptHospital.trim()} • Plesso ${deptSite.trim()}`,
        active: true,
      })
      .select()
      .single();

    if (error) return setDeptErr('Esiste già un reparto con questi dati o errore di salvataggio.');
    setDeptName('');
    setDeptSite('');
    setDeptMsg(`Reparto "${fullName}" creato.`);
    if (onRefreshDepartments) await onRefreshDepartments();
    if (data && onSelectDepartment) onSelectDepartment(data.id);
  }

  async function deleteDepartment(dept) {
    if (!isAdmin || !dept?.id) return;
    setDeptMsg('');
    setDeptErr('');
    const ok = window.confirm(
      `Eliminare definitivamente il reparto "${dept.name}" insieme alle stanze e agli ambulatori collegati?`
    );
    if (!ok) return;

    const { error } = await supabase.rpc('admin_delete_department', {
      target_dept_id: dept.id,
    });

    if (error) {
      setDeptErr(error.message || 'Impossibile eliminare il reparto.');
      return;
    }

    setDeptMsg(`Reparto "${dept.name}" eliminato.`);
    if (onRefreshDepartments) await onRefreshDepartments();
    if (onRefreshClinics) await onRefreshClinics();
    if (activeDepartmentId === dept.id) {
      const remaining = departments.filter((d) => d.id !== dept.id);
      if (remaining.length > 0 && onSelectDepartment) {
        onSelectDepartment(remaining[0].id);
      }
    }
  }

  async function loadRooms() {
    const { data } = await supabase
      .from('rooms')
      .select('*')
      .eq('department_id', activeDepartmentId)
      .order('name');
    setRooms(data || []);
  }

  async function loadClinicShares() {
    const ids = clinics.map((c) => c.id);
    if (!ids.length) return setAllSharedMap({});
    const { data } = await supabase
      .from('clinic_departments')
      .select('clinic_id, department_id')
      .in('clinic_id', ids);
    const map = {};
    (data || []).forEach((r) => {
      map[r.clinic_id] = [...(map[r.clinic_id] || []), r.department_id];
    });
    setAllSharedMap(map);
  }

  async function saveRoom(e) {
    e.preventDefault();
    if (!canManageStructure) return;
    setRoomMsg('');
    const payload = {
      name: roomName.trim(),
      description: roomDesc.trim() || null,
      color: roomColor,
      department_id: activeDepartmentId,
      active: true,
    };
    if (editRoomId) {
      await supabase.from('rooms').update(payload).eq('id', editRoomId);
      setRoomMsg('Stanza aggiornata.');
    } else {
      await supabase.from('rooms').insert(payload);
      setRoomMsg('Nuova stanza creata.');
    }
    setEditRoomId(null);
    setRoomName('');
    setRoomDesc('');
    setRoomColor(COLORS[(rooms.length * 3 + 1) % COLORS.length]);
    loadRooms();
    onRefreshClinics();
  }

  async function deleteRoom(room) {
    if (!canManageStructure || !room?.id) return;
    const ok = window.confirm(
      `Eliminare definitivamente la stanza "${room.name}"? Gli eventuali ambulatori collegati resteranno attivi senza stanza assegnata.`
    );
    if (!ok) return;

    await supabase.from('clinics').update({ room_id: null }).eq('room_id', room.id);
    const { error } = await supabase.from('rooms').delete().eq('id', room.id);
    if (error) {
      setRoomMsg(`Errore eliminazione stanza: ${error.message}`);
      return;
    }
    setRoomMsg(`Stanza "${room.name}" eliminata.`);
    loadRooms();
    onRefreshClinics();
  }

  function appendInstructionPreset(lineText) {
    setPatientInstructions((prev) => {
      const existing = prev
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (existing.includes(lineText)) return prev;
      return [...existing, lineText].join('\n');
    });
  }

  async function applyContactInfoToAllDeptClinics() {
    if (!canCustomizePatientPrint || !activeDepartmentId) return;
    const trimmed = bookingContactInfo.trim();
    if (!trimmed) {
      setSaveErr('Inserisci prima i recapiti (email e/o telefono appuntamenti) da applicare.');
      return;
    }
    setApplyingContactAll(true);
    setSaveErr('');
    setMsg('');

    const { error } = await supabase
      .from('clinics')
      .update({ booking_contact_info: trimmed })
      .eq('department_id', activeDepartmentId);

    setApplyingContactAll(false);
    if (error) {
      setSaveErr(error.message || 'Errore durante l’aggiornamento dei recapiti.');
      return;
    }
    setMsg('Recapiti spostamento appuntamenti applicati a tutte le prestazioni del reparto.');
    onRefreshClinics();
  }

  function resetClinic() {
    setEditId(null);
    setName('');
    setRoomId('');
    setColor(COLORS[(clinics.length * 4 + 5) % COLORS.length]);
    setGridPos(clinics.length + 1);
    setOpenDays([1, 2, 3, 4, 5]);
    setRecurrenceMode('all');
    setDayWeeksMap({});
    setIsBiweekly(false);
    setBiweeklyAnchorDate(formatDateISO(new Date()));
    setStartTime('08:00');
    setEndTime('13:00');
    setSlotDur(15);
    setAllowExtra(true);
    setCupOnlyImport(false);
    setActive(true);
    setPatientInstructions('');
    setBookingContactInfo('');
    setSharedDeptIds([]);
    setSaveErr('');
  }

  function startEditClinic(c) {
    setEditId(c.id);
    setName(c.name);
    setRoomId(c.room_id || '');
    setColor(c.color || COLORS[0]);
    setGridPos(c.grid_position || 1);
    const days = c.open_days || [1, 2, 3, 4, 5];
    setOpenDays(days);

    const initialMap = {};
    let hasCustom = false;
    days.forEach((d) => {
      const effW = getEffectiveDayWeeks(c, d);
      if (effW.length < 5) {
        initialMap[String(d)] = effW;
        hasCustom = true;
      }
    });
    setDayWeeksMap(initialMap);
    setRecurrenceMode(hasCustom ? 'custom' : 'all');

    setIsBiweekly(Boolean(c.biweekly_anchor_date));
    setBiweeklyAnchorDate(c.biweekly_anchor_date || formatDateISO(new Date()));
    setStartTime(c.start_time.slice(0, 5));
    setEndTime(c.end_time.slice(0, 5));
    setSlotDur(c.slot_duration);
    setAllowExtra(c.allow_extra_slots);
    setCupOnlyImport(Boolean(c.cup_only_import));
    setActive(c.active);
    setPatientInstructions(c.patient_instructions || '');
    setBookingContactInfo(c.booking_contact_info || '');
    setSharedDeptIds(allSharedMap[c.id] || []);
    setMsg('');
    setSaveErr('');
  }

  function toggleWeekForSpecificDay(dayId, weekNum) {
    const key = String(dayId);
    setDayWeeksMap((prev) => {
      const current = Array.isArray(prev[key]) && prev[key].length > 0 ? prev[key] : [];
      const next = current.includes(weekNum)
        ? current.filter((w) => w !== weekNum)
        : [...current, weekNum].sort((a, b) => a - b);

      const copy = { ...prev };
      if (next.length === 0 || next.length === 5) {
        delete copy[key];
      } else {
        copy[key] = next;
      }
      return copy;
    });
  }

  function setAllWeeksForSpecificDay(dayId) {
    const key = String(dayId);
    setDayWeeksMap((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }

  async function saveClinic(e) {
    e.preventDefault();
    if (!canManageStructure) return;
    setMsg('');
    setSaveErr('');
    if (blockingConflict) return setSaveErr(blockingConflict);

    const cleanDayWeeks = {};
    if (recurrenceMode === 'custom') {
      openDays.forEach((d) => {
        const key = String(d);
        const w = dayWeeksMap[key];
        if (Array.isArray(w) && w.length > 0 && w.length < 5) {
          cleanDayWeeks[key] = [...w].sort((a, b) => a - b);
        }
      });
    }

    const hasAnyCustomDay = Object.keys(cleanDayWeeks).length > 0;

    const payload = {
      name: name.trim(),
      department_id: activeDepartmentId,
      room_id: roomId || null,
      color,
      grid_position: Math.max(1, Number(gridPos) || 1),
      open_days: openDays,
      monthly_weeks: null,
      day_weeks: hasAnyCustomDay ? cleanDayWeeks : null,
      biweekly_anchor_date: isBiweekly && biweeklyAnchorDate ? biweeklyAnchorDate : null,
      start_time: startTime,
      end_time: endTime,
      slot_duration: Number(slotDur),
      allow_extra_slots: allowExtra,
      cup_only_import: cupOnlyImport,
      active,
    };

    if (canCustomizePatientPrint) {
      payload.patient_instructions = patientInstructions.trim() || null;
      payload.booking_contact_info = bookingContactInfo.trim() || null;
    }

    let savedId = editId;
    if (editId) {
      const { error } = await supabase.from('clinics').update(payload).eq('id', editId);
      if (error) return setSaveErr(error.message || 'Errore durante il salvataggio.');
      setMsg('Ambulatorio / Prestazione aggiornata.');
    } else {
      const { data, error } = await supabase.from('clinics').insert(payload).select().single();
      if (error) return setSaveErr(error.message || 'Errore durante il salvataggio.');
      savedId = data?.id;
      setMsg('Nuovo ambulatorio / prestazione creata.');
    }

    if (savedId) {
      await supabase.from('clinic_departments').delete().eq('clinic_id', savedId);
      const extra = sharedDeptIds.filter((id) => id !== activeDepartmentId);
      if (extra.length) {
        await supabase
          .from('clinic_departments')
          .insert(extra.map((d) => ({ clinic_id: savedId, department_id: d })));
      }
    }
    resetClinic();
    onRefreshClinics();
    loadClinicShares();
  }

  async function deleteClinic(c) {
    if (!isAdmin || !c?.id) return;
    setMsg('');
    setSaveErr('');
    const ok = window.confirm(
      `Eliminare definitivamente l'ambulatorio "${c.name}" e le relative chiusure programmate?`
    );
    if (!ok) return;

    const { error } = await supabase.rpc('admin_delete_clinic', {
      target_clinic_id: c.id,
    });

    if (error) {
      setSaveErr(error.message || 'Impossibile eliminare l’ambulatorio.');
      return;
    }

    if (editId === c.id) resetClinic();
    setMsg(`Ambulatorio "${c.name}" eliminato.`);
    onRefreshClinics();
    loadClinicShares();
  }

  async function loadClosures() {
    const ids = clinics.map((c) => c.id);
    if (!ids.length) return setClosures([]);
    const { data } = await supabase
      .from('clinic_closures')
      .select('*, clinics(name)')
      .in('clinic_id', ids)
      .order('closure_date');
    setClosures(data || []);
    if (!closureClinicId && clinics.length) setClosureClinicId(clinics[0].id);
  }

  async function addClosure(e) {
    e.preventDefault();
    if (!canManageStructure || !closureClinicId || !closureDate) return;
    await supabase.from('clinic_closures').insert({
      clinic_id: closureClinicId,
      closure_date: closureDate,
      reason: closureReason.trim() || 'Chiuso',
      created_by: profile.id,
    });
    setClosureDate('');
    setClosureReason('');
    loadClosures();
  }

  const roomMap = Object.fromEntries(rooms.map((r) => [r.id, r]));
  const deptMap = Object.fromEntries(departments.map((d) => [d.id, d.name]));
  const otherDepts = departments.filter((d) => d.id !== activeDepartmentId);
  const activeDeptName = deptMap[activeDepartmentId] || 'Reparto';
  const selectedRoomObj = roomMap[roomId] || null;
  const otherOccupantsInRoom = roomOccupants.filter((o) => o.id !== editId);
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=16&data=${encodeURIComponent(APP_URL)}`;

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        {isAdmin && (
          <button
            type="button"
            className={`up-btn ${tab === 'departments' ? 'primary' : 'outline'}`}
            style={{ flex: 1, minWidth: 90 }}
            onClick={() => setTab('departments')}
          >
            Reparti
          </button>
        )}
        {canManageStructure && (
          <>
            <button
              type="button"
              className={`up-btn ${tab === 'rooms' ? 'primary' : 'outline'}`}
              style={{ flex: 1, minWidth: 90 }}
              onClick={() => setTab('rooms')}
            >
              Stanze
            </button>
            <button
              type="button"
              className={`up-btn ${tab === 'clinics' ? 'primary' : 'outline'}`}
              style={{ flex: 1, minWidth: 90 }}
              onClick={() => setTab('clinics')}
            >
              Ambulatori
            </button>
            <button
              type="button"
              className={`up-btn ${tab === 'interdisciplinary' ? 'primary' : 'outline'}`}
              style={{ flex: 1, minWidth: 160 }}
              onClick={() => setTab('interdisciplinary')}
            >
              Ambulatori interdisciplinari e DMT
            </button>
            <button
              type="button"
              className={`up-btn ${tab === 'closures' ? 'primary' : 'outline'}`}
              style={{ flex: 1, minWidth: 90 }}
              onClick={() => setTab('closures')}
            >
              Chiusure
            </button>
          </>
        )}
        <button
          type="button"
          className={`up-btn ${tab === 'users' ? 'primary' : 'outline'}`}
          style={{ flex: 1, minWidth: 110 }}
          onClick={() => setTab('users')}
        >
          {isAdmin ? 'Utenti & Ruoli' : 'Personale & Accessi'}
        </button>
        <button
          type="button"
          className={`up-btn ${tab === 'qr' ? 'primary' : 'outline'}`}
          style={{ flex: 1, minWidth: 90 }}
          onClick={() => setTab('qr')}
        >
          QR Code
        </button>
      </div>

      {tab === 'departments' && isAdmin && (
        <div>
          <div className="up-card">
            <h3 style={{ marginTop: 0 }}>Nuovo Ospedale / Plesso / Reparto</h3>
            <form onSubmit={createDepartment} className="up-form">
              <label className="up-label">
                Ospedale / Azienda
                <input
                  className="up-input"
                  value={deptHospital}
                  onChange={(e) => setDeptHospital(e.target.value)}
                  required
                />
              </label>
              <label className="up-label">
                Plesso
                <input
                  className="up-input"
                  placeholder="es. Villa Scassi"
                  value={deptSite}
                  onChange={(e) => setDeptSite(e.target.value)}
                  required
                />
              </label>
              <label className="up-label">
                Reparto
                <input
                  className="up-input"
                  placeholder="es. Oncologia"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  required
                />
              </label>
              {deptErr && <div className="up-alert error">{deptErr}</div>}
              {deptMsg && <div className="up-alert success">{deptMsg}</div>}
              <button type="submit" className="up-btn primary full">
                Crea Reparto
              </button>
            </form>
          </div>
          <div className="up-card">
            <h3 style={{ marginTop: 0 }}>Reparti ({departments.length})</h3>
            {departments.map((d) => (
              <div
                key={d.id}
                className="patient-header"
                style={{ padding: '10px 0', borderTop: '1px solid #27272a', gap: 8 }}
              >
                <div>
                  <strong>{d.name}</strong>
                  {d.id === activeDepartmentId && (
                    <span className="tag done" style={{ marginLeft: 8 }}>
                      Attivo
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {d.id !== activeDepartmentId && (
                    <button
                      type="button"
                      className="up-btn outline"
                      style={{ padding: '5px 10px', fontSize: 12 }}
                      onClick={() => onSelectDepartment?.(d.id)}
                    >
                      Apri
                    </button>
                  )}
                  <button
                    type="button"
                    className="up-btn outline"
                    style={{
                      padding: '5px 10px',
                      fontSize: 12,
                      color: '#fca5a5',
                      borderColor: 'rgba(248,113,113,0.4)',
                    }}
                    onClick={() => deleteDepartment(d)}
                  >
                    Elimina
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'rooms' && canManageStructure && (
        <div>
          <div className="up-card">
            <h3 style={{ marginTop: 0 }}>
              {editRoomId ? 'Modifica Stanza' : `Nuova Stanza — ${activeDeptName}`}
            </h3>
            <form onSubmit={saveRoom} className="up-form">
              <label className="up-label">
                Nome Stanza
                <input
                  className="up-input"
                  placeholder="es. Stanza 1 - Endoscopia"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  required
                />
              </label>
              <ColorPickerField
                label="Colore Stanza (1° colore)"
                value={roomColor}
                onChange={setRoomColor}
              />
              <label className="up-label">
                Note / Piano
                <input
                  className="up-input"
                  value={roomDesc}
                  onChange={(e) => setRoomDesc(e.target.value)}
                />
              </label>
              {roomMsg && <div className="up-alert success">{roomMsg}</div>}
              <div style={{ display: 'flex', gap: 8 }}>
                {editRoomId && (
                  <button
                    type="button"
                    className="up-btn outline"
                    onClick={() => {
                      setEditRoomId(null);
                      setRoomName('');
                      setRoomDesc('');
                    }}
                  >
                    Annulla
                  </button>
                )}
                <button type="submit" className="up-btn primary" style={{ flex: 1 }}>
                  {editRoomId ? 'Salva Stanza' : 'Crea Stanza'}
                </button>
              </div>
            </form>
          </div>

          {rooms.map((r) => (
            <div
              key={r.id}
              className="up-card"
              style={{ borderLeft: `4px solid ${r.color || '#3b82f6'}` }}
            >
              <div className="patient-header">
                <div>
                  <strong>{r.name}</strong>
                  {r.description && (
                    <div className="up-muted" style={{ fontSize: 12 }}>
                      {r.description}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="up-btn outline"
                    style={{ padding: '5px 10px', fontSize: 12 }}
                    onClick={() => {
                      setEditRoomId(r.id);
                      setRoomName(r.name);
                      setRoomDesc(r.description || '');
                      setRoomColor(r.color || COLORS[0]);
                    }}
                  >
                    Modifica
                  </button>
                  <button
                    type="button"
                    className="up-btn outline"
                    style={{
                      padding: '5px 10px',
                      fontSize: 12,
                      color: '#fca5a5',
                      borderColor: 'rgba(248,113,113,0.4)',
                    }}
                    onClick={() => deleteRoom(r)}
                  >
                    Elimina
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'clinics' && canManageStructure && (
        <div>
          <div className="up-card">
            <h3 style={{ marginTop: 0 }}>
              {editId
                ? 'Modifica Ambulatorio / Prestazione'
                : `Nuovo Ambulatorio / Prestazione — ${activeDeptName}`}
            </h3>
            <form onSubmit={saveClinic} className="up-form">
              <label className="up-label">
                Nome Ambulatorio / Prestazione
                <input
                  className="up-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </label>

              <label className="up-label">
                Stanza fisica (1° colore)
                <select
                  className="up-select"
                  value={roomId}
                  onChange={(e) => {
                    setRoomId(e.target.value);
                    setSaveErr('');
                  }}
                >
                  <option value="">— Nessuna stanza —</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>

              {roomId && (
                <div
                  style={{
                    padding: '8px 12px',
                    background: '#18181d',
                    borderRadius: 10,
                    border: '1px solid #27272a',
                    fontSize: 12,
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#e4e4e7', marginBottom: 4 }}>
                    Occupazione attuale di {selectedRoomObj?.name || 'questa stanza'}:
                  </div>
                  {otherOccupantsInRoom.length === 0 ? (
                    <span className="up-muted">
                      Stanza completamente libera in tutti i giorni e orari.
                    </span>
                  ) : (
                    otherOccupantsInRoom.map((o) => (
                      <div key={o.id} className="up-muted">
                        - <strong>{o.name}</strong>: {fmtClinicScheduleSummary(o)} (
                        {String(o.start_time).slice(0, 5)}–{String(o.end_time).slice(0, 5)})
                      </div>
                    ))
                  )}
                </div>
              )}

              <ColorPickerField
                label="Colore Attività (2° colore)"
                value={color}
                onChange={setColor}
              />

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '8px 12px',
                  background: '#18181d',
                  borderRadius: 10,
                  border: '1px solid #27272a',
                }}
              >
                <span
                  style={{
                    width: 52,
                    height: 10,
                    borderRadius: 4,
                    background: selectedRoomObj
                      ? `linear-gradient(90deg, ${selectedRoomObj.color || '#2563eb'} 50%, ${color} 50%)`
                      : color,
                  }}
                />
                <span className="up-muted" style={{ fontSize: 12 }}>
                  Anteprima doppia banda:{' '}
                  {selectedRoomObj ? `${selectedRoomObj.name} + Attività` : 'Solo Attività'}
                </span>
              </div>

              <div>
                <span className="up-label" style={{ marginBottom: 6 }}>
                  Giorni della settimana
                </span>
                <div className="day-pills">
                  {DAYS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className={`day-pill ${openDays.includes(d.id) ? 'active' : ''}`}
                      onClick={() =>
                        setOpenDays((p) =>
                          p.includes(d.id) ? p.filter((x) => x !== d.id) : [...p, d.id].sort()
                        )
                      }
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: '#18181d',
                  border: '1px solid #27272a',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div>
                  <span className="up-label" style={{ marginBottom: 6 }}>
                    Cadenza nel mese
                  </span>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`day-pill ${recurrenceMode === 'all' ? 'active' : ''}`}
                      onClick={() => setRecurrenceMode('all')}
                    >
                      Tutte (ogni settimana)
                    </button>
                    <button
                      type="button"
                      className={`day-pill ${recurrenceMode === 'custom' ? 'active' : ''}`}
                      onClick={() => setRecurrenceMode('custom')}
                    >
                      Personalizza per giorno (es. Lun 2°-4°-5°, Mar-Ven tutte)
                    </button>
                  </div>
                </div>

                {recurrenceMode === 'custom' && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      paddingTop: 4,
                      borderTop: '1px solid #27272a',
                    }}
                  >
                    <div className="up-muted" style={{ fontSize: 11.5 }}>
                      Per ciascun giorno selezionato, scegli se apre <strong>Tutte</strong> le settimane oppure solo specifiche occorrenze nel mese:
                    </div>
                    {DAYS.filter((d) => openDays.includes(d.id)).map((d) => {
                      const customList = dayWeeksMap[String(d.id)] || [];
                      const isAllForDay = customList.length === 0;
                      return (
                        <div
                          key={d.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            flexWrap: 'wrap',
                            padding: '6px 10px',
                            borderRadius: 8,
                            background: '#111115',
                            border: '1px solid #27272a',
                          }}
                        >
                          <strong style={{ fontSize: 13, minWidth: 36, color: '#f4f4f5' }}>
                            {d.label}:
                          </strong>
                          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className={`day-pill ${isAllForDay ? 'active' : ''}`}
                              style={{ padding: '4px 9px', fontSize: 12 }}
                              onClick={() => setAllWeeksForSpecificDay(d.id)}
                            >
                              Tutte
                            </button>
                            {MONTH_WEEKS.map((w) => {
                              const activeW = customList.includes(w.id);
                              return (
                                <button
                                  key={w.id}
                                  type="button"
                                  className={`day-pill ${activeW ? 'active' : ''}`}
                                  style={{ padding: '4px 9px', fontSize: 12 }}
                                  onClick={() => toggleWeekForSpecificDay(d.id, w.id)}
                                >
                                  {w.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div style={{ borderTop: '1px solid #27272a', paddingTop: 8 }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isBiweekly}
                      onChange={(e) => setIsBiweekly(e.target.checked)}
                    />
                    <span>
                      <strong>Ogni 15 giorni</strong> (a settimane alterne ogni 14 giorni)
                    </span>
                  </label>

                  {isBiweekly && (
                    <label className="up-label" style={{ marginTop: 8 }}>
                      Data di riferimento di una seduta attiva
                      <input
                        type="date"
                        className="up-input"
                        value={biweeklyAnchorDate}
                        onChange={(e) => setBiweeklyAnchorDate(e.target.value)}
                        required
                      />
                    </label>
                  )}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label className="up-label">
                  Inizio
                  <input
                    type="time"
                    className="up-input"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </label>
                <label className="up-label">
                  Fine
                  <input
                    type="time"
                    className="up-input"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label className="up-label">
                  Slot (min)
                  <select
                    className="up-select"
                    value={slotDur}
                    onChange={(e) => setSlotDur(e.target.value)}
                  >
                    {[15, 20, 30, 45, 60].map((m) => (
                      <option key={m} value={m}>
                        {m} min
                      </option>
                    ))}
                  </select>
                </label>
                <label className="up-label">
                  Ordine (1, 2, 3...)
                  <input
                    type="number"
                    min="1"
                    className="up-input"
                    value={gridPos}
                    onChange={(e) => setGridPos(e.target.value)}
                    required
                  />
                </label>
              </div>

              {canCustomizePatientPrint && (
                <div
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    background: '#18181d',
                    border: '1px solid rgba(250, 204, 21, 0.38)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#fde047' }}>
                      Personalizzazione Promemoria A4 Paziente (Admin / Medico Master)
                    </div>
                    <div className="up-muted" style={{ fontSize: 11.5 }}>
                      Queste istruzioni verranno stampate automaticamente sul foglio consegnato al paziente per questa prestazione.
                    </div>
                  </div>

                  <div>
                    <span className="up-muted" style={{ fontSize: 11, display: 'block', marginBottom: 6 }}>
                      Inserimento rapido voci preimpostate (1 riga per punto):
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {INSTRUCTION_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          className="up-btn outline"
                          style={{
                            padding: '4px 9px',
                            fontSize: 11.5,
                            borderColor: 'rgba(250, 204, 21, 0.45)',
                            color: '#fef08a',
                          }}
                          onClick={() => appendInstructionPreset(preset.text)}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="up-label">
                    Documenti e preparazione specifica per questa prestazione (una voce per riga)
                    <textarea
                      className="up-input"
                      rows={4}
                      style={{ resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.45 }}
                      placeholder={
                        'Es:\nPortare Codice Fiscale / Tessera Sanitaria e Impegnativa del Medico.\nPortare documentazione clinica ed esami richiesti in visita.\nNon occorre digiuno.'
                      }
                      value={patientInstructions}
                      onChange={(e) => setPatientInstructions(e.target.value)}
                    />
                  </label>

                  <label className="up-label">
                    Recapiti dedicati per modifica / disdetta appuntamento (Email e Telefono)
                    <textarea
                      className="up-input"
                      rows={2}
                      style={{ resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.45 }}
                      placeholder="Es: Per necessità di modifica dell'appuntamento contattare via email segreteria.uroonco@ospedale.it oppure telefonicamente il numero 010 0000000 (lun–ven 10:00–12:00, dedicato solo agli appuntamenti)."
                      value={bookingContactInfo}
                      onChange={(e) => setBookingContactInfo(e.target.value)}
                    />
                  </label>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="up-btn outline"
                      style={{ fontSize: 11.5, padding: '5px 10px' }}
                      disabled={applyingContactAll || !bookingContactInfo.trim()}
                      onClick={applyContactInfoToAllDeptClinics}
                    >
                      {applyingContactAll
                        ? 'Applicazione in corso...'
                        : 'Applica questi recapiti a tutte le prestazioni del reparto'}
                    </button>
                  </div>
                </div>
              )}

              {otherDepts.length > 0 && (
                <div
                  style={{
                    padding: 10,
                    background: '#18181d',
                    borderRadius: 10,
                    border: '1px solid #27272a',
                  }}
                >
                  <span className="up-label" style={{ marginBottom: 6 }}>
                    Condividi con altri reparti
                  </span>
                  {otherDepts.map((d) => (
                    <label
                      key={d.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: 13,
                        marginTop: 4,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={sharedDeptIds.includes(d.id)}
                        onChange={() =>
                          setSharedDeptIds((p) =>
                            p.includes(d.id) ? p.filter((x) => x !== d.id) : [...p, d.id]
                          )
                        }
                      />
                      {d.name}
                    </label>
                  ))}
                </div>
              )}

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
                <input
                  type="checkbox"
                  checked={allowExtra}
                  onChange={(e) => setAllowExtra(e.target.checked)}
                />
                Consenti Extra Slot
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  fontSize: 13.5,
                  padding: '8px 10px',
                  borderRadius: 10,
                  background: cupOnlyImport ? 'rgba(56, 189, 248, 0.1)' : '#18181d',
                  border: cupOnlyImport
                    ? '1px solid rgba(56, 189, 248, 0.45)'
                    : '1px solid #27272a',
                  color: cupOnlyImport ? '#7dd3fc' : '#d4d4d8',
                }}
              >
                <input
                  type="checkbox"
                  style={{ marginTop: 3 }}
                  checked={cupOnlyImport}
                  onChange={(e) => setCupOnlyImport(e.target.checked)}
                />
                <span>
                  <strong>Solo importazione CUP / Accettazione</strong> (nascosta ai medici tra le prestazioni prenotabili, ma visibile in Agenda e nelle Stanze per smistare i pazienti)
                </span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                />
                Ambulatorio attivo
              </label>

              {blockingConflict && <div className="up-alert error">{blockingConflict}</div>}
              {!blockingConflict && preemptionNotice && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'rgba(250, 204, 21, 0.1)',
                    border: '1px solid rgba(250, 204, 21, 0.45)',
                    color: '#fde047',
                    fontSize: 12.5,
                  }}
                >
                  {preemptionNotice}
                </div>
              )}
              {!blockingConflict && saveErr && <div className="up-alert error">{saveErr}</div>}
              {msg && <div className="up-alert success">{msg}</div>}

              <div style={{ display: 'flex', gap: 8 }}>
                {editId && (
                  <button type="button" className="up-btn outline" onClick={resetClinic}>
                    Annulla
                  </button>
                )}
                <button
                  type="submit"
                  className="up-btn primary"
                  style={{ flex: 1 }}
                  disabled={!!blockingConflict}
                >
                  {editId ? 'Salva modifiche' : 'Crea Ambulatorio'}
                </button>
              </div>
            </form>
          </div>

          {clinics.map((c) => {
            const r = roomMap[c.room_id] || c.rooms;
            const ext = c.department_id !== activeDepartmentId;
            return (
              <div key={c.id} className="patient-row">
                <div className="patient-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span
                      style={{
                        width: 24,
                        height: 14,
                        borderRadius: 4,
                        background: r
                          ? `linear-gradient(90deg, ${r.color || '#3b82f6'} 50%, ${c.color} 50%)`
                          : c.color,
                        display: 'inline-block',
                      }}
                    />
                    <div>
                      <strong>{c.name}</strong>
                      {r && (
                        <span
                          className="tag"
                          style={{
                            background: 'rgba(250,204,21,0.14)',
                            color: '#facc15',
                            marginLeft: 6,
                          }}
                        >
                          {r.name}
                        </span>
                      )}
                      {c.cup_only_import && (
                        <span
                          className="tag"
                          style={{
                            background: 'rgba(56,189,248,0.16)',
                            color: '#7dd3fc',
                            marginLeft: 6,
                          }}
                          title="Visibile in Agenda/Stanze, nascosta nelle prenotazioni medici"
                        >
                          Solo CUP / Import
                        </span>
                      )}
                      {c.patient_instructions && (
                        <span
                          className="tag"
                          style={{
                            background: 'rgba(161,161,170,0.16)',
                            color: '#e4e4e7',
                            marginLeft: 6,
                          }}
                          title="Promemoria A4 personalizzato attivo"
                        >
                          A4 Personalizzato
                        </span>
                      )}
                      {(ext || (allSharedMap[c.id] || []).length > 0) && (
                        <span className="tag done" style={{ marginLeft: 6 }}>
                          Condivisa
                        </span>
                      )}
                      <div className="up-muted" style={{ fontSize: 12 }}>
                        {fmtClinicScheduleSummary(c)} • {c.start_time.slice(0, 5)}–
                        {c.end_time.slice(0, 5)} • {c.slot_duration} min
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(!ext || isAdmin) && (
                      <button
                        type="button"
                        className="up-btn outline"
                        style={{ padding: '6px 10px', fontSize: 12 }}
                        onClick={() => startEditClinic(c)}
                      >
                        Modifica
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        className="up-btn outline"
                        style={{
                          padding: '6px 10px',
                          fontSize: 12,
                          color: '#fca5a5',
                          borderColor: 'rgba(248,113,113,0.4)',
                        }}
                        onClick={() => deleteClinic(c)}
                      >
                        Elimina
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'interdisciplinary' && canManageStructure && (
        <InterdisciplinaryDmtPanel
          profile={profile}
          departments={departments}
          activeDepartmentId={activeDepartmentId}
          onRefreshClinics={onRefreshClinics}
        />
      )}

      {tab === 'closures' && canManageStructure && (
        <div>
          <div className="up-card">
            <h3 style={{ marginTop: 0 }}>Chiudi ambulatorio</h3>
            <form onSubmit={addClosure} className="up-form">
              <select
                className="up-select"
                value={closureClinicId}
                onChange={(e) => setClosureClinicId(e.target.value)}
              >
                {clinics.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                className="up-input"
                value={closureDate}
                onChange={(e) => setClosureDate(e.target.value)}
                required
              />
              <input
                className="up-input"
                placeholder="Motivo (opzionale)"
                value={closureReason}
                onChange={(e) => setClosureReason(e.target.value)}
              />
              <button type="submit" className="up-btn danger full">
                Chiudi in questa data
              </button>
            </form>
          </div>
          {closures.map((cl) => (
            <div key={cl.id} className="patient-row">
              <div className="patient-header">
                <div>
                  <strong>{cl.clinics?.name}</strong> — {formatDateIT(cl.closure_date)}
                  <div className="up-muted" style={{ fontSize: 12 }}>
                    {cl.reason}
                  </div>
                </div>
                <button
                  type="button"
                  className="up-btn outline"
                  style={{ padding: '5px 10px', fontSize: 12 }}
                  onClick={async () => {
                    await supabase.from('clinic_closures').delete().eq('id', cl.id);
                    loadClosures();
                  }}
                >
                  Rimuovi
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <UsersPanel
          profile={profile}
          departments={departments}
          accessibleDepartments={accessibleDepartments}
          activeDepartmentId={activeDepartmentId}
          activeDeptName={activeDeptName}
        />
      )}

      {tab === 'qr' && (
        <div className="up-card" style={{ textAlign: 'center' }}>
          <h3 style={{ marginTop: 0 }}>Installa Upoint</h3>
          <div
            style={{
              background: '#ffffff',
              padding: 14,
              borderRadius: 16,
              display: 'inline-block',
              margin: '12px 0',
            }}
          >
            <img
              src={qrSrc}
              alt="QR Code Upoint"
              style={{ width: 220, height: 220, display: 'block' }}
            />
          </div>
          <button
            type="button"
            className="up-btn primary full"
            onClick={async () => {
              await navigator.clipboard.writeText(APP_URL);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? '✓ Link copiato!' : 'Copia link app'}
          </button>
        </div>
      )}
    </div>
  );
}
