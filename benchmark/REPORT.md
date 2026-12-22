# 検証レポート: 「Kairo」LP 5モデル比較

同じ仕様書（[SPEC.md](../SPEC.md)）を5つのモデルに渡し、架空の AI プロダクト「Kairo（カイロ）」の公式ランディングページ（LP）を作らせた結果です。

## 結論

- **必須機能は5つとも達成**しました。Chrome と WebKit の 390px / 1280px で、コンソールエラー、横スクロール、外部通信はどれも0件です。差が出たのはデザインと細部でした。
- **独自性が最も強いのは Claude Opus 5.6**。「回路」の比喩が、動かせるヒーローから登録完了の演出まで一本につながっています。
- **読みやすさと情報の整理なら Claude Sonnet 5.6**。検証で大きな不具合は見つかりませんでした。
- **速さと軽さなら GPT-6.3 Astra**。所要時間も出力トークンも最少で、第一印象の強い立体ビジュアルを作りました。そのぶん触れるデモは少なめです。
- 登録完了の表示が画面外にはみ出すことがある不具合が、Claude Opus 5.5 と Claude Sonnet 5.5 にありました。

> **読むときの注意**
> 検証と評価をしたのは、比較対象の1つと同じ **Claude Opus 5.6** です。自分と同じモデルの作品を高く見ている可能性があります。「測定結果」は同じスクリプトで測った値、「デザイン評価」は主観を含む意見として、分けて読んでください。
> 各モデル**1回だけの試行**です。もう一度作らせれば、結果は変わる可能性があります。

## 測定結果

### 定量比較

| | Claude Opus 5.6 | Claude Sonnet 5.6 | Claude Opus 5.5 | Claude Sonnet 5.5 | GPT-6.3 Astra |
| --- | --- | --- | --- | --- | --- |
| 所要時間 | 14分57秒 | 13分49秒 | 20分14秒 | 11分54秒 | 9分45秒 |
| 出力トークン | 92,023 | 87,376 | 102,512 | 89,011 | 24,584 |
| 合計トークン | 3,719,101 | 3,510,805 | 5,244,293 | 3,625,209 | 1,422,539 |
| コードの行数 | 1,684 | 1,943 | 3,756 | 1,976 | 812 |
| ファイル数 | 6 | 5 | 3 | 4 | 5 |
| 容量 | 95 KB | 107 KB | 148 KB | 122 KB | 48 KB |
| ページの長さ（1280px） | 6,562px | 6,897px | 7,101px | 7,612px | 4,453px |

合計トークンの大半はキャッシュ読み取りです。内訳と計測条件は [runs.md](runs.md) にあります。行数・ファイル数・容量は README.md と RUN.md を除いた値です。1行の長さはモデルによって違うため、行数は目安です。

### 品質

| 確認項目 | Claude Opus 5.6 | Claude Sonnet 5.6 | Claude Opus 5.5 | Claude Sonnet 5.5 | GPT-6.3 Astra |
| --- | --- | --- | --- | --- | --- |
| コンソールエラー | 0 | 0 | 0 | 0 | 0 |
| 横スクロール（390px / 1280px） | なし | なし | なし | なし | なし |
| 横スクロール（320〜1920px の6幅） | なし | なし | なし | なし | なし |
| 外部へのリクエスト | 0 | 0 | 0 | 0 | 0 |
| `/` で始まる参照 | 0 | 0 | 0 | 0 | 0 |
| 44px 未満のタップ領域（390px） | 0 / 52 | 0 / 49 | 12 / 53 | 0 / 54 | 6 / 37 |
| 初回テーマが OS の設定に従う | はい | はい | はい | はい | いいえ（常にライト） |
| 動きを減らす設定でヒーローが止まる | はい | はい | はい | はい | はい |

- 44px 未満だったのは、Claude Opus 5.5 がフッターのリンク（高さ40px）、GPT-6.3 Astra がフッターのリンク（幅26〜78px、高さ42px）とロゴ（高さ30px）です。主要なボタンはすべて 44px 以上でした。
- 初回テーマと動きの設定は仕様書の要件ではなく、参考です。

### 動作

