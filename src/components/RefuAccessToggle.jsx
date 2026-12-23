import React, { useState } from 'react';
import { supabase } from '../services/supabaseClient';
import { isCeoGbadano } from '../utils/refuBridge';

/**
 * Checkbox di abilitazione a RefU per un singolo utente.
 * Visibile e modificabile SOLO dal CEO (gbadano).
 *
 * Props:
 * - currentUserProfile: il profilo dell'utente loggato in Upoint
 * - targetUser: l'utente della riga in tabella Admin
 * - tableName: nome della tabella utenti su Supabase (default: 'profiles' — cambialo se si chiama es. 'users')
 * - onChanged: callback opzionale (newValue) => void
 */
export default function RefuAccessToggle({
  currentUserProfile,
  targetUser,
  tableName = 'profiles',
  onChanged,
}) {
  const [checked, setChecked] = useState(Boolean(targetUser?.can_use_refu));
  const [saving, setSaving] = useState(false);

  // Invisibile per chiunque non sia gbadano / CEO
  if (!isCeoGbadano(currentUserProfile)) return null;

  const isTargetGbadano =
    String(targetUser?.username || '').trim().toLowerCase() === 'gbadano' ||
    String(targetUser?.email || '').trim().toLowerCase().startsWith('gbadano@');

  async function handleToggle(e) {
    if (isTargetGbadano) return;
    const nextVal = e.target.checked;
    setSaving(true);
    setChecked(nextVal);

    const { error } = await supabase
      .from(tableName)
      .update({ can_use_refu: nextVal })
      .eq('id', targetUser.id);

    setSaving(false);

    if (error) {
      // Ripristina lo stato precedente in caso di errore
      setChecked(!nextVal);
      window.alert('Errore nel salvataggio del permesso RefU.');
      return;
    }

    if (onChanged) onChanged(nextVal);
  }

  return (
    <label
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 12.5,
        fontWeight: 700,
        color: checked ? '#dc2626' : '#52525b',
        cursor: isTargetGbadano || saving ? 'not-allowed' : 'pointer',
        userSelect: 'none',
      }}
      title={
        isTargetGbadano
          ? 'RefU è sempre attivo per il CEO (gbadano)'
          : 'Abilita o disabilita l\'accesso a RefU per questo utente'
      }
    >
      <input
        type="checkbox"
        checked={isTargetGbadano ? true : checked}
        disabled={isTargetGbadano || saving}
        onChange={handleToggle}
      />
      <span>{saving ? '...' : 'RefU'}</span>
    </label>
  );
}
