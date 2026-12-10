import { byId } from '@/scripts/dom';

const aliases: Record<string, string[]> = {
  计算机科学与技术: ['计科', 'CS', '计算机科学', '计算技术'],
  人工智能: ['AI', 'Artificial Intelligence'],
  软件工程: ['软工', 'Software Engineering'],
  信息与通信工程: ['通信工程', '通讯工程', '信通'],
  数据科学与工程: ['大数据', '数据科学', 'Data Science'],
};

function normalizeKeyword(value: string) {
  return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

export function bindDisciplineQuery(onQuery: (codes: ReadonlySet<string>) => void) {
  const dialog = byId<HTMLDialogElement>('discipline-query-dialog');
  const opener = byId<HTMLButtonElement>('open-discipline-query');
  const form = byId<HTMLFormElement>('discipline-query-form');
  const search = byId<HTMLInputElement>('discipline-keywords');
  const options = byId('discipline-query-options');
  const empty = byId('discipline-query-empty');
  const selected = byId('selected-disciplines');
  const clear = byId<HTMLButtonElement>('clear-selected-disciplines');
  const summary = byId('applied-discipline-query');
  const choices = [...options.querySelectorAll<HTMLInputElement>('input[name="discipline"]')].map((input) => {
    const { name, group, code } = input.dataset;
    return {
      input,
      row: input.closest('label')!,
      label: `${name}（${group}）`,
      terms: [name!, code ?? '', ...(aliases[name!] ?? [])].map(normalizeKeyword),
    };
  });
  let applied = new Set<string>();

  function filterChoices() {
    const keywords = search.value.split(/[,，、;；]+/).map(normalizeKeyword).filter(Boolean);
    let hasMatch = false;
    for (const { row, terms } of choices) {
      const matches = !keywords.length || keywords.some((keyword) => terms.some((term) => term.includes(keyword)));
      row.classList.toggle('hidden', !matches);
      hasMatch ||= matches;
    }
    empty.classList.toggle('hidden', hasMatch);
    options.scrollTop = 0;
  }

  function renderSelection() {
    const chips = choices.filter(({ input }) => input.checked).map(({ input, label }) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rounded-sm bg-primary-container px-sm py-xs text-left font-label text-label-sm text-on-primary-container';
      button.textContent = `${label} ×`;
      button.setAttribute('aria-label', `移除${label}`);
      button.addEventListener('click', () => {
        input.checked = false;
        renderSelection();
        search.focus();
      });
      item.append(button);
      return item;
    });
    selected.replaceChildren(...chips);
    clear.disabled = !chips.length;
  }

  opener.addEventListener('click', () => {
    for (const { input } of choices) input.checked = applied.has(input.value);
    search.value = '';
    filterChoices();
    renderSelection();
    dialog.showModal();
    search.focus();
  });
  byId('close-discipline-query').addEventListener('click', () => dialog.close());
  search.addEventListener('input', filterChoices);
  search.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing) event.preventDefault();
  });
  options.addEventListener('change', renderSelection);
  clear.addEventListener('click', () => {
    for (const { input } of choices) input.checked = false;
    renderSelection();
    search.focus();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const checked = choices.filter(({ input }) => input.checked);
    applied = new Set(checked.map(({ input }) => input.value));
    const names = checked.slice(0, 3).map(({ input }) => input.dataset.name);
    const more = checked.length > names.length ? ` 等 ${checked.length} 项` : '';
    summary.textContent = names.length ? `已选 ${names.join('、')}${more}` : '';
    dialog.close();
    onQuery(applied);
  });

  return () => {
    applied = new Set<string>();
    summary.textContent = '';
    return applied;
  };
}
