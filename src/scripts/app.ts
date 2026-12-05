/**
 * 全站客户端脚本：关注状态（localStorage 持久化）+ 北京时间时钟。
 * 各页面的筛选脚本通过 isFollowed() 读取关注状态，并监听 FOLLOW_EVENT 重新过滤。
 */
import { SITE } from '@/data/site';

const KEY = 'shenbo:follows';
export const FOLLOW_EVENT = 'shenbo:follows-changed';

let cache: Set<string> | null = null;

function load(): Set<string> {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      cache = new Set(JSON.parse(raw) as string[]);
      return cache;
    }
  } catch {
    /* 隐私模式等场景下退回默认值 */
  }
  cache = new Set(SITE.defaultFollows);
  return cache;
}

function save() {
  try {
    if (cache) localStorage.setItem(KEY, JSON.stringify([...cache]));
  } catch {
    /* 存储不可用时静默降级为会话内状态 */
  }
}

export function isFollowed(id: string): boolean {
  return load().has(id);
}

export function followCount(): number {
  return load().size;
}

export function toggleFollow(id: string): boolean {
  const set = load();
  const next = !set.has(id);
  if (next) set.add(id);
  else set.delete(id);
  save();
  document.dispatchEvent(new CustomEvent(FOLLOW_EVENT));
  return next;
}

/* ---------- UI 同步 ---------- */

function renderButton(btn: HTMLElement, followed: boolean) {
  btn.setAttribute('aria-pressed', String(followed));
  const classOn = btn.dataset.classOn;
  const classOff = btn.dataset.classOff;
  if (classOn && classOff) {
    btn.className = followed ? classOn : classOff;
  } else {
    btn.classList.toggle('text-primary', followed);
    btn.classList.toggle('text-on-surface-muted', !followed);
  }
  const icon = btn.querySelector<HTMLElement>('.material-symbols-outlined');
  if (icon) icon.style.fontVariationSettings = followed ? "'FILL' 1" : "'FILL' 0";
  const label = btn.querySelector<HTMLElement>('[data-follow-label]');
  if (label) label.textContent = (followed ? label.dataset.on : label.dataset.off) ?? '';
  const name = btn.dataset.followName;
  if (name) btn.setAttribute('aria-label', `${followed ? '取消关注' : '关注'}${name}`);
}

function syncAll() {
  document.querySelectorAll<HTMLElement>('[data-follow-btn]').forEach((btn) => {
    const id = btn.dataset.followId;
    if (id) renderButton(btn, isFollowed(id));
  });
  document.querySelectorAll<HTMLElement>('[data-follow-count]').forEach((el) => {
    el.textContent = String(followCount());
  });
}

function initFollowUI() {
  document.querySelectorAll<HTMLElement>('[data-follow-btn]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.followId;
      if (id) toggleFollow(id);
    });
  });
  document.addEventListener(FOLLOW_EVENT, syncAll);
  syncAll();
}

/* ---------- 北京时间时钟 ---------- */

function initClock() {
  const els = document.querySelectorAll<HTMLElement>('[data-bjt-clock]');
  if (!els.length) return;
  const fmt = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
  const tick = () => {
    const parts = Object.fromEntries(fmt.formatToParts(new Date()).map((p) => [p.type, p.value]));
    const text = `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute} (北京时间)`;
    els.forEach((el) => (el.textContent = text));
  };
  tick();
  setInterval(tick, 30_000);
}

/** 整卡可点击：点击卡片空白处跳转，按钮与链接保持各自行为 */
function initCardLinks() {
  document.querySelectorAll<HTMLElement>('[data-card-href]').forEach((card) => {
    card.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button,a,input,select')) return;
      window.location.href = card.dataset.cardHref!;
    });
  });
}

export function initApp() {
  initFollowUI();
  initClock();
  initCardLinks();
}
