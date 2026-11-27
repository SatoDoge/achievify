import "./styles.css";
import { decodeAchievement, encodeAchievement } from "../shared/codec";
import { createIconify, type IconGraphic, type IconHit } from "../shared/iconify";
import { LIMITS } from "../shared/limits";
import { imagePath, viewPath, xIntentUrl } from "../shared/paths";
import { SAMPLE_ACHIEVEMENT } from "../shared/sample";
import { renderAchievementSvg } from "../shared/svg";
import { codePointLength } from "../shared/text";
import type { Achievement, AchievementResult, Rarity } from "../shared/types";
import { validateAchievement } from "../shared/validate";

const titleInput = document.querySelector<HTMLInputElement>("#title");
const descriptionInput = document.querySelector<HTMLTextAreaElement>("#description");
const titleCount = document.querySelector<HTMLElement>("#title-count");
const descriptionCount = document.querySelector<HTMLElement>("#description-count");
const iconSearch = document.querySelector<HTMLInputElement>("#icon-search");
const iconGrid = document.querySelector<HTMLElement>("#icon-grid");
const iconEmpty = document.querySelector<HTMLElement>("#icon-empty");
const rarityGroup = document.querySelector<HTMLElement>("#rarity");
const preview = document.querySelector<HTMLElement>("#preview");
const shareUrl = document.querySelector<HTMLInputElement>("#share-url");
const shareHint = document.querySelector<HTMLElement>("#share-hint");
const copyButton = document.querySelector<HTMLButtonElement>("#copy");
const xShare = document.querySelector<HTMLAnchorElement>("#x-share");
const pngButton = document.querySelector<HTMLButtonElement>("#png");
const sampleButton = document.querySelector<HTMLButtonElement>("#sample");
const banner = document.querySelector<HTMLElement>("#banner");

if (
  !titleInput ||
  !descriptionInput ||
  !titleCount ||
  !descriptionCount ||
  !iconSearch ||
  !iconGrid ||
  !iconEmpty ||
  !rarityGroup ||
  !preview ||
  !shareUrl ||
  !shareHint ||
  !copyButton ||
  !xShare ||
  !pngButton ||
  !sampleButton ||
  !banner
) {
  throw new Error("editor markup is incomplete");
}

const titleField = titleInput;
const descriptionField = descriptionInput;
const titleCountEl = titleCount;
const descriptionCountEl = descriptionCount;
const iconSearchField = iconSearch;
const iconGridEl = iconGrid;
const iconEmptyEl = iconEmpty;
const rarityGroupEl = rarityGroup;
const previewEl = preview;
const shareUrlField = shareUrl;
const shareHintEl = shareHint;
const copyButtonEl = copyButton;
const xShareEl = xShare;
const pngButtonEl = pngButton;
const sampleButtonEl = sampleButton;
const bannerEl = banner;

const SEARCH_INTERVAL_MS = 300;

const iconify = createIconify(async (url, signal) => {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("iconify");
  return response.json();
});

let selectedIcon = SAMPLE_ACHIEVEMENT.icon;
let selectedRarity: Rarity = SAMPLE_ACHIEVEMENT.rarity;
let hintToken = 0;
let searchToken = 0;
let searchTimer = 0;
let searchController: AbortController | undefined;
let latest: AchievementResult = { ok: false, message: "" };

function setHint(message: string, tone: "muted" | "error" | "ok"): void {
  shareHintEl.textContent = message;
  shareHintEl.className =
    tone === "error" ? "form-text text-danger" : tone === "ok" ? "form-text text-success" : "form-text";
}

function flash(message: string): void {
  const token = hintToken;
  setHint(message, "ok");
  window.setTimeout(() => {
    if (token === hintToken) sync();
  }, 1600);
}

function iconMarkup(icon: IconGraphic): string {
  return `<svg viewBox="0 0 ${icon.width} ${icon.height}" width="22" height="22" aria-hidden="true">${icon.body}</svg>`;
}

