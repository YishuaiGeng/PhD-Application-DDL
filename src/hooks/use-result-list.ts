import { useRef } from 'react';

/** 搜索提交或翻页时收起手机键盘，让键盘焦点和视口一起回到结果开头。 */
export function useResultList() {
  const listRef = useRef<HTMLElement>(null);
  const showResults = () => {
    listRef.current?.focus({ preventScroll: true });
    listRef.current?.scrollIntoView();
  };
  return { listRef, showResults };
}
