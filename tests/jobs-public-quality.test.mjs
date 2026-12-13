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
