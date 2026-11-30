# Nimegami SkyStream extension

Plugin SkyStream (Sky Gen 2) untuk [nimegami.id](https://nimegami.id/).

## Isi repository

- `nimegami/plugin.json` — manifest plugin (`com.nimegami.provider`)
- `nimegami/plugin.js` — implementasi `getHome`, `search`, `load`, `loadStreams`
- `repo.json` — indeks repository SkyStream
- `dist/com.nimegami.provider.sky` — paket plugin hasil build
- `dist/plugins.json` — daftar plugin untuk repo URL

## Pasang di aplikasi

1. Salin URL repo:
   `https://raw.githubusercontent.com/cheepmenow/sky-nimegami-5476efd677/main/repo.json`
2. Di aplikasi SkyStream, tambahkan repository/source baru dengan URL tersebut.
3. Pilih plugin **Nimegami** dari daftar lalu aktifkan.

## Build ulang

```sh
npm install -g skystream-cli --ignore-scripts
node /home/cheep/.npm-global/lib/node_modules/skystream-cli/dist/index.js validate
node /home/cheep/.npm-global/lib/node_modules/skystream-cli/dist/index.js deploy -u https://raw.githubusercontent.com/cheepmenow/sky-nimegami-5476efd677/main/
```

Setiap perubahan kode harus menaikkan `version` di `nimegami/plugin.json`.