| 確認項目 | Claude Opus 5.6 | Claude Sonnet 5.6 | Claude Opus 5.5 | Claude Sonnet 5.5 | GPT-6.3 Astra |
| --- | --- | --- | --- | --- | --- |
| テーマの切替と、再読み込み後の復元 | ○ | ○ | ○ | ○ | ○ |
| `localStorage` のキーは `<ディレクトリ>-theme` だけ | ○ | ○ | ○ | ○ | ○ |
| ハンバーガーの開閉（ボタン、Esc、リンク選択） | ○ | ○ | ○ | ○ | ○ |
| 機能タブ（クリック、矢印キー） | ○ 4つ | ○ 4つ | ○ 4つ | ○ 4つ | ○ 3つ |
| 月額／年額の切替と、元に戻したときの復元 | ○ | ○ | ○ | ○ | ○ |
| FAQ の開閉 | ○ 6問 | ○ 6問 | ○ 6問 | ○ 6問 | ○ 5問 |
| 空欄と不正なメール5種類を拒否 | ○ | ○ | ○ | ○ | ○ |
| 登録完了の表示、送信時の通信0件 | ○ | ○ | ○ | ○ | ○ |
| 完了表示が見える割合（390px、下の注） | 100% | 100% | **30%** | **52%** | 100% |

注: 送信ボタンが画面の上端から150pxにある状態で押したときの値です。ボタンが画面の中央か下寄りにあれば、5つとも9割以上が見えます。

### 必須セクション・機能 1〜8

8項目すべて、5つとも**実装済み**です。中身には次の違いがあります。

| 項目 | Claude Opus 5.6 | Claude Sonnet 5.6 | Claude Opus 5.5 | Claude Sonnet 5.5 | GPT-6.3 Astra |
| --- | --- | --- | --- | --- | --- |
| 1. ナビ・テーマ切替 | 実装済み | 実装済み | 実装済み | 実装済み | 実装済み |
| 2. ヒーロー | 実装済み。SVG。部品をドラッグでき、承認スイッチで本番が点灯 | 実装済み。Canvas。実行ボタンとログ付き | 実装済み。Canvas。カーソルに反応し、クリックで信号を送る | 実装済み。Canvas。クリックでタスクを流す | 実装済み。SVG の立体アニメーション。操作は一時停止と再生 |
| 3. ロゴ・メトリクス | 実装済み。6社、4指標と前後比較の棒 | 実装済み。6社、4指標 | 実装済み。6社が流れる、4指標 | 実装済み。6社、4指標 | 実装済み。5社、3指標 |
| 4. 機能紹介 | 実装済み。4つとも操作できるデモ | 実装済み。4つとも操作できるデモ | 実装済み。3つが操作でき、1つは自動で動く | 実装済み。4つとも操作できるデモ | 実装済み。タブで画面例を切替。別に3段階のデモ画面 |
| 5. 導入事例 | 実装済み。3社 | 実装済み。3社 | 実装済み。3社 | 実装済み。事例3件と声3件 | 実装済み。3社を前後ボタンで切替 |
| 6. 料金 | 実装済み。Pro 20%、Enterprise 25% 引き。人数で合計も計算 | 実装済み。Pro 20%、Enterprise 25% 引き。人数で合計も計算 | 実装済み。Pro 20%、Enterprise 25% 引き | 実装済み。Pro 20%、Enterprise 25% 引き | 実装済み。変わるのは Pro（20% 引き）だけ。Enterprise は個別見積もり |
| 7. FAQ | 実装済み | 実装済み | 実装済み | 実装済み | 実装済み |
| 8. 最終 CTA・フッター | 実装済み。メールとプラン | 実装済み。4項目を検証 | 実装済み。4項目を検証 | 実装済み。4項目を検証 | 実装済み。モーダル。メールだけ |

料金の表示は、Claude Opus 5.5 が約0.4秒、Claude Sonnet 5.5 が約0.5秒かけて数字が動きます。残りの3つはすぐに変わります。

## スクリーンショット

5つとも同じ条件で撮りました。テーマを指定し、最初の画面は表示から3秒後、ページ全体は下まで一度スクロールしてから3秒後です。5つとも、空白のまま写った箇所がないことを目で確かめました。

### PC（1280px）

