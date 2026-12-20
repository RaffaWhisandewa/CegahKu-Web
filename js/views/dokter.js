/* views/dokter.js: tampilan untuk Dokter, Bidan, dan Pakar Kesehatan.
   N1 daftar konsultasi + status ketersediaan
   N2 data pasien (kurva, catatan makan) + catatan hasil konsultasi
   N3 balas chat + rujukan ke rumah sakit */
window.Views = window.Views || {};
(function () {
  const db = () => Store.db;
  const esc = UI.esc;
  const ORDER = { merah: 0, kuning: 1, hijau: 2 };
  const STATUS = { menunggu: 0, dibalas: 1, selesai: 2 };
  const PANGAN = ['Biji-bijian, umbi', 'Kacang-kacangan', 'Susu dan olahannya', 'Daging, ikan, unggas', 'Telur', 'Sayur dan buah vitamin A', 'Sayur dan buah lain'];

  const mine = () => db().konsultasi.filter(k => k.dokterId === App.user.id);
  const sorted = list => list.slice().sort((a, b) =>
    STATUS[a.status] - STATUS[b.status] || ORDER[a.risiko] - ORDER[b.risiko] || a.masuk.localeCompare(b.masuk));
  const find = id => db().konsultasi.find(k => k.id === id && k.dokterId === App.user.id);
  const online = () => db().ketersediaan[App.user.id] !== false;
  const myRujukan = () => db().rujukan.filter(r => r.dokterId === App.user.id).sort((a, b) => b.waktu.localeCompare(a.waktu));

  function selected() {
    let k = find(App.sel.konsul);
    if (!k) { k = sorted(mine())[0]; App.sel.konsul = k && k.id; }
    return k;
  }
  function filtered() {
    const f = App.filter;
    return sorted(mine()).filter(k => f === 'semua' || (f === 'menunggu' ? k.status === 'menunggu' : k.risiko === f));
  }

  const row = (k, active) => `
    <button class="row ${active ? 'is-active' : ''}" data-act="buka" data-id="${k.id}">
      <span class="stripe s-${k.risiko}"></span>
      <span class="row-main"><span class="row-title">${esc(k.anak)} · ${k.usiaBulan} bln</span><span class="row-sub">${esc(k.keluhan)}</span></span>
      <span class="row-meta"><span>${UI.ago(k.masuk)}</span>${UI.konsulStatus(k.status)}</span>
    </button>`;

  // ---------------- Dasbor ----------------
  function dasbor() {
    const list = sorted(mine());
    const top = list.find(k => k.status !== 'selesai');
    const nama = App.user.nama.split(' ').slice(0, 2).join(' ');
    const menunggu = list.filter(k => k.status === 'menunggu').length;
    const hero = top ? `
      <section class="hero glass">
        <div>
          <p class="eyebrow">Prioritas berikutnya</p>
          <h2>${esc(top.anak)}, ${top.usiaBulan} bulan</h2>
          <p class="muted">Ibu ${esc(top.ibu)} · ${esc(top.desa)}</p>
          <div style="margin-top:10px">${UI.risiko(top.risiko)}</div>
          <div class="hero-meta">
            <span>${UI.icon('clock')} Masuk ${UI.jam(top.masuk)} (${UI.ago(top.masuk)})</span>
            <span>${UI.icon('chat')} ${esc(top.keluhan)}</span>
          </div>
        </div>
        <div class="hero-side">
          <div class="ring"><div><b class="num">${menunggu}</b>menunggu<br>balasan</div></div>
          <button class="btn btn-primary" data-act="buka" data-id="${top.id}">Buka konsultasi</button>
        </div>
      </section>` : `<section class="hero glass"><div><p class="eyebrow">Prioritas berikutnya</p><h2>Semua konsultasi sudah selesai</h2></div></section>`;

    const catatan = mine().flatMap(k => (k.catatan || []).map(c => ({ ...c, anak: k.anak, id: k.id })))
      .sort((a, b) => b.waktu.localeCompare(a.waktu)).slice(0, 4);

    return `
      <header class="page-head">
        <div><p class="eyebrow">${UI.hariIni()}</p><h1>${UI.salam()}, ${esc(nama)}</h1></div>
        <span class="demo-tag">Data contoh fiktif</span>
      </header>
      ${hero}
      <nav class="quick" aria-label="Pintasan">
        <a class="quick-item" href="#konsultasi" data-act="filter" data-f="semua"><span class="circle">${UI.icon('chat')}</span>Konsultasi</a>
        <a class="quick-item" href="#konsultasi" data-act="filter" data-f="merah"><span class="circle" style="color:var(--merah)">${UI.icon('alert')}</span>Prioritas merah</a>
        <a class="quick-item" href="#rujukan"><span class="circle">${UI.icon('send')}</span>Rujukan</a>
        <button class="quick-item" data-act="toggle-online"><span class="circle" style="color:${online() ? 'var(--hijau)' : 'var(--muted)'}">${UI.icon('power')}</span>${online() ? 'Online' : 'Offline'}</button>
      </nav>
      <div class="grid-2">
        <section class="card glass">
          <div class="card-head"><h2>Konsultasi masuk</h2><a class="small" href="#konsultasi">Lihat semua</a></div>
          <div class="rows">${list.filter(k => k.status !== 'selesai').slice(0, 5).map(k => row(k, false)).join('') || '<p class="empty">Belum ada konsultasi.</p>'}</div>
        </section>
        <section class="card glass">
          <div class="card-head"><h2>Catatan konsultasi terakhir</h2></div>
          <div class="rows">${catatan.map(c => `<button class="row" data-act="buka" data-id="${c.id}"><span class="stripe s-biru"></span><span class="row-main"><span class="row-title">${esc(c.anak)}</span><span class="row-sub">${esc(c.teks)}</span></span><span class="row-meta">${UI.tgl(c.waktu)}</span></button>`).join('') || '<p class="empty">Belum ada catatan.</p>'}</div>
        </section>
      </div>`;
  }

  // ---------------- Konsultasi (N1 + N3) ----------------
  function konsultasi() {
    const k = selected();
    const chips = [['semua', 'Semua'], ['menunggu', 'Menunggu'], ['merah', 'Merah'], ['kuning', 'Kuning'], ['hijau', 'Hijau']]
      .map(([f, l]) => `<button class="chip ${App.filter === f ? 'is-on' : ''}" data-act="filter" data-f="${f}">${l}</button>`).join('');
    const list = filtered();
    const chat = !k ? '<section class="card glass"><p class="empty">Pilih konsultasi di sebelah kiri.</p></section>' : `
      <section class="card glass chat">
        <div class="card-head">
          <div><h2>${esc(k.anak)} · ${k.usiaBulan} bulan</h2><p class="muted small">Ibu ${esc(k.ibu)} · ${esc(k.desa)}</p></div>
          ${UI.konsulStatus(k.status)}
        </div>
        <div class="chat-thread" id="thread">
          ${k.pesan.map(m => m.dari === 'sistem'
            ? `<div class="bubble sys">${esc(m.teks)}</div>`
            : `<div class="bubble ${m.dari === 'dokter' ? 'me' : ''}">${esc(m.teks)}<time>${m.dari === 'dokter' ? 'Anda' : 'Ibu ' + esc(k.ibu.split(' ')[0])} · ${UI.jam(m.waktu)}</time></div>`).join('')}
        </div>
        ${k.status === 'selesai' ? '<p class="empty">Konsultasi ini sudah ditandai selesai.</p>' : `
        <form class="chat-form" data-form="balas">
          <label class="field"><span>Balasan untuk orang tua</span>
            <textarea id="balas-teks" name="teks" rows="3" placeholder="Tulis saran gizi atau perawatan dengan bahasa sederhana" required></textarea>
          </label>
          <div class="chat-actions">
            <button type="button" class="btn btn-ghost btn-sm" data-act="selesai">${UI.icon('check')} Tandai selesai</button>
            <button type="button" class="btn btn-sm" data-act="rujuk">${UI.icon('send')} Rujuk ke rumah sakit</button>
            <button type="submit" class="btn btn-primary btn-sm">${UI.icon('chat')} Kirim balasan</button>
          </div>
        </form>`}
      </section>`;
    return `
      <header class="page-head"><div><p class="eyebrow">Hanya pasien yang berkonsultasi dengan Anda</p><h1>Konsultasi</h1></div>
        <div class="quick" style="gap:6px">${chips}</div></header>
      <div class="split">
        <section class="card glass"><div class="card-head"><h3>${list.length} konsultasi</h3></div>
          <div class="rows compact">${list.map(x => row(x, k && x.id === k.id)).join('') || '<p class="empty">Tidak ada konsultasi dengan filter ini.</p>'}</div>
        </section>
        ${chat}
      </div>`;
  }

  // ---------------- Rujukan terkirim ----------------
  function rujukan() {
    const list = myRujukan();
    return `
      <header class="page-head"><div><p class="eyebrow">Diteruskan ke admin rumah sakit</p><h1>Rujukan terkirim</h1></div></header>
      <section class="card glass"><div class="table-wrap"><table>
        <thead><tr><th>Waktu</th><th>Pasien</th><th>Tujuan</th><th>Alasan</th><th>Status di RS</th></tr></thead>
        <tbody>${list.map(r => `<tr>
          <td class="num">${UI.tglJam(r.waktu)}</td>
          <td><b>${esc(r.anak)}</b><span class="sub">Ibu ${esc(r.ibu)}</span></td>
          <td>${esc(r.poli)}<span class="sub">${esc(r.urgensi)}</span></td>
          <td>${esc(r.alasan)}</td>
          <td>${UI.rujStatus(r.status)}</td></tr>`).join('') || '<tr><td colspan="5"><p class="empty">Belum ada rujukan.</p></td></tr>'}
        </tbody></table></div></section>`;
  }

  // ---------------- Panel kanan ----------------
  function panelStatus() {
    const on = online();
    return `<section class="card glass">
      <div class="card-head"><h3>Status ketersediaan</h3></div>
      <button class="toggle" data-act="toggle-online" aria-pressed="${on}">
        <span><b>${on ? 'Online' : 'Offline'}</b><br><span class="muted small">${on ? 'Pasien melihat Anda siap menjawab.' : 'Pasien diberi tahu balasan bisa lebih lama.'}</span></span>
        <span class="switch"></span>
      </button></section>`;
  }
  function panelRingkas() {
    const list = mine();
    return `<section class="card glass"><div class="card-head"><h3>Ringkasan hari ini</h3></div><div class="tiles">
      <div class="tile"><span>Menunggu</span><b>${list.filter(k => k.status === 'menunggu').length}</b></div>
      <div class="tile"><span>Merah</span><b style="color:var(--merah)">${list.filter(k => k.risiko === 'merah' && k.status !== 'selesai').length}</b></div>
      <div class="tile"><span>Rujukan</span><b>${myRujukan().length}</b></div></div></section>`;
  }
  function cariHasil(q) {
    q = q.trim().toLowerCase();
    const list = sorted(mine()).filter(k => !q || (k.anak + ' ' + k.ibu + ' ' + k.desa).toLowerCase().includes(q)).slice(0, 6);
    return list.map(k => `<button class="row" data-act="buka" data-id="${k.id}"><span class="stripe s-${k.risiko}"></span><span class="row-main"><span class="row-title">${esc(k.anak)}</span><span class="row-sub">Ibu ${esc(k.ibu)} · ${esc(k.desa)}</span></span><span class="row-meta">${k.usiaBulan} bln</span></button>`).join('') || '<p class="empty">Pasien tidak ditemukan.</p>';
  }
  function panelCari() {
    return `<section class="card glass"><div class="card-head"><h3>Cari pasien</h3></div>
      <label class="search"><input id="cari-pasien" class="input" placeholder="Nama anak, ibu, atau desa" aria-label="Cari pasien" value="${esc(App.query)}">${UI.icon('search')}</label>
      <div class="rows" id="cari-hasil">${cariHasil(App.query)}</div></section>`;
  }

  // N2: data pasien yang sedang dibuka
  function panelPasien() {
    const k = selected();
    if (!k) return panelStatus();
    const last = k.kurva[k.kurva.length - 1];
    const beragam = k.makan.length >= 4;
    return `
      <section class="card glass">
        <div class="card-head"><h3>Data pasien</h3>${UI.risiko(k.risiko)}</div>
        <dl class="kv">
          <dt>Anak</dt><dd>${esc(k.anak)} (${k.jk === 'L' ? 'laki-laki' : 'perempuan'}), ${k.usiaBulan} bulan</dd>
          <dt>Ibu</dt><dd>${esc(k.ibu)}, tinggi ${k.tinggiIbu} cm</dd>
          <dt>Saat lahir</dt><dd>${k.lahir.bb} kg · ${k.lahir.pb} cm · ${k.lahir.usiaKehamilan} minggu</dd>
          <dt>Desa</dt><dd>${esc(k.desa)}</dd>
        </dl>
        ${k.izinData ? '<p class="consent">Orang tua mengizinkan kurva dan catatan makan dibagikan untuk konsultasi ini.</p>' : ''}
      </section>
      <section class="card glass chart">
        <div class="card-head"><h3>Tinggi badan menurut umur</h3><span class="muted small num">${last.tb} cm</span></div>
        ${UI.growthChart(k.kurva)}
        <p class="muted small">Z-score standar WHO. Di bawah −2 SD berarti pendek (stunting). Data contoh.</p>
      </section>
      <section class="card glass">
        <div class="card-head"><h3>Makan kemarin</h3><span class="pill ${beragam ? 'p-hijau' : 'p-merah'}">${k.makan.length} dari 7 kelompok</span></div>
        <ul class="food">${PANGAN.map((p, i) => `<li class="${k.makan.includes(i) ? 'yes' : ''}">${p}</li>`).join('')}</ul>
        <p class="muted small">${beragam ? 'Cukup beragam (4 kelompok atau lebih).' : 'Kurang beragam: kurang dari 4 kelompok pangan.'}</p>
      </section>
      <section class="card glass">
        <div class="card-head"><h3>Catatan hasil konsultasi</h3></div>
        ${(k.catatan || []).slice().reverse().map(c => `<div class="note">${esc(c.teks)}<small>${esc(c.oleh)} · ${UI.tglJam(c.waktu)}</small></div>`).join('') || '<p class="muted small">Belum ada catatan untuk anak ini.</p>'}
        <form data-form="catatan" class="chat-form">
          <textarea id="catatan-teks" name="teks" class="input" rows="3" placeholder="Ringkas keluhan, penilaian, dan saran" aria-label="Catatan baru" required></textarea>
          <button class="btn btn-sm" type="submit">Simpan catatan</button>
        </form>
      </section>`;
  }

  // ---------------- Modal rujukan ----------------
  function bukaRujuk() {
    const k = selected(); if (!k) return;
    UI.modal(`
      <form data-form="rujuk" class="chat-form" style="gap:14px">
        <div><h2>Rujuk ${esc(k.anak)} ke rumah sakit</h2><p class="muted small">Rujukan masuk ke admin registrasi RS Mitra Sehat agar pendaftaran disiapkan lebih dulu.</p></div>
        <label class="field"><span>Poli tujuan</span><select id="rujuk-poli" name="poli"><option>Poli Anak</option><option>Poli Gizi Klinik</option><option>Poli Kandungan</option></select></label>
        <label class="field"><span>Urgensi</span><select id="rujuk-urgensi" name="urgensi"><option>Biasa (1 sampai 3 hari)</option><option>Segera (hari ini)</option></select></label>
        <label class="field"><span>Alasan rujukan</span><textarea id="rujuk-alasan" name="alasan" rows="3" required>${k.risiko === 'merah' ? 'Tinggi badan di bawah −2 SD dan kurva terus melambat; perlu pemeriksaan langsung.' : ''}</textarea></label>
        <div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="tutup-modal">Batal</button><button type="submit" class="btn btn-primary">Kirim rujukan</button></div>
      </form>`);
  }

  // ---------------- Aksi ----------------
  function act(name, d) {
    const k = selected();
    switch (name) {
      case 'buka':
        App.sel.konsul = d.id;
        if (location.hash !== '#konsultasi') { location.hash = 'konsultasi'; return false; }
        return;
      case 'filter': App.filter = d.f; return;
      case 'toggle-online':
        db().ketersediaan[App.user.id] = !online();
        UI.toast(online() ? 'Anda online. Pasien melihat Anda siap menjawab.' : 'Anda offline.');
        return;
      case 'rujuk': bukaRujuk(); return false;
      case 'selesai': if (k) { k.status = 'selesai'; UI.toast('Konsultasi ditandai selesai.'); } return;
    }
    return false;
  }

  function submit(name, f) {
    const k = selected();
    const text = (f.elements.teks || f.elements.alasan || {}).value?.trim();
    if (!k || !text) return false;
    if (name === 'balas') {
      k.pesan.push({ dari: 'dokter', teks: text, waktu: Store.now() });
      k.status = 'dibalas';
      UI.toast('Balasan terkirim ke orang tua.');
    } else if (name === 'catatan') {
      k.catatan = k.catatan || [];
      k.catatan.push({ teks: text, oleh: App.user.nama, waktu: Store.now() });
      UI.toast('Catatan tersimpan.');
    } else if (name === 'rujuk') {
      const poli = f.elements.poli.value, urgensi = f.elements.urgensi.value.split(' (')[0];
      db().rujukan.push({ id: Store.uid('r'), konsulId: k.id, dokterId: App.user.id, dari: App.user.nama, ibu: k.ibu, anak: k.anak, usiaBulan: k.usiaBulan, kontak: k.kontak, poli, urgensi, alasan: text, waktu: Store.now(), status: 'Menunggu' });
      k.pesan.push({ dari: 'sistem', teks: `Rujukan ke ${poli} (${urgensi.toLowerCase()}) dikirim ke admin rumah sakit.`, waktu: Store.now() });
      UI.closeModal();
      UI.toast('Rujukan terkirim ke admin rumah sakit.');
    }
  }

  Views.dokter = {
    label: 'Klinik',
    menu: [
      { id: 'dasbor', label: 'Dasbor', icon: 'grid' },
      { id: 'konsultasi', label: 'Konsultasi', icon: 'chat', badge: () => mine().filter(k => k.status === 'menunggu').length },
      { id: 'rujukan', label: 'Rujukan terkirim', icon: 'send' }
    ],
    render: r => ({ dasbor, konsultasi, rujukan }[r]()),
    side: r => r === 'konsultasi' ? panelPasien() : panelStatus() + panelCari() + panelRingkas(),
    after: () => { const t = document.getElementById('thread'); if (t) t.scrollTop = t.scrollHeight; },
    search: q => { App.query = q; const el = document.getElementById('cari-hasil'); if (el) el.innerHTML = cariHasil(q); },
    act, submit
  };
})();
