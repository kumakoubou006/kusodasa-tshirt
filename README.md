# クソダサTシャツ製造機

画像を入れてガチャを回すと、本当に売っていそうなデザインに意味のおかしな英文を載せたTシャツ画像が出てくるジェネレーターです。

- 公開サイト: https://kumakoubou006.github.io/kusodasa-tshirt/
- 14ジャンル（ストリート、カレッジ、バンドT など）からデザインを抽選
- 英文の日本語訳とレア度（N〜UR）を表示
- 画像の範囲指定切り抜き、自動背景除去

すべてブラウザ内で動く静的サイトです（サーバーへの画像送信はありません）。

## ファイル

| ファイル | 内容 |
|---|---|
| `index.html` | アプリ本体 |
| `vocab.js` | 英文の語彙・テンプレート |
| `vocab_ja.js` | 語彙の日本語訳 |
| `bg/` | 背景除去ライブラリ（バンドル済み）とモデル |
| `og.png` | SNS 共有用画像 |

## ライセンス

このリポジトリは GNU Affero General Public License v3.0（`LICENSE.md`）で公開しています。

使用しているライブラリ:
- [@imgly/background-removal](https://github.com/imgly/background-removal-js) 1.4.5 と同データ — AGPL-3.0
- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) — MIT
- [fflate](https://github.com/101arrowz/fflate) — MIT


- フォント: Google Fonts（SIL Open Font License）
