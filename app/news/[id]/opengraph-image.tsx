import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { notFound } from 'next/navigation';
import { getLocalNewsItem } from '@/lib/news';
import { getReviewedNewsContext } from '@/lib/news-local-context';

export const runtime = 'nodejs';
export const revalidate = 1800;
export const alt = 'أخبار العسيرات — عنوان الخبر ومصدره';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

function linesFor(title: string) {
  const lines: string[] = [];
  for (const word of title.trim().split(/\s+/)) {
    const last = lines.length - 1;
    if (last < 0 || lines[last].length + word.length > 37) lines.push(word);
    else lines[last] += ` ${word}`;
  }
  const visible = lines.slice(0, 4);
  if (lines.length > 4) visible[3] += '…';
  return visible;
}

export default async function NewsOpenGraph({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [item, font, icon] = await Promise.all([
    getLocalNewsItem(id),
    readFile(join(process.cwd(), 'app/fonts/dejavu-sans-bold.ttf')),
    readFile(join(process.cwd(), 'public/app-icons/icon-192.png')),
  ]);
  if (!item) notFound();
  const wordLine = (text: string, key: string | number) => <div key={key} style={{ display: 'flex', flexDirection: 'row-reverse', gap: 12 }}>{text.split(' ').map((word, index) => <span key={index}>{word}</span>)}</div>;
  const reviewedContext = getReviewedNewsContext(item.id);
  if (reviewedContext) {
    const cover = await readFile(join(process.cwd(), 'public', reviewedContext.image.src));
    const coverLines = ['تحديث الأحوزة العمرانية', 'لـ٣٣ قرية في سوهاج', '٧ قرى من دليل العسيرات'];
    return new ImageResponse(
      <div style={{ display: 'flex', position: 'relative', width: '100%', height: '100%', background: '#eff2e5', color: '#2f5138', fontFamily: 'OsairatArabic', borderBottom: '10px solid #a48745' }}>
        <img alt="" src={`data:image/jpeg;base64,${cover.toString('base64')}`} width={510} height={630} style={{ position: 'absolute', left: 0, top: 0, width: 510, height: 630, objectFit: 'cover' }} />
        <div style={{ display: 'flex', position: 'absolute', left: 22, bottom: 30, padding: '9px 16px', borderRadius: 8, background: '#fffef2', color: '#4b6046', fontSize: 20 }}>{wordLine('صورة توضيحية مولدة', 'caption')}</div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', width: 690, marginLeft: 510, padding: '44px 44px 30px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, color: '#80662f', fontSize: 29 }}>{wordLine('أخبار العسيرات', 'brand')}<img alt="" src={`data:image/png;base64,${icon.toString('base64')}`} width={58} height={58} /></div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', flex: 1, fontSize: 32, lineHeight: 2 }}>{coverLines.map((line, index) => wordLine(line, index))}</div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, width: '100%', borderTop: '1px solid #c9d2b8', paddingTop: 18, color: '#5e7053', fontSize: 22 }}>{wordLine(`المصدر: ${item.source}`, 'source')}<span>usayrat.online</span></div>
        </div>
      </div>,
      { ...size, fonts: [{ name: 'OsairatArabic', data: font, weight: 700, style: 'normal' }] },
    );
  }
  return new ImageResponse(
    <div style={{ display: 'flex', position: 'relative', flexDirection: 'column', alignItems: 'flex-end', width: '100%', height: '100%', padding: '48px 62px', background: '#103c30', color: '#fff', fontFamily: 'OsairatArabic', borderBottom: '12px solid #d9b965' }}>
      <img alt="" src={`data:image/png;base64,${icon.toString('base64')}`} width={78} height={78} style={{ position: 'absolute', left: 62, top: 42, width: 78, height: 78, borderRadius: 18 }} />
      <div style={{ display: 'flex', flexDirection: 'row-reverse', alignItems: 'center', gap: 24, color: '#eed8a6', fontSize: 32 }}>
        {wordLine('أخبار العسيرات', 'brand')}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', flex: 1, fontSize: 42, lineHeight: 1.65 }}>{linesFor(item.title).map((line, index) => wordLine(line, index))}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', borderTop: '1px solid #668477', paddingTop: 20, fontSize: 23, color: '#d3dfd5' }}><span>usayrat.online</span>{wordLine(`المصدر: ${item.source}`, 'source')}</div>
    </div>,
    { ...size, fonts: [{ name: 'OsairatArabic', data: font, weight: 700, style: 'normal' }] },
  );
}
