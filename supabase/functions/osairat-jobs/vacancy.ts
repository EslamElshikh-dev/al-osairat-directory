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
  const text = title.toLowerCase().replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه')
    .replace(/[\u064b-\u065f\u0670ـ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (!text) return false;
  if (/تنفيذ (?:ال)?احكام|القبض عل[ىي]|مطلوب(?:ا|ين|ون)? (?:امنيا|قضائيا|للعداله)|نتائج (?:التقديم|المسابقه)|نتيجه (?:التقديم|مسابقه)|اسماء (?:المقبولين|الفائزين)|(?:انتهاء|غلق|اغلاق) باب (?:التقديم|التوظيف)|وظائف (?:الكلي|الكبد|الجسم)|(?:تبرع|التبرع) بالدم|متبرع(?:ين)? بالدم|انتحال صفه|نفي (?:وجود )?وظائف|شائعه (?:طرح |وجود )?وظائف/u.test(text)) return false;
  const hiring = /(?:^| )(?:فتح باب (?:التوظيف|التعيين)|تعلن عن حاجتها|يعلن عن حاجته|تطلب للتعيين|مطلوب(?:ه|ين|ون)? (?:للتعيين|للعمل)|شواغر|وظائف شاغره|وظائف خاليه|وظيفه شاغره)(?: |$)/u.test(text);
  if (hiring) return true;
  if (/(?:^| )مطلوب(?:ه|ين|ون)? .{1,55} (?:للعمل|للتعيين)(?: |$)/u.test(text)) return true;
  if (/(?:ملتقي|معرض|ندوه|مؤتمر) (?:ال)?توظيف|خطه |يستهدف|توفير فرص عمل|خلق فرص عمل|انضمام|دوره تدريبيه|منحه دراسيه/u.test(text)) return false;
  if (/(?:^| )(?:وظيفه|وظائف|فرصه عمل|فرص عمل|فرص توظيف|شغل وظيفه|تعيين عدد|نبحث عن موظف|انضم لفريقنا)(?: |$)/u.test(text)) return true;
  if (/\b(?:hiring|vacanc(?:y|ies)|recruiting|job openings?|jobs in|apply now)\b/.test(text)) return true;
  // A bare “مطلوب” can refer to a document, a person or a purchase.
  return /(?:^| )مطلوب(?:ه|ين|ون)? (?:عدد )?(?:[\p{N}]+ )?(?:محاسب|مساعد|مدير|موظف|مندوب|مس[ؤئ]ول|عامل|عمال|سائق|سواق|مهندس|فني|ممرض|طبيب|دكتور|صيدل|مدرس|معلم|مشرف|كاشير|سكرت|اداري|اخصائي|مصمم|مطور|نجار|كهربائي|سباك|بائع|شيف|افراد امن|فرد امن|خدمه عملاء|عماله|developer|designer|engineer|teacher|sales|accountant|staff|nurse|driver)/u.test(text);
}
