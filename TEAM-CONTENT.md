# Mengisi halaman Tentang Kami

Halaman publik: `/tentang-kami`. Semua data pembuat diatur melalui `src/data/team.js`, bukan melalui form di browser.

## Data tim

- `name`: nama tim atau kelompok.
- `introduction`: perkenalan singkat dan latar belakang tim.
- `story`: alasan membuat NusaTrip dan cerita pengembangannya.
- `email`: alamat email kontak tim. Kosongkan jika tidak ingin ditampilkan.

## Anggota

Tambahkan satu objek ke array `members` untuk setiap pembuat. Gunakan `id` unik dan isi `name`, `role`, serta `bio` berdasarkan data asli.

Untuk foto, simpan file di `public/team/` lalu isi `photo` dengan path seperti `/team/nama.jpg`. Gunakan foto yang sudah mendapat izin pemiliknya. Jika kosong atau gagal dimuat, halaman menampilkan placeholder, bukan foto orang lain.

Isi `links.github`, `links.linkedin`, dan `links.portfolio` dengan URL lengkap berawalan `https://`. Tautan kosong atau tidak valid tidak ditampilkan sebagai tombol.

Satu slot anggota kosong disediakan sebagai template, bukan pernyataan bahwa tim beranggotakan satu orang. Duplikasikan atau hapus slot sesuai jumlah anggota sebenarnya. Jika array kosong, halaman menampilkan pesan bahwa profil belum ditambahkan.

Selama data kosong, halaman memberi label placeholder secara terbuka. Pemberitahuan template otomatis hilang setelah nama tim atau perkenalan mulai diisi; kolom anggota yang belum diisi tetap ditandai.
