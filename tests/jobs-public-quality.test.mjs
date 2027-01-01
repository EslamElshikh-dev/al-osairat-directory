import test from 'node:test';
import assert from 'node:assert/strict';
import { isPublicJob, isVacancyHeadline } from '../supabase/functions/osairat-jobs/vacancy.ts';

test('general RSS keeps actual vacancies and drops false matches observed on the board', () => {
  const offer = { origin: 'external', kind: 'offer', field: 'وظائف محلية' };
  const news = [
    'إزاي تقدم على عداد غاز والأوراق المطلوبة والتقسيط',
    'ضبط شخصين و70 مطلوبًا لتنفيذ أحكام بسوهاج',
    'خطة لدعم الاستثمار وتطوير المناطق الصناعية وتوفير فرص عمل',
    'رفاعة الطهطاوي من طهطا في سوهاج لمدرسة الألسن',
    'جامعة سوهاج تستضيف ملتقى توظيف وتثقيف الشباب',
    'ملتقى التوظيف والتثقيف بسوهاج يفتح آفاقًا جديدة أمام الشباب للحصول على فرص عمل لائقة ومستدامة',
    'ملتقي التوظيف يسلط الضوء على فرص عمل جديدة',
    'فتاة تستعيد وظائف وجمال أسنانها بعد عملية ناجحة في مستشفى القنفذة',
    'نتيجة مسابقة وظائف المعلمين',
    'مطلوب شقة للإيجار في سوهاج', 'مطلوب iPhone', 'حملة للتبرع بالدم تعلن عن حاجتها لمتبرعين بالدم',
  ];
  for (const title of news) assert.equal(isPublicJob({ ...offer, title }), false, title);
  for (const title of ['وظيفة مساعد محاسب في W Consultancy بسوهاج', 'مطلوب ٣ فنيين بجرجا',
    'مطلوبة سكرتيرة بالعسيرات', 'وظائف شاغرة في سوهاج', 'العمل تعلن عن وظائف جديدة بمستشفيات في سوهاج', 'Hiring staff in Sohag']) {
    assert.equal(isVacancyHeadline(title), true, title);
  }
  assert.ok(isPublicJob({ ...offer, field: 'وظائف محافظة سوهاج', title: 'مسؤول مبيعات داخلية' }));
  assert.ok(isPublicJob({ ...offer, origin: 'community', title: 'مدرس رياضيات' }));
  assert.ok(isPublicJob({ ...offer, kind: 'seeker', title: 'أبحث عن عمل' }));
});

test('reports and career guides are not active vacancies; real hiring stays visible', () => {
  const offer = { origin: 'external', kind: 'offer', field: 'وظائف محلية' };
  for (const title of [
    'جامعة سوهاج تستضيف أكبر تجمع للقطاع الزراعي شركات ومؤسسات دولية و450 فرصة عمل وتدريب - جامعة سوهاج',
    '30 ورشة و147 متدربًا.. مجمع الصناعات الحرفية بسوهاج يحوّل نجوع بني واصل إلى خلية إنتاج ويوفر فرص عمل للشباب - القاهرة 24',
    'وظائف البنوك في سوهاج: الفروع والخطوات',
  ]) {
    assert.equal(isVacancyHeadline(title), false, title);
    assert.equal(isPublicJob({ ...offer, title }), false, title);
  }
  for (const title of [
    '70 فرصة عمل للمهندسين بسوهاج.. تعرّف على التخصصات المطلوبة وشروط ورابط التقديم - تحيا مصر',
    'مجمع الصناعات الحرفية يعلن عن حاجته إلى مهندسين ويوفر فرص عمل بسوهاج',
    'جامعة سوهاج تستضيف تجمع للتوظيف وتعلن عن حاجتها لموظفين للعمل في سوهاج',
  ]) assert.equal(isVacancyHeadline(title), true, title);
  assert.ok(isPublicJob({ ...offer, field: 'وظائف محافظة سوهاج', title: 'مندوب توزيع وتسويق' }));
});

test('a literal job fair does not hide explicit employer recruitment for a role', () => {
  assert.equal(isVacancyHeadline('شركة بسوهاج تعلن عن حاجتها إلى مهندسين خلال ملتقى التوظيف'), true);
  assert.equal(isVacancyHeadline('اختتام ملتقى التوظيف بسوهاج وعرض 450 فرصة عمل وتدريب'), false);
  assert.equal(isVacancyHeadline('اختتام ملتقى التوظيف وشركة بسوهاج تعلن عن حاجتها إلى مهندسين'), false);
  assert.equal(isVacancyHeadline('ملتقى التوظيف في سوهاج يعلن عن وظائف شاغرة'), false);
});

