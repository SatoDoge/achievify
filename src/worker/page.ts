import { escapeXml } from "../shared/escape";
import { OGP_HEIGHT, OGP_WIDTH } from "../shared/limits";
import { editorPath, xIntentUrl } from "../shared/paths";
import type { Achievement } from "../shared/types";

export function renderViewPage(options: {
  achievement: Achievement;
  svg: string;
  pageUrl: string;
  imageUrl: string;
  data: string;
}): string {
  const { achievement, svg, pageUrl, imageUrl, data } = options;
  const title = escapeXml(achievement.title);
  const description = escapeXml(achievement.description);
  const safePage = escapeXml(pageUrl);
  const safeImage = escapeXml(imageUrl);
  const intent = escapeXml(xIntentUrl(achievement, pageUrl));
  const edit = escapeXml(editorPath(data));

  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} — Achievify</title>
  <meta name="description" content="${description}">
  <meta name="robots" content="index,follow">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Achievify">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${safePage}">
  <meta property="og:image" content="${safeImage}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="${OGP_WIDTH}">
  <meta property="og:image:height" content="${OGP_HEIGHT}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${safeImage}">
  <meta name="twitter:image:alt" content="${escapeXml(`実績解除：${achievement.title}`)}">
  <link rel="icon" href="/favicon.svg">
  <link rel="stylesheet" href="/bootstrap.min.css">
  <link rel="stylesheet" href="/view.css">
</head>
<body>
  <nav class="navbar bg-body-tertiary border-bottom">
    <div class="container">
      <a class="navbar-brand" href="/">Achievify</a>
    </div>
  </nav>
  <main class="container py-4">
    <div class="card">
      <div class="frame" aria-hidden="true">${svg}</div>
      <div class="card-body">
        <p class="text-body-secondary mb-2">利用者が作成した内容です。</p>
        <h1 class="h4 card-title">${title}</h1>
        <p class="card-text">${description}</p>
        <div class="d-flex flex-wrap gap-2">
          <a class="btn btn-primary" href="${edit}">編集</a>
          <a class="btn btn-outline-secondary" href="/">新規作成</a>
          <a class="btn btn-outline-primary" href="${intent}" target="_blank" rel="noopener noreferrer">Xに投稿</a>
        </div>
      </div>
      <div class="card-footer">
        <label class="form-label" for="share-url">共有URL</label>
        <input id="share-url" class="form-control" readonly value="${safePage}">
      </div>
    </div>
  </main>
</body>
</html>`;
}

export function renderErrorPage(message: string): string {
  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>読み取れません — Achievify</title>
  <meta name="robots" content="noindex">
  <link rel="icon" href="/favicon.svg">
  <link rel="stylesheet" href="/bootstrap.min.css">
  <link rel="stylesheet" href="/view.css">
</head>
<body>
  <nav class="navbar bg-body-tertiary border-bottom">
    <div class="container">
      <a class="navbar-brand" href="/">Achievify</a>
    </div>
  </nav>
  <main class="container py-4">
    <div class="alert alert-danger">
      <h1 class="h4 alert-heading">この実績URLは読み取れません</h1>
      <p>${escapeXml(message)}</p>
      <a class="btn btn-primary" href="/">新規作成</a>
    </div>
  </main>
</body>
</html>`;
}
