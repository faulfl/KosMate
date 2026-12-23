# KosMate

KosMate adalah aplikasi asisten harian anak kos yang dibangun dengan Expo SDK 58, React Native, Expo Router, dan Supabase. Aplikasi ini mencakup manajemen catatan pribadi, pencarian kuliner dan tempat belanja sekitar kampus, fitur lokasi dan sensor perangkat, serta pengingat lokal dan push notification berbasis Expo Push Token.

## Fitur Utama

- Autentikasi akun Supabase pada halaman `login` dan `register` dengan sesi persisten menggunakan `expo-secure-store` di mobile dan `AsyncStorage` di web, serta proteksi rute di `AuthGuard`.
- Beranda yang memuat ringkasan jumlah catatan, kuliner, dan tempat belanja langsung dari Supabase.
- Kuliner Mahasiswa (`food` dan `food-detail`) dengan pencarian, filter kategori, deteksi koordinat GPS dan pengurutan jarak terdekat memakai rumus Haversine (`expo-location`), serta pemilihan kuliner acak dengan menggoyangkan perangkat (`Accelerometer` dari `expo-sensors`).
- Belanja Kebutuhan Mahasiswa (`shopping` dan `shop-detail`).
- Catatan Pribadi (`notes`) dengan fitur tambah, baca, ubah, hapus di Supabase, serta pengingat lokal 10 detik per catatan yang otomatis dibatalkan jika pengguna membatalkannya atau menghapus catatan terkait.
- Notifikasi dan Pengingat Kos (`notifications` dan `notificationService.ts`) untuk mengambil dan menyalin `Expo Push Token`, mengirim notifikasi lokal instan, menjadwalkan timer 5 detik dengan tombol batal, mengatur pengingat makan siang harian pukul 12:00, mencatat notifikasi terakhir yang masuk pada sesi aktif, dan melakukan routing in-app dari payload notifikasi pada kondisi foreground, background, maupun cold-start.

## Teknologi yang Digunakan

- Expo `^58.1.1`
- React Native `0.88.1`
- React `19.3.0`
- TypeScript `~6.0.3`
- Expo Router `~58.0.34`
- `@supabase/supabase-js`
- `expo-location`, `expo-sensors`, `expo-notifications`, `expo-dev-client`, `expo-clipboard`

## Struktur Proyek

```text
KosMate/
├── app.json
├── eas.json
├── google-services.json
├── contexts/
│   └── AuthContext.tsx
├── lib/
│   └── supabase.ts
└── src/
    ├── app/
    │   ├── (auth)/
    │   │   ├── login.tsx
    │   │   └── register.tsx
    │   ├── _layout.tsx
    │   ├── camera.tsx
    │   ├── food-detail.tsx
    │   ├── food.tsx
    │   ├── index.tsx
    │   ├── notes.tsx
    │   ├── notifications.tsx
    │   ├── shop-detail.tsx
    │   └── shopping.tsx
    ├── constants/
    │   └── theme.ts
    ├── services/
    │   ├── foodService.ts
    │   ├── notificationService.ts
    │   └── shoppingService.ts
    └── utils/
        └── distance.ts
```

## Persiapan Awal (Laptop Baru atau Rekan Tim)

1. Clone repositori dan pasang dependensi:

   ```powershell
   git clone https://github.com/faulfl/KosMate.git
   cd KosMate
   npm install
   ```

2. Buat file `.env` di root proyek dan isi dengan kredensial proyek Supabase:

   ```env
   EXPO_PUBLIC_SUPABASE_URL=isi_url_supabase_kamu
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=isi_publishable_key_supabase_kamu
   ```

3. Pasang APK Development Build KosMate di perangkat Android fisik. Rekan tim cukup memakai file APK yang sama tanpa menjalankan `eas build` ulang selama tidak ada tambahan library native atau perubahan konfigurasi di `app.json`.

## Menjalankan Aplikasi (Harian dan Demo Livecode)

Pastikan HP Android dan laptop berada di jaringan Wi-Fi yang sama. Pada jaringan kampus yang memblokir komunikasi antar perangkat, gunakan hotspot HP lalu hubungkan laptop ke hotspot tersebut.

```powershell
npx expo start
```

Buka aplikasi KosMate hasil build di HP (bukan Expo Go), lalu sambungkan ke server laptop lewat daftar server, pemindaian QR code, atau input URL manual (`http://192.168.x.x:8081`). Perubahan pada file `.ts` dan `.tsx` langsung termuat ulang lewat Fast Refresh tanpa membangun ulang APK.

Opsi cadangan jika koneksi Wi-Fi bermasalah:

- Melalui kabel USB (USB Debugging aktif):

  ```powershell
  adb reverse tcp:8081 tcp:8081
  npx expo start --localhost
  ```

- Melalui jaringan berbeda:

  ```powershell
  npx expo start --tunnel
  ```

Build ulang APK hanya diperlukan jika ada library native baru atau perubahan di `app.json`:

```powershell
npx eas-cli build --profile development --platform android
```

## Pengujian Push Notification dan Payload Routing

1. Jalankan `npx expo start`, buka aplikasi KosMate di HP fisik, dan login.
2. Buka kartu Notifikasi & Pengingat Kos di Beranda, pastikan status token `Aktif`, lalu tekan Salin Token (`ExponentPushToken[...]`).
3. Buka https://expo.dev/notifications di browser laptop.
4. Tempel token pada kolom Recipient, isi judul dan pesan, atur Channel ID Android ke `default`, dan isi kolom Data (JSON) dengan salah satu payload di bawah ini.

| Data (JSON) | Halaman tujuan |
| --- | --- |
| `{"screen": "/food"}` | Kuliner Mahasiswa (`/food`) |
| `{"screen": "/shopping"}` | Belanja Kebutuhan Mahasiswa (`/shopping`) |
| `{"screen": "/notes"}` | Catatan Pribadi (`/notes`) |
| `{"screen": "/notifications"}` | Notifikasi KosMate (`/notifications`) |
| `{}` atau `{"screen": "/tidak-ada"}` | Fallback aman ke Beranda (`/`) |

Tiga kondisi uji yang didukung:

- Foreground: biarkan aplikasi terbuka di layar, lalu pastikan banner tetap muncul, kotak notifikasi terakhir terisi, dan ketukan pada banner memindahkan halaman sesuai `screen`.
- Background: tekan tombol Home agar aplikasi berpindah ke latar belakang, kirim notifikasi, lalu ketuk notifikasi di panel Android.
- Killed (cold-start): tutup aplikasi dari Recent Apps sementara `npx expo start` tetap menyala di laptop, kirim notifikasi, lalu ketuk notifikasi untuk memastikan aplikasi terbuka dan menavigasi setelah sesi Supabase selesai dimuat oleh `AuthGuard`.

## Pemeriksaan Kode dan Catatan Keamanan

Perintah pengecekan lokal:

```powershell
npx tsc --noEmit
npx expo lint
```

Catatan keamanan repositori:

- Jangan pernah mengunggah file `.env` ke GitHub (sudah diabaikan oleh `.gitignore`).
- Jangan pernah menyimpan atau mengunggah file kunci private Firebase Admin SDK (`*-firebase-adminsdk-*.json`) ke repositori Git; file tersebut hanya diunggah ke EAS Credentials.
- File `google-services.json` adalah konfigurasi klien Android yang dibutuhkan saat menjalankan build EAS.
