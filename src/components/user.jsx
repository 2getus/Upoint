import React, { useState, useEffect, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import { supabase } from '../services/supabaseClient';

const ALL_ROLES = ['CEO', 'Medico Master', 'Medico', 'Infermiere Master', 'Infermiere'];
const DOCTOR_ROLES = ['Medico', 'Medico Master'];
const NURSE_ROLES = ['Infermiere', 'Infermiere Master'];

const isAdminRole = (r) => r === 'CEO' || r === 'Admin';
const roleDisplayLabel = (r) => (isAdminRole(r) ? 'Admin' : r);

export default function UsersPanel({
  profile,
  departments = [],
  accessibleDepartments = [],
  activeDepartmentId,
  activeDeptName = 'Reparto',
}) {
  const isAdmin = isAdminRole(profile?.role);
  const isPrimario =
    profile?.role === 'Medico Master' && Boolean(profile?.can_efficiency) && !isAdmin;
  const isMedicoMaster = profile?.role === 'Medico Master';
  const isInfermiereMaster = profile?.role === 'Infermiere Master';
  const isCoordinator =
    profile?.role === 'Infermiere Master' && Boolean(profile?.is_coordinator);

  const creatableRoles = useMemo(() => {
    if (isAdmin) return ['Medico', 'Medico Master', 'Infermiere', 'Infermiere Master', 'CEO'];
    if (isPrimario) return ['Medico', 'Medico Master', 'Infermiere', 'Infermiere Master'];
    if (isCoordinator) return ['Infermiere', 'Infermiere Master'];
    if (isMedicoMaster) return ['Medico', 'Infermiere'];
    if (isInfermiereMaster) return ['Infermiere'];
    return [];
  }, [isAdmin, isPrimario, isCoordinator, isMedicoMaster, isInfermiereMaster]);

  const [users, setUsers] = useState([]);
  const [userExtraDepts, setUserExtraDepts] = useState({});
  const [extraStats, setExtraStats] = useState([]);

  // Gestione DMT ospedalieri
  const [dmtBoards, setDmtBoards] = useState([]);
  const [userDmtMap, setUserDmtMap] = useState({});
  const [newDmtName, setNewDmtName] = useState('');
  const [newDmtUrl, setNewDmtUrl] = useState('');
  const [creatingDmt, setCreatingDmt] = useState(false);
  const [editingDmtId, setEditingDmtId] = useState(null);
  const [editDmtName, setEditDmtName] = useState('');
  const [editDmtUrl, setEditDmtUrl] = useState('');
  const [editDmtActive, setEditDmtActive] = useState(true);
  const [savingDmtId, setSavingDmtId] = useState(null);
  const [deletingDmtId, setDeletingDmtId] = useState(null);
  const [dmtMsg, setDmtMsg] = useState('');
  const [dmtErr, setDmtErr] = useState('');

  // Bozze modifiche profili
  const [userDrafts, setUserDrafts] = useState({});
  const [userExtraDrafts, setUserExtraDrafts] = useState({});
  const [userDmtDrafts, setUserDmtDrafts] = useState({});
  const [savingUserId, setSavingUserId] = useState(null);

  // Conferma eliminazione utente
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState(null);
  const [deletingUserId, setDeletingUserId] = useState(null);

  // Modifica dati anagrafici utente
  const [editingUserId, setEditingUserId] = useState(null);
  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [userEditMsg, setUserEditMsg] = useState('');
  const [userEditErr, setUserEditErr] = useState('');

  // Creazione nuovo utente
  const [newFullName, setNewFullName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState(creatableRoles[0] || 'Infermiere');
  const [newUserDeptId, setNewUserDeptId] = useState(activeDepartmentId || '');
  const [creatingUser, setCreatingUser] = useState(false);
  const [userCreateMsg, setUserCreateMsg] = useState('');
  const [userCreateErr, setUserCreateErr] = useState('');

  useEffect(() => {
    if (creatableRoles.length > 0 && !creatableRoles.includes(newUserRole)) {
      setNewUserRole(creatableRoles[0]);
    }
  }, [creatableRoles, newUserRole]);

  useEffect(() => {
    if (activeDepartmentId) {
      setNewUserDeptId(activeDepartmentId);
    }
  }, [activeDepartmentId]);

  useEffect(() => {
    loadAllData();
  }, [activeDepartmentId]);

  async function loadAllData() {
    const [
      { data: profs },
      { data: acc },
      { data: ext },
      { data: boardsData },
      { data: dmtLinks },
    ] = await Promise.all([
      supabase.from('profiles').select('*').order('full_name'),
      supabase.from('profile_departments').select('profile_id, department_id'),
      isAdmin
        ? supabase.from('appointments').select('created_by').eq('is_extra_slot', true)
        : Promise.resolve({ data: [] }),
      supabase.from('dmt_boards').select('*').order('name', { ascending: true }),
      supabase.from('profile_dmt_boards').select('profile_id, dmt_board_id'),
    ]);

    const allProfs = (profs || []).map((u) => ({
      ...u,
      can_efficiency: u.role === 'Medico Master' ? Boolean(u.can_efficiency) : false,
      is_coordinator: u.role === 'Infermiere Master' ? Boolean(u.is_coordinator) : false,
    }));

    const deptAccessMap = {};
    (acc || []).forEach((r) => {
      deptAccessMap[r.profile_id] = [...(deptAccessMap[r.profile_id] || []), r.department_id];
    });
    setUserExtraDepts(deptAccessMap);

    const dmtAccessMap = {};
    (dmtLinks || []).forEach((r) => {
      dmtAccessMap[r.profile_id] = [...(dmtAccessMap[r.profile_id] || []), r.dmt_board_id];
    });
    setDmtBoards(boardsData || []);
    setUserDmtMap(dmtAccessMap);

    setUserDrafts({});
    setUserExtraDrafts({});
    setUserDmtDrafts({});

    if (isAdmin) {
      setUsers(allProfs);
    } else {
      const allowedDeptIds = new Set(accessibleDepartments.map((d) => d.id));
      if (activeDepartmentId) allowedDeptIds.add(activeDepartmentId);

      const filtered = allProfs.filter((u) => {
        if (isAdminRole(u.role)) return false;
        const uDepts = [u.department_id, ...(deptAccessMap[u.id] || [])].filter(Boolean);
        return uDepts.some((dId) => allowedDeptIds.has(dId));
      });
      setUsers(filtered);
    }

    if (isAdmin) {
      const cnt = {};
      (ext || []).forEach((r) => {
        if (r.created_by) cnt[r.created_by] = (cnt[r.created_by] || 0) + 1;
      });
      setExtraStats(
        Object.entries(cnt)
          .map(([uid, count]) => {
            const u = allProfs.find((p) => p.id === uid);
            return { name: u?.full_name || u?.username || 'Utente', count };
          })
          .sort((a, b) => b.count - a.count)
      );
    }
  }

  async function handleCreateDmtBoard(e) {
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
        active: true,
      })
      .select()
      .single();

    setCreatingDmt(false);
    if (error) {
      setDmtErr(error.message || 'Impossibile creare il nuovo DMT.');
      return;
    }

    setDmtBoards((prev) => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
    setNewDmtName('');
    setNewDmtUrl('');
    setDmtMsg(`DMT "${cleanName}" aggiunto! Ora puoi spuntarlo sotto ai medici.`);
  }

  function startEditDmtBoard(board) {
    setEditingDmtId(board.id);
    setEditDmtName(board.name || '');
    setEditDmtUrl(board.checkin_url || '');
    setEditDmtActive(Boolean(board.active));
    setDmtMsg('');
    setDmtErr('');
  }

  async function handleSaveDmtEdit(e, board) {
    e.preventDefault();
    if (!isAdmin) return;
    setDmtMsg('');
    setDmtErr('');

    const cleanName = editDmtName.trim();
    const cleanUrl = editDmtUrl.trim();
    if (!cleanName || !cleanUrl) return;

    setSavingDmtId(board.id);
    const { data, error } = await supabase
      .from('dmt_boards')
      .update({
        name: cleanName,
        checkin_url: cleanUrl,
        active: editDmtActive,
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
      prev
        .map((item) => (item.id === board.id ? data : item))
        .sort((a, b) => a.name.localeCompare(b.name))
    );
    setEditingDmtId(null);
    setDmtMsg(`DMT "${cleanName}" aggiornato correttamente.`);
  }

  async function handleDeleteDmtBoard(board) {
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

      setDmtBoards((prev) => prev.filter((item) => item.id !== board.id));
      setUserDmtMap((prev) => {
        const next = {};
        Object.entries(prev).forEach(([uid, ids]) => {
          next[uid] = ids.filter((id) => id !== board.id);
        });
        return next;
      });
      if (editingDmtId === board.id) setEditingDmtId(null);
      setDmtMsg(`DMT "${board.name}" eliminato definitivamente.`);
    } finally {
      setDeletingDmtId(null);
    }
  }

  function startEditUserDetails(u) {
    setEditingUserId(u.id);
    setEditFullName(u.full_name || '');
    setEditUsername(u.username || '');
    setEditEmail(u.email || '');
    setUserEditMsg('');
    setUserEditErr('');
  }

  async function saveUserDetails(e, targetUser) {
    e.preventDefault();
    setUserEditMsg('');
    setUserEditErr('');

    const payload = {
      full_name: editFullName.trim(),
      username: editUsername.trim(),
      email: editEmail.trim() || null,
    };

    const { error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', targetUser.id);

    if (error) {
      setUserEditErr(error.message || 'Errore durante il salvataggio dei dati utente.');
      return;
    }

    setUsers((prev) =>
      prev.map((item) => (item.id === targetUser.id ? { ...item, ...payload } : item))
    );
    setEditingUserId(null);
    setUserEditMsg(`Dati di "${payload.full_name || payload.username}" salvati e confermati.`);
  }

  async function handleDeleteUserConfirmed(targetUser) {
    if (!isAdmin || !targetUser?.id || targetUser.id === profile?.id) return;
    setDeletingUserId(targetUser.id);
    setUserEditMsg('');
    setUserEditErr('');

    try {
      const { error: rpcError } = await supabase.rpc('admin_delete_user', {
        target_user_id: targetUser.id,
      });

      if (rpcError) {
        setUserEditErr(rpcError.message || 'Impossibile eliminare l’utente.');
        return;
      }

      setUsers((prev) => prev.filter((item) => item.id !== targetUser.id));
      discardUserDraft(targetUser.id);
      setConfirmDeleteUserId(null);
      setUserEditMsg(
        `Utente "${targetUser.full_name || targetUser.username}" eliminato definitivamente.`
      );
    } finally {
      setDeletingUserId(null);
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setUserCreateMsg('');
    setUserCreateErr('');

    if (!creatableRoles.includes(newUserRole)) {
      setUserCreateErr('Non hai i permessi per assegnare questo ruolo.');
      return;
    }

    const cleanFullName = newFullName.trim();
    const cleanUsername = newUsername.trim().toLowerCase().replace(/\s+/g, '.');
    const cleanEmail =
      newEmail.trim().toLowerCase() || `${cleanUsername}@upoint.local`;
    const targetDept = isAdmin
      ? newUserDeptId || activeDepartmentId || null
      : activeDepartmentId || profile.department_id || null;

    if (newUserPassword.length < 6) {
      setUserCreateErr('La password iniziale deve avere almeno 6 caratteri.');
      return;
    }

    setCreatingUser(true);

    try {
      const supabaseUrl = supabase.supabaseUrl || import.meta.env?.VITE_SUPABASE_URL;
      const supabaseKey = supabase.supabaseKey || import.meta.env?.VITE_SUPABASE_ANON_KEY;

      const tempAuthClient = createClient(supabaseUrl, supabaseKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });

      const { data: signUpData, error: signUpErr } = await tempAuthClient.auth.signUp({
        email: cleanEmail,
        password: newUserPassword,
        options: {
          data: {
            full_name: cleanFullName,
            username: cleanUsername,
            role: newUserRole,
            department_id: targetDept,
          },
        },
      });

      if (signUpErr) {
        setCreatingUser(false);
        setUserCreateErr(signUpErr.message || 'Errore nella creazione account.');
        return;
      }

      const createdUserId = signUpData?.user?.id;
      if (createdUserId) {
        const profilePayload = {
          id: createdUserId,
          full_name: cleanFullName,
          username: cleanUsername,
          email: cleanEmail,
          role: newUserRole,
          department_id: targetDept,
          active: true,
          can_efficiency: false,
          is_coordinator: false,
        };

        const { error: upsertErr } = await supabase
          .from('profiles')
          .upsert(profilePayload, { onConflict: 'id' });

        if (upsertErr) {
          await supabase
            .from('profiles')
            .update({
              full_name: cleanFullName,
              username: cleanUsername,
              email: cleanEmail,
              role: newUserRole,
              department_id: targetDept,
              active: true,
            })
            .eq('id', createdUserId);
        }
      }

      setNewFullName('');
      setNewUsername('');
      setNewEmail('');
      setNewUserPassword('');
      setNewUserRole(creatableRoles[0] || 'Infermiere');
      setUserCreateMsg(
        `Profilo "${cleanFullName}" (${roleDisplayLabel(newUserRole)}) creato e attivato. Può accedere con email "${cleanEmail}" (o username "${cleanUsername}") e la password impostata.`
      );
      await loadAllData();
    } catch (err) {
      setUserCreateErr(err?.message || 'Errore imprevisto durante la creazione.');
    } finally {
      setCreatingUser(false);
    }
  }

  function getEditableRolesForTarget(targetUser) {
    if (isAdmin) return ALL_ROLES;
    if (isAdminRole(targetUser.role) || targetUser.can_efficiency) return null;

    if (isPrimario) {
      if (DOCTOR_ROLES.includes(targetUser.role)) return DOCTOR_ROLES;
      if (NURSE_ROLES.includes(targetUser.role)) return NURSE_ROLES;
      return null;
    }

    if (isCoordinator) {
      if (NURSE_ROLES.includes(targetUser.role)) return NURSE_ROLES;
      return null;
    }

    return null;
  }

  function findOtherPrimarioInDept(deptId, excludeUserId) {
    if (!deptId) return null;
    return (
      users.find((candidate) => {
        if (candidate.id === excludeUserId) return false;
        const eff = { ...candidate, ...(userDrafts[candidate.id] || {}) };
        return (
          eff.department_id === deptId &&
          eff.role === 'Medico Master' &&
          Boolean(eff.can_efficiency)
        );
      }) || null
    );
  }

  function stageUserUpdate(targetUser, updates) {
    setUserEditMsg('');
    setUserEditErr('');
    const currentMerged = { ...targetUser, ...(userDrafts[targetUser.id] || {}) };
    const cleanUpdates = { ...updates };

    if ('can_efficiency' in cleanUpdates && !isAdmin) {
      delete cleanUpdates.can_efficiency;
    }

    const effectiveNextRole = cleanUpdates.role || currentMerged.role;
    if (effectiveNextRole !== 'Medico Master') {
      cleanUpdates.can_efficiency = false;
    }

    if (effectiveNextRole !== 'Infermiere Master') {
      cleanUpdates.is_coordinator = false;
    } else if ('is_coordinator' in cleanUpdates && !isAdmin && !isPrimario) {
      delete cleanUpdates.is_coordinator;
    }

    if (Object.keys(cleanUpdates).length === 0) return;

    const targetDeptId =
      'department_id' in cleanUpdates ? cleanUpdates.department_id : currentMerged.department_id;
    const willBePrimario =
      'can_efficiency' in cleanUpdates
        ? Boolean(cleanUpdates.can_efficiency)
        : Boolean(currentMerged.can_efficiency);

    setUserDrafts((prev) => {
      const next = {
        ...prev,
        [targetUser.id]: {
          ...(prev[targetUser.id] || {}),
          ...cleanUpdates,
        },
      };

      if (willBePrimario && targetDeptId) {
        users.forEach((other) => {
          if (other.id === targetUser.id) return;
          const otherEff = { ...other, ...(next[other.id] || {}) };
          if (otherEff.department_id === targetDeptId && otherEff.can_efficiency) {
            next[other.id] = {
              ...(next[other.id] || {}),
              can_efficiency: false,
            };
          }
        });
      }

      return next;
    });
  }

  function stageUserExtraDept(uid, deptId) {
    setUserEditMsg('');
    setUserEditErr('');
    const baseList = userExtraDrafts[uid] ?? (userExtraDepts[uid] || []);
    const has = baseList.includes(deptId);
    const nextList = has ? baseList.filter((id) => id !== deptId) : [...baseList, deptId];

    setUserExtraDrafts((prev) => ({
      ...prev,
      [uid]: nextList,
    }));
  }

  function stageUserDmt(uid, boardId) {
    setUserEditMsg('');
    setUserEditErr('');
    const baseList = userDmtDrafts[uid] ?? (userDmtMap[uid] || []);
    const has = baseList.includes(boardId);
    const nextList = has ? baseList.filter((id) => id !== boardId) : [...baseList, boardId];

    setUserDmtDrafts((prev) => ({
      ...prev,
      [uid]: nextList,
    }));
  }

  function discardUserDraft(uid) {
    setUserDrafts((prev) => {
      const copy = { ...prev };
      delete copy[uid];
      return copy;
    });
    setUserExtraDrafts((prev) => {
      const copy = { ...prev };
      delete copy[uid];
      return copy;
    });
    setUserDmtDrafts((prev) => {
      const copy = { ...prev };
      delete copy[uid];
      return copy;
    });
  }

  async function confirmUserProfileSave(targetUser) {
    const uid = targetUser.id;
    const draftFields = userDrafts[uid];
    const draftExtras = userExtraDrafts[uid];
    const draftDmts = userDmtDrafts[uid];

    if (!draftFields && !draftExtras && !draftDmts) return;

    setSavingUserId(uid);
    setUserEditMsg('');
    setUserEditErr('');

    try {
      const merged = { ...targetUser, ...(draftFields || {}) };
      const sanitizedFields = draftFields ? { ...draftFields } : null;

      if (sanitizedFields) {
        if (merged.role !== 'Medico Master') sanitizedFields.can_efficiency = false;
        if (merged.role !== 'Infermiere Master') sanitizedFields.is_coordinator = false;

        if (sanitizedFields.can_efficiency === true && merged.department_id) {
          const prevPrimario = users.find(
            (other) =>
              other.id !== uid &&
              other.department_id === merged.department_id &&
              other.can_efficiency
          );
          if (prevPrimario) {
            await supabase
              .from('profiles')
              .update({ can_efficiency: false })
              .eq('id', prevPrimario.id);
          }
        }

        const { error } = await supabase
          .from('profiles')
          .update(sanitizedFields)
          .eq('id', uid);

        if (error) {
          setUserEditErr(error.message || 'Errore durante la conferma del profilo.');
          setSavingUserId(null);
          return;
        }

        setUsers((prev) =>
          prev.map((u) => {
            if (u.id === uid) return { ...u, ...sanitizedFields };
            if (
              sanitizedFields.can_efficiency === true &&
              merged.department_id &&
              u.department_id === merged.department_id
            ) {
              return { ...u, can_efficiency: false };
            }
            return u;
          })
        );
      }

      if (draftExtras) {
        await supabase.from('profile_departments').delete().eq('profile_id', uid);

        if (draftExtras.length > 0) {
          const { error: extraErr } = await supabase
            .from('profile_departments')
            .insert(draftExtras.map((dId) => ({ profile_id: uid, department_id: dId })));

          if (extraErr) {
            setUserEditErr(extraErr.message || 'Errore nel salvataggio dei reparti aggiuntivi.');
            setSavingUserId(null);
            return;
          }
        }

        setUserExtraDepts((prev) => ({
          ...prev,
          [uid]: draftExtras,
        }));
      }

      if (draftDmts) {
        await supabase.from('profile_dmt_boards').delete().eq('profile_id', uid);

        if (draftDmts.length > 0) {
          const { error: dmtSaveErr } = await supabase
            .from('profile_dmt_boards')
            .insert(draftDmts.map((bId) => ({ profile_id: uid, dmt_board_id: bId })));

          if (dmtSaveErr) {
            setUserEditErr(dmtSaveErr.message || 'Errore nel salvataggio degli accessi DMT.');
            setSavingUserId(null);
            return;
          }
        }

        setUserDmtMap((prev) => ({
          ...prev,
          [uid]: draftDmts,
        }));
      }

      discardUserDraft(uid);
      setUserEditMsg(
        `Modifiche profilo di "${targetUser.full_name || targetUser.username}" confermate e salvate.`
      );
    } finally {
      setSavingUserId(null);
    }
  }

  const flaggableDepts = isAdmin ? departments : accessibleDepartments;
  const activeDmtBoards = dmtBoards.filter((b) => b.active);

  return (
    <div>
      {isAdmin && (
        <div className="up-card">
          <h3 style={{ marginTop: 0 }}>Extra Slot</h3>
          {extraStats.length === 0 ? (
            <p className="up-muted">Nessun extra slot registrato.</p>
          ) : (
            extraStats.map((s) => (
              <div
                key={s.name}
                className="patient-header"
                style={{ padding: '6px 0', borderBottom: '1px solid #27272a' }}
              >
                <span>{s.name}</span>
                <span className="tag extra">{s.count} extra</span>
              </div>
            ))
          )}
        </div>
      )}

      {isAdmin && (
        <div className="up-card" style={{ borderColor: 'rgba(250, 204, 21, 0.35)' }}>
          <h3 style={{ marginTop: 0 }}>DMT Ospedalieri ({dmtBoards.length})</h3>
          <p className="up-muted" style={{ fontSize: 12, marginTop: -4 }}>
            Aggiungi, modifica o rimuovi i Board Multidisciplinari: quelli attivi appaiono come spunte sotto ai medici.
          </p>
          <form onSubmit={handleCreateDmtBoard} className="up-form">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label className="up-label">
                Nome DMT
                <input
                  className="up-input"
                  placeholder="es. DMT Senologico"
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
                  placeholder="https://.../checkin.html"
                  value={newDmtUrl}
                  onChange={(e) => setNewDmtUrl(e.target.value)}
                  required
                />
              </label>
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
                const isEditingDmt = editingDmtId === board.id;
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
                        <div
                          className="up-muted"
                          style={{
                            fontSize: 12,
                            wordBreak: 'break-all',
                            marginTop: 2,
                          }}
                        >
                          {board.checkin_url}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                        <button
                          type="button"
                          className="up-btn outline"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          onClick={() =>
                            isEditingDmt ? setEditingDmtId(null) : startEditDmtBoard(board)
                          }
                        >
                          {isEditingDmt ? 'Chiudi' : 'Modifica'}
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
                          onClick={() => handleDeleteDmtBoard(board)}
                        >
                          {deletingDmtId === board.id ? '...' : 'Elimina'}
                        </button>
                      </div>
                    </div>

                    {isEditingDmt && (
                      <form
                        onSubmit={(e) => handleSaveDmtEdit(e, board)}
                        className="up-form"
                        style={{
                          paddingTop: 8,
                          borderTop: '1px solid #27272a',
                        }}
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
                        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                          <input
                            type="checkbox"
                            checked={editDmtActive}
                            onChange={(e) => setEditDmtActive(e.target.checked)}
                          />
                          DMT attivo (visibile ai medici abilitati)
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

      {creatableRoles.length > 0 && (
        <div className="up-card" style={{ borderColor: 'rgba(250, 204, 21, 0.35)' }}>
          <h3 style={{ marginTop: 0 }}>Inserisci Nuovo Operatore — {activeDeptName}</h3>
          <form onSubmit={handleCreateUser} className="up-form">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label className="up-label">
                Nome e Cognome *
                <input
                  className="up-input"
                  placeholder="es. Dott. Mario Rossi"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  required
                />
              </label>
              <label className="up-label">
                Username *
                <input
                  className="up-input"
                  placeholder="es. mario.rossi"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  required
                />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label className="up-label">
                Email *
                <input
                  type="email"
                  className="up-input"
                  placeholder="es. mario.rossi@ospedale.it"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  required
                />
              </label>
              <label className="up-label">
                Password iniziale *
                <input
                  type="password"
                  className="up-input"
                  placeholder="Minimo 6 caratteri"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  required
                />
              </label>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isAdmin ? '1fr 1fr' : '1fr',
                gap: 10,
              }}
            >
              <label className="up-label">
                Ruolo iniziale
                <select
                  className="up-select"
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value)}
                >
                  {creatableRoles.map((r) => (
                    <option key={r} value={r}>
                      {roleDisplayLabel(r)}
                    </option>
                  ))}
                </select>
              </label>

              {isAdmin && (
                <label className="up-label">
                  Reparto assegnato
                  <select
                    className="up-select"
                    value={newUserDeptId}
                    onChange={(e) => setNewUserDeptId(e.target.value)}
                  >
                    <option value="">— Seleziona reparto —</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {userCreateErr && <div className="up-alert error">{userCreateErr}</div>}
            {userCreateMsg && <div className="up-alert success">{userCreateMsg}</div>}

            <button type="submit" className="up-btn primary full" disabled={creatingUser}>
              {creatingUser ? 'Salvataggio profilo in corso...' : '✓ Salva e Conferma Nuovo Profilo'}
            </button>
          </form>
        </div>
      )}

      <div className="up-card">
        <h3 style={{ marginTop: 0 }}>
          {isAdmin
            ? `Utenti, Ruoli & Flag (${users.length})`
            : isPrimario
            ? `Personale & Promozioni Master / Coordinatore (${users.length})`
            : isCoordinator
            ? `Personale & Autenticazione Infermieri Master (${users.length})`
            : `Personale del Reparto (${users.length})`}
        </h3>

        {userEditErr && (
          <div className="up-alert error" style={{ marginBottom: 10 }}>
            {userEditErr}
          </div>
        )}
        {userEditMsg && (
          <div className="up-alert success" style={{ marginBottom: 10 }}>
            {userEditMsg}
          </div>
        )}

        {users.map((u) => {
          const draft = userDrafts[u.id] || {};
          const effectiveUser = { ...u, ...draft };
          const extraList = userExtraDrafts[u.id] ?? (userExtraDepts[u.id] || []);
          const dmtList = userDmtDrafts[u.id] ?? (userDmtMap[u.id] || []);
          const hasUnsavedChanges =
            Boolean(userDrafts[u.id] && Object.keys(userDrafts[u.id]).length > 0) ||
            Boolean(userExtraDrafts[u.id]) ||
            Boolean(userDmtDrafts[u.id]);

          const otherFlag = flaggableDepts.filter((d) => d.id !== effectiveUser.department_id);
          const isMedicoMasterTarget = effectiveUser.role === 'Medico Master';
          const isInfermiereMasterTarget = effectiveUser.role === 'Infermiere Master';
          const isDoctorTarget = ['CEO', 'Admin', 'Medico Master', 'Medico'].includes(
            effectiveUser.role
          );
          const isTargetPrimario =
            isMedicoMasterTarget && Boolean(effectiveUser.can_efficiency);
          const isTargetCoordinator =
            isInfermiereMasterTarget && Boolean(effectiveUser.is_coordinator);

          const otherPrimarioInDept = isMedicoMasterTarget
            ? findOtherPrimarioInDept(effectiveUser.department_id, u.id)
            : null;

          const editableRoles = getEditableRolesForTarget(effectiveUser);
          const canTogglePrimario = isAdmin && isMedicoMasterTarget;
          const canToggleCoordinator = (isAdmin || isPrimario) && isInfermiereMasterTarget;
          const canToggleDmt = (isAdmin || isPrimario) && isDoctorTarget && activeDmtBoards.length > 0;
          const canEditProfileData = isAdmin || isPrimario || u.id === profile.id;
          const isEditingThis = editingUserId === u.id;
          const isConfirmingDelete = confirmDeleteUserId === u.id;

          return (
            <div
              key={u.id}
              style={{
                padding: '12px',
                marginBottom: 8,
                borderRadius: 12,
                background: isConfirmingDelete
                  ? 'rgba(239, 68, 68, 0.08)'
                  : hasUnsavedChanges
                  ? 'rgba(250, 204, 21, 0.05)'
                  : 'transparent',
                border: isConfirmingDelete
                  ? '1px solid rgba(248, 113, 113, 0.55)'
                  : hasUnsavedChanges
                  ? '1px solid rgba(250, 204, 21, 0.45)'
                  : '1px solid #27272a',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div className="patient-header">
                <div>
                  <strong>{effectiveUser.full_name || effectiveUser.username}</strong>
                  {isTargetPrimario && (
                    <span
                      className="tag"
                      style={{
                        marginLeft: 8,
                        background: 'rgba(250, 204, 21, 0.16)',
                        color: '#facc15',
                        border: '1px solid rgba(250, 204, 21, 0.4)',
                      }}
                    >
                      Primario
                    </span>
                  )}
                  {isTargetCoordinator && (
                    <span
                      className="tag"
                      style={{
                        marginLeft: 8,
                        background: 'rgba(56, 189, 248, 0.16)',
                        color: '#7dd3fc',
                        border: '1px solid rgba(56, 189, 248, 0.4)',
                      }}
                    >
                      Coordinatore
                    </span>
                  )}
                  {hasUnsavedChanges && (
                    <span
                      className="tag"
                      style={{
                        marginLeft: 8,
                        background: 'rgba(249, 115, 22, 0.2)',
                        color: '#fdba74',
                        border: '1px solid rgba(249, 115, 22, 0.45)',
                      }}
                    >
                      Da confermare
                    </span>
                  )}
                  <div className="up-muted" style={{ fontSize: 12 }}>
                    {effectiveUser.username} • {roleDisplayLabel(effectiveUser.role)}
                    {effectiveUser.email ? ` • ${effectiveUser.email}` : ''}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {canEditProfileData && (
                    <button
                      type="button"
                      className="up-btn outline"
                      style={{ padding: '5px 10px', fontSize: 12 }}
                      onClick={() =>
                        isEditingThis ? setEditingUserId(null) : startEditUserDetails(effectiveUser)
                      }
                    >
                      {isEditingThis ? 'Chiudi' : 'Modifica dati'}
                    </button>
                  )}
                  {isAdmin && u.id !== profile.id && (
                    <button
                      type="button"
                      className="up-btn outline"
                      style={{
                        padding: '5px 10px',
                        fontSize: 12,
                        color: '#fca5a5',
                        borderColor: 'rgba(248, 113, 113, 0.45)',
                      }}
                      onClick={() =>
                        setConfirmDeleteUserId(isConfirmingDelete ? null : u.id)
                      }
                    >
                      Elimina
                    </button>
                  )}
                  {isAdmin && (
                    <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input
                        type="checkbox"
                        checked={!!effectiveUser.active}
                        onChange={(e) => stageUserUpdate(u, { active: e.target.checked })}
                      />
                      Attivo
                    </label>
                  )}
                </div>
              </div>

              {isConfirmingDelete && isAdmin && (
                <div
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    background: 'rgba(127, 29, 29, 0.35)',
                    border: '1px solid rgba(248, 113, 113, 0.6)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 13, color: '#fecaca' }}>
                    <strong>Confermi l’eliminazione definitiva</strong> dell’utente{' '}
                    <strong>{u.full_name || u.username}</strong> ({u.email || u.username})?
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="up-btn danger"
                      style={{ padding: '6px 12px', fontSize: 12 }}
                      disabled={deletingUserId === u.id}
                      onClick={() => handleDeleteUserConfirmed(u)}
                    >
                      {deletingUserId === u.id
                        ? 'Eliminazione in corso...'
                        : '✓ Sì, elimina definitivamente utente'}
                    </button>
                    <button
                      type="button"
                      className="up-btn outline"
                      style={{ padding: '6px 12px', fontSize: 12 }}
                      disabled={deletingUserId === u.id}
                      onClick={() => setConfirmDeleteUserId(null)}
                    >
                      Annulla
                    </button>
                  </div>
                </div>
              )}

              {isEditingThis && (
                <form
                  onSubmit={(e) => saveUserDetails(e, u)}
                  className="up-form"
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    background: '#18181d',
                    border: '1px solid #27272a',
                  }}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <label className="up-label">
                      Nome e Cognome
                      <input
                        className="up-input"
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                        required
                      />
                    </label>
                    <label className="up-label">
                      Username
                      <input
                        className="up-input"
                        value={editUsername}
                        onChange={(e) => setEditUsername(e.target.value)}
                        required
                      />
                    </label>
                  </div>
                  <label className="up-label">
                    Email
                    <input
                      type="email"
                      className="up-input"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                    />
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="submit"
                      className="up-btn primary"
                      style={{ padding: '6px 12px', fontSize: 12 }}
                    >
                      ✓ Salva e Conferma dati
                    </button>
                    <button
                      type="button"
                      className="up-btn outline"
                      style={{ padding: '6px 12px', fontSize: 12 }}
                      onClick={() => setEditingUserId(null)}
                    >
                      Annulla
                    </button>
                  </div>
                </form>
              )}

              {canTogglePrimario && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 13,
                      fontWeight: 600,
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: isTargetPrimario ? 'rgba(250, 204, 21, 0.1)' : '#18181d',
                      border: isTargetPrimario
                        ? '1px solid rgba(250, 204, 21, 0.4)'
                        : '1px solid #27272a',
                      color: isTargetPrimario ? '#fde047' : '#d4d4d8',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isTargetPrimario}
                      onChange={(e) => stageUserUpdate(u, { can_efficiency: e.target.checked })}
                    />
                    Flag Primario (solo Medico Master, 1 per reparto): abilita Efficientamento &amp; Promozioni
                  </label>
                  {!isTargetPrimario && otherPrimarioInDept && (
                    <span className="up-muted" style={{ fontSize: 11, paddingLeft: 4 }}>
                      Primario attuale di questo reparto:{' '}
                      <strong>{otherPrimarioInDept.full_name || otherPrimarioInDept.username}</strong>{' '}
                      (se selezioni qui, il flag verrà trasferito automaticamente).
                    </span>
                  )}
                </div>
              )}

              {canToggleCoordinator && (
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: isTargetCoordinator ? 'rgba(56, 189, 248, 0.1)' : '#18181d',
                    border: isTargetCoordinator
                      ? '1px solid rgba(56, 189, 248, 0.4)'
                      : '1px solid #27272a',
                    color: isTargetCoordinator ? '#7dd3fc' : '#d4d4d8',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isTargetCoordinator}
                    onChange={(e) => stageUserUpdate(u, { is_coordinator: e.target.checked })}
                  />
                  Flag Coordinatore (solo Infermiere Master): abilita inserimento infermieri e autenticazione Infermieri Master
                </label>
              )}

              {canToggleDmt && (
                <div
                  style={{
                    background: '#18181d',
                    padding: 8,
                    borderRadius: 10,
                    border: '1px solid rgba(250, 204, 21, 0.3)',
                  }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#fde047',
                      display: 'block',
                      marginBottom: 6,
                    }}
                  >
                    Accesso DMT (Board Multidisciplinari):
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    {activeDmtBoards.map((board) => (
                      <label
                        key={board.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 12.5,
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={dmtList.includes(board.id)}
                          onChange={() => stageUserDmt(u.id, board.id)}
                        />
                        {board.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {isAdmin ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <select
                    className="up-select"
                    value={effectiveUser.department_id || ''}
                    onChange={(e) =>
                      stageUserUpdate(u, { department_id: e.target.value || null })
                    }
                  >
                    <option value="">— Reparto —</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className="up-select"
                    value={effectiveUser.role || 'Medico'}
                    onChange={(e) => stageUserUpdate(u, { role: e.target.value })}
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {roleDisplayLabel(r)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : editableRoles ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="up-muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                    Qualifica / Promozione:
                  </span>
                  <select
                    className="up-select"
                    style={{ flex: 1 }}
                    value={effectiveUser.role}
                    onChange={(e) => stageUserUpdate(u, { role: e.target.value })}
                  >
                    {editableRoles.map((r) => (
                      <option key={r} value={r}>
                        {roleDisplayLabel(r)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {(isAdmin || isPrimario) && otherFlag.length > 0 && !isAdminRole(effectiveUser.role) && (
                <div
                  style={{
                    background: '#18181d',
                    padding: 8,
                    borderRadius: 10,
                    border: '1px solid #27272a',
                  }}
                >
                  <span
                    className="up-muted"
                    style={{ fontSize: 11, display: 'block', marginBottom: 4 }}
                  >
                    Accesso aggiuntivo ad altri reparti:
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    {otherFlag.map((d) => (
                      <label
                        key={d.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 12,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={extraList.includes(d.id)}
                          onChange={() => stageUserExtraDept(u.id, d.id)}
                        />
                        {d.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {hasUnsavedChanges && (
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button
                    type="button"
                    className="up-btn primary"
                    style={{ flex: 1, padding: '8px 12px', fontSize: 13 }}
                    disabled={savingUserId === u.id}
                    onClick={() => confirmUserProfileSave(u)}
                  >
                    {savingUserId === u.id
                      ? 'Conferma in corso...'
                      : '✓ Salva / Conferma modifiche profilo'}
                  </button>
                  <button
                    type="button"
                    className="up-btn outline"
                    style={{ padding: '8px 12px', fontSize: 13 }}
                    disabled={savingUserId === u.id}
                    onClick={() => discardUserDraft(u.id)}
                  >
                    Annulla
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
