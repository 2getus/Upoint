window.DMT_BRIDGE = (function () {
  const DMT_TARGET = {
    supabaseUrl: "https://cxeunwzelvjgwhdbjbji.supabase.co",
    supabasePublishableKey: "sb_publishable_lP9fc-4ZPlNcC_g8F6WmBA_dz_bx0AK",
    dmtDeskBaseUrl: "https://dmtdesk-beta.vercel.app",
    upointReturnUrl: "https://upoint-alpha.vercel.app/",
    organi: {
      vescica: { label: "Vescica", sigla: "VES", colore: "giallo", hex: "#FACC15" },
      rene: { label: "Rene", sigla: "REN", colore: "verde", hex: "#22C55E" },
      prostata: { label: "Prostata", sigla: "PRO", colore: "rosso", hex: "#EF4444" },
      testicolo: { label: "Testicolo", sigla: "TES", colore: "blu", hex: "#3B82F6" },
      alta_via: { label: "Alta via", sigla: "ALT", colore: "arancione", hex: "#F97316" }
    }
  };

  function getAuthToken() {
    try {
      const rawSession = localStorage.getItem("upoint_session") || sessionStorage.getItem("upoint_session");
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        if (parsed && parsed.access_token) return parsed.access_token;
      }
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf("sb-") === 0 && k.indexOf("-auth-token") !== -1) {
          const sbObj = JSON.parse(localStorage.getItem(k) || "{}");
          if (sbObj && sbObj.access_token) return sbObj.access_token;
        }
      }
    } catch (e) {}
    return DMT_TARGET.supabasePublishableKey;
  }

  function buildDmtUrl(pathWithQuery) {
    try {
      const u = new URL(pathWithQuery, DMT_TARGET.dmtDeskBaseUrl);
      u.searchParams.set("u_back", DMT_TARGET.upointReturnUrl);
      const currentTheme = document.body && document.body.getAttribute("data-theme");
      if (currentTheme === "day" || currentTheme === "blackboard") {
        u.searchParams.set("u_theme", currentTheme);
      }
      return u.toString();
    } catch (e) {
      return DMT_TARGET.dmtDeskBaseUrl + pathWithQuery;
    }
  }

  async function inviaCasoSuDmt(payload) {
    const token = getAuthToken();
    const res = await fetch(DMT_TARGET.supabaseUrl + "/rest/v1/dmt_casi", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": DMT_TARGET.supabasePublishableKey,
        "Authorization": "Bearer " + token,
        "Prefer": "return=representation"
      },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      throw new Error(await res.text());
    }
    return await res.json();
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&")
      .replace(/</g, "<")
      .replace(/>/g, ">")
      .replace(/"/g, """);
  }

  function apriInvioDmt(paziente) {
    const pz = paziente || {};
    const nome = String(pz.nome || "").trim();
    const cognome = String(pz.cognome || "").trim();
    const nomeCompleto = (nome + " " + cognome).trim() || String(pz.nome_cognome || "Paziente").trim();
    const oggiIso = new Date().toISOString().slice(0, 10);
    const defaultMedico = String(pz.medico_inviante || pz.inserito_da || "").trim();

    const styleId = "dmtBridgeDynamicStyle";
    if (!document.getElementById(styleId)) {
      const st = document.createElement("style");
      st.id = styleId;
      st.textContent =
        '#dmtBridgeDate { color-scheme: dark; }' +
        '#dmtBridgeDate::-webkit-calendar-picker-indicator { cursor: pointer; filter: brightness(0) saturate(100%) invert(83%) sepia(56%) saturate(912%) hue-rotate(357deg) brightness(102%) contrast(98%); }';
      document.head.appendChild(st);
    }

    const overlay = document.createElement("div");
    overlay.style.cssText =
      "position:fixed;inset:0;background:rgba(0,0,0,0.78);backdrop-filter:blur(4px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;";

    const box = document.createElement("div");
    box.style.cssText =
      "background:#141418;color:#f4f4f5;border:1px solid #27272a;border-radius:16px;width:100%;max-width:500px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,0.65);position:relative;overflow:hidden;";

    box.innerHTML =
      '<div style="position:absolute;top:0;left:0;right:0;height:4px;background:#facc15;"></div>' +
      '<div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#facc15;letter-spacing:0.08em;">✈ Ponte DMTdesk · Check-in Rapido</div>' +
      '<h3 style="margin:6px 0 6px;font-size:20px;font-weight:800;color:#f4f4f5;">Invia paziente al Board DMT</h3>' +
      '<p style="margin:0 0 16px;font-size:13px;color:#a1a1aa;">Paziente: <strong style="color:#f4f4f5;">' + escapeHtml(nomeCompleto) + "</strong>" +
      (pz.data_nascita ? " · Nato il " + escapeHtml(pz.data_nascita) : "") + "</p>" +

      '<div style="margin-bottom:12px;">' +
      '<label style="display:block;font-size:12.5px;font-weight:600;color:#d4d4d8;margin-bottom:5px;">Organo di interesse *</label>' +
      '<select id="dmtBridgeOrgan" style="width:100%;padding:10px 12px;border:1px solid #27272a;border-radius:10px;background:#18181d;color:#f4f4f5;font-size:14px;">' +
      '<option value="">Seleziona organo...</option>' +
      '<option value="prostata">Prostata (Rosso)</option>' +
      '<option value="vescica">Vescica (Giallo)</option>' +
      '<option value="rene">Rene (Verde)</option>' +
      '<option value="testicolo">Testicolo (Blu)</option>' +
      '<option value="alta_via">Alta via (Arancione)</option>' +
      "</select>" +
      "</div>" +

      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">' +
      '<div>' +
      '<label style="display:block;font-size:12.5px;font-weight:600;color:#d4d4d8;margin-bottom:5px;">Data seduta DMT *</label>' +
      '<input id="dmtBridgeDate" type="date" value="' + oggiIso + '" style="width:100%;padding:10px 12px;border:1px solid #27272a;border-radius:10px;background:#18181d;color:#f4f4f5;font-size:14px;box-sizing:border-box;" />' +
      "</div>" +
      '<div>' +
      '<label style="display:block;font-size:12.5px;font-weight:600;color:#d4d4d8;margin-bottom:5px;">Medico inviante</label>' +
      '<input id="dmtBridgeDoctor" type="text" value="' + escapeHtml(defaultMedico) + '" placeholder="Es. Dott. Badano" style="width:100%;padding:10px 12px;border:1px solid #27272a;border-radius:10px;background:#18181d;color:#f4f4f5;font-size:14px;box-sizing:border-box;" />' +
      "</div>" +
      "</div>" +

      '<div style="margin-bottom:14px;">' +
      '<label style="display:block;font-size:12.5px;font-weight:600;color:#d4d4d8;margin-bottom:5px;">Quesito clinico / Bozza indicazione per il Board</label>' +
      '<textarea id="dmtBridgeQuesito" rows="3" placeholder="Es. Discussione indicazione chirurgica / terapia sistemica..." style="width:100%;padding:10px 12px;border:1px solid #27272a;border-radius:10px;background:#18181d;color:#f4f4f5;font-size:14px;box-sizing:border-box;resize:vertical;">' +
      escapeHtml(pz.quesito_board || "") +
      "</textarea>" +
      "</div>" +

      '<div id="dmtBridgeStatus" style="font-size:13px;margin-bottom:14px;color:#a1a1aa;min-height:18px;"></div>' +

      '<div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;">' +
      '<button type="button" id="dmtBridgeCancel" style="padding:10px 16px;border-radius:10px;border:1px solid #27272a;background:#18181d;color:#e4e4e7;font-weight:700;cursor:pointer;">Chiudi</button>' +
      '<a id="dmtBridgeOpenLink" href="' + buildDmtUrl("/boarding.html") + '" target="_blank" rel="noopener" style="display:none;padding:10px 16px;border-radius:10px;border:1px solid #22c55e;background:rgba(34,197,94,0.16);color:#4ade80;font-weight:800;text-decoration:none;font-size:13.5px;">Apri in DMTdesk ↗</a>' +
      '<button type="button" id="dmtBridgeSend" style="padding:10px 20px;border-radius:10px;border:1px solid #eab308;background:#facc15;color:#09090b;font-weight:800;cursor:pointer;">Invia a DMTdesk</button>' +
      "</div>";

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    const statusEl = box.querySelector("#dmtBridgeStatus");
    const sendBtn = box.querySelector("#dmtBridgeSend");
    const openLink = box.querySelector("#dmtBridgeOpenLink");

    box.querySelector("#dmtBridgeCancel").onclick = function () {
      overlay.remove();
    };

    sendBtn.onclick = async function () {
      const organKey = box.querySelector("#dmtBridgeOrgan").value;
      const seduta = box.querySelector("#dmtBridgeDate").value;
      const medicoInv = box.querySelector("#dmtBridgeDoctor").value.trim();
      const quesito = box.querySelector("#dmtBridgeQuesito").value.trim();

      if (!organKey || !seduta) {
        statusEl.style.color = "#f87171";
        statusEl.textContent = "Seleziona sia l'organo sia la data della seduta DMT.";
        return;
      }

      const org = DMT_TARGET.organi[organKey];
      const now = new Date();
      const ymd =
        String(now.getFullYear()) +
        String(now.getMonth() + 1).padStart(2, "0") +
        String(now.getDate()).padStart(2, "0");
      const codice = org.sigla + "-" + ymd + "-" + String(Math.floor(1000 + Math.random() * 8999));

      const remota = String(pz.anamnesi_remota || "").trim();
      const prossima = String(pz.anamnesi_prossima || "").trim();

      const dbPayload = {
        codice_paziente: codice,
        nome: nome || nomeCompleto,
        cognome: cognome || "",
        nome_cognome: nomeCompleto,
        data_nascita: pz.data_nascita || null,
        cellulare: pz.cellulare || null,
        email: pz.email || null,
        organo: organKey,
        colore_organo: org.colore,
        medico_inviante: medicoInv || null,
        inserito_da: medicoInv || pz.inserito_da || "Ambulatorio Urologia",
        ruolo_inserimento: "medico",
        anamnesi_remota: remota,
        anamnesi_prossima: prossima,
        sintesi_clinica: [remota ? "APR: " + remota : "", prossima ? "APP: " + prossima : ""]
          .filter(Boolean)
          .join("\n\n"),
        documenti_note: String(pz.documenti_note || "Inviato da Upoint Ambulatorio").trim(),
        decisione_board: quesito,
        aderenza_linee_guida: true,
        data_seduta_dmt: seduta,
        esito_prognostico: "In follow-up",
        dettagli_organo: {},
        stato: "in_board"
      };

      sendBtn.disabled = true;
      sendBtn.textContent = "Invio in corso...";
      statusEl.style.color = "#facc15";
      statusEl.textContent = "Trasferimento dati verso DMTdesk...";

      try {
        const createdRows = await inviaCasoSuDmt(dbPayload);
        const createdCase = Array.isArray(createdRows) && createdRows[0] ? createdRows[0] : null;
        statusEl.style.color = "#4ade80";
        statusEl.textContent = "✓ Inviato in seduta DMT del " + seduta + " (Codice: " + codice + ").";
        sendBtn.style.display = "none";

        if (createdCase && createdCase.id) {
          openLink.href = buildDmtUrl("/fly.html?id=" + encodeURIComponent(createdCase.id));
        } else {
          openLink.href = buildDmtUrl("/boarding.html?data=" + encodeURIComponent(seduta));
        }
        openLink.style.display = "inline-block";
      } catch (err) {
        sendBtn.disabled = false;
        sendBtn.textContent = "Invia a DMTdesk";
        statusEl.style.color = "#f87171";
        statusEl.textContent = "Errore invio a DMTdesk: " + err.message;
      }
    };
  }

  return {
    apriInvioDmt: apriInvioDmt,
    inviaCasoSuDmt: inviaCasoSuDmt
  };
})();
