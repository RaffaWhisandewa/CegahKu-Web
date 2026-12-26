/* spk.js: sistem pendukung keputusan klinis CegahKu.
   Forward chaining dua lapis dengan certainty factor, memakai basis aturan di Store.db.aturan
   (variabel, aturan JIKA-MAKA, CF pakar, teks rekomendasi) yang dikelola tenaga kesehatan berizin.
     CF(H,E)   = min(CF(E1..En)) x CF pakar          (satu aturan)
     CFgabung  = CF1 + CF2 x (1 - CF1)                (aturan dengan kesimpulan sama)
   Kategori dari CF risiko stunting (RS): >= 0,80 tinggi, 0,50 sampai 0,79 sedang, < 0,50 rendah.
   Nilai CF dan kategori hanya dipakai di website tenaga kesehatan; orang tua menerima rekomendasi saja. */
const SPK = (() => {
  const base = () => Store.db.aturan;
  const KEYS = ['MA', 'MI', 'ML', 'MB'];                // masalah antara (lapis 1)
  const KAT = { tinggi: 'merah', sedang: 'kuning', rendah: 'hijau' };

  const kategori = cf => (cf >= 0.8 - 1e-9 ? 'tinggi' : cf >= 0.5 - 1e-9 ? 'sedang' : 'rendah');
  const gabung = (a, b) => a + b * (1 - a);
  const cfText = n => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',');

  // Fakta (dengan CF) dari data pasien: hasil ukur, data lahir, data ibu (diisi nakes, CF 1,0)
  // dan jawaban kuesioner ibu (CF sesuai tingkat keyakinan jawaban).
  function fakta(k) {
    const f = {};
    const set = (id, cf = 1) => { if (cf > 0) f[id] = cf; };
    const kv = k.kurva || [];
    const last = kv[kv.length - 1];
    if (last) {
      if (last.z < -3) set('A1'); else if (last.z < -2) set('A2'); else if (last.z < -1) set('A3');
    }
    if (kv.length >= 3 && last.tb - kv[kv.length - 3].tb < 1) set('A4');
    if (typeof k.bbz === 'number' && k.bbz < -2) set('A5');
    const l = k.lahir || {};
    if (l.bb < 2.5) set('B1');
    if (l.pb < 48) set('B2');
    if (l.usiaKehamilan < 37) set('B3');
    const ib = k.ibuData || {};
    if (k.tinggiIbu < 150) set('I1');
    if (ib.lila < 23.5) set('I2');
    if (ib.hb < 11) set('I3');
    if (ib.ttdRutin === false) set('I4');
    if (ib.jarakHamilBln < 24) set('I5');
    if (ib.usia < 20 || ib.usia > 35) set('I6');
    if (k.penyakitKronis) set('P4');
    Object.entries(k.jawaban || {}).forEach(([id, cf]) => set(id, cf));
    return f;
  }

  // Forward chaining: ulangi sampai tidak ada kesimpulan baru (lapis 1 lalu lapis 2).
  function hitung(k) {
    // Aturan risiko kehamilan (RJ) hanya dinilai bila ibu sedang hamil.
    const hamil = (k.ibuData || {}).fase === 'hamil';
    const aturan = base().aturan.filter(r => r.aktif !== false && (hamil || r.maka !== 'RJ'));
    const fk = fakta(k);
    let val = { ...fk }, terpakai = [];
    for (let pass = 0; pass < 8; pass++) {
      const hasil = {};
      terpakai = [];
      for (const r of aturan) {
        const ps = r.jika.map(id => val[id] || 0);
        if (!ps.length || ps.some(p => p <= 0)) continue;
        const cf = Math.min(...ps) * r.cf;
        terpakai.push({ id: r.id, jika: r.jika, maka: r.maka, cfPakar: r.cf, cf });
        hasil[r.maka] = hasil[r.maka] === undefined ? cf : gabung(hasil[r.maka], cf);
      }
      const next = { ...fk, ...hasil };
      const same = Object.keys({ ...next, ...val }).every(id => Math.abs((next[id] || 0) - (val[id] || 0)) < 1e-9);
      val = next;
      if (same) break;
    }
    const RS = val.RS || 0, RJ = val.RJ || 0;
    const penyebab = KEYS.filter(m => val[m] > 0).sort((a, b) => val[b] - val[a]);
    return { fakta: fk, nilai: val, terpakai, RS, RJ, kategori: kategori(RS), kategoriRJ: RJ > 0 ? kategori(RJ) : null, penyebab };
  }

  const risiko = k => KAT[hitung(k).kategori];            // merah / kuning / hijau untuk daftar dan pita warna

  // Draf rekomendasi: gabungan teks masalah antara dengan CF >= 0,50, panduan gizi ibu sesuai fase,
  // dan saran periksa langsung bila risiko tinggi. Bahasanya untuk orang tua: tanpa kategori dan angka.
  function draf(k) {
    const h = hitung(k), R = base().rekomendasi, baris = [];
    KEYS.forEach(m => { if ((h.nilai[m] || 0) >= 0.5 && R[m]) baris.push(R[m]); });
    const fase = (k.ibuData || {}).fase;
    if (R.ibu && R.ibu[fase]) baris.push('Untuk ibu: ' + R.ibu[fase]);
    if (h.RJ >= 0.5 && R.RJ) baris.push(R.RJ);
    if (h.kategori === 'tinggi' && R.tinggi) baris.push(R.tinggi);
    if (h.kategori === 'rendah' && !baris.some(b => !b.startsWith('Untuk ibu')) && R.rendah) baris.unshift(R.rendah);
    return `Ibu ${k.ibu.split(' ')[0]}, berikut saran gizi untuk ${k.anak}:\n` + baris.map(b => '- ' + b).join('\n');
  }

  return { fakta, hitung, risiko, draf, kategori, cfText, KEYS };
})();
