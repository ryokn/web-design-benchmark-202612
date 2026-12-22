# web-design-benchmark-202612

5つのモデルに、同じ要件で架空の AI プロダクト「Kairo（カイロ）」の公式ランディングページ（LP）を作らせ、Web デザイン（配色・タイポグラフィ・余白・レイアウト・演出・レスポンシブ品質）の違いを比べるリポジトリです。

## 見る

- **ブラウザやスマホで**: <https://ryokn.github.io/web-design-benchmark-202612/>（main に取り込むと自動で配信されます）
- **手元で**: 直下の `index.html` をブラウザで開きます。ビルドは不要です。公開時と同じサブパスで見るときは `node benchmark/verify/serve.mjs` を使います。

まだ公開していません。結果はすべてローカルでの検証です。

## 結果

必須機能は5つとも達成し、コンソールエラーと横スクロールは0件でした。評価の詳細とスクリーンショットは[検証レポート](benchmark/REPORT.md)にあります。

| モデル | 所要時間 | 出力トークン | コード | 見つかった主な不具合 |
| --- | --- | --- | --- | --- |
| [Claude Opus 5.6](opus-5-6/) | 14分57秒 | 92,023 | 1,684 行 | なし |
| [Claude Sonnet 5.6](sonnet-5-6/) | 13分49秒 | 87,376 | 1,943 行 | スマホで飾りの線が文字を横切る |
| [Claude Opus 5.5](opus-5-5/) | 20分14秒 | 102,512 | 3,756 行 | 登録完了の表示が画面外に隠れることがある |
| [Claude Sonnet 5.5](sonnet-5-5/) | 11分54秒 | 89,011 | 1,976 行 | 同上 |
| [GPT-6.3 Astra](gpt-6-3-astra/) | 9分45秒 | 24,584 | 812 行 | 一部の画面でヒーローの背後に斑点が出る |

各モデル1回だけの試行です。検証と評価は、比較対象と同じ Claude Opus 5.6 が行いました。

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
├── index.html              比較トップ（結果の要約と5つの LP への入口）
├── opus-5-6/ ほか4つ       各モデルの LP、README.md、RUN.md（計測記録）
├── benchmark/
│   ├── REPORT.md           検証レポート
│   ├── report.html         REPORT.md の HTML 版（build-report.mjs で生成）
│   ├── README.md           モデルの起動・計測・統合・検証の手順
│   ├── runs.md             5モデルの計測値の一覧（統合担当が書く）
│   ├── usage.py            セッション記録からトークン使用量を集計するスクリプト
│   ├── results/            LP の検証結果の生データ（JSON）
│   ├── screenshots/        PC とスマホのスクリーンショット
│   └── verify/             配信サーバー、LP と比較トップの検証、撮影のスクリプト
├── .github/workflows/      GitHub Pages への配信
└── docs/
    ├── architecture.md     設計書
    └── verification-guide.html  使い方・動作確認ガイド
```
