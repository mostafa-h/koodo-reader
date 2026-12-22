<div align="center">

<img src="./docs/images/logo.png" width="96" height="96" alt="ebuck readeer"/>

# ebuck readeer

**适用于 Windows、Android 和浏览器的电子书库、阅读器与阅读日志。**

[English](./README.md) | 简体中文 | [हिंदी](./README_hi.md) | [Indonesia](./README_id.md) | [Português](./README_pt.md) | [Türkçe](./README_tr.md)

<img src="./docs/images/library.webp" width="860" alt="ebuck readeer"/>

</div>

ebuck readeer 把你的书、想读的书和读过的书放在一起。它是 [Koodo Reader](https://github.com/koodo-reader/koodo-reader) 的一个分支，采用新的设计、新的开源图书引擎，并用 [Tauri 2](https://tauri.app) 取代 Electron。无需账号，没有跟踪。

完整说明请看[英文 README](./README.md)。

| | |
| --- | --- |
| <img src="./docs/images/reader.webp" alt="Reader"/> | <img src="./docs/images/themes.webp" alt="Themes"/> |

## 功能

- **格式：** EPUB、PDF、MOBI、AZW、AZW3（无 DRM）、FB2、FBZ、CBZ、TXT、Markdown、DOCX、HTML；CAJ 会转换为 PDF
- **阅读：** 单页、双页或滚动；自定义主题颜色与字体；搜索、书签、高亮、笔记和朗读
- **书库：** 书架、收藏、想读和已读列表（没有文件的书也可以），支持导入 Goodreads 或 StoryGraph 的 CSV
- **日志：** 每日与每年目标、连续阅读天数和阅读时长
- **发现：** Project Gutenberg 免费图书和任意 OPDS 目录
- **同步：** 通过你自己的 WebDAV 同步阅读进度、笔记和列表（暂不同步图书文件），并可备份整个书库

## 安装

目前没有现成的下载。请在 GitHub 上打开 **Actions → Tauri build → Run workflow**，完成后从 **Artifacts** 下载 Windows 安装程序或 Android APK。

## 开发

```bash
git clone https://github.com/mostafa-h/koodo-reader.git
cd koodo-reader
corepack enable
yarn install --ignore-scripts
yarn start
```

http://127.0.0.1:3000

## 致谢与许可

基于 App by Troye 及贡献者的 Koodo Reader，是独立的项目；请不要向他们反馈本应用的问题。采用 [GNU AGPL 3.0](./LICENSE) 许可。
