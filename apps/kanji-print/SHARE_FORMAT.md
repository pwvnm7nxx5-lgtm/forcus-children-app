# 漢字なぞりプリント共有形式

## URL

新しい共有URLは次の形式です。

```text
https://pwvnm7nxx5-lgtm.github.io/forcus-children-app/apps/kanji-print/index.html#data=v2d.<payload>
```

`v2d` は共有形式のバージョン2を示します。`payload` はUTF-8のコンパクトJSONをDEFLATE形式で圧縮したあと、パディングなしのBase64URLへ変換した値です。DEFLATEはzlibラッパー付きのRFC 1950形式を使います。ブラウザの圧縮APIが使えない場合は、圧縮前のコンパクトJSONをBase64URLへ変換した `v2u` を使います。

従来の `#data=<Base64URL(JSON state)>` も引き続き読み込めます。新しいURLを作るときだけバージョン2を使います。

## コンパクトJSON

展開後のルートは次の配列です。

```json
[2, { "t": "本文", "ar": true, "ra": [] }]
```

主な短縮キーは次のとおりです。

| キー | 復元後の名前 | 内容 |
| --- | --- | --- |
| `t` | `text` | 本文 |
| `ar` | `addReadings` | 読み仮名を付けるか |
| `ra` | `readingAnnotations` | 読み仮名の配列 |
| `rs` | `readingSourceText` | 読みを作った元の本文。本文と同じ場合は省略 |
| `c` / `r` | `cols` / `rows` | 列数と行数 |
| `sc` | `sheetCount` | 同一内容を複製する枚数 |
| `ff` | `fontFamily` | フォント |
| `dr` | `direction` | 流し方向 |

全キーの対応は `share-codec.js` の `STATE_FIELDS` を正本とします。

読み仮名1件は次の順序の配列です。

```text
[
  id,
  surface,
  reading,
  modeIsSplit,
  pieces,
  sourceIndices,
  sourceStart,
  sourceEnd,
  correctionReading,
  needsReview,
  manual,
  reviewReason,
  rubyFontSize
]
```

`pieces` の各要素は `[surface, reading, sourceStart, sourceEnd]` です。`modeIsSplit` は字ごとに分ける場合が `1` です。熟字訓としてまとめる場合は `0` です。

`rubyFontSize` は任意です。値は5以上14以下の数値です。小数も使えます。指定すると当該 annotation だけに適用します。配列の index 12 に追加します。指定しない場合は配列を index 11 で終えます。このため従来のバージョン2配列は変更せずに復元できます。全体の `rubyFontSize` は `rf` に保存します。

## ノエル側で30セットを1リンクにする規則

ノエル側の入力は現在の `pages` 配列を維持できます。対応時は `pages.maxItems` を `30` に変更します。出力は30個のURLではなく、全ページを含む状態1件へ変更します。

1. 各セットは従来どおり3問と3つの空欄列を作ります。
2. 1セットを6列として本文を改行で連結します。
3. 全セットをさらに改行で連結します。
4. `cols` は `6` にします。`sheetCount` は `1` にします。`lineBreakColumn` は `true` にします。
5. `rows` と文字設定は全セットで共通にします。必要な行数の最大値を共通の `rows` として使えます。
6. 各読み仮名の位置へ、それ以前のセットの本文長と区切り改行を加算します。
7. 完成した通常のstateをバージョン2形式へ変換します。

この方法では既存の改ページ処理が6列ごとにA4を作ります。30セットならプレビューも印刷も30ページになります。本文は外部へ送信しません。共有URLのフラグメント内だけに保存します。

## 安全な復元

バージョン番号が不明な場合や圧縮データが壊れている場合は共有データを適用しません。ブラウザに保存済みの編集内容を読み込むため、無効な共有URLで既存編集を空にしません。
