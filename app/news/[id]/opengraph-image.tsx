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
    const [cover, cairo] = await Promise.all([
      readFile(join(process.cwd(), 'public', reviewedContext.image.src)),
      readFile(join(process.cwd(), 'app/fonts/cairo-arabic-bold.ttf')),
    ]);
    const arabicLine = (text: string, key: string | number) => <div key={key} style={{ display: 'flex', flexDirection: 'row-reverse', justifyContent: 'flex-start', gap: 6 }}>{text.split(' ').map((word, index) => <span key={index}>{word}</span>)}</div>;
    const villageRows = [reviewedContext.villages.slice(0, 2), reviewedContext.villages.slice(2, 4), reviewedContext.villages.slice(4, 6), reviewedContext.villages.slice(6)];
    return new ImageResponse(
      <div style={{ display: 'flex', position: 'relative', width: '100%', height: '100%', background: '#fff', color: '#193f2d', fontFamily: 'CairoNews', borderBottom: '9px solid #b29251' }}>
        <img alt="" src={`data:image/jpeg;base64,${cover.toString('base64')}`} width={460} height={630} style={{ position: 'absolute', left: 0, top: 0, width: 460, height: 630, objectFit: 'cover' }} />
        <div style={{ display: 'flex', position: 'absolute', left: 20, bottom: 28, padding: '8px 14px', borderRadius: 9, background: '#fffffff0', color: '#365743', fontSize: 19 }}>{arabicLine('صورة توضيحية مولدة', 'caption')}</div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', width: 740, marginLeft: 460, padding: '26px 36px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, color: '#82662d', fontSize: 25 }}>{arabicLine('أخبار العسيرات', 'brand')}<img alt="" src={`data:image/png;base64,${icon.toString('base64')}`} width={48} height={48} /></div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', width: '100%', marginTop: 15, fontSize: 33, lineHeight: 1.8 }}>{arabicLine('تحديث الأحوزة العمرانية', 'headline')}{arabicLine('٧ قرى من العسيرات ضمن القائمة', 'local')}</div>
          <div style={{ display: 'flex', color: '#627a68', marginTop: 2, marginBottom: 15, fontSize: 21 }}>{arabicLine('ضمن دفعة تضم ٣٣ قرية بسوهاج', 'scope')}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
            {villageRows.map((row, index) => <div key={index} style={{ display: 'flex', flexDirection: 'row-reverse', gap: 10, width: '100%' }}>{row.map((village) => <div key={village.name} style={{ display: 'flex', flex: 1, justifyContent: 'center', alignItems: 'center', minHeight: 44, padding: '4px 8px', border: '1px solid #dce9df', borderRadius: 9, background: '#f2f7f3', color: '#214c34', fontSize: 21 }}>{arabicLine(village.name, village.name)}</div>)}</div>)}
          </div>
          <div style={{ display: 'flex', flex: 1, alignItems: 'flex-end', justifyContent: 'space-between', width: '100%', marginTop: 14, paddingTop: 8, borderTop: '1px solid #dce9df', color: '#597561', fontSize: 19 }}><span>usayrat.online</span>{arabicLine(`المصدر: ${item.source}`, 'source')}</div>
        </div>
      </div>,
      { ...size, fonts: [{ name: 'CairoNews', data: cairo, weight: 700, style: 'normal' }] },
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