function renderIconButtons(hits: readonly IconHit[]): void {
  iconGridEl.replaceChildren();
  for (const hit of hits) {
    const button = document.createElement("button");
    button.type = "button";
    button.className =
      hit.id === selectedIcon ? "btn btn-primary icon-button" : "btn btn-outline-secondary icon-button";
    button.dataset.icon = hit.id;
    button.setAttribute("aria-pressed", String(hit.id === selectedIcon));
    button.setAttribute("aria-label", hit.id);
    button.innerHTML = `${iconMarkup(hit.icon)}<small></small>`;
    const label = button.querySelector("small");
    if (label) label.textContent = hit.label;
    iconGridEl.append(button);
  }
  iconEmptyEl.hidden = hits.length > 0;
}

async function refreshIcons(): Promise<void> {
  searchController?.abort();
  const controller = new AbortController();
  searchController = controller;
  const token = ++searchToken;
  const query = iconSearchField.value.trim();
  try {
    const hits = await iconify.search(query, controller.signal);
    if (token !== searchToken) return;
    iconEmptyEl.textContent = "見つかりません";
    renderIconButtons(hits);
  } catch {
    if (controller.signal.aborted || token !== searchToken) return;
    iconGridEl.replaceChildren();
    iconEmptyEl.hidden = false;
    iconEmptyEl.textContent = "アイコンを検索できませんでした";
  }
}

function renderRarity(): void {
  for (const button of rarityGroupEl.querySelectorAll<HTMLButtonElement>("[data-rarity]")) {
    const selected = button.dataset.rarity === selectedRarity;
    button.setAttribute("aria-checked", String(selected));
    button.className = selected ? "btn btn-primary" : "btn btn-outline-secondary";
  }
}

function applyAchievement(achievement: Achievement): void {
  titleField.value = achievement.title;
  descriptionField.value = achievement.description;
  selectedIcon = achievement.icon;
  selectedRarity = achievement.rarity;
  renderRarity();
  sync();
}

function currentInput(): unknown {
  return {
    v: 1,
    title: titleField.value,
    description: descriptionField.value,
    icon: selectedIcon,
    rarity: selectedRarity,
    theme: "dark",
  };
}

function mountPreview(svg: string, label: string): void {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.documentElement;
  if (root.querySelector("parsererror")) {
    previewEl.replaceChildren();
    const empty = document.createElement("p");
    empty.className = "text-secondary text-center m-0 p-3";
    empty.textContent = "プレビューを表示できません";
    previewEl.append(empty);
    return;
  }
  root.setAttribute("role", "img");
  root.setAttribute("aria-label", label);
  root.removeAttribute("width");
  root.removeAttribute("height");
  previewEl.replaceChildren(document.importNode(root, true));
}

function showEmptyPreview(message: string): void {
  previewEl.replaceChildren();
  const empty = document.createElement("p");
  empty.className = "text-secondary text-center m-0 p-3";
  empty.textContent = message;
  previewEl.append(empty);
}

function setShareEnabled(enabled: boolean, pageUrl: string): void {
  copyButtonEl.disabled = !enabled;
  pngButtonEl.disabled = !enabled;
  xShareEl.classList.toggle("disabled", !enabled);
  xShareEl.setAttribute("aria-disabled", String(!enabled));
  if (enabled) xShareEl.href = xIntentUrl({ title: titleField.value.trim(), description: descriptionField.value.trim() }, pageUrl);
  else xShareEl.removeAttribute("href");
}

