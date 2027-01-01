import { RiBookOpenLine, RiBuilding2Line, RiCalendarTodoLine, RiFlaskLine, RiSearchLine, RiStarLine, RiUserSearchLine } from '@remixicon/react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/base/buttons/button';
import { CommandPalette, CommandPaletteItem, CommandPaletteSection } from '@/components/base/command-palette/command-palette';
import { Kbd } from '@/components/base/kbd/kbd';
import type { SubjectOption } from '@/data/deadlines';
import { schoolPath } from '@/lib/deadline';
import { schoolQuery } from '@/lib/school-query';
import { withBase } from '@/lib/url';

interface SchoolEntry {
  slug: string;
  name: string;
  place: string;
  institute?: boolean;
  path?: string;
}

const PAGES = [
  { path: '/', name: '截止日期', icon: RiCalendarTodoLine },
  { path: '/?view=calendar', name: '招生月历', icon: RiCalendarTodoLine },
  { path: '/?view=calendar&span=week', name: '本周对照', icon: RiCalendarTodoLine },
  { path: '/?view=national', name: '全国进度', icon: RiCalendarTodoLine },
  { path: '/schools', name: '院校库', icon: RiBuilding2Line },
  { path: '/majors', name: '专业库', icon: RiBookOpenLine },
  { path: '/institutes/', name: '博士培养单位', icon: RiFlaskLine },
  { path: '/institutes/labs/', name: '实验室', icon: RiFlaskLine },
  { path: '/institutes/research/', name: '研究院所', icon: RiFlaskLine },
  { path: '/institutes/academies/', name: '新型高校与学院', icon: RiBuilding2Line },
  { path: '/institutes/units/', name: '院系检索', icon: RiFlaskLine },
  { path: '/supervisors', name: '博导招生', icon: RiUserSearchLine },
  { path: '/?followed=1', name: '我的关注', icon: RiStarLine },
];
const LIMIT = 8;

/** ⌘K / Ctrl+K 直达院校和专业 */
export function QuickSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [schools, setSchools] = useState<SchoolEntry[]>();
  const [majors, setMajors] = useState<SubjectOption[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open || schools) return;
    setFailed(false);
    fetch(withBase('/school-index.json'))
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(response.statusText))))
      .then(setSchools, () => setFailed(true));
  }, [open, schools]);

  useEffect(() => {
    if (!open || majors) return;
    fetch(withBase('/major-options.json'))
      .then((response) => response.ok ? response.json() : Promise.reject(new Error(response.statusText)))
      .then(setMajors, () => setMajors([]));
  }, [open, majors]);

  const words = schoolQuery(query).split(' ').filter(Boolean);
  const matches = (text: string) => words.every((word) => text.toLowerCase().includes(word));
  const found = (schools ?? []).filter(({ name, place }) => matches(`${name} ${place}`)).slice(0, LIMIT);
  const disciplines = words.length ? (majors ?? []).filter(({ text }) => matches(text)).slice(0, LIMIT) : [];
  const pages = PAGES.filter(({ name }) => matches(name));

  return (
    <>
      <Button variant="secondary" size="small" leadingIcon={RiSearchLine} onClick={() => setOpen(true)} aria-label="搜索院校和专业">
        <span className="flex items-center gap-2 text-text-secondary max-md:hidden">搜索<Kbd>Ctrl K</Kbd></span>
      </Button>
      <CommandPalette
        isOpen={open}
        onOpenChange={setOpen}
        aria-label="搜索院校和专业"
        placeholder="输入院校、实验室、专业名称或代码"
        inputValue={query}
        onInputChange={setQuery}
        filter={null}
        emptyState={failed ? '院校列表加载失败，请关闭后重试' : schools && majors ? '没有匹配的院校或专业' : '正在加载…'}
        footer={<>
          <span className="hidden sm:block">方向键选择，Enter 打开，Esc {query ? '清空' : '关闭'}</span>
          <Button variant="ghost" size="xs" className="ms-auto sm:hidden" onClick={() => setOpen(false)}>关闭搜索</Button>
        </>}
        onAction={(path) => { window.location.href = withBase(String(path)); }}
      >
        {found.length > 0 && (
          <CommandPaletteSection title="院校与培养单位">
            {found.map(({ slug, name, place, institute, path }) => (
              <CommandPaletteItem key={slug} id={path ?? schoolPath({ slug, institute })} icon={institute || path ? RiFlaskLine : RiBuilding2Line} description={place}>{name}</CommandPaletteItem>
            ))}
          </CommandPaletteSection>
        )}
        {disciplines.length > 0 && (
          <CommandPaletteSection title="博士专业">
            {disciplines.map(({ id, name, group }) => (
              <CommandPaletteItem key={id} id={`/majors/${id}/`} icon={RiBookOpenLine} description={/^\d{4}$/.test(id) ? `${group} · ${id}` : `${group} · 自设方向`}>{name}</CommandPaletteItem>
            ))}
          </CommandPaletteSection>
        )}
        {pages.length > 0 && (
          <CommandPaletteSection title="页面">
            {pages.map(({ path, name, icon }) => <CommandPaletteItem key={path} id={path} icon={icon}>{name}</CommandPaletteItem>)}
          </CommandPaletteSection>
        )}
      </CommandPalette>
    </>
  );
}
