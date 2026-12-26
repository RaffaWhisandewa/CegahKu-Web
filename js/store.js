/* store.js: memuat data contoh dari folder data/ dan menyimpan perubahan
   (rekomendasi, balasan chat, status SOS, rujukan, akun tenaga kesehatan, basis aturan SPK)
   di browser ini. Data asli nanti dari Firestore. */
const Store = (() => {
  const KEY = 'cegahku.demo.v2';
  const TIME_KEYS = ['waktu', 'masuk', 'selesai'];
  let db = { konsultasi: [], sos: [], rujukan: [], akun: [], aturan: { versi: 1, variabel: [], aturan: [], rekomendasi: {}, perantara: {} }, ketersediaan: {} };

  async function getJSON(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error('Gagal memuat ' + path);
    return res.json();
  }

  // Data contoh memakai tanggal tetap. Geser semua waktunya supaya kejadian
  // terbaru terasa "beberapa menit lalu" saat halaman dibuka.
  function shiftTimes(data) {
    let latest = 0;
    const walk = (o, fn) => {
      if (Array.isArray(o)) o.forEach(x => walk(x, fn));
      else if (o && typeof o === 'object') {
        for (const k of Object.keys(o)) {
          if (TIME_KEYS.includes(k) && typeof o[k] === 'string') fn(o, k);
          else walk(o[k], fn);
        }
      }
    };
    walk(data, (o, k) => { latest = Math.max(latest, Date.parse(o[k])); });
    const offset = Date.now() - 6 * 60000 - latest;
    walk(data, (o, k) => { o[k] = new Date(Date.parse(o[k]) + offset).toISOString(); });
  }

  function readSaved() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      return saved && saved.version === 2 ? saved.db : null;
    } catch (e) { return null; }
  }

  async function load() {
    const saved = readSaved();
    if (saved) { db = saved; return; }
    const [konsultasi, sos, rujukan, akun, aturan] = await Promise.all([
      getJSON('data/konsultasi.json'), getJSON('data/sos.json'), getJSON('data/rujukan.json'),
      getJSON('data/akun.json'), getJSON('data/aturan.json')
    ]);
    db = { konsultasi, sos, rujukan, akun, aturan, ketersediaan: {} };
    shiftTimes(db);
    save();
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ version: 2, db })); } catch (e) { /* penyimpanan tidak tersedia */ }
  }

  // Dipanggil saat tab lain mengubah data (misal dokter membuat rujukan, admin melihatnya).
  function pull() { const saved = readSaved(); if (saved) db = saved; }

  async function reset() {
    try { localStorage.removeItem(KEY); } catch (e) { /* abaikan */ }
    await load();
  }

  const uid = prefix => prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const now = () => new Date().toISOString();

  return { KEY, load, save, pull, reset, uid, now, get db() { return db; } };
})();