async function sync(): Promise<void> {
  hintToken += 1;
  const token = hintToken;
  const result = validateAchievement(currentInput());
  latest = result;
  titleCountEl.textContent = `${codePointLength(titleField.value.trim())}/${LIMITS.title}`;
  descriptionCountEl.textContent = `${codePointLength(descriptionField.value.trim())}/${LIMITS.description}`;
  const titleBad = !result.ok && result.field === "title";
  const descriptionBad = !result.ok && result.field === "description";
  titleCountEl.classList.toggle("text-danger", titleBad);
  descriptionCountEl.classList.toggle("text-danger", descriptionBad);
  titleField.classList.toggle("is-invalid", titleBad);
  descriptionField.classList.toggle("is-invalid", descriptionBad);
  titleField.setAttribute("aria-invalid", String(titleBad));
  descriptionField.setAttribute("aria-invalid", String(descriptionBad));
  renderRarity();
  for (const button of iconGridEl.querySelectorAll<HTMLButtonElement>("[data-icon]")) {
    const selected = button.dataset.icon === selectedIcon;
    button.setAttribute("aria-pressed", String(selected));
    button.className = selected ? "btn btn-primary icon-button" : "btn btn-outline-secondary icon-button";
  }

  if (!result.ok) {
    shareUrlField.value = "";
    setHint(result.message, "error");
    setShareEnabled(false, "");
    showEmptyPreview(result.message);
    return;
  }

  const loaded = await iconify.loadIcon(selectedIcon);
  if (token !== hintToken) return;
  if (!loaded.ok) {
    shareUrlField.value = "";
    setHint(
      loaded.reason === "unavailable"
        ? "アイコンを読み込めませんでした。時間をおいて再度お試しください。"
        : "未対応のアイコンです",
      "error",
    );
    setShareEnabled(false, "");
    showEmptyPreview(loaded.reason === "unavailable" ? "アイコンを読み込めませんでした" : "未対応のアイコンです");
    return;
  }

  const data = encodeAchievement(result.achievement);
  const pageUrl = `${location.origin}${viewPath(data)}`;
  shareUrlField.value = pageUrl;
  setHint("", "muted");
  setShareEnabled(true, pageUrl);
  mountPreview(renderAchievementSvg(result.achievement, loaded.icon), `実績解除：${result.achievement.title}`);
}

titleField.addEventListener("input", sync);
descriptionField.addEventListener("input", () => {
  if (/[\r\n]/u.test(descriptionField.value)) {
    descriptionField.value = descriptionField.value.replace(/[\r\n]+/gu, "");
  }
  sync();
});
iconSearchField.addEventListener("input", () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    void refreshIcons();
  }, SEARCH_INTERVAL_MS);
});
iconGridEl.addEventListener("click", (event) => {
  const button = (event.target as Element | null)?.closest<HTMLButtonElement>("[data-icon]");
  if (!button?.dataset.icon) return;
  selectedIcon = button.dataset.icon;
  sync();
});
rarityGroupEl.addEventListener("click", (event) => {
  const button = (event.target as Element | null)?.closest<HTMLButtonElement>("[data-rarity]");
  const rarity = button?.dataset.rarity;
  if (rarity !== "normal" && rarity !== "rare" && rarity !== "epic" && rarity !== "legendary") return;
  selectedRarity = rarity;
  sync();
});
sampleButtonEl.addEventListener("click", () => {
  bannerEl.hidden = true;
  applyAchievement(SAMPLE_ACHIEVEMENT);
});
copyButtonEl.addEventListener("click", async () => {
  if (!latest.ok) return;
  try {
    await navigator.clipboard.writeText(shareUrlField.value);
    flash("コピーしました");
  } catch {
    shareUrlField.focus();
    shareUrlField.select();
    setHint("コピーできなかったため、URLを選択しました", "error");
  }
});
xShareEl.addEventListener("click", (event) => {
  if (!latest.ok || !xShareEl.href) event.preventDefault();
});
pngButtonEl.addEventListener("click", async () => {
  if (!latest.ok) return;
  const data = encodeAchievement(latest.achievement);
  pngButtonEl.disabled = true;
  try {
    const response = await fetch(imagePath(data));
    if (!response.ok) throw new Error("png");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "achievify.png";
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    pngButtonEl.disabled = false;
    flash("PNGを保存しました");
  } catch {
    setHint("画像を保存できませんでした。時間をおいて再度お試しください。", "error");
    pngButtonEl.disabled = false;
  }
});

const params = new URLSearchParams(location.search);
const incoming = params.get("d");
void refreshIcons();
if (incoming) {
  const decoded = decodeAchievement(incoming);
  if (decoded.ok) applyAchievement(decoded.achievement);
  else {
    bannerEl.hidden = false;
    bannerEl.textContent = "共有データを読み取れなかったため、新規作成を開きました。";
    applyAchievement({ ...SAMPLE_ACHIEVEMENT, title: "", description: "" });
  }
} else {
  applyAchievement(SAMPLE_ACHIEVEMENT);
}
