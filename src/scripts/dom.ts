import { tabClass } from '@/lib/ui';

/** 绑定一组分段标签（SegmentedTabs 渲染），切换时回调当前值 */
export function bindTabs(group: string, onChange: (value: string) => void) {
  const tabs = [...document.querySelectorAll<HTMLButtonElement>(`[data-tab-group="${group}"]`)];
  tabs.forEach((tab) =>
    tab.addEventListener('click', () => {
      tabs.forEach((t) => {
        const active = t === tab;
        t.setAttribute('aria-selected', String(active));
        t.className = active ? tabClass.active : tabClass.inactive;
      });
      onChange(tab.dataset.value!);
    }),
  );
}

/** 绑定多个输入控件的变更事件到同一回调 */
export function onAnyChange(ids: string[], handler: () => void) {
  ids.forEach((id) => {
    const el = document.getElementById(id);
    el?.addEventListener('input', handler);
    el?.addEventListener('change', handler);
  });
}

export const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
