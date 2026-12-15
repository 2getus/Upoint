// Mappatura stanze/ambulatori Upoint -> metodica e distretto XWAY
// E passaggio sicuro della sessione Supabase senza alcun dato paziente (PII) nell'URL.

export const XWAY_BASE_URL = 'https://xway-1e667xqts-2getus-7504.vercel.app';

export function isUserAuthorizedForXway(profile) {
  if (!profile) return false;
  const dept = String(profile.reparto || profile.department_name || '')
    .trim()
    .toLowerCase();
  const isRadiologia = dept === 'radiologia';
  const hasDeroga = profile.xway_deroga === true;
  return isRadiologia || hasDeroga;
}

export function resolveXwayParamsFromRoom(roomName = '') {
  const name = String(roomName || '').trim().toLowerCase();
  if (!name) return { mod: '', distretto: '' };

  let mod = '';
  if (/\b(rmn|rm|risonanza)\b/.test(name)) {
    mod = 'RMN';
  } else if (/\b(tc|tac|tomografia)\b/.test(name)) {
    mod = 'TC';
  } else if (/\b(eco|etg|ecografia|ecografo)\b/.test(name)) {
    mod = 'ETG';
  } else if (/\b(rx|radiologia|radiografia|scheletro|torace)\b/.test(name)) {
    mod = 'RX';
  }

  let distretto = '';
  if (name.includes('prostat')) distretto = mod === 'RMN' ? 'prostata' : '';
  else if (name.includes('fegat') || name.includes('epatic')) distretto = mod === 'RMN' ? 'fegato_rm' : 'fegato';
  else if (name.includes('mammell') || name.includes('senolog')) distretto = mod === 'RMN' ? 'mammella_rm' : 'mammella_us';
  else if (name.includes('ren')) distretto = mod === 'RMN' ? 'rene_rm' : 'rene';
  else if (name.includes('ovai') || name.includes('pelv') || name.includes('ginec')) distretto = mod === 'RMN' ? 'ovaio_rm' : 'ovaio_us';
  else if (name.includes('polmon') || name.includes('torac')) distretto = mod === 'RX' ? 'torace_rx' : 'polmone';
  else if (name.includes('colon')) distretto = 'colon';
  else if (name.includes('tiroid') || name.includes('collo')) distretto = 'tiroide';
  else if (name.includes('addom')) distretto = mod === 'RX' ? 'addome_rx' : 'addome_us';
  else if (name.includes('osteo') || name.includes('ortoped')) distretto = 'osteo_rx';

  return { mod, distretto };
}

function readSupabaseAccessTokenFromStorage() {
  if (typeof window === 'undefined') return '';
  try {
    const storages = [window.localStorage, window.sessionStorage];
    for (const store of storages) {
      if (!store) continue;
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i) || '';
        if (key.startsWith('sb-') && key.endsWith('-auth-token')) {
          const parsed = JSON.parse(store.getItem(key) || '{}');
          if (parsed?.access_token) return parsed.access_token;
          if (parsed?.currentSession?.access_token) return parsed.currentSession.access_token;
        }
      }
    }
  } catch {
    // Ignora errori storage
  }
  return '';
}

export function buildXwayLaunchUrl({ roomName = '', mod = '', distretto = '' } = {}) {
  const resolved = resolveXwayParamsFromRoom(roomName);
  const finalMod = mod || resolved.mod;
  const finalDistretto = distretto || resolved.distretto;

  const url = new URL(XWAY_BASE_URL);
  if (finalMod) url.searchParams.set('mod', finalMod);
  if (finalDistretto) url.searchParams.set('distretto', finalDistretto);

  if (typeof window !== 'undefined') {
    url.searchParams.set('u_back', window.location.href);
    const activeTheme = document.body?.getAttribute('data-theme');
    if (activeTheme === 'day' || activeTheme === 'blackboard') {
      url.searchParams.set('u_theme', activeTheme);
    }
  }

  const accessToken = readSupabaseAccessTokenFromStorage();
  if (accessToken) {
    url.hash = `u_token=${encodeURIComponent(accessToken)}`;
  }

  return url.toString();
}

export function openXwayInNewTab(options = {}) {
  const targetUrl = buildXwayLaunchUrl(options);
  window.open(targetUrl, '_blank', 'noopener,noreferrer');
}
