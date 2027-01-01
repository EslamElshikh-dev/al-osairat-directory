// Dedicated job boards use short role names such as "فني" or "سائق".
// Count Unicode characters as PostgreSQL does. The existing job identity
// comparison strips "مطلوب", so a longer version still matches this listing.
export function boardTitle(title: string) {
  const length = Array.from(title).length;
  if (length < 3) return '';
  if (length >= 5) return title;
  return /\p{L}/u.test(title) ? `مطلوب ${title}` : '';
}

// Structured board titles often contain just a profession. Reviewed resident
// submissions and job seekers do not go through the RSS headline check.
export function isPublicJob(job: { origin: string; kind: string; field: string; title: string }) {
  return job.origin !== 'external' || job.kind !== 'offer'
    || job.field !== 'وظائف محلية' || isVacancyHeadline(job.title);
}

// News feeds mix advertisements, reporting, court news and public-service guides.
// Require a vacancy in the headline itself. Generated application footers and
// keyword-rich RSS descriptions are not evidence of an open position.
export function isVacancyHeadline(title: string) {
  const text = title.toLowerCase().replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[\u064b-\u065f\u0670ـ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (!text) return false;
  if (/تنفيذ (?:ال)?احكام|القبض عل[ىي]|مطلوب(?:ا|ين|ون)? (?:امنيا|قضائيا|للعداله)|نتائج (?:التقديم|المسابقه)|نتيجه (?:التقديم|مسابقه)|اسماء (?:المقبولين|الفائزين)|(?:انتهاء|غلق|اغلاق) باب (?:التقديم|التوظيف)|وظائف (?:الكلي|الكبد|الجسم)|(?:تبرع|التبرع) بالدم|متبرع(?:ين)? بالدم|انتحال صفه|نفي (?:وجود )?وظائف|شائعه (?:طرح |وجود )?وظائف/u.test(text)) return false;
  // News about bodily functions and coverage of employment fairs can contain
  // both “وظائف” and “فرص عمل” without an offer that readers can apply for.
  if (/(?:يستعيد|تستعيد|استعاده|استعاد|استعادت|تحسين|استرجاع|استرداد|ضعف|خلل|فحص|تحاليل|تراجع) (?:ال)?وظائف|وظائف (?:وجمال|الاسنان|القلب|المخ|الكليتين|الرئتين|الاعضاء|الغده|الكبد|الدماغ)(?: |$)/u.test(text)) return false;
  // A fair announcement/recap is not a vacancy. A concrete employer's
  // present-tense recruitment for a specified role can still be an open job.
  if (/(?:ملتقي|معرض|ندوه|مؤتمر) (?:ال)?توظيف/u.test(text)) {
    const concludedFair = /(?:اختتام|ختام|اختتم|اختتمت|انتهاء|انتهي|انتهت|اسدل الستار) .{0,65}(?:ملتقي|معرض|ندوه|مؤتمر) (?:ال)?توظيف/u.test(text);
    const concreteEmployerRecruitment = /(?:شركه|مصنع|مؤسسه|مستشفي|بنك|مدرسه|جامعه) .{1,70}(?:تعلن عن حاجتها|يعلن عن حاجته|تطلب للتعيين) (?:الي |ل)?(?:عدد )?(?:[\p{N}]+ )?(?:مهندس|محاسب|موظف|موظفين|فني|عامل|سائق|مندوب|ممرض|طبيب|صيدل|مدرس|معلم|مشرف|اخصائي|مطور|مصمم|نجار|كهربائي|سباك)/u.test(text);
    if (concludedFair || !concreteEmployerRecruitment) return false;
  }
  // A report about a finished event, a development project's projected jobs or
  // a career guide is not a vacancy. Keep explicit recruitment/application
  // evidence as an override, so a new call for applicants is not suppressed.
  const recruitmentEvidence = /(?:فتح باب (?:التقديم|التوظيف|التعيين)|تعلن عن حاجتها|يعلن عن حاجته|شواغر|وظائف (?:شاغره|خاليه)|مطلوب(?:ه|ين|ون)? .{1,55} (?:للعمل|للتعيين)|(?:موعد|اخر موعد|رابط|شروط) (?:ال)?تقديم|التقديم حتى)(?: |$)/u.test(text);
  // Annual employment records describe completed recruitment, not current vacancies.
  // A year directly attached to a summary marker also identifies a retrospective
  // headline, even when the headline names a governorate rather than the labour ministry.
  const annualRecapHeadline = /^(?:[\p{N}]+(?: الاف| الف)?(?: و[\p{N}]+)? (?:فرصه عمل|فرص عمل|وظيفه|وظائف) )?(?:حصاد|حصيله|انجازات|تقرير سنوي) (?:عام |سنه )?[\p{N}]{4}(?: |$)/u.test(text);
  const retrospectiveEmploymentReport = annualRecapHeadline || /(?:^| )(?:حصاد|انجازات|تقرير سنوي|حصيله) (?:مديريه|وزاره) العمل(?: |$)/u.test(text) || /(?:^| )(?:تم تعيين|تم توظيف|تم تشغيل|تعيين) (?:عدد )?[\p{N}]+ (?:شابا|شاب|شابه|شباب|عاملا|عامل|موظفا|موظف|فتاه)/u.test(text) && /(?:خلال عام|خلال [\p{N}]{4}|العام المنقضي|حصاد|بالارقام)(?: |$)/u.test(text);
  // An explicit present-tense hiring statement can name the employer between
  // the verb and the vacancy. Keep that current offer even in a mixed recap.
  const recapEmployerRecruitment = /(?:^| )و?(?:تعلن (?:جامعه|شركه|مؤسسه|مدرسه|مستشفي)|يعلن (?:مصنع|بنك|مستشفي))(?: [^ ]+){0,3} عن حاجت(?:ها|ه) (?:الي |ل)?(?:عدد )?(?:[\p{N}]+ )?(?:معيد|مهندس|محاسب|موظف|فني|عامل|سائق|مندوب|ممرض|طبيب|صيدل|مدرس|معلم|مشرف|اخصائي|مطور|مصمم|نجار|كهربائي|سباك)/u.test(text);
  if (annualRecapHeadline && recapEmployerRecruitment) return true;
  const newVacancyAnnouncement = /(?:^| )و?(?:تعلن|يعلن|تطرح|يطرح) (?:عن )?(?:وظائف جديده|فرص عمل جديده)(?: |$)/u.test(text);
  if (retrospectiveEmploymentReport && !recruitmentEvidence) return newVacancyAnnouncement;
  const eventReport = /(?:تستضيف|يستضيف|استضافت|استضاف|اختتام|ختام|شهدت|شهد) .{0,80}(?:تجمع|ملتقي|معرض|ندوه|مؤتمر) .{0,140}(?:فرصه عمل|فرص عمل|وظائف)/u.test(text);
  const developmentReport = /(?:مجمع|مشروع|مبادره|ورش(?:ه)?|متدرب(?:ا|ون|ين)?) .{0,120}(?:يوفر|توفر|وفرت|وفر|يتيح|تتيح) (?:فرصه عمل|فرص عمل)(?: |$)/u.test(text);
  const careerGuide = /^(?:وظائف|وظيفه) .{1,100}(?:الفروع والخطوات|خطوات التقديم|كيفيه التقديم|دليل التقديم|نصائح للتقديم)(?: |$)/u.test(text);
  if (!recruitmentEvidence && (eventReport || developmentReport || careerGuide)) return false;
  const hiring = /(?:^| )و?(?:فتح باب (?:التوظيف|التعيين)|تعلن عن حاجتها|يعلن عن حاجته|تطلب للتعيين|مطلوب(?:ه|ين|ون)? (?:للتعيين|للعمل)|شواغر|وظائف شاغره|وظائف خاليه|وظيفه شاغره)(?: |$)/u.test(text);
  if (hiring) return true;
  if (/(?:^| )مطلوب(?:ه|ين|ون)? .{1,55} (?:للعمل|للتعيين)(?: |$)/u.test(text)) return true;
  if (/خطه |يستهدف|توفير فرص عمل|خلق فرص عمل|انضمام|دوره تدريبيه|منحه دراسيه/u.test(text)) return false;
  // Outside a classified-style headline, require hiring language around
  // the ambiguous words “وظيفة” and “وظائف”.
  if (/^(?:وظائف|وظيفه) |(?:^| )(?:اعلان|تعلن|يعلن|اعلنت|اعلن|يوفر|توفر|تطرح|يطرح|اتاحه|تعيينات|التقديم|التقدم|التوظيف|شروط|شغل|مسابقه|رواتب|تعيين|متاح|مطلوب|عدد|\p{N}+)(?: [^ ]+){0,5} (?:ل|ب)?(?:ال)?(?:وظائف|وظيفه)(?: |$)/u.test(text)) return true;
  if (/(?:^| )(?:فرصه عمل|فرص عمل|فرص توظيف|شغل وظيفه|تعيين عدد|نبحث عن موظف|انضم لفريقنا)(?: |$)/u.test(text)) return true;
  if (/\b(?:hiring|vacanc(?:y|ies)|recruiting|job openings?|jobs in|apply now)\b/.test(text)) return true;
  // A bare “مطلوب” can refer to a document, a person or a purchase.
  return /(?:^| )مطلوب(?:ه|ين|ون)? (?:عدد )?(?:[\p{N}]+ )?(?:محاسب|مساعد|مدير|موظف|مندوب|مس[ؤئ]ول|عامل|عمال|سائق|سواق|مهندس|فني|ممرض|طبيب|دكتور|صيدل|مدرس|معلم|مشرف|كاشير|سكرت|اداري|اخصائي|مصمم|مطور|نجار|كهربائي|سباك|بائع|شيف|افراد امن|فرد امن|خدمه عملاء|عماله|developer|designer|engineer|teacher|sales|accountant|staff|nurse|driver)/u.test(text);
}
