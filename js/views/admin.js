/* views/admin.js: tampilan untuk Admin Rumah Sakit (bagian registrasi).
   A1 kelola akun tenaga kesehatan (buat, ubah, nonaktifkan, hapus) dan izin "kelola aturan" SPK
   A2 memantau SOS aktif dan memperbarui status penjemputan
   A3 memantau rujukan masuk dari tenaga kesehatan (hanya dipantau, tidak ditindaklanjuti di sini)
   A4 riwayat SOS selesai
   Admin tidak melihat kurva, hasil SPK, atau riwayat gizi pasien. */
window.Views = window.Views || {};
(function () {
  const db = () => Store.db;
  const esc = UI.esc;
  const ALUR = ['Baru', 'Diterima', 'Ambulans berangkat', 'Pasien dijemput', 'Selesai'];
  const TOMBOL = { 'Diterima': 'Terima', 'Ambulans berangkat': 'Ambulans berangkat', 'Pasien dijemput': 'Pasien dijemput', 'Selesai': 'Selesai' };
  const RUJ_ALUR = ['Menunggu', 'Pendaftaran siap', 'Pasien tiba'];
  const AKUN_ROLE = 'nakes';
  const JABATAN = ['Dokter spesialis anak', 'Dokter umum', 'Bidan', 'Ahli gizi'];
  const nakesAkun = () => db().akun.filter(a => a.role === AKUN_ROLE && a.rsId === App.user.rsId);
  const beban = id => db().konsultasi.filter(k => k.nakesId === id).length + db().rujukan.filter(r => r.nakesId === id).length;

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


  // ---------------- Kelola akun tenaga kesehatan (A1) ----------------
  function akun() {
    const list = nakesAkun();
    return `
      <header class="page-head"><div><p class="eyebrow">${esc(App.user.jabatan)}</p><h1>Akun tenaga kesehatan</h1></div>
        <button class="btn btn-primary" data-act="akun-baru">${UI.icon('plus')} Tambah akun</button></header>
      <section class="card glass"><div class="table-wrap"><table>
        <thead><tr><th>Nama</th><th>Email</th><th>Jabatan</th><th>Status</th><th>Kelola aturan SPK</th><th></th></tr></thead>
        <tbody>${list.map(a => `<tr class="${a.aktif === false ? 'off' : ''}">
          <td><b>${esc(a.nama)}</b><span class="sub">${beban(a.id)} konsultasi dan rujukan</span></td>
          <td>${esc(a.email)}</td><td>${esc(a.jabatan)}</td>
          <td><button class="chip ${a.aktif === false ? '' : 'is-on'}" data-act="akun-aktif" data-id="${esc(a.id)}" title="Klik untuk mengubah status">${a.aktif === false ? 'Nonaktif' : 'Aktif'}</button></td>
          <td><button class="toggle mini" data-act="akun-izin" data-id="${esc(a.id)}" aria-pressed="${!!a.kelolaAturan}" aria-label="Izin kelola aturan ${esc(a.nama)}"><span class="switch"></span></button></td>
          <td class="aksi"><button class="btn btn-sm btn-ghost" data-act="akun-ubah" data-id="${esc(a.id)}" title="Ubah akun" aria-label="Ubah ${esc(a.nama)}">${UI.icon('edit')}</button>
            <button class="btn btn-sm btn-ghost" data-act="akun-hapus" data-id="${esc(a.id)}" title="Hapus akun" aria-label="Hapus ${esc(a.nama)}">${UI.icon('trash')}</button></td></tr>`).join('') || '<tr><td colspan="6"><p class="empty">Belum ada akun tenaga kesehatan.</p></td></tr>'}
        </tbody></table></div>
        <p class="muted small">Pakar sudah termasuk tenaga kesehatan. Akun dengan izin kelola aturan bisa mengubah variabel, aturan, dan nilai CF SPK. Akun yang dinonaktifkan tidak bisa masuk. Akun yang masih memegang konsultasi sebaiknya dinonaktifkan, bukan dihapus.</p></section>`;
  }

  function modalAkun(id) {
    const a = id ? nakesAkun().find(x => x.id === id) : null;
    UI.modal(`<form data-form="akun" class="chat-form" style="gap:12px" data-id="${esc(id || '')}">
      <div><h2>${a ? 'Ubah akun' : 'Tambah akun tenaga kesehatan'}</h2>
        <p class="muted small">${a ? 'Kosongkan kata sandi bila tidak diubah.' : 'Tenaga kesehatan masuk lewat website dengan email dan kata sandi ini.'}</p></div>
      <label class="field"><span>Nama lengkap dan gelar</span><input name="nama" value="${esc(a ? a.nama : '')}" required placeholder="dr. Nama Lengkap"></label>
      <label class="field"><span>Email</span><input name="email" type="email" value="${esc(a ? a.email : '')}" required placeholder="nama@cegahku.id"></label>
      <label class="field"><span>Jabatan</span><select name="jabatan">${JABATAN.map(j => `<option ${a && a.jabatan === j ? 'selected' : ''}>${j}</option>`).join('')}</select></label>
      <label class="field"><span>Kata sandi ${a ? '(baru)' : ''}</span><input name="password" type="password" autocomplete="new-password" ${a ? '' : 'required'} minlength="6" placeholder="${a ? 'Biarkan kosong' : 'Minimal 6 karakter'}"></label>
      <label class="cek"><input type="checkbox" name="izin" ${a && a.kelolaAturan ? 'checked' : ''}><span>Boleh kelola aturan SPK</span></label>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="tutup-modal">Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div>
    </form>`);
  }

  // ---------------- Rujukan masuk (A3) ----------------
  function rujukan() {
    const list = rujMasuk();
    return `
      <header class="page-head"><div><p class="eyebrow">Dari tenaga kesehatan · dipantau saja</p><h1>Rujukan masuk</h1></div></header>
      <section class="card glass"><div class="table-wrap"><table>
        <thead><tr><th>Masuk</th><th>Pasien</th><th>Tujuan</th><th>Perujuk dan alasan</th><th>Status</th></tr></thead>
        <tbody>${list.map(r => `<tr>
            <td class="num">${UI.tglJam(r.waktu)}</td>
            <td><b>${esc(r.anak)}</b>, ${r.usiaBulan} bln<span class="sub">Ibu ${esc(r.ibu)} · ${esc(r.kontak)}</span></td>
            <td>${esc(r.poli)}<span class="sub" style="${r.urgensi === 'Segera' ? 'color:var(--merah);font-weight:600' : ''}">${esc(r.urgensi)}</span></td>
            <td>${esc(r.dari)}<span class="sub">${esc(r.alasan)}</span></td>
            <td>${UI.rujStatus(r.status)}</td></tr>`).join('') || '<tr><td colspan="5"><p class="empty">Belum ada rujukan.</p></td></tr>'}
        </tbody></table></div>
        <p class="muted small">Admin hanya memantau. Pendaftaran pasien rujukan ditindaklanjuti petugas poli di sistem rumah sakit.</p></section>`;
  }

  // ---------------- Riwayat SOS (A4) ----------------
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
      <div class="card-head"><h3>Rujukan menunggu</h3>${list.length ? `<span class="badge">${list.length}</span>` : ''}</div>
      <div class="rows">${list.slice(0, 4).map(r => `
        <div class="row" style="cursor:default"><span class="stripe s-${r.urgensi === 'Segera' ? 'merah' : 'kuning'}"></span>
          <span class="row-main"><span class="row-title">${esc(r.anak)} → ${esc(r.poli)}</span><span class="row-sub">${esc(r.dari)} · ${UI.ago(r.waktu)}</span></span>
          <span class="row-meta">${esc(r.urgensi)}</span></div>`).join('') || '<p class="empty">Tidak ada rujukan menunggu.</p>'}</div>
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
      <button class="btn btn-ghost btn-sm" data-act="ruj-simulasi">${UI.icon('inbox')} Simulasikan status rujukan maju</button>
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
      case 'ruj-simulasi': {
        // Demo: di sistem asli status rujukan datang dari sistem RS. Admin hanya memantau.
        const r = rujMasuk().find(x => RUJ_ALUR.indexOf(x.status) < RUJ_ALUR.length - 1);
        if (!r) { UI.toast('Semua rujukan sudah tiba.'); return false; }
        r.status = RUJ_ALUR[RUJ_ALUR.indexOf(r.status) + 1]; UI.toast(`Rujukan ${r.anak}: ${r.status.toLowerCase()}.`);
        return;
      }
      case 'akun-baru': modalAkun(); return false;
      case 'akun-ubah': modalAkun(d.id); return false;
      case 'akun-aktif': {
        const a = nakesAkun().find(x => x.id === d.id); if (!a) return false;
        a.aktif = a.aktif === false; UI.toast(`Akun ${a.nama} ${a.aktif ? 'diaktifkan' : 'dinonaktifkan'}.`); return;
      }
      case 'akun-izin': {
        const a = nakesAkun().find(x => x.id === d.id); if (!a) return false;
        a.kelolaAturan = !a.kelolaAturan;
        UI.toast(`${a.nama}: ${a.kelolaAturan ? 'boleh' : 'tidak boleh'} kelola aturan SPK.`); return;
      }
      case 'akun-hapus': {
        const a = nakesAkun().find(x => x.id === d.id); if (!a) return false;
        if (beban(a.id)) { UI.toast(`${a.nama} masih memegang ${beban(a.id)} konsultasi atau rujukan. Nonaktifkan saja akunnya.`); return false; }
        UI.confirmBox(`Hapus akun ${a.nama}?`, 'Akun ini tidak bisa masuk lagi dan tidak bisa dikembalikan.', 'akun-hapus-ya', { id: a.id });
        return false;
      }
      case 'akun-hapus-ya': {
        const a = nakesAkun().find(x => x.id === d.id); if (!a || beban(a.id)) return false;
        db().akun = db().akun.filter(x => x.id !== a.id); UI.closeModal(); UI.toast('Akun dihapus.'); return;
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

  function submit(name, f) {
    if (name !== 'akun') return false;
    const nama = f.elements.nama.value.trim(), email = f.elements.email.value.trim().toLowerCase(), pw = f.elements.password.value;
    const a = f.dataset.id ? nakesAkun().find(x => x.id === f.dataset.id) : null;
    if (!nama || !/^\S+@\S+\.\S+$/.test(email)) { UI.toast('Isi nama dan email dengan benar.'); return false; }
    if (db().akun.some(x => x.email === email && x !== a)) { UI.toast('Email itu sudah dipakai akun lain.'); return false; }
    if (!a && pw.length < 6) { UI.toast('Kata sandi minimal 6 karakter.'); return false; }
    if (pw && pw.length < 6) { UI.toast('Kata sandi minimal 6 karakter.'); return false; }
    const data = { nama, email, jabatan: f.elements.jabatan.value, kelolaAturan: f.elements.izin.checked };
    if (a) { Object.assign(a, data); if (pw) a.password = pw; }
    else db().akun.push({ id: Store.uid('nk'), role: AKUN_ROLE, aktif: true, rsId: App.user.rsId, password: pw, ...data });
    UI.closeModal(); UI.toast(a ? 'Akun diperbarui.' : 'Akun tenaga kesehatan dibuat.'); return;
  }

  Views.admin = {
    label: 'RS',
    menu: () => [
      { id: 'dasbor', label: 'SOS aktif', icon: 'ambulance', badge: () => aktif().filter(s => s.status === 'Baru').length },
      { id: 'rujukan', label: 'Rujukan masuk', icon: 'inbox', badge: () => db().rujukan.filter(r => r.status === 'Menunggu').length },
      { id: 'akun', label: 'Akun nakes', icon: 'users' },
      { id: 'riwayat', label: 'Riwayat SOS', icon: 'history' }
    ],
    render: r => ({ dasbor, rujukan, akun, riwayat }[r]()),
    side: r => (r === 'rujukan' || r === 'akun' ? '' : panelRujukan()) + panelRingkas() + panelSimulasi(),
    act, submit
  };
})();
