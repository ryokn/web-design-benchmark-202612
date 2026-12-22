# 実行・計測の手順

統合担当（コーディネーター）向けの手順です。LP を作るモデルへの指示は `SPEC.md` にあります。

## 比較対象と起動の指定

| モデル | ディレクトリ | `--agent` | `--model` |
| --- | --- | --- | --- |
| Claude Opus 5.6 | `opus-5-6` | `claude` | `claude-opus-5-6` |
| Claude Sonnet 5.6 | `sonnet-5-6` | `claude` | `claude-sonnet-5-6` |
| Claude Opus 5.5 | `opus-5-5` | `claude` | `claude-opus-5-5` |
| Claude Sonnet 5.5 | `sonnet-5-5` | `claude` | `claude-sonnet-5-5` |
| GPT-6.3 Astra | `gpt-6-3-astra` | `codex` | `gpt-6.3-astra` |

モデル ID は、2026-12-23 にこのマシンの `orca agent models` で5つとも確認しました。

## 条件をそろえる

- **開始コミット**: 5モデルとも同じコミットから始める。最初の起動から最後の起動まで、統合ブランチ `ryokn/web-design-benchmark-202612` にコミットを足さない。
- **effort**: 既定値はモデルごとに違うことがあるため、必ず `--effort high` を付ける。同じ名前でも、提供元が違えば推論量が同じとは限らない。
- **指示文**: 下のひな形を使い、モデルごとに変えるのは担当ディレクトリ・モデル名・モデル ID だけにする。
- **途中の介入**: デザインのヒントや品質への指摘は送らない。質問には仕様の範囲で答え、送った内容を `runs.md` の特記事項に書く。
- **やり直し**: 出来が悪いことを理由にやり直さない。起動失敗や障害でやり直した場合は、特記事項に書く。

## 1. 起動

統合ブランチの worktree で、モデルごとに変数を変えて実行します。1モデルにつき1つの worktree とブランチができます。

```sh
DIR=opus-5-6
NAME='Claude Opus 5.6'
AGENT=claude
MODEL=claude-opus-5-6

orca orchestration worker-start \
  --worktree new-child --name "web-$DIR" \
  --base-branch ryokn/web-design-benchmark-202612 --setup skip \
  --agent "$AGENT" --model "$MODEL" --effort high \
  --task-title "$NAME の LP 制作" --spec-file - --json <<TASK
リポジトリ直下の SPEC.md を最初に最後まで読み、その内容に従って LP を制作してください。

- 担当ディレクトリ: $DIR
- モデル名: $NAME
- モデル ID: $MODEL

SPEC.md の「作業のルール」「提出物」「進め方と計測」もすべて守ってください。
TASK
```

返ってきた Dispatch ID を控えます。起動後、指定どおりのモデルと effort で動いているか、`settings.runtime` の `model` と `effort` で確認します。

```sh
orca orchestration worker-show --dispatch <dispatch_id> --json
```

## 2. 計測の記録

並行作業で衝突しないよう、書く人と場所を分けています。

| 記録先 | 書く人 | 書く時期 |
| --- | --- | --- |
| `<担当ディレクトリ>/RUN.md` | LP を作ったモデル | 制作中。自分の worktree のブランチで書く |
| `benchmark/runs.md` | 統合担当だけ | 統合後。統合ブランチで書く |

`runs.md` に書く値の取り方:

| 項目 | 取り方 |
| --- | --- |
| 開始・終了・所要時間 | `orca orchestration worker-show --dispatch <dispatch_id> --full --json` の `dispatchedAt` と `completedAt`（UTC）。差を所要時間とする |
| 自己申告の所要時間 | `RUN.md` の開始時刻と終了時刻の差 |
| トークン使用量 | `python3 benchmark/usage.py <worktree の絶対パス>`。モデルの worktree を削除する前に実行する |
| 結果 | 完了／一部未達／失敗 |

比較には Orca 側の所要時間を使い、自己申告は参考にします。並行実行では、互いの負荷や利用上限が所要時間に影響することがあります。

`usage.py` は、その worktree を作業ディレクトリにしたセッションをすべて合算します。モデルの worktree でほかのエージェントを動かさないでください。最後の応答の分は遅れて記録されることがあるため、完了から少し待って集計します。合計にはキャッシュ読み取りも含むため、モデル間では内訳も比べます。記録上のモデル ID が指定と違う場合は、特記事項に書きます。

## 3. 統合

5モデルすべてが終わってから、統合ブランチで1つずつ取り込みます。先に、担当ディレクトリの外に変更がないことを確認します。

```sh
DIR=opus-5-6
BRANCH=<モデルのブランチ名>

# 何も表示されなければよい
git diff --name-only "ryokn/web-design-benchmark-202612...$BRANCH" -- . ":(exclude)$DIR"

git merge --no-ff "$BRANCH"
```

外に変更があった場合は、担当ディレクトリの分だけを取り込み、違反として特記事項に書きます。

```sh
git checkout "$BRANCH" -- "$DIR"
```

LP の不具合は統合時に直しません。そのまま検証で記録します。

## 4. LP の検証とレポート

Chrome、Node.js 22 以降、Playwright が必要です。リポジトリに依存を増やさないため、Playwright はリポジトリの外に入れます。

```sh
(mkdir -p /tmp/kairo-pw && cd /tmp/kairo-pw && npm init -y && npm install playwright && PLAYWRIGHT_BROWSERS_PATH=/tmp/kairo-pw/browsers npx playwright install webkit)
export PLAYWRIGHT=file:///tmp/kairo-pw/node_modules/playwright/index.mjs PLAYWRIGHT_BROWSERS_PATH=/tmp/kairo-pw/browsers
```

順番に実行します。同時に動かすと、負荷で時間切れになります。

```sh
node benchmark/verify/lp.mjs chrome    # 操作の検証（約1分）。結果は benchmark/results/
node benchmark/verify/lp.mjs webkit    # 同じ検証を WebKit で
node benchmark/verify/shots.mjs        # スクリーンショット。benchmark/screenshots/ を上書きする
```

- 5つの LP は作りが違うため、操作する要素は `benchmark/verify/models.mjs` にまとめています。
- 「見つからない」「動かない」と出たら、画面とコードを見てから記録します。スクリプト側の原因なら直し、5つとも実行し直します。
- WebKit では座標指定のクリックが当たらない環境があったため、要素に直接クリックを送っています。

結果は `benchmark/REPORT.md` に書きます。GitHub Pages では Markdown が整形されないため、書き換えたら HTML 版も作り直します。

```sh
node benchmark/build-report.mjs
```

## 5. 比較トップの検証

Chrome と Node.js 22 以降が必要です。Chrome の場所が違う場合は環境変数 `CHROME` で指定します。

```sh
node benchmark/verify/top.mjs
```

GitHub Pages と同じサブパスで配信し、390px と 1280px の両方で、コンソールエラー、横スクロール、5つのリンク、全画像の表示、すべてのリンク先を調べます。問題があれば終了コード 1 で終わります。

## 6. 公開

main に push すると `.github/workflows/deploy-pages.yml` が GitHub Pages に配信します。配信が終わったら、公開 URL も検証します。

```sh
node benchmark/verify/top.mjs https://ryokn.github.io/web-design-benchmark-202612/
```

ページ内のリンクと画像は必ず相対パスで書きます。`/` で始めると、サブパス配信で切れます。
