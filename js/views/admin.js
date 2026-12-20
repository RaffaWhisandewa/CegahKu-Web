/* views/admin.js: tampilan untuk Admin Rumah Sakit (bagian registrasi).
   A1 daftar, detail, dan status SOS aktif
   A2 rujukan masuk dari tenaga kesehatan
   A3 riwayat SOS selesai
   Admin tidak melihat kurva atau riwayat gizi pasien. */
window.Views = window.Views || {};
(function () {
  const db = () => Store.db;
  const esc = UI.esc;
  const ALUR = ['Baru', 'Diterima', 'Ambulans berangkat', 'Pasien dijemput', 'Selesai'];
  const TOMBOL = { 'Diterima': 'Terima', 'Ambulans berangkat': 'Ambulans berangkat', 'Pasien dijemput': 'Pasien dijemput', 'Selesai': 'Selesai' };
  const RUJ_ALUR = ['Menunggu', 'Pendaftaran siap', 'Pasien tiba'];
  const RUJ_TOMBOL = { 'Pendaftaran siap': 'Pendaftaran siap', 'Pasien tiba': 'Pasien sudah tiba' };

  const aktif = () => db().sos.filter(s => s.status !== 'Selesai')
    .sort((a, b) => (a.status !== 'Baru') - (b.status !== 'Baru') || b.waktu.localeCompare(a.waktu));
  const selesai = () => db().sos.filter(s => s.status === 'Selesai').sort((a, b) => b.selesai.localeCompare(a.selesai));
  const rujMasuk = () => db().rujukan.slice().sort((a, b) =>
    RUJ_ALUR.indexOf(a.status) - RUJ_ALUR.indexOf(b.status) || b.waktu.localeCompare(a.waktu));

  function selected() {
    let s = db().sos.find(x => x.id === App.sel.sos && x.status !== 'Selesai');
    if (!s) { s = aktif()[0]; App.sel.sos = s && s.id; }
    return s;
  }
  const stripe = s => s.status === 'Baru' ? 'merah' : s.status === 'Diterima' ? 'kuning' : 'biru';
  const sosRow = (s, on) => `
    <button class="row ${on ? 'is-active' : ''}" data-act="pilih-sos" data-id="${s.id}">
      <span class="stripe s-${stripe(s)}"></span>
      <span class="row-main"><span class="row-title">${esc(s.pasien)}</span><span class="row-sub">${esc(s.kondisi)} · ${esc(s.desa)}</span></span>
      <span class="row-meta"><span>${UI.jam(s.waktu)}</span>${UI.sosStatus(s.status)}</span>
    </button>`;

  // ---------------- Dasbor SOS ----------------
  function dasbor() {
    const list = aktif();
    const baru = list.filter(s => s.status === 'Baru');
    const s = selected();
    const hero = baru.length ? `
      <section class="hero glass alert">
        <div>
          <p class="eyebrow" style="color:var(--merah);font-weight:700">SOS baru belum diterima</p>
          <h2>${esc(baru[0].pasien)}</h2>
          <p class="muted">${esc(baru[0].kondisi)} · ${esc(baru[0].alamat)}, ${esc(baru[0].desa)}</p>
          <div class="hero-meta">
            <span>${UI.icon('clock')} Masuk ${UI.jam(baru[0].waktu)} (${UI.ago(baru[0].waktu)})</span>
            <span>${UI.icon('phone')} ${esc(baru[0].kontak)}</span>
          </div>
        </div>
        <div class="hero-side">
          <div class="ring pulse" style="color:var(--merah)"><div><b class="num" style="color:var(--merah)">${baru.length}</b>SOS<br>baru</div></div>
          <button class="btn btn-danger" data-act="terima" data-id="${baru[0].id}">${UI.icon('check')} Terima SOS</button>
        </div>
      </section>` : `
      <section class="hero glass">
        <div><p class="eyebrow">Tidak ada SOS baru</p><h2>${list.length ? list.length + ' penjemputan sedang berjalan' : 'Semua penjemputan selesai'}</h2>
        <p class="muted">SOS baru akan muncul di sini dengan bunyi peringatan.</p></div>
        <div class="hero-side"><div class="ring"><div><b class="num">${list.length}</b>aktif</div></div></div>
      </section>`;

    const detail = !s ? '<section class="card glass"><p class="empty">Tidak ada SOS aktif.</p></section>' : (() => {
      const idx = ALUR.indexOf(s.status);
      const steps = ALUR.slice(1).map((st, i) => {
        const pos = i + 1;
        const waktu = (s.log.find(l => l.status === st) || {}).waktu;
        if (pos <= idx) return `<div class="step done">${UI.icon('check').replace('<svg', '<svg width="16" height="16"')}${esc(st)}<small>${waktu ? UI.jam(waktu) : ''}</small></div>`;
        if (pos === idx + 1) return `<button class="step next ${st === 'Diterima' ? 'danger' : ''}" data-act="maju" data-id="${s.id}">${esc(TOMBOL[st])}<small>langkah berikut</small></button>`;
        return `<div class="step">${esc(st)}<small>belum</small></div>`;
      }).join('');
      return `
        <section class="card glass">
          <div class="card-head"><div><h2>${esc(s.pasien)}</h2><p class="muted small">${esc(s.kondisi)} · masuk ${UI.tglJam(s.waktu)}</p></div>${UI.sosStatus(s.status)}</div>
          <dl class="kv">
            <dt>Kontak</dt><dd class="num">${esc(s.kontak)}</dd>
            <dt>Alamat</dt><dd>${esc(s.alamat)}, ${esc(s.desa)}</dd>
            <dt>Catatan</dt><dd>${esc(s.catatan || '–')}</dd>
          </dl>
          <div class="map">${UI.map(s)}</div>
          <div class="steps">${steps}</div>
          <p class="muted small">Setiap perubahan status langsung terlihat di aplikasi pasien.</p>
        </section>`;
    })();

    return `
      <header class="page-head">
        <div><p class="eyebrow">${UI.hariIni()}</p><h1>SOS aktif</h1></div>
        <span class="demo-tag">Data contoh fiktif</span>
      </header>
      ${hero}
      <div class="split">
        <section class="card glass"><div class="card-head"><h3>${list.length} SOS aktif</h3></div>
          <div class="rows compact">${list.map(x => sosRow(x, s && x.id === s.id)).join('') || '<p class="empty">Tidak ada SOS aktif.</p>'}</div>
        </section>
        ${detail}
      </div>`;
  }

  // ---------------- Rujukan masuk (A2) ----------------
  function rujukan() {
    const list = rujMasuk();
    return `
      <header class="page-head"><div><p class="eyebrow">Dari dokter, bidan, dan pakar kesehatan</p><h1>Rujukan masuk</h1></div></header>
      <section class="card glass"><div class="table-wrap"><table>
        <thead><tr><th>Masuk</th><th>Pasien</th><th>Tujuan</th><th>Perujuk dan alasan</th><th>Status</th><th></th></tr></thead>
        <tbody>${list.map(r => {
          const next = RUJ_ALUR[RUJ_ALUR.indexOf(r.status) + 1];
          return `<tr>
            <td class="num">${UI.tglJam(r.waktu)}</td>
            <td><b>${esc(r.anak)}</b>, ${r.usiaBulan} bln<span class="sub">Ibu ${esc(r.ibu)} · ${esc(r.kontak)}</span></td>
            <td>${esc(r.poli)}<span class="sub" style="${r.urgensi === 'Segera' ? 'color:var(--merah);font-weight:600' : ''}">${esc(r.urgensi)}</span></td>
            <td>${esc(r.dari)}<span class="sub">${esc(r.alasan)}</span></td>
            <td>${UI.rujStatus(r.status)}</td>
            <td>${next ? `<button class="btn btn-sm" data-act="ruj-maju" data-id="${r.id}">${RUJ_TOMBOL[next]}</button>` : ''}</td></tr>`;
        }).join('') || '<tr><td colspan="6"><p class="empty">Belum ada rujukan.</p></td></tr>'}
        </tbody></table></div></section>`;
  }

  // ---------------- Riwayat SOS (A3) ----------------
  function riwayat() {
    const list = selesai();
    return `
      <header class="page-head"><div><p class="eyebrow">Arsip untuk laporan</p><h1>Riwayat SOS</h1></div></header>
      <section class="card glass"><div class="table-wrap"><table>
        <thead><tr><th>Masuk</th><th>Pasien</th><th>Kondisi</th><th>Diterima dalam</th><th>Dijemput dalam</th><th>Status akhir</th></tr></thead>
        <tbody>${list.map(s => {
          const t = st => (s.log.find(l => l.status === st) || {}).waktu;
          const dur = st => t(st) ? UI.menit(s.waktu, t(st)) + ' mnt' : '–';
          return `<tr>
            <td class="num">${UI.tglJam(s.waktu)}</td>
            <td><b>${esc(s.pasien)}</b><span class="sub">${esc(s.desa)}</span></td>
            <td>${esc(s.kondisi)}</td>
            <td class="num">${dur('Diterima')}</td>
            <td class="num">${dur('Pasien dijemput')}</td>
            <td>${UI.sosStatus('Selesai')}</td></tr>`;
        }).join('') || '<tr><td colspan="6"><p class="empty">Belum ada SOS selesai.</p></td></tr>'}
        </tbody></table></div></section>`;
  }

  // ---------------- Panel kanan ----------------
  function panelRujukan() {
    const list = rujMasuk().filter(r => r.status === 'Menunggu');
    return `<section class="card glass">
      <div class="card-head"><h3>Rujukan masuk</h3>${list.length ? `<span class="badge">${list.length}</span>` : ''}</div>
      <div class="rows">${list.slice(0, 4).map(r => `
        <div class="row" style="cursor:default"><span class="stripe s-${r.urgensi === 'Segera' ? 'merah' : 'kuning'}"></span>
          <span class="row-main"><span class="row-title">${esc(r.anak)} → ${esc(r.poli)}</span><span class="row-sub">${esc(r.dari)} · ${UI.ago(r.waktu)}</span></span>
          <button class="btn btn-sm" data-act="ruj-maju" data-id="${r.id}">Siapkan</button></div>`).join('') || '<p class="empty">Tidak ada rujukan menunggu.</p>'}</div>
      <a class="small" href="#rujukan">Lihat semua rujukan</a></section>`;
  }
  function panelRingkas() {
    const hariIni = new Date().toDateString();
    return `<section class="card glass"><div class="card-head"><h3>Ringkasan</h3></div><div class="tiles">
      <div class="tile"><span>SOS baru</span><b style="color:var(--merah)">${aktif().filter(s => s.status === 'Baru').length}</b></div>
      <div class="tile"><span>Berjalan</span><b>${aktif().filter(s => s.status !== 'Baru').length}</b></div>
      <div class="tile"><span>Selesai</span><b>${selesai().filter(s => new Date(s.selesai).toDateString() === hariIni).length}</b></div></div></section>`;
  }
  function panelSimulasi() {
    return `<section class="card glass">
      <div class="card-head"><h3>Uji coba</h3><span class="demo-tag">Demo</span></div>
      <p class="muted small">Kirim SOS contoh seolah dari aplikasi pasien, untuk melihat peringatan dan alur status.</p>
      <button class="btn" data-act="simulasi">${UI.icon('alert')} Simulasikan SOS masuk</button>
      <button class="btn btn-ghost btn-sm" data-act="reset">${UI.icon('refresh')} Kembalikan data contoh</button></section>`;
  }

  // ---------------- Aksi ----------------
  const CONTOH = [
    { pasien: 'Nur Aisyah', kontak: '0812-0000-2201', kondisi: 'Persalinan', alamat: 'RT 02/RW 05', desa: 'Desa Tegalsari', catatan: 'Ketuban pecah, usia kehamilan 39 minggu.', x: 22, y: 78 },
    { pasien: 'Lestari Wulandari', kontak: '0812-0000-2202', kondisi: 'Kejadian darurat', alamat: 'Dusun Krajan', desa: 'Desa Mekarsari', catatan: 'Anak demam tinggi dan kejang.', x: 60, y: 92 },
    { pasien: 'Yuni Kartika', kontak: '0812-0000-2203', kondisi: 'Persalinan', alamat: 'RT 07/RW 01', desa: 'Desa Sidomulyo', catatan: 'Kontraksi tiap 5 menit.', x: 10, y: 30 }
  ];

  function act(name, d) {
    const s = db().sos.find(x => x.id === d.id);
    switch (name) {
      case 'pilih-sos': App.sel.sos = d.id; return;
      case 'terima':
      case 'maju': {
        if (!s) return false;
        const next = name === 'terima' ? 'Diterima' : ALUR[ALUR.indexOf(s.status) + 1];
        if (!next || ALUR.indexOf(next) <= ALUR.indexOf(s.status)) return false;
        s.status = next; s.log.push({ status: next, waktu: Store.now() });
        App.sel.sos = s.id;
        if (next === 'Selesai') { s.selesai = Store.now(); UI.toast('SOS selesai dan dipindah ke riwayat.'); }
        else UI.toast(`Status "${next}" terkirim ke pasien.`);
        return;
      }
      case 'ruj-maju': {
        const r = db().rujukan.find(x => x.id === d.id); if (!r) return false;
        const next = RUJ_ALUR[RUJ_ALUR.indexOf(r.status) + 1]; if (!next) return false;
        r.status = next; UI.toast(`Rujukan ${r.anak}: ${next.toLowerCase()}.`);
        return;
      }
      case 'simulasi': {
        const n = db().sos.length;
        const c = CONTOH[n % CONTOH.length];
        const t = Store.now();
        db().sos.push({ id: Store.uid('s'), ...c, waktu: t, status: 'Baru', log: [{ status: 'Baru', waktu: t }] });
        UI.beep(); UI.toast('SOS baru masuk dari ' + c.pasien + '.');
        if (location.hash && location.hash !== '#dasbor') { location.hash = 'dasbor'; return false; }
        return;
      }
      case 'reset': Store.reset().then(() => { App.sel = {}; render(); UI.toast('Data contoh dikembalikan.'); }); return false;
    }
    return false;
  }

  Views.admin = {
    label: 'RS',
    menu: [
      { id: 'dasbor', label: 'SOS aktif', icon: 'ambulance', badge: () => aktif().filter(s => s.status === 'Baru').length },
      { id: 'rujukan', label: 'Rujukan masuk', icon: 'inbox', badge: () => db().rujukan.filter(r => r.status === 'Menunggu').length },
      { id: 'riwayat', label: 'Riwayat SOS', icon: 'history' }
    ],
    render: r => ({ dasbor, rujukan, riwayat }[r]()),
    side: r => (r === 'rujukan' ? '' : panelRujukan()) + panelRingkas() + panelSimulasi(),
    act, submit: () => false
  };
})();
