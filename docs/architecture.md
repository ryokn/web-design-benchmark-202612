# web-design-benchmark-202612 設計書（docs/architecture.md）

最終更新: 2026-12-23 / 対象: RYO-88〜94（共通仕様、5モデルの LP、検証レポート、GitHub Pages 配信設定）

## 1. 概要（目的・スコープ）

- 目的: 5つのモデルに同じ要件で架空プロダクト「Kairo（カイロ）」の LP を作らせ、Web デザインの違いを比べる。
- 対象範囲: 共通仕様書、比較トップ、5モデルの LP、起動・計測の手順、検証スクリプト、検証レポート、GitHub Pages への配信設定。
- 対象外: LP の不具合の修正。比較のため、各モデルが作ったまま残す。
- 公開状況: main に取り込む前のため未公開。検証はすべてローカルで行った。
- 関連: Linear プロジェクト web-design-benchmark-202612

## 2. 全体構成・処理フロー

```mermaid
flowchart LR
  Spec[SPEC.md] --> Models[5モデル<br>別々の worktree]
  Guide[benchmark/README.md<br>起動手順] --> Models
  Models --> Dirs[モデル別ディレクトリ<br>LP / README.md / RUN.md]
  Dirs --> Branch[統合ブランチ]
  Dirs -. 統合担当が転記 .-> Runs[benchmark/runs.md]
  Dirs --> Verify[benchmark/verify/<br>lp.mjs と shots.mjs]
  Verify --> Data[results/ と screenshots/]
  Data --> Report[REPORT.md]
  Runs --> Report
  Report -- build-report.mjs --> Html[report.html]
  Top[index.html<br>比較トップ] -- 相対リンク --> Dirs
  Top -- 相対リンク --> Html
  Data -- 画像 --> Top
  Branch --> Main[main]
  Main -- deploy-pages.yml --> Pages[GitHub Pages]
```

- 5モデルは同じコミットから始め、それぞれ自分のディレクトリだけを変更する。統合担当が1つずつ統合ブランチに取り込む。
- main への push か手動実行で workflow が動き、リポジトリ直下をビルドなしで配信する。

## 3. モジュール責務一覧

| ファイルパス | 役割 | 依存先 |
| --- | --- | --- |
| `SPEC.md` | 全モデルに同じ文面で渡す要件・作業ルール・提出物 | なし |
| `index.html` | 比較トップ。主要な結果、スクリーンショット、レポートと5つの LP へのリンク | 各ディレクトリの `index.html`、`report.html`、`screenshots/` |
| `opus-5-6/` `sonnet-5-6/` `opus-5-5/` `sonnet-5-5/` `gpt-6-3-astra/` | 各モデルが作った LP、`README.md`、`RUN.md`。互いに依存しない | なし |
| `benchmark/README.md` | 起動・計測・統合・検証・公開の手順 | Orca CLI |
| `benchmark/runs.md` | 計測値の一覧。統合担当だけが書く | 各 `RUN.md`、Orca の記録 |
| `benchmark/REPORT.md` | 検証レポートの正本。測定結果と主観評価を分けて書く | `runs.md`、`results/`、`screenshots/` |
| `benchmark/build-report.mjs` | `REPORT.md` から `report.html` を作る。`--check` で更新漏れを調べる | Node.js |
| `benchmark/usage.py` | ローカルのセッション記録からトークン使用量を集計する。会話の内容は出力しない | Python 3 |
| `benchmark/verify/serve.mjs` | GitHub Pages と同じサブパスで配信するローカルサーバー | Node.js |
| `benchmark/verify/models.mjs` | 5つの LP で操作する要素の対応表 | なし |
| `benchmark/verify/lp.mjs` | 5つの LP を同じ手順で操作し、`results/` に保存する | `serve.mjs`、`models.mjs`、Playwright |
| `benchmark/verify/shots.mjs` | 5つの LP を同じ条件で撮り、`screenshots/` に保存する | 同上 |
| `benchmark/verify/top.mjs` | 比較トップの検証。全画像とリンク先も調べる。ヘッドレス Chrome を直接操作する | `serve.mjs`、Chrome、Node.js 22 以降 |
| `.github/workflows/deploy-pages.yml` | GitHub Pages への配信 | GitHub Actions |

