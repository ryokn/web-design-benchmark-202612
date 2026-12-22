# web-design-benchmark-202612 設計書（docs/architecture.md）

最終更新: 2026-12-23 / 対象: RYO-88（共通仕様・比較ランチャー基盤・GitHub Pages 配信設定）

## 1. 概要（目的・スコープ）

- 目的: 5つのモデルに同じ要件で架空プロダクト「Kairo（カイロ）」の LP を作らせ、Web デザインの違いを比べる。
- 対象範囲: 共通仕様書、比較トップ、モデル別ディレクトリの仮ページ、起動・計測の手順、比較トップの検証スクリプト、GitHub Pages への配信設定。
- 対象外: LP 本体（RYO-89〜93 で各モデルが作る）と比較レポート（RYO-94）。どちらもまだない。
- 関連: Linear プロジェクト web-design-benchmark-202612

## 2. 全体構成・処理フロー

```mermaid
flowchart LR
  Spec[SPEC.md] --> Models[5モデル<br>別々の worktree]
  Guide[benchmark/README.md<br>起動手順] --> Models
  Models --> Dirs[モデル別ディレクトリ<br>LP / README.md / RUN.md]
  Dirs --> Branch[統合ブランチ]
  Dirs -. 統合担当が転記 .-> Runs[benchmark/runs.md]
  Top[index.html<br>比較トップ] -- 相対リンク --> Dirs
  Branch --> Main[main]
  Main -- deploy-pages.yml --> Pages[GitHub Pages]
```

- 5モデルは同じコミットから始め、それぞれ自分のディレクトリだけを変更する。統合担当が1つずつ統合ブランチに取り込む。
- main への push か手動実行で workflow が動き、リポジトリ直下をビルドなしで配信する。

## 3. モジュール責務一覧

| ファイルパス | 役割 | 依存先 |
| --- | --- | --- |
| `SPEC.md` | 全モデルに同じ文面で渡す要件・作業ルール・提出物 | なし |
| `index.html` | 比較トップ。モデル名、エージェント、モデル ID と5つの LP へのリンク | 各ディレクトリの `index.html` |
| `opus-5-6/` `sonnet-5-6/` `opus-5-5/` `sonnet-5-5/` `gpt-6-3-astra/` | 各モデルの担当場所。いまは「準備中」の `index.html` と未記入の `RUN.md` | なし |
| `benchmark/README.md` | 起動・計測・統合・検証・公開の手順 | Orca CLI |
| `benchmark/runs.md` | 計測値の一覧。統合担当だけが書く | 各 `RUN.md`、Orca の記録 |
| `benchmark/usage.py` | ローカルのセッション記録からトークン使用量を集計する。会話の内容は出力しない | Python 3 |
| `benchmark/verify/serve.mjs` | GitHub Pages と同じサブパスで配信するローカルサーバー | Node.js |
| `benchmark/verify/top.mjs` | 比較トップの検証。ヘッドレス Chrome を直接操作する | `serve.mjs`、Chrome、Node.js 22 以降 |
| `.github/workflows/deploy-pages.yml` | GitHub Pages への配信 | GitHub Actions |

## 4. データ構造・永続化・主要設定

### データ構造

- `RUN.md`: モデル名、モデル ID、開始時刻、終了時刻、トークン使用量、補足。
- `runs.md`: 所要時間とトークン使用量の表、特記事項。

### 永続化

- 比較トップは何も保存しない。
- LP のテーマは `localStorage` の `<担当ディレクトリ>-theme` に保存するよう `SPEC.md` で定めている。公開時は5つの LP が同じオリジンになるため、キーを分ける。

### 主要設定

| 設定名 | 意味 | デフォルト値 | 必須 |
| --- | --- | --- | --- |
| `CHROME`（環境変数） | `top.mjs` が使う Chrome の場所 | macOS の標準の場所 | いいえ |
| `serve.mjs` の第1引数 | ポート | 8000 | いいえ |
| `top.mjs` の第1引数 | 検証する URL | なし（ローカルで配信する） | いいえ |
| `top.mjs` の `--shots` | スクリーンショットの保存先 | なし（保存しない） | いいえ |

workflow の権限は `contents: read`、`pages: write`、`id-token: write`。シークレットの登録は不要。

## 5. 仕様外の判断事項

| 項目 | 決めた内容 | 理由・代替案 |
| --- | --- | --- |
| リンク先 | `./opus-5-6/index.html` のようにファイル名まで書く | `file://` で直接開いたときもディレクトリ一覧にならない |
| 一覧の形 | リンクだけにし、iframe は使わない | 表示が軽く、スマホで見やすい。1つの LP の不具合がほかに影響しない |
| 仮ページ | スタイルなし、「準備中」の1行だけ | デザインのヒントにしない |
| 比較トップの見た目 | 白背景、標準フォント、罫線だけ | 各モデルから見えるため中立にする |
| スキル・プラグイン | 使用を禁止 | 使える環境がモデル間で違う |
| 計測の書き分け | モデルは `RUN.md`、統合担当は `runs.md` | 並行作業の衝突を防ぐ |
| action の指定 | メジャーバージョンのタグ | 前回の比較リポジトリで配信に成功した指定と同じ。コミット SHA での固定はしていない |
| 配信範囲 | リポジトリ直下すべて | issue の指定どおり。仕様書や計測記録も公開される |
| 配信の重複 | 進行中の配信は取り消さない | 途中で止まった配信を残さない |

## 6. レビューの読み順

### まず読むコアファイル

1. `SPEC.md`
2. `benchmark/README.md`
3. `index.html`

### 重点レビュー箇所

- `SPEC.md` の必須項目に漏れがなく、特定の見た目に誘導していないか
- `benchmark/README.md` の起動コマンドで5モデルの条件がそろうか
- `.github/workflows/deploy-pages.yml` のトリガーと権限

### 流し見でよい箇所

- 各ディレクトリの仮 `index.html` と `RUN.md`（5つとも同じ内容）
- `benchmark/usage.py`（前回の比較リポジトリから変更なしで流用）
- `benchmark/verify/`
