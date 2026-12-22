<div align="center">

<img src="./docs/images/logo.png" width="96" height="96" alt="ebuck readeer"/>

# ebuck readeer

**Windows, Android ve tarayıcı için e-kitap kitaplığı, okuyucu ve okuma günlüğü.**

[English](./README.md) | [简体中文](./README_cn.md) | [हिंदी](./README_hi.md) | [Indonesia](./README_id.md) | [Português](./README_pt.md) | Türkçe

<img src="./docs/images/library.webp" width="860" alt="ebuck readeer"/>

</div>

ebuck readeer kitaplarınızı, okumak istediklerinizi ve okuduklarınızı tek yerde tutar. [Koodo Reader](https://github.com/koodo-reader/koodo-reader) projesinin bir çatalıdır; yeni bir tasarımı, yeni bir açık kaynak kitap motoru ve Electron yerine [Tauri 2](https://tauri.app) vardır. Hesap gerekmez, izleme yoktur.

Tüm ayrıntılar [İngilizce README](./README.md) dosyasındadır.

| | |
| --- | --- |
| <img src="./docs/images/reader.webp" alt="Reader"/> | <img src="./docs/images/themes.webp" alt="Themes"/> |

## Özellikler

- **Biçimler:** EPUB, PDF, MOBI, AZW, AZW3 (DRM’siz), FB2, FBZ, CBZ, TXT, Markdown, DOCX, HTML; CAJ PDF’ye dönüştürülür
- **Okuma:** tek sayfa, iki sayfa veya kaydırma; kendi renk temalarınız ve yazı tipleriniz; arama, yer imleri, vurgular, notlar ve sesli okuma
- **Kitaplık:** raflar, favoriler, istek listesi ve okunanlar listesi (dosyası olmasa da), Goodreads veya StoryGraph CSV içe aktarma
- **Günlük:** günlük ve yıllık hedefler, kesintisiz okuma günleri ve okuma süresi
- **Keşfet:** Project Gutenberg’den ücretsiz kitaplar ve herhangi bir OPDS kataloğu
- **Eşitleme:** okuma konumu, notlar ve listeler kendi WebDAV alanınız üzerinden (kitap dosyaları henüz değil), ayrıca tüm kitaplığın yedeği

## Kurulum

Henüz hazır indirme yok. GitHub’da **Actions → Tauri build → Run workflow** adımlarını izleyin, ardından Windows yükleyicisini veya Android APK’sını **Artifacts** bölümünden indirin.

## Geliştirme

```bash
git clone https://github.com/mostafa-h/koodo-reader.git
cd koodo-reader
corepack enable
yarn install --ignore-scripts
yarn start
```

http://127.0.0.1:3000

## Teşekkür ve lisans

App by Troye ve katkıda bulunanların Koodo Reader projesine dayanır, ancak ayrı bir projedir; lütfen bu uygulamanın sorunlarını onlara bildirmeyin. Lisans: [GNU AGPL 3.0](./LICENSE).