test('retrospective labour reports do not become open jobs', () => {
  const offer = { origin: 'external', kind: 'offer', field: 'وظائف محلية' };
  for (const title of [
    '9 آلاف و789 فرصة عمل.. حصاد مديرية العمل بسوهاج خلال 2026 بالأرقام - بوابة دار الهلال',
    'تعيين 9789 شابا وفتاة فى سوهاج بالقطاع الخاص والاستثماري وتسليم 358 عقدا للعمل بالأردن والسعودية',
    'تعيين 9789 شابا وفتاة خلال عام 2026 بسوهاج وفرص عمل بالقطاع الخاص',
    'حصاد وزارة العمل خلال 2026.. توفير فرص عمل',
    'حصاد مديرية العمل بسوهاج: أعلنت عن وظائف جديدة خلال العام',
  ]) {
    assert.equal(isVacancyHeadline(title), false, title);
    assert.equal(isPublicJob({ ...offer, title }), false, title);
  }
  for (const title of [
    '70 فرصة عمل للمهندسين بسوهاج.. تعرّف على التخصصات المطلوبة وشروط ورابط التقديم - تحيا مصر',
    'حصاد مديرية العمل بسوهاج وفتح باب التقديم لوظائف جديدة',
    'حصاد مديرية العمل بسوهاج وتعلن عن وظائف جديدة',
    'مديرية العمل بسوهاج تعلن عن حاجتها إلى مهندسين',
  ]) {
    assert.equal(isVacancyHeadline(title), true, title);
    assert.equal(isPublicJob({ ...offer, title }), true, title);
  }
  assert.ok(isPublicJob({ ...offer, field: 'وظائف محافظة سوهاج', title: 'مشرف مبيعات' }));
  assert.ok(isPublicJob({ ...offer, origin: 'community', title: 'مدرس رياضيات' }));
});

test('annual governorate recaps require evidence of a current recruiting opportunity', () => {
  const offer = { origin: 'external', kind: 'offer', field: 'وظائف محلية' };
  const retrospective = [
    'حصاد 2026 في سوهاج.. 9 آلاف فرصة عمل و1.3 مليون مستفيد من المبادرات الصحية.. مستشفيات جديدة وتخصصات طبية لأول مرة - صدى البلد',
    'حصاد عام ٢٠٢٦ بسوهاج: 9789 فرصة عمل في القطاع الخاص',
    '9 آلاف فرصة عمل.. حصاد 2026 في سوهاج',
    'حصيلة سنة 2026 لمحافظة سوهاج.. 9 آلاف فرصة عمل',
    'إنجازات 2026 في سوهاج وتوفير فرص عمل للشباب',
    'تقرير سنوي 2026: 9 آلاف فرصة عمل بسوهاج',
  ];
  const live = [
    'حصاد 2026 في سوهاج وفتح باب التقديم لوظائف جديدة',
    'حصاد عام 2026 في سوهاج وتعلن جامعة عن حاجتها إلى معيدين',
    'حصاد 2026 في سوهاج وتعلن عن وظائف جديدة',
    'مطلوب عمال حصاد للعمل في سوهاج',
    'مطلوب عمال حصاد 2027 بسوهاج',
    '70 فرصة عمل للمهندسين بسوهاج.. شروط ورابط التقديم',
  ];
  for (const title of retrospective) {
    assert.equal(isVacancyHeadline(title), false, title);
    assert.equal(isPublicJob({ ...offer, title }), false, title);
  }
  for (const title of live) {
    assert.equal(isVacancyHeadline(title), true, title);
    assert.equal(isPublicJob({ ...offer, title }), true, title);
  }
  for (const title of [
    'معيدون ومدرسون مساعدون — الصيدلة والعلاج الطبيعي | جامعة ميريت',
    'أعضاء هيئة تدريس — الطب والصيدلة والعلاج الطبيعي | جامعة ميريت',
    'معيدون ومدرسون مساعدون — الطب البشري | جامعة ميريت',
  ]) assert.equal(isPublicJob({ ...offer, field: 'التعليم', title }), true, title);
  assert.equal(isPublicJob({ ...offer, field: 'وظائف محافظة سوهاج', title: 'مندوب تحصيل' }), true);
  assert.equal(isPublicJob({ ...offer, origin: 'community', title: 'عمال حصاد' }), true);
});
