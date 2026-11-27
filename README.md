# Achievify

日常の出来事を、実績解除のカードにする Web アプリです。実績の内容は共有 URL に含まれ、サーバーはデータベースを持たずに閲覧ページと OGP 画像を返します。

Steam などの公式実績ではありません。

## 開発

```bash
npm install
npm run dev
```

編集画面は <http://localhost:5173/> です。共有 URL は `/a/<data>`、OGP 画像は `/og/v1/<data>.png` です。

```bash
npm test
npm run check
```

デプロイは Cloudflare Workers です。

```bash
npm run deploy
```

公開オリジンがリクエストのオリジンと異なる場合は、Wrangler の変数 `PUBLIC_ORIGIN` に `https://example.workers.dev` を設定します。

## データの扱い

`data` はタイトル、説明、アイコン、レアリティを詰めたバイト列の Base64URL です。長い文章は deflate で縮めています。暗号化ではないので、URL を知る人は内容を復元できます。個人情報や秘密は入れないでください。

使える文字は、同梱フォントに含まれる常用漢字・人名用漢字・かな・英数字・主な記号です。絵文字は使えません。
