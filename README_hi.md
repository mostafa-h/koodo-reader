<div align="center">

<img src="./docs/images/logo.png" width="96" height="96" alt="ebuck readeer"/>

# ebuck readeer

**Windows, Android और ब्राउज़र के लिए ई-बुक लाइब्रेरी, रीडर और पढ़ने की डायरी।**

[English](./README.md) | [简体中文](./README_cn.md) | हिंदी | [Indonesia](./README_id.md) | [Português](./README_pt.md) | [Türkçe](./README_tr.md)

<img src="./docs/images/library.webp" width="860" alt="ebuck readeer"/>

</div>

ebuck readeer आपकी किताबें, जो आप पढ़ना चाहते हैं और जो पढ़ चुके हैं, सब एक जगह रखता है। यह [Koodo Reader](https://github.com/koodo-reader/koodo-reader) का फ़ोर्क है, जिसमें नया डिज़ाइन, नया ओपन-सोर्स बुक इंजन और Electron की जगह [Tauri 2](https://tauri.app) है। न खाता चाहिए, न कोई ट्रैकिंग है।

पूरी जानकारी [अंग्रेज़ी README](./README.md) में है।

| | |
| --- | --- |
| <img src="./docs/images/reader.webp" alt="Reader"/> | <img src="./docs/images/themes.webp" alt="Themes"/> |

## विशेषताएँ

- **फ़ॉर्मेट:** EPUB, PDF, MOBI, AZW, AZW3 (बिना DRM), FB2, FBZ, CBZ, TXT, Markdown, DOCX, HTML; CAJ को PDF में बदला जाता है
- **पढ़ना:** एक पेज, दो पेज या स्क्रॉल; अपने रंगों की थीम और फ़ॉन्ट; खोज, बुकमार्क, हाइलाइट, नोट्स और ज़ोर से पढ़ना
- **लाइब्रेरी:** शेल्फ़, पसंदीदा, विशलिस्ट और पढ़ी हुई किताबों की सूची (बिना फ़ाइल के भी), Goodreads या StoryGraph CSV का आयात
- **डायरी:** दैनिक और वार्षिक लक्ष्य, लगातार पढ़ने के दिन और पढ़ने का समय
- **खोजें:** Project Gutenberg की मुफ़्त किताबें और कोई भी OPDS कैटलॉग
- **सिंक:** आपके अपने WebDAV से पढ़ने की स्थिति, नोट्स और सूचियाँ (किताबों की फ़ाइलें अभी नहीं), और पूरी लाइब्रेरी का बैकअप

## इंस्टॉल

अभी तैयार डाउनलोड उपलब्ध नहीं हैं। GitHub पर **Actions → Tauri build → Run workflow** चलाएँ, फिर **Artifacts** से Windows इंस्टॉलर या Android APK डाउनलोड करें।

## डेवलपमेंट

```bash
git clone https://github.com/mostafa-h/koodo-reader.git
cd koodo-reader
corepack enable
yarn install --ignore-scripts
yarn start
```

http://127.0.0.1:3000

## आभार और लाइसेंस

यह App by Troye और योगदानकर्ताओं के Koodo Reader पर आधारित एक अलग प्रोजेक्ट है; कृपया इस ऐप की समस्याएँ उन्हें न भेजें। लाइसेंस: [GNU AGPL 3.0](./LICENSE)।