## 4. データ構造・永続化・主要設定

### データ構造

- `RUN.md`: モデル名、モデル ID、開始時刻、終了時刻、トークン使用量、補足。
- `runs.md`: 所要時間とトークン使用量の表、特記事項。
- `results/<エンジン>-<ディレクトリ>.json`: `source`（行数と外部参照）、`desktop`、`phone`、`preferences`（OS のダーク設定と動きを減らす設定）。
- `screenshots/<ディレクトリ>-<pc か sp>-<light か dark>-<top か full>.jpg`: WebKit の分は `-webkit-sp-` が付く。

### 永続化

- 比較トップは何も保存しない。
- LP のテーマは `localStorage` の `<担当ディレクトリ>-theme` に保存する（`SPEC.md` の指定。5つとも守られていることを確認済み）。公開時は5つの LP が同じオリジンになるため、キーを分ける。

### 主要設定

| 設定名 | 意味 | デフォルト値 | 必須 |
| --- | --- | --- | --- |
| `CHROME`（環境変数） | `top.mjs` が使う Chrome の場所 | macOS の標準の場所 | いいえ |
| `PLAYWRIGHT`（環境変数） | `lp.mjs` と `shots.mjs` が読み込む Playwright の場所 | `playwright` | リポジトリ外に入れた場合は必須 |
| `serve.mjs` の第1引数 | ポート | 8000 | いいえ |
| `top.mjs` の第1引数 | 検証する URL | なし（ローカルで配信する） | いいえ |
| `top.mjs` の `--shots` | スクリーンショットの保存先 | なし（保存しない） | いいえ |

workflow の権限は `contents: read`、`pages: write`、`id-token: write`。シークレットの登録は不要。

## 5. 仕様外の判断事項

| 項目 | 決めた内容 | 理由・代替案 |
| --- | --- | --- |
| リンク先 | `./opus-5-6/index.html` のようにファイル名まで書く | `file://` で直接開いたときもディレクトリ一覧にならない |
| 一覧の形 | スクリーンショットとリンクにし、iframe は使わない | 表示が軽く、スマホで見やすい。1つの LP の不具合がほかに影響しない |
| レポートの HTML 版 | `REPORT.md` から生成して一緒に置く | GitHub Pages では Markdown が整形されず、スマホで読みにくい。二重管理を避けるため手では編集しない |
| Playwright | リポジトリの外に入れる | ビルドも依存もない構成を保つ |
| WebKit のクリック | 要素に直接送る | 検証した環境では、何もないページでも座標指定のクリックが当たらなかった |
| 評価者 | Claude Opus 5.6 が検証と評価を担当 | 比較対象と同じモデルのため、レポートに明記し、測定値と主観を分けた |
| 比較トップの見た目 | 白背景、標準フォント、罫線だけ | 制作中の各モデルから見えるため中立にし、結果を載せた後も LP の見た目を邪魔しないよう保つ |
| スキル・プラグイン | 使用を禁止 | 使える環境がモデル間で違う |
| 計測の書き分け | モデルは `RUN.md`、統合担当は `runs.md` | 並行作業の衝突を防ぐ |
| action の指定 | メジャーバージョンのタグ | 前回の比較リポジトリで配信に成功した指定と同じ。コミット SHA での固定はしていない |
| 配信範囲 | リポジトリ直下すべて | issue の指定どおり。仕様書や計測記録も公開される |
| 配信の重複 | 進行中の配信は取り消さない | 途中で止まった配信を残さない |

## 6. レビューの読み順

### まず読むコアファイル

1. `benchmark/REPORT.md`
2. `index.html`
3. `SPEC.md`

### 重点レビュー箇所

- `REPORT.md` のデザイン評価が、スクリーンショットと実際の LP に照らして納得できるか
- `SPEC.md` と `benchmark/README.md` の起動コマンドで、5モデルの条件がそろっているか
- `.github/workflows/deploy-pages.yml` のトリガー、権限、配信範囲（リポジトリ全体）

### 流し見でよい箇所

- 各モデルのディレクトリ（比較対象のため、不具合があっても直していない）
- `benchmark/results/`、`benchmark/screenshots/`、`benchmark/report.html`（スクリプトの出力）
- `benchmark/verify/`、`benchmark/usage.py`、`benchmark/build-report.mjs`
