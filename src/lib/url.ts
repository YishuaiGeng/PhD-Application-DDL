// 站点可能部署在子路径（如 GitHub Pages 的 /PhD-Application-DDL/）。
// 数据与组件中统一写根相对路径（/deadlines），渲染时经 withBase 补上 base 前缀。
const raw = import.meta.env.BASE_URL ?? '/';
export const BASE = raw.endsWith('/') ? raw.slice(0, -1) : raw;

/** 给根相对路径（以 / 开头）补上部署 base；其他路径（外链、#锚点、相对路径）原样返回。 */
export function withBase(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  return BASE + path;
}

/** 处理 set:html 富文本中内嵌的根相对链接。 */
export function htmlWithBase(html: string): string {
  return html.replace(/(href|src)="\/(?!\/)/g, `$1="${BASE}/`);
}
