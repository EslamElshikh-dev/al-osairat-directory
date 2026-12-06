import Image from 'next/image';
import Link from 'next/link';
import type { ReviewedNewsContext } from '@/lib/news-local-context';
import styles from './reviewed-news-coverage.module.css';

export function ReviewedNewsCover({ context }: { context: ReviewedNewsContext }) {
  return (
    <figure className={styles.cover}>
      <Image src={context.image.src} width={context.image.width} height={context.image.height} alt={context.image.alt} sizes="(max-width: 760px) 100vw, (max-width: 1100px) 45vw, 540px" preload />
      <figcaption>{context.image.caption}</figcaption>
    </figure>
  );
}

export function ReviewedNewsCoverage({ context }: { context: ReviewedNewsContext }) {
  return (
    <div className={styles.coverage}>
      <section className={styles.section} aria-labelledby="news-story-title">
        <span className={styles.eyebrow}>قراءة محلية موثقة</span>
        <h2 id="news-story-title">ما الذي يخص العسيرات في الخبر؟</h2>
        <p className={styles.lead}>{context.lead}</p>
        <p>{context.overview}</p>
        <dl className={styles.metrics}>
          {context.facts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
        </dl>
        <p className={styles.sourceNote}>الأرقام بحسب التغطية المنشورة في ٢ ديسمبر ٢٠٢٦؛ والقرى السبع ناتجة عن مطابقة الأسماء مع دليل العسيرات.</p>
      </section>

      <section className={styles.section} aria-labelledby="news-villages-title">
        <span className={styles.eyebrow}>الأسماء الواردة في القائمة</span>
        <h2 id="news-villages-title">٧ قرى تجدها في دليل العسيرات</h2>
        <p>افتح صفحة قريتك للتعرف عليها وعلى خدماتها وتوابعها المسجلة في الدليل.</p>
        <ul className={styles.villages}>
          {context.villages.map((village) => (
            <li key={village.href}><Link href={village.href} prefetch={false}><span aria-hidden="true" className={styles.villageMark}>⌖</span><span><strong>{village.name}</strong><small>صفحة القرية في الدليل</small></span></Link></li>
          ))}
        </ul>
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
        <span className={styles.reviewMark} aria-hidden="true">✓</span>
        <div><p className={styles.reviewName}>مراجعة / {context.reviewer}</p><span>مراجعة الأسماء والمصادر والشرح المحلي</span></div>
        <time dateTime={context.reviewedAt}>٦ ديسمبر ٢٠٢٦</time>
      </footer>
    </section>
  );
}
