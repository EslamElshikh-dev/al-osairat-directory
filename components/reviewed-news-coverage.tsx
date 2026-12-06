import Image from 'next/image';
import Link from 'next/link';
import type { ReviewedNewsContext } from '@/lib/news-local-context';
import styles from './reviewed-news-coverage.module.css';

function VillageMark() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>;
}

export function ReviewedNewsHero({ context, publishedAt, publishedLabel, readingMinutes }: {
  context: ReviewedNewsContext;
  publishedAt: string;
  publishedLabel: string;
  readingMinutes: number;
}) {
  return (
    <>
      <header className={styles.hero}>
        <div className={`shell ${styles.heroInner}`}>
          <nav className={styles.breadcrumbs} aria-label="مسار التنقل"><Link href="/">الرئيسية</Link><span>/</span><Link href="/news">أخبار العسيرات</Link><span>/</span><span>خدمات وتنمية</span></nav>
          <div className={styles.heroGrid}>
            <div className={styles.heroCopy}>
              <span className={styles.heroKicker}>من سوهاج إلى قرى العسيرات</span>
              <h1>تحديث الأحوزة العمرانية<span>٧ قرى من العسيرات ضمن القائمة</span></h1>
              <p>اعتماد تحديث الأحوزة العمرانية لدفعة من ٣٣ قرية بسوهاج. هذه أسماء القرى الواردة في دليل العسيرات، وتفاصيل الخبر وما يعنيه للأهالي.</p>
              <div className={styles.heroMeta}><span>المصدر الأصلي <strong>{context.item.source}</strong></span><time dateTime={publishedAt}>{publishedLabel}</time><span>قراءة في {readingMinutes.toLocaleString('ar-EG')} دقائق</span></div>
            </div>
            <figure className={styles.heroImage}>
              <Image
                src={context.image.src}
                width={context.image.width}
                height={context.image.height}
                alt={context.image.alt}
                sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1212px) 46vw, 540px"
                preload
              />
            </figure>
          </div>
        </div>
      </header>
      <section className={`shell ${styles.villagesPanel}`} aria-labelledby="news-villages-title">
        <div className={styles.villagesHeading}>
          <div><span className={styles.eyebrow}>الأسماء الواردة في التغطية</span><h2 id="news-villages-title">القرى السبع المذكورة في الخبر</h2></div>
          <p>لكل قرية حكايتها وخدماتها.<br />افتح اسم قريتك للتعرف عليها في الدليل.</p>
        </div>
        <ul className={styles.villages}>
          {context.villages.map((village) => <li key={village.href}><Link href={village.href} prefetch={false}><span className={styles.villageMark}><VillageMark /></span><strong>{village.name}</strong></Link></li>)}
        </ul>
      </section>
    </>
  );
}

export function ReviewedNewsCoverage({ context }: { context: ReviewedNewsContext }) {
  return (
    <div className={styles.coverage}>
      <section className={styles.section} aria-labelledby="news-story-title">
        <span className={styles.eyebrow}>قراءة محلية موثقة</span>
        <h2 id="news-story-title">تفاصيل الخبر.. وما يخص أهل العسيرات</h2>
        <p className={styles.lead}>{context.lead}</p>
        <p>{context.overview}</p>
        <dl className={styles.metrics}>
          {context.facts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
        </dl>
        <p className={styles.sourceNote}>الأرقام بحسب التغطية المنشورة في ٢ ديسمبر ٢٠٢٦؛ والقرى السبع ناتجة عن مطابقة الأسماء مع دليل العسيرات.</p>
        <aside className={styles.note} aria-label="توضيح التصنيف الإداري في المصدر">
          <strong>توضيح بشأن ورود الأسماء تحت «المنشأة»</strong>
          <p>{context.administrativeNote}</p>
        </aside>
      </section>

      <section className={styles.section} aria-labelledby="news-meaning-title">
        <span className={styles.eyebrow}>الخبر ومعناه للأهالي</span>
        <h2 id="news-meaning-title">من اسم القرية إلى موقف قطعة الأرض</h2>
        {context.explanation.map((part) => <div className={styles.explanation} key={part.title}><h3>{part.title}</h3><p>{part.text}</p></div>)}
      </section>

      <section className={`${styles.section} ${styles.stepsSection}`} aria-labelledby="news-check-title">
        <span className={styles.eyebrow}>خطوات للاستعلام</span>
        <h2 id="news-check-title">كيف تتحقق من موقف أرضك؟</h2>
        <p>هذه نقاط تساعدك في تجهيز الاستعلام، والمتطلبات النهائية تحددها الجهة المختصة وفق موقع الأرض وحالتها.</p>
        <ol className={styles.steps}>{context.steps.map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.text}</p></li>)}</ol>
        <aside className={styles.note}><strong>ما الذي لا يمكن تأكيده من الخبر؟</strong><p>{context.limitations}</p></aside>
      </section>

      <section className={styles.section} aria-labelledby="news-faq-title">
        <span className={styles.eyebrow}>إجابات مباشرة</span>
        <h2 id="news-faq-title">أسئلة قد تهم أهل البلد</h2>
        <div className={styles.faqs}>{context.faqs.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div>
      </section>
    </div>
  );
}

export function ReviewedNewsSources({ context }: { context: ReviewedNewsContext }) {
  return (
    <section className={`${styles.section} ${styles.sources}`} aria-labelledby="news-method-title">
      <span className={styles.eyebrow}>المصادر والمراجعة</span>
      <h2 id="news-method-title">كيف راجعنا المعلومات؟</h2>
      <p>طابقنا أسماء القرى بين التغطيتين وربطناها بصفحاتها في الدليل. وفصلنا تفاصيل الإعلان عن الشرح العام للتخطيط والترخيص؛ ولم نستنتج من القائمة تغيير تبعية أو دخول أرض محددة في الحيز.</p>
      <ul>{context.sources.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a>{'date' in source ? <span className={styles.sourceDate}>{source.date}</span> : null}<p>{source.note}</p></li>)}</ul>
      <footer className={styles.review}>
        <span className={styles.reviewMark} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m5 12 4 4L19 6" /></svg></span>
        <div><span className={styles.reviewLabel}>مراجعة وتدقيق</span><p className={styles.reviewName}>مراجعة / {context.reviewer}</p><span>الأسماء والمصادر والشرح المحلي</span></div>
        <time dateTime={context.reviewedAt}>٦ ديسمبر ٢٠٢٦</time>
      </footer>
    </section>
  );
}
