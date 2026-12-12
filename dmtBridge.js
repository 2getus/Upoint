window.DMT_BRIDGE = (function () {
  const DMT_TARGET = {
    supabaseUrl: "https://uobtuexradahiwkqudcf.supabase.co",
    supabasePublishableKey: "sb_publishable_EO3Si5gddnH3BycRjPZLNw_7JPfxB0I",
    organi: {
      prostata: { label: "Prostata", sigla: "PRO", colore: "rosso" },
      vescica: { label: "Vescica", sigla: "VES", colore: "giallo" },
      rene: { label: "Rene", sigla: "REN", colore: "verde" },
      testicolo: { label: "Testicolo", sigla: "TES", colore: "blu" },
      alta_via: { label: "Alta via", sigla: "ALT", colore: "arancione" }
    }
  };

  async function inviaCasoSuDmt(payload) {
    const res = await fetch(DMT_TARGET.supabaseUrl + "/rest/v1/dmt_casi", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": DMT_TARGET.supabasePublishableKey,
        "Authorization": "Bearer " + DMT_TARGET.supabasePublishableKey,
        "Prefer": "return=representation"
      },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      throw new Error(await res.text());
    }
    return await res.json();
  }

  function apriInvioDmt(paziente) {
    const pz = paziente || {};
    const nome = String(pz.nome || "").trim();
    const cognome = String(pz.cognome || "").trim();
    const nomeCompleto = (nome + " " + cognome).trim() || String(pz.nome_cognome || "Paziente").trim();
    const oggiIso = new Date().toISOString().slice(0, 10);

    const overlay = document.createElement("div");
    overlay.style.cssText =
      "position:fixed;inset:0;background:rgba(15,23,42,0.72);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,sans-serif;";

    const box = document.createElement("div");
    box.style.cssText =
      "background:#ffffff;color:#0f172a;border-radius:14px;width:100%;max-width:480px;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,0.35);";

    box.innerHTML =
      '<div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#0284c7;letter-spacing:0.05em;">Ponte DMTdesk</div>' +
      '<h3 style="margin:4px 0 6px;font-size:20px;">Invia paziente al Board DMT</h3>' +
      '<p style="margin:0 0 16px;font-size:13px;color:#475569;">Paziente: <strong>' + nomeCompleto + "</strong>" +
      (pz.data_nascita ? " · Nato il " + pz.data_nascita : "") + "</p>" +
      '<div style="margin-bottom:12px;">' +
      '<label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px;">Organo di interesse *</label>' +
      '<select id="dmtBridgeOrgan" style="width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;">' +
      '<option value="">Seleziona organo...</option>' +
      '<option value="prostata">Prostata (Rosso)</option>' +
      '<option value="vescica">Vescica (Giallo)</option>' +
      '<option value="rene">Rene (Verde)</option>' +
      '<option value="testicolo">Testicolo (Blu)</option>' +
      '<option value="alta_via">Alta via (Arancione)</option>' +
      "</select>" +
      "</div>" +
      '<div style="margin-bottom:12px;">' +
      '<label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px;">Data seduta DMT *</label>' +
      '<input id="dmtBridgeDate" type="date" value="' + oggiIso + '" style="width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;box-sizing:border-box;" />' +
      "</div>" +
      '<div style="margin-bottom:14px;">' +
      '<label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px;">Quesito clinico per il Board</label>' +
      '<textarea id="dmtBridgeQuesito" rows="3" placeholder="Es. Discussione indicazione chirurgica / terapia sistemica..." style="width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;box-sizing:border-box;">' +
      String(pz.quesito_board || "").replace(/</g, "&lt;") +
      "</textarea>" +
      "</div>" +
      '<div id="dmtBridgeStatus" style="font-size:13px;margin-bottom:14px;color:#475569;"></div>' +
      '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
      '<button type="button" id="dmtBridgeCancel" style="padding:10px 16px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#334155;font-weight:600;cursor:pointer;">Annulla</button>' +
      '<button type="button" id="dmtBridgeSend" style="padding:10px 18px;border-radius:8px;border:none;background:#0284c7;color:#ffffff;font-weight:600;cursor:pointer;">Invia a DMTdesk</button>' +
      "</div>";

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    const statusEl = box.querySelector("#dmtBridgeStatus");
    const sendBtn = box.querySelector("#dmtBridgeSend");

    box.querySelector("#dmtBridgeCancel").onclick = function () {
      overlay.remove();
    };

    sendBtn.onclick = async function () {
      const organKey = box.querySelector("#dmtBridgeOrgan").value;
      const seduta = box.querySelector("#dmtBridgeDate").value;
      const quesito = box.querySelector("#dmtBridgeQuesito").value.trim();

      if (!organKey || !seduta) {
        statusEl.style.color = "#dc2626";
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
        inserito_da: pz.inserito_da || "Ambulatorio Urologia",
        ruolo_inserimento: "medico",
        anamnesi_remota: remota,
        anamnesi_prossima: prossima,
        sintesi_clinica: [remota ? "APR: " + remota : "", prossima ? "APP: " + prossima : ""]
          .filter(Boolean)
          .join("\n\n"),
        documenti_note: String(pz.documenti_note || "Inviato da App Ambulatoriale").trim(),
        decisione_board: quesito,
        aderenza_linee_guida: true,
        data_seduta_dmt: seduta,
        esito_prognostico: "In follow-up",
        dettagli_organo: {},
        stato: "in_board"
      };

      sendBtn.disabled = true;
      sendBtn.textContent = "Invio in corso...";
      statusEl.style.color = "#0284c7";
      statusEl.textContent = "Trasferimento dati verso DMTdesk...";

      try {
        await inviaCasoSuDmt(dbPayload);
        statusEl.style.color = "#16a34a";
        statusEl.textContent = "Inviato con successo in agenda DMT per il " + seduta + " (Codice: " + codice + ").";
        sendBtn.textContent = "Inviato!";
        setTimeout(function () {
          overlay.remove();
        }, 1600);
      } catch (err) {
        sendBtn.disabled = false;
        sendBtn.textContent = "Invia a DMTdesk";
        statusEl.style.color = "#dc2626";
        statusEl.textContent = "Errore invio a DMTdesk: " + err.message;
      }
    };
  }

  return {
    apriInvioDmt: apriInvioDmt,
    inviaCasoSuDmt: inviaCasoSuDmt
  };
})();
