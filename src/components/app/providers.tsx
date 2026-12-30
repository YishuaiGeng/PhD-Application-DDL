import type { ReactNode } from 'react';
import { DirectionProvider } from '@/components/foundations/direction/direction';
import { TemplateCopyProvider } from '@/components/foundations/template-copy/template-copy';

const COPY: Record<string, string> = {
  'Use light mode': '切换到浅色模式',
  'Use dark mode': '切换到深色模式',
  'Light mode': '浅色模式',
  'Dark mode': '深色模式',
  'Clear search': '清空搜索',
};
const translate = (text: string) => COPY[text] ?? text;

/** 每个 React 岛的根：统一中文语言环境与 BoardUI 内置文案 */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <DirectionProvider locale="zh-CN">
      <TemplateCopyProvider translate={translate}>{children}</TemplateCopyProvider>
    </DirectionProvider>
  );
}
