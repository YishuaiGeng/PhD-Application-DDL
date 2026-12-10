import { byId } from './dom';

const limit = 3;
const fields = [
  ['地区', '[data-school-location]'],
  ['榜单排名', '[data-school-rank]'],
  ['考核安排', '[data-school-review]'],
  ['已收录考核环节', '[data-school-formats]'],
  ['校级简章', '[data-school-notice]'],
  ['报名状态', '[data-school-status]'],
  ['报名时间', '[data-school-deadline]'],
] as const;

export function bindSchoolComparison(rows: HTMLElement[]) {
  const toolbar = byId('compare-toolbar');
  const status = byId('compare-status');
  const open = byId<HTMLButtonElement>('open-comparison');
  const clear = byId<HTMLButtonElement>('clear-comparison');
  const dialog = byId<HTMLDialogElement>('compare-dialog');
  const results = byId('compare-results');
  const options = rows.map((row) => ({ row, checkbox: row.querySelector<HTMLInputElement>('[data-compare-school]')! }));
  const selected = new Set<HTMLElement>();

  function update() {
    status.textContent = selected.size ? `已选 ${selected.size}/${limit} 所院校` : '勾选 2–3 所院校进行对比';
    toolbar.dataset.selected = String(selected.size > 0);
    open.disabled = selected.size < 2;
    open.classList.toggle('hidden', selected.size === 0);
    clear.classList.toggle('hidden', selected.size === 0);
    options.forEach(({ checkbox }) => {
      checkbox.disabled = selected.size >= limit && !checkbox.checked;
    });
  }

  options.forEach(({ row, checkbox }) => {
    const label = checkbox.closest('label')!;
    label.classList.remove('hidden');
    label.classList.add('inline-flex');
    checkbox.checked = false;
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) selected.add(row);
      else selected.delete(row);
      update();
    });
  });

  clear.addEventListener('click', () => {
    selected.clear();
    options.forEach(({ checkbox }) => { checkbox.checked = false; });
    update();
    byId('results-heading').focus();
  });

  open.addEventListener('click', () => {
    results.replaceChildren(...[...selected].map((row) => {
      const card = document.createElement('article');
      card.className = 'min-w-0 rounded-md border border-outline p-md';
      const title = document.createElement('h3');
      title.className = 'break-words text-title-md';
      const link = row.querySelector('[data-school-link]')!;
      title.append(link.cloneNode(true));
      const list = document.createElement('dl');
      list.className = 'mt-md grid gap-md text-body-sm';
      fields.forEach(([label, selector]) => {
        const term = document.createElement('dt');
        term.className = 'text-label-sm text-on-surface-muted';
        term.textContent = label;
        const value = document.createElement('dd');
        value.className = 'break-words';
        const data = row.querySelector(selector);
        if (data instanceof HTMLAnchorElement) {
          const sourceLink = data.cloneNode(true) as HTMLAnchorElement;
          sourceLink.className = 'text-primary hover:underline';
          value.append(sourceLink);
        } else {
          value.textContent = data?.textContent?.trim() || '待收录';
        }
        const field = document.createElement('div');
        field.append(term, value);
        list.append(field);
      });
      card.append(title, list);
      return card;
    }));
    dialog.showModal();
  });

  toolbar.classList.remove('hidden');
  toolbar.classList.add('flex');
  update();
}
