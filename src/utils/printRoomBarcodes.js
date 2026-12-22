// Generatore SVG Code 128B/A + foglio di stampa A4 per stanza (Upoint -> ISESweb)
// Payload: "COGNOME NOME\t\t\tGG/MM/AAAA" (3 TAB reali via Code 128 Set A)

const CODE128_PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312",
  "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222",
  "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131",
  "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321",
  "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121",
  "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321",
  "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224",
  "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112",
  "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113",
  "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412",
  "211214", "211232", "2331112"
];

const START_B = 104;
const CODE_A = 101;
const CODE_B = 100;
const TAB_IN_SET_A = 73; // Vero ASCII 09 (HT / TAB) in Code 128 Set A
const STOP_CODE = 106;

function sanitizeBarcodeText(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x09\x20-\x7E]/g, " ")
    .trim();
}

export function formatDobItalian(dob) {
  if (!dob) return "";
  const s = String(dob).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return s;
}

export function buildIsesScanPayload(patient, { separator = "\t\t\t", dobFormat = "slash" } = {}) {
  const last = String(patient?.cognome ?? patient?.lastName ?? patient?.last_name ?? "").trim();
  const first = String(patient?.nome ?? patient?.firstName ?? patient?.first_name ?? "").trim();
  const fullName = [last, first].filter(Boolean).join(" ").toUpperCase();

  let dob = formatDobItalian(patient?.dataNascita ?? patient?.dob ?? patient?.birth_date ?? "");
  if (dobFormat === "compact") dob = dob.replace(/\//g, "");

  return sanitizeBarcodeText(dob ? `${fullName}${separator}${dob}` : fullName);
}

export function renderCode128Svg(payload, { height = 44, moduleWidth = 1.6, quietZone = 8 } = {}) {
  const clean = sanitizeBarcodeText(payload);
  const codes = [START_B];

  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    if (code === 9) {
      // Passa a Set A, inserisce il vero TAB, poi torna a Set B
      codes.push(CODE_A, TAB_IN_SET_A, CODE_B);
    } else if (code >= 32 && code <= 126) {
      codes.push(code - 32);
    } else {
      codes.push(0); // spazio
    }
  }

  let checksum = START_B;
  for (let i = 1; i < codes.length; i++) {
    checksum += codes[i] * i;
  }
  codes.push(checksum % 103);
  codes.push(STOP_CODE);

  const bars = [];
  let x = quietZone;
  let isBar = true;

  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code] || CODE128_PATTERNS[0];
    for (let i = 0; i < pattern.length; i++) {
      const w = Number(pattern[i]) * moduleWidth;
      if (isBar) {
        bars.push(`<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="${height}" fill="#000"/>`);
      }
      x += w;
      isBar = !isBar;
    }
    isBar = true;
  }

  const totalWidth = x + quietZone;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth.toFixed(0)}" height="${height}" viewBox="0 0 ${totalWidth.toFixed(0)} ${height}" role="img" aria-label="Codice a barre paziente">${bars.join("")}</svg>`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, """);
}

export function printRoomPatientsA4({
  roomName = "Stanza",
  dateLabel = "",
  patients = [],
  separator = "\t\t\t",
  dobFormat = "slash"
} = {}) {
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) return;

  const cards = patients.map((p, idx) => {
    const last = String(p?.cognome ?? p?.lastName ?? p?.last_name ?? "").trim();
    const first = String(p?.nome ?? p?.firstName ?? p?.first_name ?? "").trim();
    const fullName = [last, first].filter(Boolean).join(" ").toUpperCase() || "PAZIENTE";
    const dob = formatDobItalian(p?.dataNascita ?? p?.dob ?? p?.birth_date ?? "") || "—";
    const slot = p?.ora ?? p?.time ?? p?.slot ?? `#${idx + 1}`;
    const payload = buildIsesScanPayload(p, { separator, dobFormat });
    const svg = renderCode128Svg(payload);

    return `
      <article class="card">
        <div class="meta">
          <span class="room">${escapeHtml(roomName)}</span>
          <span class="slot">${escapeHtml(slot)}</span>
        </div>
        <div class="barcode">${svg}</div>
        <div class="patient-lines">
          <div class="name">${escapeHtml(fullName)}</div>
          <div class="dob">Data di nascita: <strong>${escapeHtml(dob)}</strong></div>
        </div>
      </article>
    `;
  }).join("");

  win.document.write(`<!doctype html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <title>Stampa A4 — ${escapeHtml(roomName)}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; color: #111; }
    header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1.5px solid #111; padding-bottom: 6px; margin-bottom: 10px; }
    h1 { font-size: 16px; margin: 0; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8mm; }
    .card { border: 1px solid #d4d4d8; border-radius: 6px; padding: 8px 10px; break-inside: avoid; }
    .meta { display: flex; justify-content: space-between; font-size: 11px; color: #52525b; margin-bottom: 4px; }
    .barcode { display: flex; justify-content: center; padding: 4px 0; }
    .barcode svg { max-width: 100%; height: auto; }
    .patient-lines { border-top: 1px dashed #e4e4e7; padding-top: 5px; margin-top: 4px; }
    .name { font-size: 13px; font-weight: 700; text-transform: uppercase; }
    .dob { font-size: 12px; color: #27272a; margin-top: 2px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(roomName)} — Elenco Pazienti</h1>
    <span>${escapeHtml(dateLabel || new Date().toLocaleDateString("it-IT"))} (${patients.length})</span>
  </header>
  <section class="grid">${cards || "<p>Nessun paziente prenotato.</p>"}</section>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
  win.document.close();
}
