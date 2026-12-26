/* views/nakes.js: tampilan untuk tenaga kesehatan (dokter, bidan, ahli gizi). Peran pakar sudah digabung ke sini.
   N1 antrean konsultasi diurutkan menurut hasil SPK + status ketersediaan
   N2 tinjau hasil SPK, data pasien, data ibu (diisi nakes), catatan hasil konsultasi
   N3 setujui atau ubah rekomendasi, kirim ke orang tua; baru setelah itu chat terbuka; rujukan ke RS
   N5 kelola aturan SPK (variabel, aturan JIKA-MAKA, CF pakar, teks rekomendasi),
      hanya untuk akun yang diberi izin oleh admin rumah sakit. */
window.Views = window.Views || {};
(function () {
  const db = () => Store.db;
  const esc = UI.esc;
  const ORDER = { merah: 0, kuning: 1, hijau: 2 };
  const STATUS = { tinjau: 0, menunggu: 1, dibalas: 2, selesai: 3 };
  const PANGAN = ['Biji-bijian, umbi', 'Kacang-kacangan', 'Susu dan olahannya', 'Daging, ikan, unggas', 'Telur', 'Sayur dan buah vitamin A', 'Sayur dan buah lain'];
  const FASE = { hamil: 'Hamil', nifas: 'Nifas', menyusui: 'Menyusui' };
  const KELOMPOK = ['Antropometri', 'Riwayat lahir', 'Penyakit anak', 'Lingkungan', 'Asupan anak', 'Data ibu'];
  const SUMBER = { pasien: 'Kuesioner pasien', ukur: 'Hasil ukur', lahir: 'Data lahir', nakes: 'Diisi tenaga kesehatan' };
  const TUJUAN = ['MA', 'MI', 'ML', 'MB', 'RS', 'RJ'];
  const REK_LABEL = {
    MA: 'Masalah asupan', MI: 'Masalah infeksi', ML: 'Riwayat lahir berisiko', MB: 'Faktor ibu', RJ: 'Risiko kehamilan',
    tinggi: 'Tambahan bila risiko tinggi', rendah: 'Bila tidak ada masalah'
  };

  const izin = () => !!(App.user && App.user.kelolaAturan);
  const mine = () => db().konsultasi.filter(k => k.nakesId === App.user.id);
  const risk = k => SPK.risiko(k);
  const sorted = list => list.slice().sort((a, b) =>
    STATUS[a.status] - STATUS[b.status] || ORDER[risk(a)] - ORDER[risk(b)] || a.masuk.localeCompare(b.masuk));
  const find = id => db().konsultasi.find(k => k.id === id && k.nakesId === App.user.id);
  const online = () => db().ketersediaan[App.user.id] !== false;
  const myRujukan = () => db().rujukan.filter(r => r.nakesId === App.user.id).sort((a, b) => b.waktu.localeCompare(a.waktu));
  const labelOf = id => {
    const v = db().aturan.variabel.find(x => x.id === id);
    return v ? v.label : (db().aturan.perantara[id] || id);
  };
  const tinjauCount = () => mine().filter(k => k.status === 'tinjau').length;

  function selected() {
    let k = find(App.sel.konsul);
    if (!k) { k = sorted(mine())[0]; App.sel.konsul = k && k.id; }
    return k;
  }
  function filtered() {
    const f = App.filter;
    return sorted(mine()).filter(k => f === 'semua' || (f === 'tinjau' ? k.status === 'tinjau' : risk(k) === f));
  }

  const row = (k, active) => `
    <button class="row ${active ? 'is-active' : ''}" data-act="buka" data-id="${k.id}">
      <span class="stripe s-${risk(k)}"></span>
      <span class="row-main"><span class="row-title">${esc(k.anak)} · ${k.usiaBulan} bln</span><span class="row-sub">${esc(k.keluhan)}</span></span>
      <span class="row-meta"><span>${UI.ago(k.masuk)}</span>${UI.konsulStatus(k.status)}</span>
    </button>`;

  // ---------------- Dasbor ----------------
  function dasbor() {
    const list = sorted(mine());
    const top = list.find(k => k.status !== 'selesai');
    const nama = App.user.nama.split(' ').slice(0, 2).join(' ');
    const hero = top ? (() => {
      const h = SPK.hitung(top);
      return `
      <section class="hero glass">
        <div>
          <p class="eyebrow">Prioritas berikutnya</p>
          <h2>${esc(top.anak)}, ${top.usiaBulan} bulan</h2>
          <p class="muted">Ibu ${esc(top.ibu)} · ${esc(top.desa)}</p>
          <div style="margin-top:10px">${UI.risiko(risk(top))} <span class="muted small num">CF ${UI.cf(h.RS)}</span></div>
          <div class="hero-meta">
            <span>${UI.icon('clock')} Masuk ${UI.jam(top.masuk)} (${UI.ago(top.masuk)})</span>
            <span>${UI.icon('clipboard')} ${h.penyebab.length ? 'Penyebab dominan: ' + esc(db().aturan.perantara[h.penyebab[0]].toLowerCase()) : esc(top.keluhan)}</span>
          </div>
        </div>
        <div class="hero-side">
          <div class="ring"><div><b class="num">${tinjauCount()}</b>perlu<br>ditinjau</div></div>
          <button class="btn btn-primary" data-act="buka" data-id="${top.id}">Tinjau hasil SPK</button>
        </div>
      </section>`;
    })() : `<section class="hero glass"><div><p class="eyebrow">Prioritas berikutnya</p><h2>Semua konsultasi sudah selesai</h2></div></section>`;

    const catatan = mine().flatMap(k => (k.catatan || []).map(c => ({ ...c, anak: k.anak, id: k.id })))
      .sort((a, b) => b.waktu.localeCompare(a.waktu)).slice(0, 4);

    return `
      <header class="page-head">
        <div><p class="eyebrow">${UI.hariIni()}</p><h1>${UI.salam()}, ${esc(nama)}</h1></div>
        <span class="demo-tag">Data contoh fiktif</span>
      </header>
      ${hero}
      <nav class="quick" aria-label="Pintasan">
        <a class="quick-item" href="#konsultasi" data-act="filter" data-f="tinjau"><span class="circle">${UI.icon('clipboard')}</span>Perlu ditinjau</a>
        <a class="quick-item" href="#konsultasi" data-act="filter" data-f="merah"><span class="circle" style="color:var(--merah)">${UI.icon('alert')}</span>Risiko tinggi</a>
        <a class="quick-item" href="#rujukan"><span class="circle">${UI.icon('send')}</span>Rujukan</a>
        ${izin() ? `<a class="quick-item" href="#aturan"><span class="circle">${UI.icon('rules')}</span>Kelola aturan</a>` : ''}
        <button class="quick-item" data-act="toggle-online"><span class="circle" style="color:${online() ? 'var(--hijau)' : 'var(--muted)'}">${UI.icon('power')}</span>${online() ? 'Online' : 'Offline'}</button>
      </nav>
      <div class="grid-2">
        <section class="card glass">
          <div class="card-head"><h2>Antrean hasil SPK</h2><a class="small" href="#konsultasi">Lihat semua</a></div>
          <div class="rows">${list.filter(k => k.status !== 'selesai').slice(0, 5).map(k => row(k, false)).join('') || '<p class="empty">Belum ada konsultasi.</p>'}</div>
        </section>
        <section class="card glass">
          <div class="card-head"><h2>Catatan konsultasi terakhir</h2></div>
          <div class="rows">${catatan.map(c => `<button class="row" data-act="buka" data-id="${c.id}"><span class="stripe s-biru"></span><span class="row-main"><span class="row-title">${esc(c.anak)}</span><span class="row-sub">${esc(c.teks)}</span></span><span class="row-meta">${UI.tgl(c.waktu)}</span></button>`).join('') || '<p class="empty">Belum ada catatan.</p>'}</div>
        </section>
      </div>`;
  }

  // ---------------- Kartu hasil SPK + rekomendasi ----------------
  function spkCard(k) {
    const h = SPK.hitung(k), cat = risk(k), A = db().aturan;
    const pct = n => Math.round(Math.min(1, n) * 100);
    const penyebab = h.penyebab.map(m => `
      <div class="bar-row"><span>${esc(A.perantara[m])}</span>
        <span class="bar"><i class="${h.nilai[m] >= 0.5 ? 'hi' : ''}" style="width:${pct(h.nilai[m])}%"></i></span>
        <b class="num">${UI.cf(h.nilai[m])}</b></div>`).join('') || '<p class="muted small">Tidak ada masalah antara yang terdeteksi.</p>';
    const fakta = Object.entries(h.fakta).map(([id, cf]) => `<li><b>${esc(id)}</b> ${esc(labelOf(id))}<span class="num">CF ${UI.cf(cf)}</span></li>`).join('') || '<li>Tidak ada fakta berisiko.</li>';
    const aturan = h.terpakai.map(r => `<li><b>${esc(r.id)}</b> ${r.jika.map(esc).join(' dan ')} → ${esc(r.maka)}<span class="num">${UI.cf(r.cf)}</span></li>`).join('') || '<li>Tidak ada aturan yang terpicu.</li>';
    const kehamilan = h.kategoriRJ ? `<p class="small"><b>Risiko kehamilan ibu:</b> ${UI.risiko({ tinggi: 'merah', sedang: 'kuning', rendah: 'hijau' }[h.kategoriRJ])} <span class="muted num">CF ${UI.cf(h.RJ)}</span></p>` : '';

    let rek;
    if (k.rekomendasi) {
      rek = `<div class="rec-box sent">
        <p class="eyebrow">Rekomendasi terkirim ke orang tua</p>
        <p class="rec-text">${esc(k.rekomendasi.teks)}</p>
        <small class="muted">${esc(k.rekomendasi.oleh)} · ${UI.tglJam(k.rekomendasi.waktu)}</small></div>`;
    } else {
      const teks = k.draf !== undefined ? k.draf : SPK.draf(k);
      rek = `<div class="rec-box">
        <label class="field"><span>Rekomendasi untuk orang tua (draf dari SPK, boleh diubah)</span>
          <textarea id="rek-teks" rows="9">${esc(teks)}</textarea></label>
        <p class="muted small">Orang tua hanya menerima teks ini. Kategori dan nilai CF tidak dikirim.</p>
        <div class="chat-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-act="reset-draf">${UI.icon('refresh')} Kembalikan draf SPK</button>
          <button type="button" class="btn btn-sm" data-act="rujuk">${UI.icon('send')} Rujuk ke rumah sakit</button>
          <button type="button" class="btn btn-primary btn-sm" data-act="kirim-rek">${UI.icon('check')} Setujui dan kirim</button>
        </div></div>`;
    }
    return `
      <section class="card glass spk">
        <div class="card-head">
          <div><h2>Hasil SPK</h2><p class="muted small">Basis aturan versi ${A.versi} · hanya tampil di website tenaga kesehatan</p></div>
          ${UI.risiko(cat)}
        </div>
        <div class="meter"><div><span class="muted small">CF risiko stunting</span><b class="num">${UI.cf(h.RS)}</b></div>
          <div class="meter-bar"><i style="width:${pct(h.RS)}%" class="s-${cat}"></i><u style="left:50%"></u><u style="left:80%"></u></div>
          <div class="meter-scale"><span>rendah</span><span>sedang 0,50</span><span>tinggi 0,80</span></div></div>
        <div><p class="eyebrow">Penyebab dominan</p><div class="bars">${penyebab}</div></div>
        ${kehamilan}
        <details class="detail-list"><summary>Fakta dan aturan yang terpakai (${Object.keys(h.fakta).length} fakta, ${h.terpakai.length} aturan)</summary>
          <div class="two"><div><p class="eyebrow">Fakta</p><ul>${fakta}</ul></div><div><p class="eyebrow">Aturan (CF hasil)</p><ul>${aturan}</ul></div></div></details>
        ${rek}
      </section>`;
  }

  function chatCard(k) {
    if (!k.rekomendasi) {
      return `<section class="card glass"><p class="lock-note">${UI.icon('lock')}<span><b>Chat belum dibuka.</b><br>Tinjau hasil SPK, setujui atau ubah rekomendasi, lalu kirim. Chat dengan orang tua terbuka setelah itu.</span></p></section>`;
    }
    return `
      <section class="card glass chat">
        <div class="card-head">
          <div><h3>Chat dengan orang tua</h3><p class="muted small">Ibu ${esc(k.ibu)} · ${esc(k.desa)}</p></div>
          ${UI.konsulStatus(k.status)}
        </div>
        <div class="chat-thread" id="thread">
          ${k.pesan.map(m => m.dari === 'sistem'
            ? `<div class="bubble sys">${esc(m.teks)}</div>`
            : `<div class="bubble ${m.dari === 'nakes' ? 'me' : ''}">${esc(m.teks)}<time>${m.dari === 'nakes' ? 'Anda' : 'Ibu ' + esc(k.ibu.split(' ')[0])} · ${UI.jam(m.waktu)}</time></div>`).join('')}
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
  }

  // ---------------- Konsultasi (N1, N2, N3) ----------------
  function konsultasi() {
    const k = selected();
    const chips = [['semua', 'Semua'], ['tinjau', 'Perlu ditinjau'], ['merah', 'Tinggi'], ['kuning', 'Sedang'], ['hijau', 'Rendah']]
      .map(([f, l]) => `<button class="chip ${App.filter === f ? 'is-on' : ''}" data-act="filter" data-f="${f}">${l}</button>`).join('');
    const list = filtered();
    const kanan = !k ? '<section class="card glass"><p class="empty">Pilih pasien di sebelah kiri.</p></section>' : `
      <div class="col">
        <section class="card glass"><div class="card-head">
          <div><h2>${esc(k.anak)} · ${k.usiaBulan} bulan</h2><p class="muted small">Ibu ${esc(k.ibu)} · ${esc(k.desa)} · keluhan: ${esc(k.keluhan)}</p></div></div></section>
        ${spkCard(k)}
        ${chatCard(k)}
      </div>`;
    return `
      <header class="page-head"><div><p class="eyebrow">Tinjau hasil SPK dulu, chat terbuka setelah rekomendasi dikirim</p><h1>Konsultasi</h1></div>
        <div class="quick" style="gap:6px">${chips}</div></header>
      <div class="split">
        <section class="card glass"><div class="card-head"><h3>${list.length} pasien</h3></div>
          <div class="rows compact">${list.map(x => row(x, k && x.id === k.id)).join('') || '<p class="empty">Tidak ada pasien dengan filter ini.</p>'}</div>
        </section>
        ${kanan}
      </div>`;
  }

  // ---------------- Rujukan terkirim ----------------
  function rujukan() {
    const list = myRujukan();
    return `
      <header class="page-head"><div><p class="eyebrow">Diteruskan ke admin rumah sakit, yang memantaunya</p><h1>Rujukan terkirim</h1></div></header>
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

  // ---------------- Kelola aturan (N5) ----------------
  function aturanView() {
    const A = db().aturan, tab = App.sel.tab || 'aturan';
    const tabs = [['aturan', 'Aturan'], ['variabel', 'Variabel'], ['rekomendasi', 'Teks rekomendasi']]
      .map(([t, l]) => `<button class="chip ${tab === t ? 'is-on' : ''}" data-act="tab" data-tab="${t}">${l}</button>`).join('');
    let isi = '';
    if (tab === 'aturan') {
      isi = `<section class="card glass"><div class="card-head"><h3>${A.aturan.length} aturan (${A.aturan.filter(r => r.aktif !== false).length} aktif)</h3>
        <button class="btn btn-primary btn-sm" data-act="aturan-baru">${UI.icon('plus')} Tambah aturan</button></div>
        <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>JIKA</th><th>MAKA</th><th>CF pakar</th><th>Aktif</th><th></th></tr></thead>
        <tbody>${A.aturan.map(r => `<tr class="${r.aktif === false ? 'off' : ''}">
          <td class="num"><b>${esc(r.id)}</b></td>
          <td>${r.jika.map(id => `<span class="premis"><b>${esc(id)}</b> ${esc(labelOf(id))}</span>`).join('<span class="dan">DAN</span>')}</td>
          <td><b>${esc(r.maka)}</b><span class="sub">${esc(A.perantara[r.maka] || '')}</span></td>
          <td class="num">${UI.cf(r.cf)}</td>
          <td><button class="chip ${r.aktif === false ? '' : 'is-on'}" data-act="aturan-toggle" data-id="${esc(r.id)}">${r.aktif === false ? 'Mati' : 'Aktif'}</button></td>
          <td class="aksi"><button class="btn btn-sm btn-ghost" data-act="aturan-ubah" data-id="${esc(r.id)}">${UI.icon('edit')} Ubah</button>
            <button class="btn btn-sm btn-ghost" data-act="aturan-hapus" data-id="${esc(r.id)}">${UI.icon('trash')} Hapus</button></td></tr>`).join('')}
        </tbody></table></div></section>`;
    } else if (tab === 'variabel') {
      isi = `<section class="card glass"><div class="card-head"><h3>${A.variabel.length} variabel (fakta)</h3>
        <button class="btn btn-primary btn-sm" data-act="var-baru">${UI.icon('plus')} Tambah variabel</button></div>
        <p class="muted small">Variabel adalah gejala, asupan, riwayat, atau data ibu yang dipakai aturan. Variabel baru muncul di kuesioner aplikasi pasien pada pembaruan berikutnya.</p>
        <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>Kelompok</th><th>Variabel</th><th>Sumber data</th><th>Dipakai</th><th></th></tr></thead>
        <tbody>${A.variabel.map(v => `<tr>
          <td class="num"><b>${esc(v.id)}</b></td><td>${esc(v.kelompok)}</td><td>${esc(v.label)}</td><td>${esc(SUMBER[v.sumber] || v.sumber)}</td>
          <td class="num">${A.aturan.filter(r => r.jika.includes(v.id)).length} aturan</td>
          <td class="aksi"><button class="btn btn-sm btn-ghost" data-act="var-ubah" data-id="${esc(v.id)}">${UI.icon('edit')} Ubah</button>
            <button class="btn btn-sm btn-ghost" data-act="var-hapus" data-id="${esc(v.id)}">${UI.icon('trash')} Hapus</button></td></tr>`).join('')}
        </tbody></table></div></section>`;
    } else {
      const R = A.rekomendasi;
      const kotak = (name, label, nilai) => `<label class="field"><span>${esc(label)}</span><textarea name="${esc(name)}" rows="3">${esc(nilai || '')}</textarea></label>`;
      isi = `<section class="card glass"><div class="card-head"><h3>Teks rekomendasi</h3></div>
        <p class="muted small">Teks ini menyusun draf rekomendasi untuk orang tua. Tulis dengan bahasa sederhana, tanpa kategori risiko atau angka CF.</p>
        <form data-form="rek-teks" class="chat-form" style="gap:14px">
          ${['MA', 'MI', 'ML', 'MB', 'RJ', 'tinggi', 'rendah'].map(m => kotak(m, REK_LABEL[m], R[m])).join('')}
          <p class="eyebrow">Gizi ibu menurut fase</p>
          ${Object.keys(FASE).map(f => kotak('ibu.' + f, 'Ibu ' + FASE[f].toLowerCase(), (R.ibu || {})[f])).join('')}
          <div class="chat-actions"><button class="btn btn-primary btn-sm" type="submit">Simpan teks rekomendasi</button></div>
        </form></section>`;
    }
    return `
      <header class="page-head"><div><p class="eyebrow">Basis pengetahuan SPK · versi ${A.versi}</p><h1>Kelola aturan</h1></div>
        <div class="quick" style="gap:6px">${tabs}</div></header>${isi}`;
  }

  function modalVariabel(id) {
    const v = id ? db().aturan.variabel.find(x => x.id === id) : null;
    UI.modal(`<form data-form="variabel" class="chat-form" style="gap:14px" data-id="${esc(id || '')}">
      <div><h2>${v ? 'Ubah variabel ' + esc(v.id) : 'Tambah variabel'}</h2>
        <p class="muted small">ID singkat berupa huruf dan angka, misalnya G6.</p></div>
      <label class="field"><span>ID</span><input name="vid" value="${esc(v ? v.id : '')}" ${v ? 'readonly' : ''} maxlength="4" required placeholder="G6"></label>
      <label class="field"><span>Kelompok</span><select name="kelompok">${KELOMPOK.map(g => `<option ${v && v.kelompok === g ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
      <label class="field"><span>Nama variabel</span><input name="label" value="${esc(v ? v.label : '')}" required placeholder="Contoh: Anak tidak mau makan sayur"></label>
      <label class="field"><span>Sumber data</span><select name="sumber">${Object.entries(SUMBER).map(([k, l]) => `<option value="${k}" ${(v ? v.sumber : 'pasien') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="tutup-modal">Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div>
    </form>`);
  }

  function modalAturan(id) {
    const A = db().aturan, r = id ? A.aturan.find(x => x.id === id) : null;
    const pilih = [...A.variabel.map(v => ({ id: v.id, label: v.label })), ...['MA', 'MI', 'ML', 'MB'].map(m => ({ id: m, label: A.perantara[m] + ' (masalah antara)' }))];
    UI.modal(`<form data-form="aturan" class="chat-form" style="gap:14px" data-id="${esc(id || '')}">
      <div><h2>${r ? 'Ubah aturan ' + esc(r.id) : 'Tambah aturan'}</h2>
        <p class="muted small">Bila semua syarat JIKA terpenuhi, aturan menghasilkan kesimpulan MAKA dengan CF = nilai terkecil syarat x CF pakar.</p></div>
      <fieldset class="field pilih"><legend>JIKA (pilih satu atau lebih; semua harus terpenuhi)</legend>
        ${pilih.map(p => `<label class="cek"><input type="checkbox" name="jika" value="${esc(p.id)}" ${r && r.jika.includes(p.id) ? 'checked' : ''}><span><b>${esc(p.id)}</b> ${esc(p.label)}</span></label>`).join('')}</fieldset>
      <label class="field"><span>MAKA</span><select name="maka">${TUJUAN.map(t => `<option value="${t}" ${r && r.maka === t ? 'selected' : ''}>${t} · ${esc(A.perantara[t])}</option>`).join('')}</select></label>
      <label class="field"><span>CF pakar (0,05 sampai 1,00)</span><input name="cf" inputmode="decimal" value="${r ? UI.cf(r.cf) : '0,50'}" required></label>
      <label class="cek"><input type="checkbox" name="aktif" ${!r || r.aktif !== false ? 'checked' : ''}><span>Aturan aktif</span></label>
      <p class="muted small">Nilai CF contoh perlu divalidasi dokter anak, bidan, atau ahli gizi.</p>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="tutup-modal">Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div>
    </form>`);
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
      <div class="tile"><span>Ditinjau</span><b>${list.filter(k => k.status === 'tinjau').length}</b></div>
      <div class="tile"><span>Tinggi</span><b style="color:var(--merah)">${list.filter(k => k.status !== 'selesai' && risk(k) === 'merah').length}</b></div>
      <div class="tile"><span>Rujukan</span><b>${myRujukan().length}</b></div></div></section>`;
  }
  function cariHasil(q) {
    q = q.trim().toLowerCase();
    const list = sorted(mine()).filter(k => !q || (k.anak + ' ' + k.ibu + ' ' + k.desa).toLowerCase().includes(q)).slice(0, 6);
    return list.map(k => `<button class="row" data-act="buka" data-id="${k.id}"><span class="stripe s-${risk(k)}"></span><span class="row-main"><span class="row-title">${esc(k.anak)}</span><span class="row-sub">Ibu ${esc(k.ibu)} · ${esc(k.desa)}</span></span><span class="row-meta">${k.usiaBulan} bln</span></button>`).join('') || '<p class="empty">Pasien tidak ditemukan.</p>';
  }
  function panelCari() {
    return `<section class="card glass"><div class="card-head"><h3>Cari pasien</h3></div>
      <label class="search"><input id="cari-pasien" class="input" placeholder="Nama anak, ibu, atau desa" aria-label="Cari pasien" value="${esc(App.query)}">${UI.icon('search')}</label>
      <div class="rows" id="cari-hasil">${cariHasil(App.query)}</div></section>`;
  }
  function panelAturan() {
    const A = db().aturan;
    return `<section class="card glass"><div class="card-head"><h3>Basis aturan</h3><span class="pill p-biru">v${A.versi}</span></div>
      <div class="tiles"><div class="tile"><span>Variabel</span><b>${A.variabel.length}</b></div>
        <div class="tile"><span>Aturan</span><b>${A.aturan.length}</b></div>
        <div class="tile"><span>Aktif</span><b>${A.aturan.filter(r => r.aktif !== false).length}</b></div></div>
      <p class="muted small">Setiap perubahan menaikkan versi dan langsung dipakai untuk penilaian berikutnya. Hasil yang sudah dikirim ke orang tua tidak berubah.</p></section>
      <section class="card glass"><div class="card-head"><h3>Metode</h3></div>
      <p class="muted small">Forward chaining dua lapis dengan certainty factor.<br>CF aturan = min(CF syarat) x CF pakar.<br>Aturan berkesimpulan sama digabung: CF1 + CF2 x (1 − CF1).<br>Kategori: tinggi 0,80 ke atas, sedang 0,50 sampai 0,79, rendah di bawah 0,50.</p></section>`;
  }

  // N2: data pasien yang sedang dibuka
  function panelPasien() {
    const k = selected();
    if (!k) return panelStatus();
    const last = k.kurva[k.kurva.length - 1];
    const beragam = k.makan.length >= 4;
    const ib = k.ibuData || {};
    return `
      <section class="card glass">
        <div class="card-head"><h3>Data pasien</h3>${UI.risiko(risk(k))}</div>
        <dl class="kv">
          <dt>Anak</dt><dd>${esc(k.anak)} (${k.jk === 'L' ? 'laki-laki' : 'perempuan'}), ${k.usiaBulan} bulan</dd>
          <dt>Ibu</dt><dd>${esc(k.ibu)}</dd>
          <dt>Saat lahir</dt><dd>${k.lahir.bb} kg · ${k.lahir.pb} cm · ${k.lahir.usiaKehamilan} minggu</dd>
          <dt>Desa</dt><dd>${esc(k.desa)}</dd>
        </dl>
        ${k.izinData ? '<p class="consent">Orang tua mengizinkan kurva dan catatan makan dibagikan untuk konsultasi ini.</p>' : ''}
      </section>
      <section class="card glass">
        <div class="card-head"><h3>Data ibu</h3><button class="btn btn-sm btn-ghost" data-act="ubah-ibu">${UI.icon('edit')} Ubah</button></div>
        <dl class="kv">
          <dt>Fase</dt><dd>${esc(FASE[ib.fase] || 'Tidak sedang hamil atau menyusui')}${ib.tglPersalinan ? ' · persalinan ' + UI.tgl(ib.tglPersalinan) : ''}</dd>
          <dt>Tinggi badan</dt><dd>${k.tinggiIbu} cm</dd>
          <dt>LILA</dt><dd>${ib.lila != null ? String(ib.lila).replace('.', ',') + ' cm' : '–'}</dd>
          <dt>Hb</dt><dd>${ib.hb != null ? String(ib.hb).replace('.', ',') + ' g/dL' : '–'}</dd>
          <dt>Tablet tambah darah</dt><dd>${ib.ttdRutin === false ? 'Tidak rutin' : ib.ttdRutin ? 'Rutin' : '–'}</dd>
          <dt>Jarak kehamilan</dt><dd>${ib.jarakHamilBln != null ? ib.jarakHamilBln + ' bulan' : '–'}</dd>
          <dt>Usia ibu</dt><dd>${ib.usia != null ? ib.usia + ' tahun' : '–'}</dd>
        </dl>
        <p class="muted small">Diisi tenaga kesehatan. Orang tua tidak bisa mengubahnya.</p>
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

  // ---------------- Modal ----------------
  function bukaRujuk() {
    const k = selected(); if (!k) return;
    const h = SPK.hitung(k);
    const alasan = h.kategori === 'tinggi'
      ? `Hasil SPK risiko tinggi${h.penyebab.length ? ' (penyebab dominan: ' + db().aturan.perantara[h.penyebab[0]].toLowerCase() + ')' : ''}; perlu pemeriksaan langsung.` : '';
    UI.modal(`
      <form data-form="rujuk" class="chat-form" style="gap:14px">
        <div><h2>Rujuk ${esc(k.anak)} ke rumah sakit</h2><p class="muted small">Rujukan masuk ke admin registrasi RS Mitra Sehat agar pendaftaran disiapkan lebih dulu.</p></div>
        <label class="field"><span>Poli tujuan</span><select id="rujuk-poli" name="poli"><option>Poli Anak</option><option>Poli Gizi Klinik</option><option>Poli Kandungan</option></select></label>
        <label class="field"><span>Urgensi</span><select id="rujuk-urgensi" name="urgensi"><option>Biasa (1 sampai 3 hari)</option><option>Segera (hari ini)</option></select></label>
        <label class="field"><span>Alasan rujukan</span><textarea id="rujuk-alasan" name="alasan" rows="3" required>${esc(alasan)}</textarea></label>
        <div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="tutup-modal">Batal</button><button type="submit" class="btn btn-primary">Kirim rujukan</button></div>
      </form>`);
  }

  function bukaIbu() {
    const k = selected(); if (!k) return;
    const ib = k.ibuData || {};
    const tampil = v => (v == null ? "" : String(v).replace(".", ","));
    UI.modal(`
      <form data-form="ibu" class="chat-form" style="gap:12px">
        <div><h2>Data ibu: ${esc(k.ibu)}</h2><p class="muted small">Hasil SPK dihitung ulang setelah disimpan.</p></div>
        <label class="field"><span>Fase ibu</span><select name="fase">
          ${[['', 'Tidak sedang hamil atau menyusui'], ...Object.entries(FASE)].map(([v, l]) => `<option value="${v}" ${(ib.fase || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field"><span>Tinggi badan (cm)</span><input name="tinggi" inputmode="decimal" value="${tampil(k.tinggiIbu)}" required></label>
        <label class="field"><span>LILA (cm)</span><input name="lila" inputmode="decimal" value="${tampil(ib.lila)}"></label>
        <label class="field"><span>Hb (g/dL)</span><input name="hb" inputmode="decimal" value="${tampil(ib.hb)}"></label>
        <label class="field"><span>Tablet tambah darah</span><select name="ttd">
          ${[['', 'Belum dinilai'], ['ya', 'Rutin'], ['tidak', 'Tidak rutin']].map(([v, l]) => `<option value="${v}" ${(ib.ttdRutin === true ? 'ya' : ib.ttdRutin === false ? 'tidak' : '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field"><span>Jarak kehamilan (bulan)</span><input name="jarak" inputmode="numeric" value="${tampil(ib.jarakHamilBln)}"></label>
        <label class="field"><span>Usia ibu (tahun)</span><input name="usia" inputmode="numeric" value="${tampil(ib.usia)}"></label>
        <div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="tutup-modal">Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div>
      </form>`);
  }

  // ---------------- Aksi ----------------
  const bump = () => { db().aturan.versi += 1; UI.toast(`Basis aturan versi ${db().aturan.versi} tersimpan.`); };
  const nextRuleId = () => {
    const max = db().aturan.aturan.reduce((m, r) => Math.max(m, parseInt(String(r.id).replace(/\D/g, ''), 10) || 0), 0);
    return 'R' + String(max + 1).padStart(2, '0');
  };
  const num = s => parseFloat(String(s).trim().replace(',', '.'));

  function act(name, d) {
    const k = selected();
    const A = db().aturan;
    // Semua aksi kelola aturan wajib izin dari admin RS.
    if (/^(aturan|var)-|^tab$/.test(name) && !izin()) { UI.toast('Akun Anda belum diberi izin kelola aturan.'); return false; }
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
      case 'ubah-ibu': bukaIbu(); return false;
      case 'reset-draf': if (k) k.draf = undefined; return;
      case 'kirim-rek': {
        if (!k || k.rekomendasi) return false;
        const el = document.getElementById('rek-teks');
        const teks = (el ? el.value : (k.draf !== undefined ? k.draf : SPK.draf(k))).trim();
        if (!teks) { UI.toast('Isi rekomendasi dulu sebelum dikirim.'); return false; }
        k.rekomendasi = { teks, oleh: App.user.nama, waktu: Store.now() };
        k.draf = undefined;
        k.status = 'dibalas';
        k.pesan.push({ dari: 'sistem', teks: 'Rekomendasi gizi sudah dikirim ke orang tua. Chat konsultasi terbuka.', waktu: Store.now() });
        UI.toast('Rekomendasi terkirim. Chat sekarang terbuka.');
        return;
      }
      case 'selesai': if (k && k.rekomendasi) { k.status = 'selesai'; UI.toast('Konsultasi ditandai selesai.'); } return;

      // ----- kelola aturan -----
      case 'tab': App.sel.tab = d.tab; return;
      case 'var-baru': modalVariabel(); return false;
      case 'var-ubah': modalVariabel(d.id); return false;
      case 'var-hapus': {
        const pakai = A.aturan.filter(r => r.jika.includes(d.id));
        if (pakai.length) { UI.toast(`Variabel ${d.id} dipakai aturan ${pakai.map(r => r.id).join(', ')}. Ubah atau hapus aturan itu dulu.`); return false; }
        UI.confirmBox(`Hapus variabel ${d.id}?`, 'Variabel ini tidak akan dipakai lagi dalam penilaian.', 'var-hapus-ya', { id: d.id });
        return false;
      }
      case 'var-hapus-ya':
        A.variabel = A.variabel.filter(v => v.id !== d.id); UI.closeModal(); bump(); return;
      case 'aturan-baru': modalAturan(); return false;
      case 'aturan-ubah': modalAturan(d.id); return false;
      case 'aturan-hapus':
        UI.confirmBox(`Hapus aturan ${d.id}?`, 'Penilaian berikutnya tidak memakai aturan ini. Hasil yang sudah dikirim ke orang tua tidak berubah.', 'aturan-hapus-ya', { id: d.id });
        return false;
      case 'aturan-hapus-ya':
        A.aturan = A.aturan.filter(r => r.id !== d.id); UI.closeModal(); bump(); return;
      case 'aturan-toggle': {
        const r = A.aturan.find(x => x.id === d.id); if (!r) return false;
        r.aktif = r.aktif === false; bump(); return;
      }
    }
    return false;
  }

  function submit(name, f) {
    const A = db().aturan;
    if (name === 'variabel' || name === 'aturan' || name === 'rek-teks') {
      if (!izin()) { UI.toast('Akun Anda belum diberi izin kelola aturan.'); return false; }
    }
    if (name === 'variabel') {
      const id = f.elements.vid.value.trim().toUpperCase(), baru = !f.dataset.id;
      const label = f.elements.label.value.trim();
      if (!/^[A-Z][A-Z0-9]{0,3}$/.test(id)) { UI.toast('ID variabel: huruf dan angka saja, diawali huruf, maksimal 4 karakter.'); return false; }
      if (baru && (A.variabel.some(v => v.id === id) || A.perantara[id])) { UI.toast(`ID ${id} sudah dipakai.`); return false; }
      if (!label) { UI.toast('Nama variabel wajib diisi.'); return false; }
      const data = { id, kelompok: f.elements.kelompok.value, label, sumber: f.elements.sumber.value };
      if (baru) A.variabel.push(data); else Object.assign(A.variabel.find(v => v.id === f.dataset.id), data);
      UI.closeModal(); bump(); return;
    }
    if (name === 'aturan') {
      const jika = [...f.querySelectorAll('input[name="jika"]:checked')].map(i => i.value);
      const maka = f.elements.maka.value, cf = num(f.elements.cf.value);
      if (!jika.length) { UI.toast('Pilih minimal satu syarat JIKA.'); return false; }
      if (jika.includes(maka)) { UI.toast('Kesimpulan tidak boleh menjadi syaratnya sendiri.'); return false; }
      if (!(cf >= 0.05 && cf <= 1)) { UI.toast('CF pakar harus antara 0,05 dan 1,00.'); return false; }
      const data = { jika, maka, cf: Math.round(cf * 100) / 100, aktif: f.elements.aktif.checked };
      if (f.dataset.id) Object.assign(A.aturan.find(r => r.id === f.dataset.id), data);
      else A.aturan.push({ id: nextRuleId(), ...data });
      UI.closeModal(); bump(); return;
    }
    if (name === 'rek-teks') {
      A.rekomendasi.ibu = A.rekomendasi.ibu || {};
      [...f.elements].filter(e => e.name).forEach(e => {
        const v = e.value.trim();
        if (e.name.startsWith('ibu.')) A.rekomendasi.ibu[e.name.slice(4)] = v; else A.rekomendasi[e.name] = v;
      });
      bump(); return;
    }
    const k = selected();
    if (!k) return false;
    if (name === 'ibu') {
      const tinggi = num(f.elements.tinggi.value);
      if (!(tinggi >= 120 && tinggi <= 200)) { UI.toast('Tinggi badan ibu tidak masuk akal (120 sampai 200 cm).'); return false; }
      const opt = n => { const v = f.elements[n].value.trim(); return v === '' ? undefined : num(v); };
      const ib = { ...(k.ibuData || {}) };
      const fase = f.elements.fase.value;
      if (fase) ib.fase = fase; else delete ib.fase;
      [['lila', 'lila'], ['hb', 'hb'], ['jarakHamilBln', 'jarak'], ['usia', 'usia']].forEach(([key, n]) => {
        const v = opt(n);
        if (v === undefined) delete ib[key]; else if (isNaN(v)) { ib.__salah = true; } else ib[key] = v;
      });
      if (ib.__salah) { UI.toast('Isi angka dengan benar, misalnya 23,5.'); return false; }
      const ttd = f.elements.ttd.value;
      if (ttd) ib.ttdRutin = ttd === 'ya'; else delete ib.ttdRutin;
      k.ibuData = ib; k.tinggiIbu = tinggi; k.draf = undefined;
      UI.closeModal(); UI.toast('Data ibu diperbarui. Hasil SPK dihitung ulang.');
      return;
    }
    const text = (f.elements.teks || f.elements.alasan || {}).value?.trim();
    if (!text) return false;
    if (name === 'balas') {
      if (!k.rekomendasi) { UI.toast('Kirim rekomendasi dulu sebelum chat.'); return false; }
      k.pesan.push({ dari: 'nakes', teks: text, waktu: Store.now() });
      k.status = 'dibalas';
      UI.toast('Balasan terkirim ke orang tua.');
    } else if (name === 'catatan') {
      k.catatan = k.catatan || [];
      k.catatan.push({ teks: text, oleh: App.user.nama, waktu: Store.now() });
      UI.toast('Catatan tersimpan.');
    } else if (name === 'rujuk') {
      const poli = f.elements.poli.value, urgensi = f.elements.urgensi.value.split(' (')[0];
      db().rujukan.push({ id: Store.uid('r'), konsulId: k.id, nakesId: App.user.id, dari: App.user.nama, ibu: k.ibu, anak: k.anak, usiaBulan: k.usiaBulan, kontak: k.kontak, poli, urgensi, alasan: text, waktu: Store.now(), status: 'Menunggu' });
      k.pesan.push({ dari: 'sistem', teks: `Rujukan ke ${poli} (${urgensi.toLowerCase()}) dikirim ke admin rumah sakit.`, waktu: Store.now() });
      UI.closeModal();
      UI.toast('Rujukan terkirim ke admin rumah sakit.');
    }
  }

  Views.nakes = {
    label: 'Klinik',
    menu: () => [
      { id: 'dasbor', label: 'Dasbor', icon: 'grid' },
      { id: 'konsultasi', label: 'Konsultasi', icon: 'chat', badge: tinjauCount },
      { id: 'rujukan', label: 'Rujukan terkirim', icon: 'send' },
      ...(izin() ? [{ id: 'aturan', label: 'Kelola aturan', icon: 'rules' }] : [])
    ],
    render: r => ({ dasbor, konsultasi, rujukan, aturan: aturanView }[r]()),
    side: r => r === 'konsultasi' ? panelPasien() : r === 'aturan' ? panelAturan() : panelStatus() + panelCari() + panelRingkas(),
    after: () => { const t = document.getElementById('thread'); if (t) t.scrollTop = t.scrollHeight; },
    search: q => { App.query = q; const el = document.getElementById('cari-hasil'); if (el) el.innerHTML = cariHasil(q); },
    // Draf rekomendasi disimpan saat diketik supaya tidak hilang ketika halaman digambar ulang.
    draft: v => { const k = selected(); if (k && !k.rekomendasi) { k.draf = v; Store.save(); } },
    act, submit
  };
})();
