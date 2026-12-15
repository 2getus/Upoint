import { supabase } from '../services/supabaseClient';

export const XWAY_BASE_URL = 'https://xway-radiology.vercel.app';

/**
 * Regola univoca di accesso a XWAY:
 * Abilitato SOLO se il reparto dell'utente è 'Radiologia' OPPURE ha xway_deroga === true.
 */
export function isUserAuthorizedForXway(profile) {
  if (!profile) return false;
  const dept = String(profile.reparto || profile.department_name || '').trim().toLowerCase();
  const isRadiologia = dept === 'radiologia';
  const hasDeroga = profile.xway_deroga === true;
  return isRadiologia || hasDeroga;
}

/**
 * Mappatura Stanza Diagnostica / Ambulatoriale -> Parametri XWAY (?mod=...&distretto=...)
 * Aggiungi o modifica qui le stanze esatte configurate in Upoint.
 */
export const XWAY_ROOM_MAPPINGS = [
  { match: ['sala rmn prostata', 'rmn prostata', 'rm prostata'], mod: 'RMN', distretto: 'Prostata' },
  { match: ['sala rmn fegato', 'rmn fegato', 'rm fegato'], mod: 'RMN', distretto: 'Fegato' },
  { match: ['sala rmn mammella', 'rmn mammella', 'rm mammella'], mod: 'RMN', distretto: 'Mammella' },
  { match: ['sala rmn rene', 'rmn rene', 'rm rene'], mod: 'RMN', distretto: 'Rene' },
  { match: ['sala rmn pelvi', 'sala rmn ovaio', 'rmn pelvi', 'rmn ovaio'], mod: 'RMN', distretto: 'Pelvi' },
  { match: ['sala rmn', 'rmn', 'risonanza'], mod: 'RMN', distretto: '' },

  { match: ['sala tc fegato', 'tc fegato', 'tac fegato'], mod: 'TC', distretto: 'Fegato' },
  { match: ['sala tc rene', 'uro-tc', 'uro tc', 'tc rene'], mod: 'TC', distretto: 'Rene' },
  { match: ['sala tc polmone', 'tc torace', 'tc polmone'], mod: 'TC', distretto: 'Polmone' },
  { match: ['sala tc colon', 'colon-tc', 'colon tc'], mod: 'TC', distretto: 'Colon' },
  { match: ['sala tc', 'sala tac', 'tc', 'tac'], mod: 'TC', distretto: '' },

  { match: ['stanza eco urologica', 'eco urologica', 'ecografia urologica', 'ambulatorio urologia', 'urologia'], mod: 'ETG', distretto: 'Urologico' },
  { match: ['stanza eco tiroide', 'eco tiroide'], mod: 'ETG', distretto: 'Tiroide' },
  { match: ['stanza eco mammella', 'eco mammella', 'senologia'], mod: 'ETG', distretto: 'Mammella' },
  { match: ['stanza eco', 'sala eco', 'ecografia', 'etg'], mod: 'ETG', distretto: '' },

  { match: ['sala rx torace', 'rx torace'], mod: 'RX', distretto: 'Torace' },
  { match: ['sala rx', 'radiologia tradizionale', 'rx'], mod: 'RX', distretto: '' }
];

export function resolveXwayParamsFromRoom(roomName) {
  const normalized = String(roomName || '').trim().toLowerCase();
  if (!normalized) {
    return { mod: '', distretto: '' };
  }

  for (let i = 0; i < XWAY_ROOM_MAPPINGS.length; i++) {
    const entry = XWAY_ROOM_MAPPINGS[i];
    const found = entry.match.some((kw) => normalized.includes(kw));
    if (found) {
      return {
        mod: entry.mod || '',
        distretto: entry.distretto || ''
      };
    }
  }

  return { mod: '', distretto: '' };
}

/**
 * Costruisce l'URL di apertura XWAY:
 * - Query string: SOLO ?mod=...&distretto=... (zero dati anagrafici paziente)
 * - Hash anchor: #u_token=... per SSO silenzioso
 */
export function buildXwayTargetUrl({ mod = '', distretto = '', accessToken = '' } = {}) {
  try {
    const url = new URL(XWAY_BASE_URL);
    if (mod) {
      url.searchParams.set('mod', mod);
    }
    if (distretto) {
      url.searchParams.set('distretto', distretto);
    }
    if (typeof window !== 'undefined' && window.location?.origin) {
      url.searchParams.set('u_back', window.location.origin);
    }
    if (accessToken) {
      url.hash = `u_token=${encodeURIComponent(accessToken)}`;
    }
    return url.toString();
  } catch {
    return XWAY_BASE_URL;
  }
}

export async function openXwayInNewTab({ roomName = '', mod = '', distretto = '' } = {}) {
  let token = '';
  try {
    const { data } = await supabase.auth.getSession();
    token = data?.session?.access_token || '';
  } catch {
    token = '';
  }

  const mapped = resolveXwayParamsFromRoom(roomName);
  const finalMod = mod || mapped.mod;
  const finalDistretto = distretto || mapped.distretto;

  const targetUrl = buildXwayTargetUrl({
    mod: finalMod,
    distretto: finalDistretto,
    accessToken: token
  });

  window.open(targetUrl, '_blank', 'noopener,noreferrer');
}
