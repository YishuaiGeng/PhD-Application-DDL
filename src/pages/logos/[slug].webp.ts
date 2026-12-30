/** 构建时把校徽和机构标志压成 96px WebP，列表页不再加载几十到几百 KB 的原图 */
import { join } from 'node:path';
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { institutes } from '@/data/institutes';
import { universities } from '@/data/universities';

export const getStaticPaths = () =>
  [...universities, ...institutes].flatMap((unit) => unit.logoUrl ? [{
    params: { slug: unit.slug },
    props: { logoUrl: unit.logoUrl, crop: 'logoCrop' in unit ? unit.logoCrop : undefined },
  }] : []);

export const GET: APIRoute = async ({ props }) => {
  const original = sharp(join(process.cwd(), 'public', props.logoUrl));
  if (props.crop) original.extract(props.crop);
  const image = await original
    .resize(96, 96, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/webp' } });
};
