/* main.js: memulai aplikasi, menampilkan halaman masuk atau dasbor sesuai role,
   dan meneruskan klik serta isian form ke tampilan role yang aktif. */
const Views = window.Views;
const App = { user: null, sel: {}, filter: 'semua', query: '', loginRole: 'nakes' };
const $ = (s, r = document) => r.querySelector(s);

function currentRoute() {
  const menu = Views[App.user.role].menu();
  const h = location.hash.slice(1);
  return menu.some(m => m.id === h) ? h : menu[0].id;
}

function render() {
  if (!App.user) return;
  // Izin atau status akun bisa diubah admin kapan saja: ambil data akun terbaru di setiap gambar ulang.
  const fresh = Auth.current();
  if (!fresh) { showLogin(); return; }
  App.user = fresh;
  const v = Views[App.user.role];
  const menu = v.menu();
  const r = currentRoute();
  $('#role-tag').textContent = v.label;
  $('#nav').innerHTML = menu.map(m => {
    const n = m.badge ? m.badge() : 0;
    return `<a href="#${m.id}" class="nav-item ${m.id === r ? 'active' : ''}" ${m.id === r ? 'aria-current="page"' : ''}>${UI.icon(m.icon)}<span>${m.label}</span>${n ? `<b class="badge">${n}</b>` : ''}</a>`;
  }).join('');
  $('#who').innerHTML = `
    <div class="who-row"><span class="avatar">${UI.inisial(App.user.nama)}</span>
      <span><span class="who-name">${UI.esc(App.user.nama)}</span><br><span class="who-role">${UI.esc(App.user.jabatan)}</span></span></div>
    <button class="btn btn-sm btn-ghost" data-act="keluar">${UI.icon('logout')} Keluar</button>`;
  $('#main').innerHTML = v.render(r);
  $('#side').innerHTML = v.side(r);
  if (v.after) v.after(r);
  document.title = `${menu.find(m => m.id === r).label} · CegahKu ${v.label}`;
}

function showLogin() {
  App.user = null;
  $('#shell').hidden = true;
  $('#login').hidden = false;
  document.title = 'CegahKu Klinik';
}
function showShell(user) {
  App.user = user; App.sel = {}; App.filter = 'semua'; App.query = '';
  $('#login').hidden = true;
  $('#shell').hidden = false;
  render();
}

// ---------- halaman masuk ----------
function setLoginRole(role) {
  App.loginRole = role;
  document.querySelectorAll('[data-login-role]').forEach(b => {
    const on = b.dataset.loginRole === role;
    b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on);
  });
  $('#login-error').textContent = '';
}
document.addEventListener('click', e => {
  const tab = e.target.closest('[data-login-role]');
  if (tab) { setLoginRole(tab.dataset.loginRole); return; }
  const demo = e.target.closest('[data-demo]');
  if (demo) {
    $('#login-email').value = demo.dataset.demo;
    $('#login-password').value = 'demo123';
    setLoginRole(demo.dataset.demo.startsWith('admin') ? 'admin' : 'nakes');
  }
});

// ---------- klik di dalam aplikasi ----------
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t || !App.user) return;
  const name = t.dataset.act;
  if (name === 'tutup-modal') { if (e.target === t || t.tagName === 'BUTTON') UI.closeModal(); return; }
  if (name === 'keluar') { Auth.logout(); showLogin(); return; }
  if (t.tagName === 'BUTTON') e.preventDefault();
  const changed = Views[App.user.role].act(name, t.dataset, t);
  if (changed !== false) { Store.save(); render(); }
});

// ---------- form ----------
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  if (f.dataset.form === 'login') {
    const res = Auth.login(f.elements.email.value, f.elements.password.value, App.loginRole);
    if (!res.ok) { $('#login-error').textContent = res.error; return; }
    f.reset();
    location.hash = '';
    showShell(res.user);
    return;
  }
  if (!App.user) return;
  if (Views[App.user.role].submit(f.dataset.form, f) !== false) { Store.save(); render(); }
});

document.addEventListener('input', e => {
  if (e.target.id === 'cari-pasien' && App.user && Views[App.user.role].search) Views[App.user.role].search(e.target.value);
  if (e.target.id === 'rek-teks' && App.user && Views[App.user.role].draft) Views[App.user.role].draft(e.target.value);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') UI.closeModal(); });
window.addEventListener('hashchange', render);

// Perubahan dari tab lain (nakes merujuk atau admin mengubah izin akun) di browser yang sama.
window.addEventListener('storage', e => { if (e.key === Store.KEY) { Store.pull(); render(); } });

(async function boot() {
  try {
    await Store.load();
  } catch (err) {
    document.body.insertAdjacentHTML('afterbegin', `<p class="glass" style="margin:16px;padding:16px">Data contoh tidak bisa dimuat. Jika membuka file langsung dari komputer, jalankan lewat server lokal (misalnya Live Server di VS Code).</p>`);
    return;
  }
  const user = Auth.current();
  if (user) showShell(user); else showLogin();
})();
