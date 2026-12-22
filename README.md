# web-design-benchmark-202612

5つのモデルに、同じ要件で架空の AI プロダクト「Kairo（カイロ）」の公式ランディングページ（LP）を作らせ、Web デザイン（配色・タイポグラフィ・余白・レイアウト・演出・レスポンシブ品質）の違いを比べるリポジトリです。

## 見る

- **ブラウザやスマホで**: <https://ryokn.github.io/web-design-benchmark-202612/>（main に取り込むと自動で配信されます）
- **手元で**: 直下の `index.html` をブラウザで開きます。ビルドは不要です。公開時と同じサブパスで見るときは `node benchmark/verify/serve.mjs` を使います。

## 比較するモデル

| モデル | モデル ID | エージェント | ディレクトリ |
| --- | --- | --- | --- |
| Claude Opus 5.6 | `claude-opus-5-6` | Claude Code | `opus-5-6/` |
| Claude Sonnet 5.6 | `claude-sonnet-5-6` | Claude Code | `sonnet-5-6/` |
| Claude Opus 5.5 | `claude-opus-5-5` | Claude Code | `opus-5-5/` |
| Claude Sonnet 5.5 | `claude-sonnet-5-5` | Claude Code | `sonnet-5-5/` |
| GPT-6.3 Astra | `gpt-6.3-astra` | Codex | `gpt-6-3-astra/` |

## ディレクトリ構成

```text
.
├── SPEC.md                 全モデルに渡す共通仕様
├── index.html              比較トップ（5つの LP への入口）
├── opus-5-6/ ほか4つ       各モデルの LP。制作前は「準備中」の仮ページと RUN.md だけ
├── benchmark/
│   ├── README.md           モデルの起動・計測・統合の手順
│   ├── runs.md             5モデルの計測値の一覧（統合担当が書く）
│   ├── usage.py            セッション記録からトークン使用量を集計するスクリプト
│   └── verify/             サブパス配信サーバーと比較トップの検証スクリプト
├── .github/workflows/      GitHub Pages への配信
└── docs/
    ├── architecture.md     設計書
    └── verification-guide.html  使い方・動作確認ガイド
```
