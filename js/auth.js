/* auth.js: login contoh dengan akun demo. Peran (role) melekat pada akun,
   jadi tampilan setelah masuk ditentukan oleh akun, bukan oleh pilihan tab.
   Versi asli: Firebase Authentication + role tersimpan di dokumen users/{uid}. */
const Auth = (() => {
  const KEY = 'cegahku.session';
  const USERS = [
    { id: 'dok-1', email: 'dokter@cegahku.id', password: 'demo123', role: 'dokter', nama: 'dr. Ratna Prameswari', jabatan: 'Dokter spesialis anak' },
    { id: 'dok-2', email: 'bidan@cegahku.id', password: 'demo123', role: 'dokter', nama: 'Bidan Sri Lestari', jabatan: 'Bidan puskesmas' },
    { id: 'adm-1', email: 'admin@cegahku.id', password: 'demo123', role: 'admin', nama: 'Dewi Anggraini', jabatan: 'Registrasi RS Mitra Sehat' }
  ];
  const ROLE_NAME = { dokter: 'Dokter / Bidan', admin: 'Admin rumah sakit' };
  const publicUser = u => ({ id: u.id, email: u.email, role: u.role, nama: u.nama, jabatan: u.jabatan });

  function login(email, password, chosenRole) {
    const u = USERS.find(x => x.email === String(email).trim().toLowerCase());
    if (!u || u.password !== password) return { ok: false, error: 'Email atau kata sandi salah.' };
    if (u.role !== chosenRole) {
      return { ok: false, error: `Akun ini terdaftar sebagai ${ROLE_NAME[u.role]}. Pilih tab "${ROLE_NAME[u.role]}" lalu masuk lagi.` };
    }
    const user = publicUser(u);
    try { sessionStorage.setItem(KEY, JSON.stringify(user)); } catch (e) { /* sesi hanya di memori */ }
    return { ok: true, user };
  }

  function current() {
    try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }

  function logout() {
    try { sessionStorage.removeItem(KEY); } catch (e) { /* abaikan */ }
  }

  return { login, current, logout, ROLE_NAME };
})();
