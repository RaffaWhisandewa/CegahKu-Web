/* ui.js: komponen tampilan yang dipakai kedua role (tenaga kesehatan dan admin RS):
   ikon, format waktu, label status, kurva pertumbuhan, peta ilustrasi, modal, toast. */
const UI = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const P = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4"/><path d="M12 17.5v.5"/>',
    inbox: '<path d="M3 13h5l2 3h4l2-3h5"/><path d="M5 5h14l2 8v6H3v-6z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    power: '<path d="M12 2v10"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    ambulance: '<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/><path d="M8.5 9.5v4M6.5 11.5h4"/>',
    logout: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h11"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7L20 8"/><path d="M20 3v5h-5"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
    rules: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5a5 5 0 0 1 4.5 5"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="M9 12h6M9 16h4"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

  // ---------- waktu ----------
  const jam = iso => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const tgl = iso => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  const tglJam = iso => `${tgl(iso)}, ${jam(iso)}`;
  function ago(iso) {
    const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
    if (m < 1) return 'baru saja';
    if (m < 60) return `${m} mnt lalu`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h} jam lalu`;
    return tgl(iso);
  }
  const menit = (a, b) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 60000));
  const hariIni = () => new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  function salam() {
    const h = new Date().getHours();
    return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
  }
  const inisial = nama => nama.replace(/^(dr\.|Bidan)\s*/i, '').split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();

  // ---------- angka dan label status ----------
  const cf = n => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',');
  // Kategori risiko hasil SPK (hanya tampil di website tenaga kesehatan, tidak untuk orang tua).
  const RISIKO = { merah: ['p-merah', 'Risiko tinggi'], kuning: ['p-kuning', 'Risiko sedang'], hijau: ['p-hijau', 'Risiko rendah'] };
  const risiko = r => `<span class="pill ${RISIKO[r][0]}">${RISIKO[r][1]}</span>`;
  const KONSUL = { tinjau: ['p-merah', 'Perlu ditinjau'], menunggu: ['p-kuning', 'Menunggu balasan'], dibalas: ['p-biru', 'Sudah dibalas'], selesai: ['p-abu', 'Selesai'] };
  const konsulStatus = s => `<span class="pill ${KONSUL[s][0]}">${KONSUL[s][1]}</span>`;
  const SOS = { 'Baru': 'p-merah', 'Diterima': 'p-kuning', 'Ambulans berangkat': 'p-biru', 'Pasien dijemput': 'p-hijau', 'Selesai': 'p-abu' };
  const sosStatus = s => `<span class="pill ${SOS[s]}">${esc(s)}</span>`;
  const RUJ = { 'Menunggu': 'p-kuning', 'Pendaftaran siap': 'p-biru', 'Pasien tiba': 'p-hijau' };
  const rujStatus = s => `<span class="pill ${RUJ[s]}">${esc(s)}</span>`;

  // ---------- kurva pertumbuhan (z-score tinggi badan menurut umur) ----------
  function growthChart(kurva) {
    const W = 320, H = 190, L = 34, R = 14, T = 14, B = 30;
    const xs = kurva.map(p => p.bulan);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const zMin = -4, zMax = 2;
    const X = b => L + (x1 === x0 ? 0.5 : (b - x0) / (x1 - x0)) * (W - L - R);
    const Y = z => T + (zMax - z) / (zMax - zMin) * (H - T - B);
    const grid = [-3, -2, -1, 0, 1].map(z => `<line x1="${L}" x2="${W - R}" y1="${Y(z)}" y2="${Y(z)}" stroke="rgba(60,70,110,.1)"/>
      <text x="${L - 8}" y="${Y(z) + 4}" text-anchor="end" font-size="10" fill="#646b80">${z > 0 ? '+' + z : z === 0 ? '0' : '−' + Math.abs(z)}</text>`).join('');
    const band = `<rect x="${L}" y="${Y(-2)}" width="${W - L - R}" height="${Y(zMin) - Y(-2)}" fill="rgba(200,68,58,.07)"/>`;
    const batas = `<line x1="${L}" x2="${W - R}" y1="${Y(-2)}" y2="${Y(-2)}" stroke="#c8443a" stroke-dasharray="4 4"/>
      <text x="${L + 6}" y="${Y(-2) - 6}" font-size="10" fill="#c8443a">batas stunting −2 SD</text>`;
    const pts = kurva.map(p => `${X(p.bulan)},${Y(p.z)}`).join(' ');
    const area = `<polygon points="${X(x0)},${Y(zMin)} ${pts} ${X(x1)},${Y(zMin)}" fill="rgba(47,127,143,.10)"/>`;
    const last = kurva[kurva.length - 1];
    const lastColor = last.z < -2 ? '#c8443a' : last.z < -1 ? '#c98a12' : '#2e8d5c';
    const dots = kurva.map((p, i) => i === kurva.length - 1
      ? `<circle cx="${X(p.bulan)}" cy="${Y(p.z)}" r="5" fill="${lastColor}" stroke="#fff" stroke-width="2"/>`
      : `<circle cx="${X(p.bulan)}" cy="${Y(p.z)}" r="3" fill="#2f7f8f"/>`).join('');
    const xl = kurva.map(p => `<text x="${X(p.bulan)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#646b80">${p.bulan}</text>`).join('');
    const lbl = `<text x="${X(last.bulan) - 9}" y="${Y(last.z) + 18}" text-anchor="end" font-size="11" font-weight="700" fill="${lastColor}">${last.z.toFixed(1).replace('.', ',').replace('-', '−')} SD</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Kurva tinggi badan menurut umur, nilai terakhir ${last.z} SD">
      ${band}${grid}${batas}${area}<polyline points="${pts}" fill="none" stroke="#2f7f8f" stroke-width="2.2" stroke-linejoin="round"/>${dots}${xl}${lbl}
      <text x="${W - R}" y="${H - 1}" text-anchor="end" font-size="9.5" fill="#646b80">usia (bulan)</text></svg>`;
  }

  // ---------- peta ilustrasi lokasi SOS ----------
  function map(sos) {
    const px = 30 + sos.x * 2.4, py = 20 + sos.y * 1.4, rs = { x: 250, y: 38 };
    return `<svg viewBox="0 0 300 180" role="img" aria-label="Ilustrasi lokasi pasien terhadap rumah sakit">
      <rect width="300" height="180" fill="#eef2ef"/>
      <path d="M-10 130 C 60 110, 110 150, 180 120 S 280 90, 320 110" fill="none" stroke="#bcd9e6" stroke-width="10"/>
      <g fill="#e2e7de"><rect x="20" y="20" width="60" height="40" rx="6"/><rect x="100" y="16" width="70" height="48" rx="6"/><rect x="190" y="70" width="70" height="34" rx="6"/><rect x="30" y="80" width="54" height="26" rx="6"/><rect x="120" y="140" width="80" height="28" rx="6"/></g>
      <g stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"><path d="M0 70 H300"/><path d="M95 0 V180"/><path d="M180 0 V180"/><path d="M0 125 L300 160"/></g>
      <path d="M${rs.x} ${rs.y} L ${rs.x} 70 L ${px} 70 L ${px} ${py}" fill="none" stroke="#2f7f8f" stroke-width="2.2" stroke-dasharray="5 4"/>
      <g transform="translate(${rs.x - 13} ${rs.y - 13})"><rect width="26" height="26" rx="7" fill="#2f7f8f"/><path d="M13 7v12M7 13h12" stroke="#fff" stroke-width="3"/></g>
      <text x="${rs.x}" y="${rs.y - 18}" text-anchor="middle" font-size="10" font-weight="700" fill="#1d2233">RS</text>
      <g transform="translate(${px} ${py})"><circle r="14" fill="rgba(200,68,58,.2)"/><path d="M0 4s-8-7-8-12a8 8 0 0 1 16 0c0 5-8 12-8 12z" transform="translate(0 -6)" fill="#c8443a"/><circle cy="-14" r="3" fill="#fff"/></g>
      <text x="8" y="172" font-size="9.5" fill="#646b80">Ilustrasi lokasi, bukan peta asli</text></svg>`;
  }

  // ---------- modal, toast, bunyi ----------
  function modal(html) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `<div class="modal-back" data-act="tutup-modal"><div class="modal glass" role="dialog" aria-modal="true">${html}</div></div>`;
    const first = root.querySelector('select, input, textarea, button');
    if (first) first.focus();
  }
  const closeModal = () => { document.getElementById('modal-root').innerHTML = ''; };
  // Dialog konfirmasi untuk tindakan yang tidak bisa dibatalkan (hapus akun, variabel, aturan).
  function confirmBox(judul, isi, aksi, data = {}, label = 'Hapus') {
    const attrs = Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
    modal(`<div style="display:grid;gap:14px"><div><h2>${esc(judul)}</h2><p class="muted small">${esc(isi)}</p></div>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="tutup-modal">Batal</button>
      <button type="button" class="btn btn-danger" data-act="${aksi}" ${attrs}>${esc(label)}</button></div></div>`);
  }
  let toastTimer;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }
  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.28].forEach(d => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.0001, ctx.currentTime + d);
        g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d + 0.22);
        o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.24);
      });
    } catch (e) { /* suara tidak tersedia */ }
  }

  return { esc, cf, confirmBox, icon, jam, tgl, tglJam, ago, menit, hariIni, salam, inisial, risiko, konsulStatus, sosStatus, rujStatus, growthChart, map, modal, closeModal, toast, beep };
})();
