/* auth.js: login contoh dengan akun demo. Peran (role) melekat pada akun,
   jadi tampilan setelah masuk ditentukan oleh akun, bukan oleh pilihan tab.
   Peran ada dua: nakes (dokter, bidan, ahli gizi; peran pakar sudah termasuk di sini) dan admin rumah sakit.
   Akun tenaga kesehatan dikelola admin RS (Store.db.akun), termasuk izin "kelola aturan" SPK.
   Versi asli: Firebase Authentication + role dan boleh_kelola_aturan di dokumen users/{uid}. */
const Auth = (() => {
  const KEY = 'cegahku.session';
  const ROLE_NAME = { nakes: 'Tenaga kesehatan', admin: 'Admin rumah sakit' };
  const publicUser = u => ({ id: u.id, email: u.email, role: u.role, nama: u.nama, jabatan: u.jabatan, kelolaAturan: !!u.kelolaAturan, rsId: u.rsId });
  const akun = () => Store.db.akun || [];

  function login(email, password, chosenRole) {
    const u = akun().find(x => x.email === String(email).trim().toLowerCase());
    if (!u || u.password !== password) return { ok: false, error: 'Email atau kata sandi salah.' };
    if (u.aktif === false) return { ok: false, error: 'Akun ini dinonaktifkan. Hubungi admin rumah sakit.' };
    if (u.role !== chosenRole) {
      return { ok: false, error: `Akun ini terdaftar sebagai ${ROLE_NAME[u.role]}. Pilih tab "${ROLE_NAME[u.role]}" lalu masuk lagi.` };
    }
    const user = publicUser(u);
    try { sessionStorage.setItem(KEY, JSON.stringify(user)); } catch (e) { /* sesi hanya di memori */ }
    return { ok: true, user };
  }

  // Sesi yang tersimpan, disegarkan dari data akun terbaru: izin atau status akun yang diubah admin
  // langsung berlaku. Akun yang dihapus atau dinonaktifkan membuat sesi berakhir (hasilnya null).
  function current() {
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
    if (!saved) return null;
    const u = akun().find(x => x.id === saved.id);
    if (!u || u.aktif === false || u.role !== saved.role) { logout(); return null; }
    return publicUser(u);
  }

  function logout() {
    try { sessionStorage.removeItem(KEY); } catch (e) { /* abaikan */ }
  }

  return { login, current, logout, ROLE_NAME };
})();
