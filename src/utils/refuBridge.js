// src/utils/refuBridge.js
// Bridge bidirezionale Upoint <-> RefU con controllo permessi CEO (gbadano)

const DEFAULT_REFU_URL =
  import.meta.env.VITE_REFU_URL || 'https://refu-gamma.vercel.app';

export function isCeoGbadano(profile) {
  if (!profile) return false;
  const username = String(profile.username || '').trim().toLowerCase();
  const email = String(profile.email || '').trim().toLowerCase();
  return (
    username === 'gbadano' ||
    email.startsWith('gbadano@') ||
    profile.role === 'CEO'
  );
}

export function canUserAccessRefu(profile) {
  if (!profile) return false;
  if (isCeoGbadano(profile)) return true;
  return Boolean(profile.can_use_refu);
}

export function buildRefuUrl({
  appointment,
  clinicName = '',
  roomName = '',
  returnUrl = '',
} = {}) {
  const base = DEFAULT_REFU_URL.replace(/\/+$/, '');
  const params = new URLSearchParams();

  if (appointment?.id) params.set('appointment_id', String(appointment.id));

  const last = String(appointment?.patient_last_name || '').trim();
  const first = String(appointment?.patient_first_name || '').trim();
  const fullName = [last, first].filter(Boolean).join(' ');
  if (fullName) params.set('patient', fullName);

  if (appointment?.patient_dob) params.set('dob', String(appointment.patient_dob));
  if (clinicName || appointment?.clinics?.name) {
    params.set('clinic', clinicName || appointment.clinics.name);
  }
  if (roomName) params.set('room', roomName);
  if (appointment?.notes) params.set('anamnesis', String(appointment.notes));

  const back =
    returnUrl ||
    (typeof window !== 'undefined' ? window.location.href : '');
  if (back) params.set('return_url', back);

  return `${base}/?${params.toString()}`;
}

export function openInRefu({ appointment, clinicName = '', roomName = '' }) {
  if (typeof window === 'undefined') return;
  const url = buildRefuUrl({ appointment, clinicName, roomName });
  window.open(url, '_blank', 'noopener,noreferrer');
}
