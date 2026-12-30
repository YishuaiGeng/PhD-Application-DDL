import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

// GitHub Pages 项目站点：https://yishuaigeng.github.io/PhD-Application-DDL/
// 本地开发（astro dev）时 BASE_URL 同样为 /PhD-Application-DDL，路径行为与线上一致。
export default defineConfig({
  site: 'https://yishuaigeng.github.io',
  base: '/PhD-Application-DDL',
  trailingSlash: 'ignore',
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
});