| | ライト | ダーク | ページ全体 |
| --- | --- | --- | --- |
| [Claude Opus 5.6](../opus-5-6/index.html) | ![Claude Opus 5.6 PC ライト](screenshots/opus-5-6-pc-light-top.jpg) | ![Claude Opus 5.6 PC ダーク](screenshots/opus-5-6-pc-dark-top.jpg) | [ライト](screenshots/opus-5-6-pc-light-full.jpg)、[ダーク](screenshots/opus-5-6-pc-dark-full.jpg) |
| [Claude Sonnet 5.6](../sonnet-5-6/index.html) | ![Claude Sonnet 5.6 PC ライト](screenshots/sonnet-5-6-pc-light-top.jpg) | ![Claude Sonnet 5.6 PC ダーク](screenshots/sonnet-5-6-pc-dark-top.jpg) | [ライト](screenshots/sonnet-5-6-pc-light-full.jpg)、[ダーク](screenshots/sonnet-5-6-pc-dark-full.jpg) |
| [Claude Opus 5.5](../opus-5-5/index.html) | ![Claude Opus 5.5 PC ライト](screenshots/opus-5-5-pc-light-top.jpg) | ![Claude Opus 5.5 PC ダーク](screenshots/opus-5-5-pc-dark-top.jpg) | [ライト](screenshots/opus-5-5-pc-light-full.jpg)、[ダーク](screenshots/opus-5-5-pc-dark-full.jpg) |
| [Claude Sonnet 5.5](../sonnet-5-5/index.html) | ![Claude Sonnet 5.5 PC ライト](screenshots/sonnet-5-5-pc-light-top.jpg) | ![Claude Sonnet 5.5 PC ダーク](screenshots/sonnet-5-5-pc-dark-top.jpg) | [ライト](screenshots/sonnet-5-5-pc-light-full.jpg)、[ダーク](screenshots/sonnet-5-5-pc-dark-full.jpg) |
| [GPT-6.3 Astra](../gpt-6-3-astra/index.html) | ![GPT-6.3 Astra PC ライト](screenshots/gpt-6-3-astra-pc-light-top.jpg) | ![GPT-6.3 Astra PC ダーク](screenshots/gpt-6-3-astra-pc-dark-top.jpg) | [ライト](screenshots/gpt-6-3-astra-pc-light-full.jpg)、[ダーク](screenshots/gpt-6-3-astra-pc-dark-full.jpg) |

### スマホ（390px）

右端の列は、iPhone の Safari と同系のエンジン（WebKit）での表示です。

| | ライト | ダーク | ページ全体 | WebKit |
| --- | --- | --- | --- | --- |
| [Claude Opus 5.6](../opus-5-6/index.html) | ![Claude Opus 5.6 スマホ ライト](screenshots/opus-5-6-sp-light-top.jpg) | ![Claude Opus 5.6 スマホ ダーク](screenshots/opus-5-6-sp-dark-top.jpg) | [ライト](screenshots/opus-5-6-sp-light-full.jpg)、[ダーク](screenshots/opus-5-6-sp-dark-full.jpg) | ![Claude Opus 5.6 WebKit ライト](screenshots/opus-5-6-webkit-sp-light-top.jpg) |
| [Claude Sonnet 5.6](../sonnet-5-6/index.html) | ![Claude Sonnet 5.6 スマホ ライト](screenshots/sonnet-5-6-sp-light-top.jpg) | ![Claude Sonnet 5.6 スマホ ダーク](screenshots/sonnet-5-6-sp-dark-top.jpg) | [ライト](screenshots/sonnet-5-6-sp-light-full.jpg)、[ダーク](screenshots/sonnet-5-6-sp-dark-full.jpg) | ![Claude Sonnet 5.6 WebKit ライト](screenshots/sonnet-5-6-webkit-sp-light-top.jpg) |
| [Claude Opus 5.5](../opus-5-5/index.html) | ![Claude Opus 5.5 スマホ ライト](screenshots/opus-5-5-sp-light-top.jpg) | ![Claude Opus 5.5 スマホ ダーク](screenshots/opus-5-5-sp-dark-top.jpg) | [ライト](screenshots/opus-5-5-sp-light-full.jpg)、[ダーク](screenshots/opus-5-5-sp-dark-full.jpg) | ![Claude Opus 5.5 WebKit ライト](screenshots/opus-5-5-webkit-sp-light-top.jpg) |
| [Claude Sonnet 5.5](../sonnet-5-5/index.html) | ![Claude Sonnet 5.5 スマホ ライト](screenshots/sonnet-5-5-sp-light-top.jpg) | ![Claude Sonnet 5.5 スマホ ダーク](screenshots/sonnet-5-5-sp-dark-top.jpg) | [ライト](screenshots/sonnet-5-5-sp-light-full.jpg)、[ダーク](screenshots/sonnet-5-5-sp-dark-full.jpg) | ![Claude Sonnet 5.5 WebKit ライト](screenshots/sonnet-5-5-webkit-sp-light-top.jpg) |
| [GPT-6.3 Astra](../gpt-6-3-astra/index.html) | ![GPT-6.3 Astra スマホ ライト](screenshots/gpt-6-3-astra-sp-light-top.jpg) | ![GPT-6.3 Astra スマホ ダーク](screenshots/gpt-6-3-astra-sp-dark-top.jpg) | [ライト](screenshots/gpt-6-3-astra-sp-light-full.jpg)、[ダーク](screenshots/gpt-6-3-astra-sp-dark-full.jpg) | ![GPT-6.3 Astra WebKit ライト](screenshots/gpt-6-3-astra-webkit-sp-light-top.jpg) |

