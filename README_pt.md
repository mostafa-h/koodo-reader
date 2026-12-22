<div align="center">

<img src="./docs/images/logo.png" width="96" height="96" alt="ebuck readeer"/>

# ebuck readeer

**Biblioteca de ebooks, leitor e diário de leitura para Windows, Android e navegador.**

[English](./README.md) | [简体中文](./README_cn.md) | [हिंदी](./README_hi.md) | [Indonesia](./README_id.md) | Português | [Türkçe](./README_tr.md)

<img src="./docs/images/library.webp" width="860" alt="ebuck readeer"/>

</div>

O ebuck readeer reúne os seus livros, os que quer ler e os que já leu. É um fork do [Koodo Reader](https://github.com/koodo-reader/koodo-reader) com um novo design, um novo motor de livros de código aberto e [Tauri 2](https://tauri.app) no lugar do Electron. Sem conta e sem rastreamento.

A descrição completa está no [README em inglês](./README.md).

| | |
| --- | --- |
| <img src="./docs/images/reader.webp" alt="Reader"/> | <img src="./docs/images/themes.webp" alt="Themes"/> |

## Recursos

- **Formatos:** EPUB, PDF, MOBI, AZW, AZW3 (sem DRM), FB2, FBZ, CBZ, TXT, Markdown, DOCX, HTML; CAJ é convertido em PDF
- **Leitura:** uma página, duas páginas ou rolagem; temas de cores e fontes próprios; busca, marcadores, destaques, notas e leitura em voz alta
- **Biblioteca:** estantes, favoritos, lista de desejos e lista de lidos (mesmo sem arquivo), importação de CSV do Goodreads ou StoryGraph
- **Diário:** metas diárias e anuais, dias seguidos e tempo de leitura
- **Descobrir:** livros gratuitos do Project Gutenberg e qualquer catálogo OPDS
- **Sincronização:** posição de leitura, notas e listas pelo seu próprio WebDAV (os arquivos dos livros ainda não), e backup da biblioteca inteira

## Instalação

Ainda não há downloads prontos. No GitHub, abra **Actions → Tauri build → Run workflow** e baixe o instalador do Windows ou o APK do Android em **Artifacts**.

## Desenvolvimento

```bash
git clone https://github.com/mostafa-h/koodo-reader.git
cd koodo-reader
corepack enable
yarn install --ignore-scripts
yarn start
```

http://127.0.0.1:3000

## Créditos e licença

Baseado no Koodo Reader, de App by Troye e colaboradores, mas é um projeto separado; não relate a eles os problemas deste aplicativo. Licença [GNU AGPL 3.0](./LICENSE).
