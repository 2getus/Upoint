import React, { useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient';

function buildDmtUrl(baseUrl, accessToken, theme) {
  if (!baseUrl) return '#';
  try {
    const url = new URL(baseUrl);
    if (theme === 'day' || theme === 'blackboard') {
      url.searchParams.set('u_theme', theme);
    }
    if (typeof window !== 'undefined' && window.location?.origin) {
      url.searchParams.set('u_back', window.location.origin);
    }
    if (accessToken) {
      url.hash = `u_token=${encodeURIComponent(accessToken)}`;
    }
    return url.toString();
  } catch {
    return baseUrl;
  }
}

export default function DmtFlightLauncher({ profile, theme = 'blackboard' }) {
  const [boards, setBoards] = useState([]);
  const [openMonitor, setOpenMonitor] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadUserDmtBoards() {
      if (!profile?.id) {
        setBoards([]);
        return;
      }

      const { data: links } = await supabase
        .from('profile_dmt_boards')
        .select('dmt_board_id')
        .eq('profile_id', profile.id);

      const boardIds = (links || []).map((l) => l.dmt_board_id).filter(Boolean);
      if (boardIds.length === 0) {
        if (active) setBoards([]);
        return;
      }

      const { data: activeBoards } = await supabase
        .from('dmt_boards')
        .select('*')
        .in('id', boardIds)
        .eq('active', true)
        .order('name', { ascending: true });

      if (active) {
        setBoards(activeBoards || []);
      }
    }

    loadUserDmtBoards();
    return () => {
      active = false;
    };
  }, [profile?.id]);

  if (!boards.length) return null;

  async function launchBoard(board) {
    let token = '';
    try {
      const { data } = await supabase.auth.getSession();
      token = data?.session?.access_token || '';
    } catch {
      token = '';
    }
    const targetUrl = buildDmtUrl(board.checkin_url, token, theme);
    setOpenMonitor(false);
    window.location.href = targetUrl;
  }

  function handleAirplaneClick() {
    if (boards.length === 1) {
      launchBoard(boards[0]);
    } else {
      setOpenMonitor(true);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleAirplaneClick}
        title={boards.length === 1 ? `Apri ${boards[0].name}` : `Seleziona DMT (${boards.length} attivi)`}
        aria-label="Apri DMTdesk"
        style={{
          position: 'relative',
          width: 42,
          height: 42,
          borderRadius: 12,
          background: 'linear-gradient(180deg, #1d1d24 0%, #101014 100%)',
          border: '1px solid rgba(250, 204, 21, 0.45)',
          boxShadow:
            'inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 3px 0 #050507, 0 6px 14px rgba(0, 0, 0, 0.65)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 0,
          cursor: 'pointer',
          flexShrink: 0,
        }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="#facc15"
          aria-hidden="true"
          style={{ display: 'block' }}
        >
          <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
        </svg>
        {boards.length > 1 && (
          <span
            style={{
              position: 'absolute',
              right: 3,
              bottom: 2,
              minWidth: 14,
              height: 14,
              padding: '0 3px',
              borderRadius: 999,
              background: '#facc15',
              color: '#09090b',
              fontSize: 9.5,
              fontWeight: 900,
              lineHeight: '14px',
              textAlign: 'center',
            }}
          >
            {boards.length}
          </span>
        )}
      </button>

      {openMonitor && (
        <div
          onClick={() => setOpenMonitor(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(0, 0, 0, 0.78)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 540,
              background: '#09090b',
              border: '2px solid rgba(250, 204, 21, 0.65)',
              borderRadius: 16,
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.75)',
              color: '#f4f4f5',
            }}
          >
            <div
              style={{
                background: '#facc15',
                color: '#09090b',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="#09090b" aria-hidden="true">
                  <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
                </svg>
                <div style={{ fontFamily: 'monospace', fontWeight: 900, fontSize: 15, letterSpacing: 1 }}>
                  PARTENZE DMT · BOARDING
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpenMonitor(false)}
                style={{
                  background: '#09090b',
                  color: '#facc15',
                  border: 'none',
                  borderRadius: 8,
                  padding: '4px 10px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  fontSize: 12,
                }}
              >
                CHIUDI
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '64px 1fr 100px',
                padding: '8px 16px',
                borderBottom: '1px solid #27272a',
                fontFamily: 'monospace',
                fontSize: 11,
                color: '#a1a1aa',
                letterSpacing: 0.8,
              }}
            >
              <span>GATE</span>
              <span>BOARD MULTIDISCIPLINARE</span>
              <span style={{ textAlign: 'right' }}>STATO</span>
            </div>

            <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {boards.map((board, idx) => (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => launchBoard(board)}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '64px 1fr 100px',
                    alignItems: 'center',
                    width: '100%',
                    textAlign: 'left',
                    padding: '12px 12px',
                    borderRadius: 10,
                    background: '#18181b',
                    border: '1px solid #27272a',
                    color: '#f4f4f5',
                    cursor: 'pointer',
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'monospace',
                      fontWeight: 900,
                      fontSize: 14,
                      color: '#facc15',
                    }}
                  >
                    D{String(idx + 1).padStart(2, '0')}
                  </span>
                  <span style={{ fontWeight: 700, fontSize: 14.5, letterSpacing: 0.3 }}>
                    {board.name.toUpperCase()}
                  </span>
                  <span
                    style={{
                      textAlign: 'right',
                      fontFamily: 'monospace',
                      fontSize: 11.5,
                      fontWeight: 800,
                      color: '#4ade80',
                    }}
                  >
                    ● IMBARCO
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