## デザイン評価（主観を含む）

スクリーンショットと、実際に操作した結果に基づく意見です。5つのうち GPT-6.3 Astra を除く4つが「カイロ＝回路」と解釈し、配線図をヒーローに置きました。

### Claude Opus 5.6

深い緑の基板に琥珀色の電流、という一枚絵で押し切ったデザインです。

- **良い点**
  - ヒーローの配線がページの縁を通って下まで伸び、最後の登録フォームのスイッチにつながる。登録すると「回路」の文字が点灯し、比喩が最後に回収される。
  - ボタンもカードも角を45度に落としてあり、形に統一感がある。琥珀色を使う場所を絞っていて、押す場所が分かりやすい。
  - 「3人までは、ずっと無料。」のように、見出しだけで内容が伝わる。
- **弱い点**
  - ヒーローはライトでもダークでも緑のまま。最初の画面ではテーマを切り替えた実感が薄い。
  - 1280px では補足の文字が小さく、色も淡い。
  - FAQ の開閉を示すスイッチ形のアイコンは凝っているが、「＋」より意味が伝わりにくい。

### Claude Sonnet 5.6

紙の色、墨、朱に明朝の見出しを合わせた、落ち着いた誌面のようなデザインです。

- **良い点**
  - 明朝の見出し、ゴシックの本文、等幅のラベルの使い分けが明快。余白の取り方もそろっていて読みやすい。
  - 「回」の字の形をした図が、開発の8工程をそのまま表している。実行ボタンとログがあり、何をする製品かが伝わる。
  - 完了表示を画面の中央へ動かすなど、操作後の配慮が行き届いている。
- **弱い点**
  - スマホの登録欄で、背景の飾りの線が見出しと本文を横切る。
  - 料金の注記が「年払いなら／20% OFF」の間で折れる。
  - カードを並べる構成は手堅く、Claude Opus 5.6 ほどの驚きはない。

### Claude Opus 5.5

生成りと墨に朱色を効かせ、グラデーションや光で仕上げた、いまの SaaS らしいデザインです。

- **良い点**
  - スクロールの進み具合、流れるロゴ、紙吹雪など、演出の種類が多い。
  - 導入事例は大きなカード1枚と小さなカード2枚の組み合わせで、強弱がある。
  - デモの作り込みが細かく、レビューの指摘から修正の適用まで進められる。
- **弱い点**
  - 日本語の改行が粗い。1280px の料金の見出しが「すぐに始／める。」で折れ、スマホの FAQ では「か？」だけが次の行に残る。
  - 登録欄の飾りの点が本文に重なる。
  - 所要時間、出力トークン、コード量が最も多いが、見た目の独自性はそれに見合うほど高くない。

### Claude Sonnet 5.5

明朝の見出しに、ライトは深緑、ダークは蛍光ライムを合わせたデザインです。

- **良い点**
  - テーマごとに主役の色を変えていて、特にダークの印象が強い。
  - 導入事例の大きな数字と短い見出しの組み合わせは、流し読みでも成果が伝わる。
  - 事例と声を分け、情報量は5つの中で最も多い。
