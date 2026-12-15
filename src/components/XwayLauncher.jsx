import React from 'react';
import { supabase } from '../services/supabaseClient';

const XWAY_BASE_URL = '[https://xway-radiology.vercel.app](https://xway-radiology.vercel.app)';

// Mappa automaticamente la prestazione in agenda su metodica e distretto (zero dati anagrafici!)
function inferModalityAndDistrict(examDescription) {
  const txt = String(examDescription || '').toLowerCase();

  let mod = 'RMN';
  if (/\b(tc|tac|uro-tc|colon-tc)\b/.test(txt)) mod = 'TC';
  else if (/\b(etg|eco|ecografia)\b/.test(txt)) mod = 'ETG';
  else if (/\b(rx|radiografia|torace)\b/.test(txt)) mod = 'RX';

  let distretto = '';
  if (txt.includes('prostat')) {
    mod = 'RMN';
    distretto = 'prostata';
  } else if (txt.includes('fegat') || txt.includes('epatic')) {
    distretto = mod === 'TC' ? 'fegato' : 'fegato_rm';
  } else if (txt.includes('rene') || txt.includes('renal') || txt.includes('uro-tc')) {
    distretto = mod === 'TC' ? 'rene' : 'rene_rm';
  } else if (txt.includes('mammell') || txt.includes('seno')) {
    distretto = mod === 'ETG' ? 'mammella_us' : 'mammella_rm';
  } else if (txt.includes('tiroid')) {
    mod = 'ETG';
    distretto = 'tiroide';
  } else if (txt.includes('ovai') || txt.includes('anness') || txt.includes('pelvi')) {
    distretto = mod === 'ETG' ? 'ovaio_us' : 'ovaio_rm';
  } else if (txt.includes('polmon') || txt.includes('torac')) {
    distretto = mod === 'RX' ? 'torace_rx' : 'polmone';
  } else if (txt.includes('colon')) {
    mod = 'TC';
    distretto = 'colon';
  }

  return { mod, distretto };
}

export function canAccessXway(profile) {
  if (!profile) return false;
  if (profile.can_xway === true) return true;
  const dept = String(profile.department_id || profile.reparto || '').toLowerCase();
  return dept.includes('radio');
}

export async function launchXwaySession({ examDescription = '', mod = '', distretto = '' } = {}) {
  let token = '';
  try {
    const { data } = await supabase.auth.getSession();
    token = data?.session?.access_token || '';
  } catch {
    token = '';
  }

  const inferred = inferModalityAndDistrict(examDescription);
  const finalMod = mod || inferred.mod;
  const finalDist = distretto || inferred.distretto;

  const url = new URL(XWAY_BASE_URL);
  if (finalMod) url.searchParams.set('mod', finalMod);
  if (finalDist) url.searchParams.set('distretto', finalDist);
  if (typeof window !== 'undefined' && window.location?.origin) {
    url.searchParams.set('u_back', window.location.origin);
  }
  if (token) {
    url.hash = `u_token=${encodeURIComponent(token)}`;
  }

  window.location.href = url.toString();
}

export default function XwayLauncher({
  profile,
  examDescription = '',
  mod = '',
  distretto = '',
  compact = false,
}) {
  if (!canAccessXway(profile)) return null;

  return (
    <button
      type="button"
      onClick={() => launchXwaySession({ examDescription, mod, distretto })}
      title="Apri XWAY — Refertazione Radiologica Veloce"
      aria-label="Apri XWAY"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: compact ? 6 : 9,
        height: compact ? 32 : 42,
        padding: compact ? '0 10px' : '0 14px',
        borderRadius: compact ? 8 : 12,
        background: 'linear-gradient(180deg, #1d1e24 0%, #121316 100%)',
        border: '1px solid rgba(245, 158, 11, 0.48)',
        color: '#f2f0eb',
        cursor: 'pointer',
        fontWeight: 800,
        fontSize: compact ? 12 : 13.5,
        letterSpacing: '0.06em',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
        flexShrink: 0,
      }}
    >
      <svg width={compact ? 16 : 20} height={compact ? 16 : 20} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M7 5L25 23M25 5L7 23" stroke="#f59e0b" strokeWidth="3.4" strokeLinecap="round" />
        <line x1="4" y1="28" x2="10" y2="28" stroke="#f2f0eb" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="13" y1="28" x2="19" y2="28" stroke="#f2f0eb" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="22" y1="28" x2="28" y2="28" stroke="#f2f0eb" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span>XWAY</span>
    </button>
  );
}
