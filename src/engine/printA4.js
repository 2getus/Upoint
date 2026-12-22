function buildCode128Svg(payload, { width = 180, height = 30 } = {}) {
  const clean = sanitizeBarcodeText(payload);
  if (!clean) return '';

  const START_B = 104;
  const CODE_A = 101;
  const CODE_B = 100;
  const TAB_IN_SET_A = 73; // Vero ASCII 09 (HT / TAB) in Code 128 Set A
  const STOP_CODE = 106;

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
  checksum %= 103;

  const sequence = [...codes, checksum, STOP_CODE];
  let bars = '';
  let x = 0;

  sequence.forEach((codeIdx) => {
    const pattern = CODE128_PATTERNS[codeIdx] || CODE128_PATTERNS[0];
    for (let j = 0; j < pattern.length; j++) {
      const moduleWidth = Number(pattern[j]) || 1;
      if (j % 2 === 0) {
        bars += `<rect x="${x}" y="0" width="${moduleWidth}" height="${height}" fill="#111111" />`;
      }
      x += moduleWidth;
    }
  });

  const totalWidth = Math.max(x, 1);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${height}" width="${width}" height="${height}" style="display:block;max-width:100%;margin-top:4px;">${bars}</svg>`;
}