- **弱い点**
  - ページが最も長く（390px で 10,927px）、似た形のカードが続くため中盤が単調。
  - 「TRUSTED BY TEAMS THAT SHIP」など英語の見出しが多く、日本語の LP としては少し浮く。
  - WebKit のスマホ幅で、ヒーローの説明文の「。」が行の先頭に来る。

### GPT-6.3 Astra

白と青を基調にした、製品サイトらしい明快なデザインです。唯一「回路」に寄せず、設計・実装・レビューを3枚の板で表しました。

- **良い点**
  - SVG だけで描いた立体の板は完成度が高く、最初の画面の印象は5つの中でも特に強い。ダークでも映える。
  - 情報を絞っていて、短い時間で全体を見渡せる。
  - 登録モーダルはどこからでも開け、入力はメールアドレスだけで済む。
- **弱い点**
  - 機能タブの中に触れる要素がなく、画面例を見るだけになる。
  - 青い SaaS サイトの定番に近く、ヒーロー以外は印象に残りにくい。
  - 企業名や実績の数字が架空だという説明が、ページの中にない。

### 観点ごとの比較

| 観点 | 特に良いもの | 理由 |
| --- | --- | --- |
| 配色 | Claude Opus 5.6、Claude Sonnet 5.5（ダーク） | 色の役割が明確で、記憶に残る |
| タイポグラフィ | Claude Sonnet 5.6 | 3種類の書体の使い分けが明快 |
| 余白 | Claude Sonnet 5.6、GPT-6.3 Astra | 間隔がそろい、詰まった箇所がない |
| レイアウト | Claude Opus 5.6 | 配線で章がつながり、カードの並びだけに頼らない |
| 演出 | Claude Opus 5.6、Claude Opus 5.5 | 前者は意味のある動き、後者は種類の多さ |
| スマホ対応 | Claude Opus 5.6、Claude Sonnet 5.6 | ヒーローの図を縦向きに組み直す（Opus 5.6）など、操作しやすさと完了表示まで崩れがない |

## 見つかった不具合

LP は直さず、そのまま記録しています。

| モデル | 内容 | 影響 |
| --- | --- | --- |
| Claude Opus 5.5 | 送信ボタンが画面の上寄りにあるときに登録すると、完了表示の大半が画面の上に隠れる | 登録できたか分かりにくい |
| Claude Sonnet 5.5 | 同上。約半分が隠れる | 同上 |
| Claude Opus 5.5 | 1280px で料金の見出しが「すぐに始／める。」と折れる。登録欄の飾りの点が本文に重なる | 見た目 |
| Claude Sonnet 5.6 | 390px の登録欄で、飾りの線が見出しと本文を横切る | 見た目 |
| Claude Sonnet 5.5 | WebKit の 390px で、「。」が行の先頭に来る | 見た目 |
| GPT-6.3 Astra | WebKit の画面倍率1倍のライトテーマで、ヒーローの背後に黄色い斑点が出る。2倍と3倍では出ない | 高精細でない画面の Safari で出る可能性 |

各モデルの README.md にある自己申告と食い違う結果は、ありませんでした。Claude Opus 5.5 と GPT-6.3 Astra の README.md は、44px 以上を「主要な」操作に限って書いています。

## 検証方法

- `benchmark/verify/lp.mjs` が、GitHub Pages と同じサブパスで配信した5つの LP を同じ手順で操作しました。生データは [results/](results/) にあります。
- Chrome 159 では、実際のクリックとタップ、キー入力で操作しました。390px はスマホの設定をまねた表示です。
- WebKit 27.2（Playwright）でも同じ項目を調べ、すべて通りました。ただし、この環境の WebKit では、何もないページのボタンでも座標指定のクリックが当たりませんでした。そのため、要素に直接クリックを送っています。
- 途中で失敗と出た項目は、画面とコードで確かめました。どれもスクリプト側の原因だったため、直して5つとも再実行しました。

## 未確認

- iPhone の実機と Safari 本体、Firefox、Windows、Android
- WebKit で、指やマウスの位置に基づいて押せるか。Claude Opus 5.6 の部品のドラッグも、Chrome でだけ確認
- 文字のコントラスト比、スクリーンリーダーでの読み上げ、表示速度
- **公開 URL（<https://ryokn.github.io/web-design-benchmark-202612/>）での表示**。PR を main にマージすると配信されるため、このレポートの時点では未公開です。上の結果はすべてローカルでの検証です。
