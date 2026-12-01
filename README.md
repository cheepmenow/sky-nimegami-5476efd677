# Nimegami SkyStream extension

Plugin SkyStream (Sky Gen 2) untuk [nimegami.id](https://nimegami.id/).

## Pasang di aplikasi

1. Tambahkan repository URL berikut di aplikasi SkyStream:
   `https://raw.githubusercontent.com/cheepmenow/sky-nimegami-5476efd677/main/repo.json`
2. Pilih plugin **Nimegami** lalu aktifkan.

## Isi repository

- `repo.json` — indeks repository SkyStream
- `dist/plugins.json` — daftar plugin, menunjuk ke paket `.sky`
- `com.nimegami.provider.sky` — paket plugin siap pakai (ZIP berisi `plugin.json` + `plugin.js`)
- `nimegami/plugin.json`, `nimegami/plugin.js` — sumber plugin

## Fitur

- `getHome`: Trending, Rilis terbaru, Movie, Anime terbaik
- `search`: pencarian lewat `/anime/?q=...` (mendukung nomor halaman)
- `load`: detail anime + daftar episode
- `loadStreams`: tautan MP4 langsung dari server BerkasDrive per episode (360p/480p/720p)

## Build ulang

```sh
node /home/cheep/.npm-global/lib/node_modules/skystream-cli/dist/index.js validate
node /home/cheep/.npm-global/lib/node_modules/skystream-cli/dist/index.js deploy -u https://raw.githubusercontent.com/cheepmenow/sky-nimegami-5476efd677/main/
```

Setiap perubahan kode harus menaikkan `version` di `nimegami/plugin.json`, lalu upload ulang
`com.nimegami.provider.sky` dan perbarui `dist/plugins.json` di GitHub.
