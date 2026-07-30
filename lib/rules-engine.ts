/**
 * مُمتثِل AI — محرّك القواعد (النسخة 3)
 * ARKANE AI
 *
 * ============================================================
 * 75 قاعدة عبر 6 جهات، كلها قابلة للتشغيل التلقائي.
 *
 * مبني من rules.js (139 قاعدة خام) بعد:
 * 1. اختيار القواعد التي تنطبق فعلياً على عميل SME سعودي:
 *    محل تجزئة / مطعم / صالون تجميل / مكتب خدمات / مستودع / متجر إلكتروني.
 *    استُبعدت: المصانع، المسالخ، الموانئ، المناجم، مصانع الأدوية، الأعلاف،
 *    المستحضرات البيطرية، نقل المواد الخطرة، العمالة المنزلية، مكاتب الاستقدام.
 * 2. إضافة applies() و isCompliant() لكل قاعدة — بدونها القاعدة بيانات
 *    معروضة فقط ولا تُطابَق تلقائياً مع إجابات العميل.
 * 3. نقل حرفي 100% لـ fine / fineConfidence / reference / sourceUrl /
 *    remediation من المصدر الخام — لم يُعدَّل أي رقم غرامة أو مرجع نظامي.
 *
 * القواعد ذات fineConfidence="low" لا تعرض أي رقم للعميل (عبر displayFine).
 * ============================================================
 */

/* ============================================================
 * حقول النموذج المطلوبة (44 حقلاً — مصمَّمة للتجميع لا للتفصيل)
 * ============================================================
 * مبدأ التصميم: بدل سؤال منفصل لكل قاعدة (كان سيصل 69 سؤالاً للمطعم)،
 * جُمّعت القواعد المتشابهة تحت سؤال واحد شامل. النتيجة الفعلية:
 *   مطعم: 27 سؤالاً (70 قاعدة تُفحص)
 *   صالون تجميل: 23 سؤالاً (54 قاعدة)
 *   مكتب خدمات: 16 سؤالاً (36 قاعدة)
 *   متجر إلكتروني: 3 أسئلة (6 قواعد)
 *
 * — أساسية (تُسأل للجميع) —
 * activity          : "تجزئة"|"مطعم"|"تجميل"|"خدمات"|"مستودع"|"الكتروني"|"اخرى"
 * locationType      : "محل"|"مكتب"|"مستودع"|"منزلي"|"اونلاين"
 * saudis            : رقم — عدد الموظفين السعوديين
 * nonSaudis         : رقم — عدد الموظفين غير السعوديين
 * totalEmployees    : رقم — يُحسب تلقائياً (saudis + nonSaudis)
 * collectsData      : "نعم"|"لا" — هل تجمع بيانات عملاء؟
 * vatRegistered     : "نعم"|"لا" — مسجّل في ضريبة القيمة المضافة؟
 *
 * — بلدي (تظهر لغير "اونلاين") —
 * license           : "سارية"|"منتهية"|"لا" — الرخصة البلدية
 * baladiLicensing   : "نعم"|"لا" — النشاط الممارس مطابق للمرخّص له وضمن حدوده؟
 * signage           : "مرخصة"|"منتهية"|"لا" — لوحة المحل
 * rentDocumented    : "نعم"|"لا"|"ملك" — عقد الإيجار موثّق في إيجار
 * baladiOperational : "نعم"|"لا" — رمز QR معروض + أوقات عمل نظامية + دفع إلكتروني
 *                      مفعّل + لا استخدام للرصيف دون تصريح + اللوحات الإعلانية مرخّصة
 * facilityHygiene   : "نعم"|"لا" — تنظيف وتعقيم دوري + تخلص نظامي من النفايات +
 *                      مستلزمات نظافة متوفرة + لا تسرب في الصرف الصحي
 * workerHealthCerts : "نعم"|"لا" — شهادات صحية سارية لجميع العاملين
 * tobaccoLicense    : "نعم"|"لا"|"لا ينطبق" — ترخيص بيع التبغ
 * eventPermit       : "نعم"|"لا"|"لا ينطبق" — تصريح الفعاليات العامة
 *
 * — الصالون (تظهر لنشاط "تجميل") —
 * salonLicensedProcedures : "نعم"|"لا" — الإجراءات الطبية مرخّصة ولا تُصنع خلطات
 *                             تجميلية داخل المنشأة دون ترخيص
 *
 * — الغذاء (تظهر لنشاط "مطعم" وبعضها لـ"تجزئة") —
 * health                    : "نعم"|"لا" — الاشتراطات الصحية العامة مستوفاة
 * foodLicensingCompliant    : "نعم"|"لا" — ترخيص المنشأة الغذائية ساري والمنتجات مسجّلة
 * foodLabelingCompliant     : "نعم"|"لا" — بطاقات البيانات وتواريخ الصلاحية مطابقة
 * foodSafetyPractices       : "نعم"|"لا" — مواد أولية سليمة + تعقيم/HACCP + إضافات
 *                               مسموحة + منع المواد الغريبة + حاويات وأدوات قياس مطابقة
 * healthRecordsAndCooperation : "نعم"|"لا" — سجل رقابة صحية محدَّث + التعاون مع المفتشين
 *                                 + إبلاغ الهيئة بأي تغيير
 *
 * — الدفاع المدني (تظهر لموقع فيزيائي) —
 * civilDefense       : "سارية"|"منتهية"|"لا" — شهادة السلامة
 * fireSafetyEquipment: "نعم"|"لا" — طفايات وإنذار ومخارج طوارئ سليمة + لا إشعال نار
 *                        + إزالة المواد القابلة للاشتعال
 * evacuationDrills   : "نعم"|"لا" — تدريبات إخلاء دورية (للمنشآت من 3 موظفين فأكثر)
 * warningSignage     : "نعم"|"لا"|"لا ينطبق" — سياج ولوحات تحذيرية عند أعمال الحفر
 *
 * — قوى (تظهر عند وجود موظفين) —
 * gosi                 : "نعم"|"لا" — الاشتراك في التأمينات الاجتماعية
 * contracts            : "الكل"|"جزء"|"لا" — توثيق العقود في قوى
 * wageProtection       : "نعم"|"لا" — رفع ملف حماية الأجور شهرياً
 * workforceLegalStatus : "نعم"|"لا" — رخص عمل سارية + لا عمالة في مهن مقصورة على
 *                          السعوديين + لا عامل يعمل لدى الغير مخالفةً
 * laborRecordsCompliant: "نعم"|"لا" — سجلات بالعربية ومحفوظة بالمقر + بيانات قوى صحيحة
 *                          + ملف مكتب العمل محدَّث + لائحة تنظيمية + ضوابط الإعلان
 * workerRightsCompliant: "نعم"|"لا" — نسخ العقود مُسلَّمة + الوثائق بحوزة العمال +
 *                          أجور في موعدها + يوم راحة أسبوعي + لجنة تعديات سلوكية
 * maternityLeave       : "نعم"|"لا"|"لا ينطبق" — إجازة الوضع للعاملات
 *
 * — حماية البيانات (تظهر عند collectsData = "نعم") —
 * privacyPolicy         : "نعم"|"لا" — سياسة خصوصية منشورة
 * consent               : "نعم"|"لا" — آلية موافقة صريحة
 * sensitiveData         : "نعم"|"لا" — التعامل مع بيانات حساسة
 * sensitiveSafeguards   : "نعم"|"لا" — تدابير أمنية موثّقة للبيانات الحساسة
 * crossBorder           : "نعم"|"لا" — نقل بيانات خارج المملكة
 * crossBorderSafeguards : "نعم"|"لا" — ضمانات النقل مستوفاة
 * dpo                   : "نعم"|"لا" — تعيين مسؤول حماية بيانات
 * dataGovernanceProcess : "نعم"|"لا" — إجراء إبلاغ عن التسرب + سياسة إتلاف +
 *                           سجل موافقات + التسجيل في بوابة سدايا + عدم نسخ وثائق الهوية
 *
 * — الزكاة والضريبة (تظهر عند vatRegistered = "نعم") —
 * eInvoicing           : "نعم"|"لا" — الفوترة الإلكترونية مطبّقة ومربوطة
 * taxObligationsOnTime : "نعم"|"لا" — التسجيل والإقرارات والسداد ورفع الفواتير في مواعيدها
 * eInvoicingCompliant  : "نعم"|"لا" — أرشفة 6 سنوات + رمز QR + لا فواتير ورقية
 */


/* ═══════════════ الأنواع (TypeScript فقط — لا تغيير في أي قاعدة) ═══════════════ */

export type Severity = "critical" | "high" | "medium" | "low";

/** مدخلات التدقيق — مفاتيح الحقول الـ44 الموثّقة أعلى الملف */
export interface AuditInput {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any; // يبقي دوال applies/isCompliant حرفية كما في المصدر
}

export interface Rule {
  id: string;
  authority: string;
  title: string;
  applies: (d: AuditInput) => boolean;
  isCompliant: (d: AuditInput) => boolean;
  severity: Severity;
  fine: string | null;
  fineConfidence: "high" | "medium" | "low";
  fineNote?: string;
  reference: string;
  sourceUrl: string;
  remediation: string;
  when: string;
}

export interface Violation extends Rule {
  displayedFine: string;
}

export interface ChecklistItem {
  authority: string;
  item: string;
  status: "ok" | "fail" | "na";
}

export interface EngineCounts {
  critical: number;
  high: number;
  medium: number;
  compliant: number;
  [key: string]: number;
}

export interface EngineResult {
  score: number;
  applicable: number;
  compliant: number;
  violations: Violation[];
  checklist: ChecklistItem[];
  counts: EngineCounts;
}

export const RULES: Rule[] = [

  /* ═══════════════ حماية البيانات (سدايا) ═══════════════ */
  {
    id: "PDP-01", authority: "حماية البيانات",
    title: "الإفصاح عن بيانات حساسة أو نشرها بقصد الإضرار أو تحقيق منفعة شخصية",
    applies: (d) => d.collectsData === "نعم" && d.sensitiveData === "نعم",
    isCompliant: (d) => d.sensitiveSafeguards === "نعم",
    severity: "critical",
    fine: "السجن مدة لا تزيد على سنتين وبغرامة لا تزيد على 3,000,000 ريال، أو بإحدى هاتين العقوبتين",
    fineConfidence: "high",
    reference: "نظام حماية البيانات الشخصية — المادة (35/1/أ)",
    sourceUrl: "https://laws.boe.gov.sa/boelaws/laws/lawdetails/b7cfae89-828e-4994-b167-adaa00e37188/1",
    remediation: "الإبلاغ الفوري عن أي تسرب خلال 72 ساعة عبر بوابة حوكمة البيانات، وتوثيق الإجراءات التصحيحية",
    when: "فوري",
  },
  {
    id: "PDP-02", authority: "حماية البيانات",
    title: "نقل البيانات الشخصية خارج المملكة بالمخالفة للمادة (29)",
    applies: (d) => d.collectsData === "نعم" && d.crossBorder === "نعم",
    isCompliant: (d) => d.crossBorderSafeguards === "نعم",
    severity: "critical",
    fine: "السجن مدة لا تزيد على سنة وبغرامة لا تزيد على 1,000,000 ريال، أو بإحدى هاتين العقوبتين",
    fineConfidence: "high",
    reference: "نظام حماية البيانات الشخصية — المادة (35/1/ب) و(29)",
    sourceUrl: "https://laws.boe.gov.sa/boelaws/laws/lawdetails/b7cfae89-828e-4994-b167-adaa00e37188/1",
    remediation: "إعداد تقييم أثر النقل، واستخدام آلية معتمدة (SCCs/BCRs/موافقة صريحة)",
    when: "فوري",
  },
  {
    id: "PDP-03", authority: "حماية البيانات",
    title: "مخالفة عامة لأحكام النظام أو اللوائح دون نص عقابي خاص",
    applies: (d) => d.collectsData === "نعم",
    isCompliant: (d) => d.privacyPolicy === "نعم" && d.consent === "نعم",
    severity: "high",
    fine: "الإنذار أو غرامة لا تزيد على 5,000,000 ريال",
    fineConfidence: "high",
    reference: "نظام حماية البيانات الشخصية — المادة (36/1)",
    sourceUrl: "https://laws.boe.gov.sa/boelaws/laws/lawdetails/b7cfae89-828e-4994-b167-adaa00e37188/1",
    remediation: "نشر سياسة خصوصية متوافقة وآلية موافقة صريحة قابلة للسحب",
    when: "30 يوم",
  },
  {
    id: "PDP-04", authority: "حماية البيانات",
    title: "عدم إشعار سدايا عن تسرب بيانات خلال 72 ساعة",
    applies: (d) => d.collectsData === "نعم",
    isCompliant: (d) => d.dataGovernanceProcess === "نعم",
    severity: "high", fine: null, fineConfidence: "low",
    reference: "اللائحة التنفيذية — المادة (24/1)",
    sourceUrl: "https://dgp.sdaia.gov.sa/wps/portal/pdp/knowledgecenter/details/PDPL2",
    remediation: "إعداد إجراء داخلي موثّق للإبلاغ الفوري عبر بوابة حوكمة البيانات",
    when: "فوري",
  },
  {
    id: "PDP-05", authority: "حماية البيانات",
    title: "عدم تعيين مسؤول حماية بيانات (DPO) عند التعامل مع بيانات حساسة",
    applies: (d) => d.collectsData === "نعم" && d.sensitiveData === "نعم",
    isCompliant: (d) => d.dpo === "نعم",
    severity: "high", fine: null, fineConfidence: "low",
    reference: "النظام — المادة (30) / اللائحة — المادة (32)",
    sourceUrl: "https://dgp.sdaia.gov.sa/wps/portal/pdp/knowledgecenter/details/PDPL2",
    remediation: "تعيين مسؤول حماية بيانات وإصدار قرار تعيين رسمي",
    when: "90 يوم",
  },
  {
    id: "PDP-07", authority: "حماية البيانات",
    title: "عدم إتلاف البيانات فور انتهاء الغرض من جمعها",
    applies: (d) => d.collectsData === "نعم",
    isCompliant: (d) => d.dataGovernanceProcess === "نعم",
    severity: "medium", fine: null, fineConfidence: "low",
    reference: "نظام حماية البيانات الشخصية — المادة (18)",
    sourceUrl: "https://laws.boe.gov.sa/boelaws/laws/lawdetails/b7cfae89-828e-4994-b167-adaa00e37188/1",
    remediation: "وضع سياسة احتفاظ وإتلاف بيانات وجدولتها",
    when: "90 يوم",
  },
  {
    id: "PDP-09", authority: "حماية البيانات",
    title: "عدم التسجيل في البوابة الوطنية لحوكمة البيانات",
    applies: (d) => d.collectsData === "نعم",
    isCompliant: (d) => d.dataGovernanceProcess === "نعم",
    severity: "medium",
    fine: "رسم سنوي ثابت بما لا يتجاوز 100,000 ريال",
    fineConfidence: "high",
    reference: "نظام حماية البيانات الشخصية — المادة (19/2)",
    sourceUrl: "https://laws.boe.gov.sa/boelaws/laws/lawdetails/b7cfae89-828e-4994-b167-adaa00e37188/1",
    remediation: "التسجيل في بوابة حوكمة البيانات وسداد الرسم السنوي",
    when: "30 يوم",
  },

  {
    id: "PDP-06", authority: "حماية البيانات",
    title: "معالجة البيانات الشخصية دون موافقة صاحبها",
    applies: (d) => d.collectsData === "نعم",
    isCompliant: (d) => d.dataGovernanceProcess === "نعم",
    severity: "high",
    fine: null,
    fineConfidence: "low",
    reference: "نظام حماية البيانات الشخصية — المادة (5) — اللائحة التنفيذية المادتان 11 و12",
    sourceUrl: "https://laws.boe.gov.sa/boelaws/laws/lawdetails/b7cfae89-828e-4994-b167-adaa00e37188/1",
    remediation: "إنشاء سجل موافقات يوثق كيف ومتى حُصل على موافقة كل صاحب بيانات بطوابع زمنية",
    when: "30 يوم",
  },
  {
    id: "PDP-08", authority: "حماية البيانات",
    title: "تصوير أو نسخ وثائق الهوية الرسمية دون مسوّغ نظامي",
    applies: (d) => d.collectsData === "نعم",
    isCompliant: (d) => d.dataGovernanceProcess === "نعم",
    severity: "medium",
    fine: null,
    fineConfidence: "low",
    reference: "اللائحة التنفيذية لنظام حماية البيانات الشخصية — المادة (31)",
    sourceUrl: "https://dgp.sdaia.gov.sa/wps/portal/pdp/knowledgecenter/details/PDPL2",
    remediation: "التوقف عن التصوير/النسخ وإتلاف أي نسخ سابقة وتوثيق المسوّغ النظامي عند الضرورة",
    when: "30 يوم",
  },

  /* ═══════════════ قوى ═══════════════ */
  {
    id: "QWA-01", authority: "قوى",
    title: "عقود وسجلات العاملين غير موثّقة بالعربية",
    applies: (d) => d.totalEmployees >= 1,
    isCompliant: (d) => d.laborRecordsCompliant === "نعم",
    severity: "medium", fine: "5,000 ريال", fineConfidence: "high",
    reference: "جدول مخالفات صاحب العمل — البند (1) — المادة (229) من نظام العمل",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "تحديث جميع العقود والسجلات للعربية عبر منصة قوى",
    when: "30 يوم",
  },
  {
    id: "QWA-02", authority: "قوى",
    title: "عدم الاحتفاظ بالسجلات النظامية في مقر العمل",
    applies: (d) => d.totalEmployees >= 1,
    isCompliant: (d) => d.laborRecordsCompliant === "نعم",
    severity: "medium", fine: "5,000 ريال", fineConfidence: "high",
    reference: "جدول مخالفات صاحب العمل — البند (2)",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "حفظ السجلات (الأسماء، الأجور، الحضور، الملفات الطبية) في مقر العمل أو رقمنتها",
    when: "30 يوم",
  },
  {
    id: "HRSD-01", authority: "قوى",
    title: "عقود العمل غير موثّقة إلكترونياً عبر قوى",
    applies: (d) => d.totalEmployees >= 1,
    isCompliant: (d) => d.contracts === "الكل",
    severity: "high",
    fine: "حتى 10,000 ريال (تحديث بيانات) / حتى 5,000 ريال لكل عامل بدون عقد",
    fineConfidence: "medium",
    reference: "جدول المخالفات والعقوبات لنظام العمل (الجدول المعدّل 1447هـ)",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "توثيق عقود جميع الموظفين عبر منصة قوى",
    when: "فوري",
  },
  {
    id: "HRSD-02", authority: "قوى",
    title: "عدم رفع ملف حماية الأجور شهرياً",
    applies: (d) => d.totalEmployees >= 1,
    isCompliant: (d) => d.wageProtection === "نعم",
    severity: "high", fine: "10,000 ريال", fineConfidence: "medium",
    reference: "جدول المخالفات والعقوبات — نظام حماية الأجور",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "رفع ملف الأجور (SIF) شهرياً عبر منصة مدد",
    when: "فوري",
  },
  {
    id: "HRSD-03", authority: "قوى",
    title: "تشغيل عامل غير سعودي دون رخصة عمل سارية",
    applies: (d) => d.nonSaudis >= 1,
    isCompliant: (d) => d.workforceLegalStatus === "نعم",
    severity: "critical", fine: "10,000 ريال", fineConfidence: "medium",
    reference: "جدول المخالفات والعقوبات لنظام العمل",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "تجديد رخص العمل والإقامات عبر قوى / أبشر أعمال",
    when: "فوري",
  },
  {
    id: "HRSD-04", authority: "قوى",
    title: "نسبة التوطين خارج النطاق المطلوب",
    applies: (d) => d.totalEmployees >= 6,
    isCompliant: (d) => d.totalEmployees > 0 && (d.saudis / d.totalEmployees) >= 0.12,
    severity: "high", fine: null, fineConfidence: "low",
    reference: "برنامج نطاقات — قوى (النسبة الفعلية تختلف حسب النشاط، هذا رقم افتراضي للعرض)",
    sourceUrl: "https://www.hrsd.gov.sa",
    remediation: "رفع نسبة التوطين وفق نطاق نشاطك الفعلي في قوى",
    when: "30 يوم",
  },
  {
    id: "HRSD-06", authority: "قوى",
    title: "عدم الاشتراك في التأمينات الاجتماعية",
    applies: (d) => d.totalEmployees >= 1,
    isCompliant: (d) => d.gosi === "نعم",
    severity: "critical", fine: null, fineConfidence: "low",
    reference: "المؤسسة العامة للتأمينات الاجتماعية",
    sourceUrl: "https://www.gosi.gov.sa",
    remediation: "تسجيل المنشأة والموظفين في التأمينات",
    when: "فوري",
  },

  {
    id: "QWA-03", authority: "قوى",
    title: "تقديم معلومات أو بيانات غير صحيحة للحصول على خدمات الوزارة",
    applies: (d) => d.totalEmployees >= 1,
    isCompliant: (d) => d.laborRecordsCompliant === "نعم",
    severity: "high",
    fine: "25,000 ريال",
    fineConfidence: "high",
    reference: "جدول مخالفات صاحب العمل — البند (3)",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "تدقيق جميع البيانات المرفوعة على منصة قوى/مقيم وتصحيح أي معلومة خاطئة",
    when: "فوري",
  },
  {
    id: "QWA-08", authority: "قوى",
    title: "الاحتفاظ بجواز سفر العامل أو إقامته دون موافقته",
    applies: (d) => d.nonSaudis >= 1,
    isCompliant: (d) => d.workerRightsCompliant === "نعم",
    severity: "high",
    fine: "2,000 ريال",
    fineConfidence: "high",
    reference: "جدول مخالفات صاحب العمل — البند (17)",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "إرجاع جميع وثائق العاملين لهم فوراً وتوثيق الإرجاع كتابياً",
    when: "فوري",
  },
  {
    id: "QWA-10", authority: "قوى",
    title: "توظيف عمالة غير سعودية في مهن مقصورة على السعوديين",
    applies: (d) => d.nonSaudis >= 1,
    isCompliant: (d) => d.workforceLegalStatus === "نعم",
    severity: "critical",
    fine: "20,000 ريال",
    fineConfidence: "high",
    reference: "جدول مخالفات صاحب العمل — البند (20)",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "مراجعة قائمة المهن المقصورة على السعوديين وسعودة الوظائف المخالفة",
    when: "فوري",
  },
  {
    id: "QWA-12", authority: "قوى",
    title: "عدم تسليم العامل نسخة من عقد العمل المكتوب",
    applies: (d) => d.totalEmployees >= 1,
    isCompliant: (d) => d.workerRightsCompliant === "نعم",
    severity: "medium",
    fine: "5,000 ريال",
    fineConfidence: "high",
    reference: "جدول مخالفات صاحب العمل — البند (24) — المادة 50 من نظام العمل",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "إصدار عقد عمل موحد عبر منصة قوى وتسليم نسخة للعامل",
    when: "30 يوم",
  },
  {
    id: "QWA-13", authority: "قوى",
    title: "عدم دفع الأجور في مواعيد استحقاقها أو بغير العملة الرسمية",
    applies: (d) => d.totalEmployees >= 1,
    isCompliant: (d) => d.workerRightsCompliant === "نعم",
    severity: "high",
    fine: "5,000 ريال",
    fineConfidence: "high",
    reference: "جدول مخالفات صاحب العمل — البند (29) — المادة 90 من نظام العمل",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "تحويل الرواتب عبر البنوك المعتمدة واحترام مواعيد الاستحقاق",
    when: "فوري",
  },
  {
    id: "QWA-15", authority: "قوى",
    title: "عدم منح يوم راحة أسبوعي أو تجاوز ساعات العمل النظامية",
    applies: (d) => d.totalEmployees >= 1,
    isCompliant: (d) => d.workerRightsCompliant === "نعم",
    severity: "high",
    fine: "10,000 ريال",
    fineConfidence: "high",
    reference: "جدول مخالفات صاحب العمل — البند (31) — المادة 98 من نظام العمل",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "جدولة 48 ساعة عمل أسبوعياً ومنح يوم راحة وحساب الأجر الإضافي نظامياً",
    when: "30 يوم",
  },
  {
    id: "QWA-17", authority: "قوى",
    title: "عدم منح المرأة العاملة إجازة الوضع المقررة نظاماً",
    applies: (d) => d.totalEmployees >= 1 && d.maternityLeave !== "لا ينطبق",
    isCompliant: (d) => d.workerRightsCompliant === "نعم",
    severity: "medium",
    fine: "1,000 ريال",
    fineConfidence: "high",
    reference: "جدول المخالفات — فئة المخالفات الجسيمة (تعديلات 2025)",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "منح العاملة إجازة وضع 10 أسابيع وإثباتها في منصة قوى",
    when: "30 يوم",
  },
  {
    id: "QWA-20", authority: "قوى",
    title: "عدم تشكيل لجنة للتحقيق في حالات التعديات السلوكية",
    applies: (d) => d.totalEmployees >= 5,
    isCompliant: (d) => d.workerRightsCompliant === "نعم",
    severity: "medium",
    fine: "1,000 - 3,000 ريال",
    fineConfidence: "high",
    reference: "جدول المخالفات — تعديلات 2025",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "تشكيل لجنة تحقيق بقرار إداري وتحديد آلية استقبال البلاغات",
    when: "90 يوم",
  },
  {
    id: "QWA-23", authority: "قوى",
    title: "ترك العامل للعمل لدى الغير خلافاً لأحكام النظام",
    applies: (d) => d.nonSaudis >= 1,
    isCompliant: (d) => d.workforceLegalStatus === "نعم",
    severity: "high",
    fine: "10,000 - 20,000 ريال",
    fineConfidence: "high",
    reference: "جدول المخالفات — فئة المخالفات العامة (تعديلات 2025)",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "تفعيل خدمة التتبع عبر وزارة الداخلية وإبلاغ الجهة المختصة",
    when: "فوري",
  },
  {
    id: "QWA-24", authority: "قوى",
    title: "عدم توعية العامل المستقدم بواجباته وحقوقه النظامية",
    applies: (d) => d.nonSaudis >= 1,
    isCompliant: (d) => d.workerRightsCompliant === "نعم",
    severity: "medium",
    fine: "3,000 ريال + إنذار",
    fineConfidence: "high",
    reference: "جدول المخالفات — فئة المخالفات غير الجسيمة (تعديلات 2025)",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "تسليم العامل نسخة من عقده مترجمة وتوثيق التوعية في ملفه",
    when: "30 يوم",
  },
  {
    id: "QWA-28", authority: "قوى",
    title: "عدم وجود لائحة تنظيمية للمنشأة والالتزام بها",
    applies: (d) => d.totalEmployees >= 10,
    isCompliant: (d) => d.laborRecordsCompliant === "نعم",
    severity: "medium",
    fine: "10,000 ريال",
    fineConfidence: "high",
    reference: "جدول المخالفات — البند (12)",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "إصدار لائحة تنظيمية داخلية وفق النموذج المعتمد ونشرها على العاملين",
    when: "90 يوم",
  },
  {
    id: "QWA-29", authority: "قوى",
    title: "عدم فتح ملف للمنشأة في مكتب العمل أو عدم تحديث بياناتها",
    applies: (d) => d.totalEmployees >= 1,
    isCompliant: (d) => d.laborRecordsCompliant === "نعم",
    severity: "high",
    fine: "10,000 ريال",
    fineConfidence: "high",
    reference: "جدول المخالفات — البند (13)",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "فتح ملف منشأة في مكتب العمل وتحديث البيانات دورياً عبر منصة قوى",
    when: "30 يوم",
  },
  {
    id: "QWA-30", authority: "قوى",
    title: "عدم الالتزام بضوابط الإعلان عن الشواغر الوظيفية",
    applies: (d) => d.totalEmployees >= 1,
    isCompliant: (d) => d.laborRecordsCompliant === "نعم",
    severity: "low",
    fine: "5,000 ريال",
    fineConfidence: "high",
    reference: "جدول المخالفات — البند المتعلق بضوابط الإعلان عن الشواغر",
    sourceUrl: "https://www.hrsd.gov.sa/knowledge-centre/decisions-and-regulations/regulation-and-procedures",
    remediation: "الالتزام بآلية الإعلان المعتمدة واستخدام منصات التوظيف المعتمدة",
    when: "90 يوم",
  },

  /* ═══════════════ بلدي ═══════════════ */
  {
    id: "BAL-01", authority: "بلدي",
    title: "الرخصة البلدية غير سارية",
    applies: (d) => d.locationType !== "اونلاين",
    isCompliant: (d) => d.license === "سارية",
    severity: "critical", fine: null,
    fineNote: "حتى 500,000 ريال (1,000,000 للمخالفة الجسيمة) + إغلاق حتى أسبوعين + إلغاء ترخيص حتى سنتين",
    fineConfidence: "low",
    reference: "لائحة الجزاءات عن المخالفات البلدية",
    sourceUrl: "https://laws.boe.gov.sa/BoeLaws/Laws/LawDetails/921c3d40-85cd-4f5e-aa97-aca900b92c72/1",
    remediation: "إصدار أو تجديد الرخصة البلدية عبر منصة بلدي",
    when: "فوري",
  },
  {
    id: "BAL-02", authority: "بلدي",
    title: "لوحة المحل غير مرخّصة",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.signage === "مرخصة",
    severity: "high", fine: null, fineConfidence: "low",
    reference: "جدول المخالفات والجزاءات البلدية",
    sourceUrl: "https://momah.gov.sa/ar/node/16483",
    remediation: "تقديم طلب ترخيص لوحة عبر منصة بلدي",
    when: "30 يوم",
  },
  {
    id: "BAL-04", authority: "بلدي",
    title: "عقد الإيجار غير موثّق",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.rentDocumented === "نعم" || d.rentDocumented === "ملك",
    severity: "medium", fine: null, fineConfidence: "low",
    reference: "منصة إيجار",
    sourceUrl: "https://momah.gov.sa/ar/node/16483",
    remediation: "توثيق عقد الإيجار عبر منصة إيجار",
    when: "90 يوم",
  },

  {
    id: "BAL-05", authority: "بلدي",
    title: "مزاولة نشاط غير مطابق لما تم الترخيص له",
    applies: (d) => d.locationType !== "اونلاين",
    isCompliant: (d) => d.baladiLicensing === "نعم",
    severity: "high",
    fine: "10,000 - 50,000 ريال",
    fineConfidence: "high",
    reference: "جدول الجزاءات عن المخالفات البلدية — بند التراخيص",
    sourceUrl: "https://balady.gov.sa/sites/default/files/2022-12/%D8%AC%D8%AF%D9%88%D9%84%20%D8%A7%D9%84%D9%85%D8%AE%D8%A7%D9%84%D9%81%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%AC%D8%B2%D8%A7%D8%A1%D8%A7%D8%AA%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D9%8A%D8%A9.pdf",
    remediation: "تعديل الترخيص عبر منصة بلدي لإضافة النشاط، والحصول على موافقة الجهات الرقابية",
    when: "فوري",
  },
  {
    id: "BAL-06", authority: "بلدي",
    title: "غياب رمز الاستجابة السريع (QR) الخاص بالمنشأة",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.baladiOperational === "نعم",
    severity: "medium",
    fine: "1,000 - 5,000 ريال",
    fineConfidence: "high",
    reference: "جدول الجزاءات عن المخالفات البلدية — فئة اللوحات التجارية",
    sourceUrl: "https://balady.gov.sa/sites/default/files/2022-12/%D8%AC%D8%AF%D9%88%D9%84%20%D8%A7%D9%84%D9%85%D8%AE%D8%A7%D9%84%D9%81%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%AC%D8%B2%D8%A7%D8%A1%D8%A7%D8%AA%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D9%8A%D8%A9.pdf",
    remediation: "طباعة رمز QR من منصة بلدي ووضعه في مدخل المنشأة",
    when: "30 يوم",
  },
  {
    id: "BAL-07", authority: "بلدي",
    title: "العمل خارج الأوقات المسموح بها دون تصريح",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.baladiOperational === "نعم",
    severity: "medium",
    fine: "1,000 - 5,000 ريال",
    fineConfidence: "high",
    reference: "جدول الجزاءات عن المخالفات البلدية",
    sourceUrl: "https://balady.gov.sa/sites/default/files/2022-12/%D8%AC%D8%AF%D9%88%D9%84%20%D8%A7%D9%84%D9%85%D8%AE%D8%A7%D9%84%D9%81%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%AC%D8%B2%D8%A7%D8%A1%D8%A7%D8%AA%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D9%8A%D8%A9.pdf",
    remediation: "الالتزام بأوقات العمل الرسمية أو الحصول على تصريح عمل خارج الأوقات",
    when: "30 يوم",
  },
  {
    id: "BAL-08", authority: "بلدي",
    title: "الإهمال في التعقيم والتنظيف وتراكم النفايات",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.facilityHygiene === "نعم",
    severity: "medium",
    fine: "200 - 1,000 ريال",
    fineConfidence: "high",
    reference: "جدول الجزاءات عن المخالفات البلدية — فئة الصحة العامة والنظافة",
    sourceUrl: "https://balady.gov.sa/sites/default/files/2022-12/%D8%AC%D8%AF%D9%88%D9%84%20%D8%A7%D9%84%D9%85%D8%AE%D8%A7%D9%84%D9%81%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%AC%D8%B2%D8%A7%D8%A1%D8%A7%D8%AA%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D9%8A%D8%A9.pdf",
    remediation: "جدولة تنظيف دورية والتعاقد مع شركات نظافة مرخصة",
    when: "30 يوم",
  },
  {
    id: "BAL-09", authority: "بلدي",
    title: "رمي النفايات في غير الأماكن المخصصة",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.facilityHygiene === "نعم",
    severity: "medium",
    fine: "200 - 1,000 ريال",
    fineConfidence: "high",
    reference: "جدول الجزاءات عن المخالفات البلدية — فئة النظافة العامة",
    sourceUrl: "https://balady.gov.sa/sites/default/files/2022-12/%D8%AC%D8%AF%D9%88%D9%84%20%D8%A7%D9%84%D9%85%D8%AE%D8%A7%D9%84%D9%81%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%AC%D8%B2%D8%A7%D8%A1%D8%A7%D8%AA%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D9%8A%D8%A9.pdf",
    remediation: "استخدام الحاويات المخصصة والتعاقد مع مقاول نظافة معتمد",
    when: "30 يوم",
  },
  {
    id: "BAL-10", authority: "بلدي",
    title: "تشغيل عمالة دون شهادات صحية أو استخدام الأرصفة دون تصريح",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType) && d.totalEmployees >= 1,
    isCompliant: (d) => d.workerHealthCerts === "نعم",
    severity: "medium",
    fine: "200 - 1,000 ريال",
    fineConfidence: "high",
    reference: "جدول الجزاءات عن المخالفات البلدية — فئة المخالفات المنخفضة",
    sourceUrl: "https://balady.gov.sa/sites/default/files/2022-12/%D8%AC%D8%AF%D9%88%D9%84%20%D8%A7%D9%84%D9%85%D8%AE%D8%A7%D9%84%D9%81%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%AC%D8%B2%D8%A7%D8%A1%D8%A7%D8%AA%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D9%8A%D8%A9.pdf",
    remediation: "إصدار شهادة صحية لكل عامل وعدم استخدام الأرصفة دون تصريح",
    when: "30 يوم",
  },
  {
    id: "BAL-11", authority: "بلدي",
    title: "عدم توفير المناشف الورقية أو حاويات النفايات المغطاة",
    applies: (d) => ["مطعم", "تجميل"].includes(d.activity) && d.locationType !== "اونلاين",
    isCompliant: (d) => d.facilityHygiene === "نعم",
    severity: "low",
    fine: "400 - 2,000 ريال",
    fineConfidence: "high",
    reference: "جدول الجزاءات عن المخالفات البلدية — فئة المخالفات الخدمية",
    sourceUrl: "https://balady.gov.sa/sites/default/files/2022-12/%D8%AC%D8%AF%D9%88%D9%84%20%D8%A7%D9%84%D9%85%D8%AE%D8%A7%D9%84%D9%81%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%AC%D8%B2%D8%A7%D8%A1%D8%A7%D8%AA%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D9%8A%D8%A9.pdf",
    remediation: "توفير مستلزمات النظافة واستخدام حاويات نفايات مغطاة",
    when: "30 يوم",
  },
  {
    id: "BAL-12", authority: "بلدي",
    title: "عدم توفير وسائل الدفع الإلكتروني أو ملصقاتها",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.baladiOperational === "نعم",
    severity: "medium",
    fine: "200 - 1,000 ريال",
    fineConfidence: "high",
    reference: "جدول الجزاءات عن المخالفات البلدية — فئة الدفع الإلكتروني",
    sourceUrl: "https://balady.gov.sa/sites/default/files/2022-12/%D8%AC%D8%AF%D9%88%D9%84%20%D8%A7%D9%84%D9%85%D8%AE%D8%A7%D9%84%D9%81%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%AC%D8%B2%D8%A7%D8%A1%D8%A7%D8%AA%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D9%8A%D8%A9.pdf",
    remediation: "تفعيل أجهزة نقاط البيع (POS) ووضع ملصقات الدفع الإلكتروني بمكان واضح",
    when: "30 يوم",
  },
  {
    id: "BAL-13", authority: "بلدي",
    title: "تركيب لوحة إعلانية دون ترخيص",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.baladiOperational === "نعم",
    severity: "medium",
    fine: "1,000 ريال / لوحة",
    fineConfidence: "high",
    reference: "جدول الجزاءات عن المخالفات البلدية — فئة اللوحات الدعائية",
    sourceUrl: "https://balady.gov.sa/sites/default/files/2022-12/%D8%AC%D8%AF%D9%88%D9%84%20%D8%A7%D9%84%D9%85%D8%AE%D8%A7%D9%84%D9%81%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%AC%D8%B2%D8%A7%D8%A1%D8%A7%D8%AA%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D9%8A%D8%A9.pdf",
    remediation: "إصدار ترخيص لوحة إعلانية من البلدية والالتزام بالاشتراطات الفنية",
    when: "30 يوم",
  },
  {
    id: "BAL-14", authority: "بلدي",
    title: "تقديم منتجات التبغ دون الحصول على ترخيص",
    applies: (d) => ["تجزئة", "مطعم"].includes(d.activity) && d.tobaccoLicense !== "لا ينطبق",
    isCompliant: (d) => d.tobaccoLicense === "نعم",
    severity: "high",
    fine: "مضاعفة الغرامة + إغلاق المحطة شهر في المرة الثانية",
    fineConfidence: "high",
    reference: "جدول الجزاءات عن المخالفات البلدية — بند منتجات التبغ",
    sourceUrl: "https://balady.gov.sa/sites/default/files/2022-12/%D8%AC%D8%AF%D9%88%D9%84%20%D8%A7%D9%84%D9%85%D8%AE%D8%A7%D9%84%D9%81%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%AC%D8%B2%D8%A7%D8%A1%D8%A7%D8%AA%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D9%8A%D8%A9.pdf",
    remediation: "الحصول على ترخيص بيع التبغ من الجهة المختصة وعدم تقديمه لمن هم دون 18 سنة",
    when: "فوري",
  },
  {
    id: "BAL-15", authority: "بلدي",
    title: "القيام بأعمال طبية جلدية بالوجه أو الرأس دون ترخيص",
    applies: (d) => d.activity === "تجميل",
    isCompliant: (d) => d.salonLicensedProcedures === "نعم",
    severity: "high",
    fine: "1,000 - 5,000 ريال",
    fineConfidence: "high",
    reference: "جدول الجزاءات عن المخالفات البلدية — فئة المنشآت الصحية",
    sourceUrl: "https://balady.gov.sa/sites/default/files/2022-12/%D8%AC%D8%AF%D9%88%D9%84%20%D8%A7%D9%84%D9%85%D8%AE%D8%A7%D9%84%D9%81%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%AC%D8%B2%D8%A7%D8%A1%D8%A7%D8%AA%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D9%8A%D8%A9.pdf",
    remediation: "الحصول على ترخيص من وزارة الصحة وهيئة التخصصات والعمل في منشأة مرخصة صحياً",
    when: "فوري",
  },
  {
    id: "BAL-16", authority: "بلدي",
    title: "تصنيع أو ابتكار خلطات تجميلية بدون ترخيص",
    applies: (d) => d.activity === "تجميل",
    isCompliant: (d) => d.salonLicensedProcedures === "نعم",
    severity: "high",
    fine: "2,000 - 10,000 ريال / خلطة + إغلاق أسبوع",
    fineConfidence: "high",
    reference: "جدول الجزاءات عن المخالفات البلدية — فئة المنشآت الصحية",
    sourceUrl: "https://balady.gov.sa/sites/default/files/2022-12/%D8%AC%D8%AF%D9%88%D9%84%20%D8%A7%D9%84%D9%85%D8%AE%D8%A7%D9%84%D9%81%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%AC%D8%B2%D8%A7%D8%A1%D8%A7%D8%AA%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D9%8A%D8%A9.pdf",
    remediation: "الحصول على ترخيص من هيئة الغذاء والدواء والتسجيل كمصنع مستحضرات",
    when: "فوري",
  },
  {
    id: "BAL-17", authority: "بلدي",
    title: "إقامة فعالية عامة بدون تصريح من البلدية",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType) && d.eventPermit !== "لا ينطبق",
    isCompliant: (d) => d.eventPermit === "نعم",
    severity: "medium",
    fine: "5,000 ريال",
    fineConfidence: "high",
    reference: "جدول الجزاءات عن المخالفات البلدية — فئة الأنشطة الترفيهية",
    sourceUrl: "https://balady.gov.sa/sites/default/files/2022-12/%D8%AC%D8%AF%D9%88%D9%84%20%D8%A7%D9%84%D9%85%D8%AE%D8%A7%D9%84%D9%81%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%AC%D8%B2%D8%A7%D8%A1%D8%A7%D8%AA%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D9%8A%D8%A9.pdf",
    remediation: "التقدم بطلب تصريح فعالية قبل 30 يوماً واستيفاء اشتراطات السلامة",
    when: "فوري",
  },

  /* ═══════════════ الغذاء والدواء (SFDA) ═══════════════ */
  {
    id: "SFDA-01", authority: "الغذاء والدواء",
    title: "عدم استيفاء الاشتراطات الصحية لمنشأة غذائية",
    applies: (d) => ["مطعم"].includes(d.activity) && d.locationType !== "اونلاين",
    isCompliant: (d) => d.health === "نعم",
    severity: "high", fine: null, fineConfidence: "low",
    reference: "جدول تصنيف مخالفات نظام الغذاء ولائحته التنفيذية (محدّث)",
    sourceUrl: "https://istitlaa.ncc.gov.sa/ar/health/sfda/ViolationsPenaltiesClassificationFoodLaw/Pages/default.aspx",
    remediation: "استيفاء الاشتراطات الصحية المنشورة لنشاطك (فصل الأغذية، حفظ الحرارة، النظافة الشخصية)",
    when: "30 يوم",
  },
  {
    id: "SFDA-02", authority: "الغذاء والدواء",
    title: "عرض منتجات منتهية الصلاحية أو دون بطاقة بيانات غذائية",
    applies: (d) => ["تجزئة", "مطعم"].includes(d.activity) && d.locationType !== "اونلاين",
    isCompliant: (d) => d.foodLabelingCompliant === "نعم",
    severity: "high", fine: null, fineConfidence: "low",
    reference: "جدول تصنيف مخالفات نظام الغذاء",
    sourceUrl: "https://istitlaa.ncc.gov.sa/ar/health/sfda/ViolationsPenaltiesClassificationFoodLaw/Pages/default.aspx",
    remediation: "مراجعة تواريخ الصلاحية دورياً والتأكد من بطاقات البيانات بالعربية والإنجليزية",
    when: "فوري",
  },
  {
    id: "SFDA-04", authority: "الغذاء والدواء",
    title: "ممارسة النشاط الغذائي دون الحصول على ترخيص المنشأة من الهيئة",
    applies: (d) => d.activity === "مطعم" && d.locationType !== "اونلاين",
    isCompliant: (d) => d.foodLicensingCompliant === "نعم",
    severity: "high",
    fine: "حتى 50,000 ريال + إغلاق المنشأة حتى إصدار الترخيص",
    fineConfidence: "high",
    reference: "نظام الغذاء — جدول تصنيف المخالفات (2/1/1)",
    sourceUrl: "https://istitlaa.ncc.gov.sa/ar/health/sfda/ViolationsPenaltiesClassificationFoodLaw/Pages/default.aspx",
    remediation: "التقدم بطلب ترخيص المنشأة عبر منصة بلدي واستيفاء اشتراطات الترخيص",
    when: "فوري",
  },
  {
    id: "SFDA-11", authority: "الغذاء والدواء",
    title: "عدم وجود ترميز صحي (باركود) أو بيانات ملصقة بشكل صحيح على المنتجات",
    applies: (d) => ["تجزئة", "مطعم"].includes(d.activity) && d.locationType !== "اونلاين",
    isCompliant: (d) => d.foodLabelingCompliant === "نعم",
    severity: "medium",
    fine: "حتى 1,000,000 ريال",
    fineConfidence: "high",
    reference: "نظام الغذاء — جدول تصنيف المخالفات (رصد SFDA لـ146 منشأة)",
    sourceUrl: "https://www.sfda.gov.sa/en/news/86316",
    remediation: "الالتزام باشتراطات الملصق: المكونات، الوزن، بلد المنشأ، تاريخ الصلاحية، باركود GS1",
    when: "30 يوم",
  },
  {
    id: "SFDA-12", authority: "الغذاء والدواء",
    title: "استخدام مواد أولية منتهية الصلاحية أو تظهر عليها علامات التلف",
    applies: (d) => d.activity === "مطعم",
    isCompliant: (d) => d.foodSafetyPractices === "نعم",
    severity: "high",
    fine: "10,000 - 50,000 ريال",
    fineConfidence: "high",
    reference: "نظام الغذاء — اللائحة التنفيذية (6/7)",
    sourceUrl: "https://www.sfda.gov.sa/sites/default/files/2021-06/Implementing-Regulations-of-Food-Law-En.pdf",
    remediation: "فحص دوري للمواد الأولية، تطبيق FIFO، فصل وإتلاف المواد التالفة بسجلات موثّقة",
    when: "فوري",
  },
  {
    id: "SFDA-13", authority: "الغذاء والدواء",
    title: "تلوث الغذاء بالميكروبات أو السموم الممرضة في المنشأة",
    applies: (d) => d.activity === "مطعم",
    isCompliant: (d) => d.foodSafetyPractices === "نعم",
    severity: "high",
    fine: "5,000 - 10,000 ريال",
    fineConfidence: "high",
    reference: "نظام الغذاء — اللائحة التنفيذية (7/2)",
    sourceUrl: "https://www.sfda.gov.sa/sites/default/files/2021-06/Implementing-Regulations-of-Food-Law-En.pdf",
    remediation: "فحوصات ميكروبيولوجية دورية، تعقيم المعدات، تطبيق نظام HACCP",
    when: "30 يوم",
  },
  {
    id: "SFDA-23", authority: "الغذاء والدواء",
    title: "انخفاض مستوى النظافة في الثلاجات أو الأحواض أو المرافق الصحية",
    applies: (d) => d.activity === "مطعم",
    isCompliant: (d) => d.facilityHygiene === "نعم",
    severity: "medium",
    fine: "500 - 5,000 ريال",
    fineConfidence: "high",
    reference: "نظام الغذاء — اللائحة التنفيذية (5/9، 5/12)",
    sourceUrl: "https://www.sfda.gov.sa/sites/default/files/2021-06/Implementing-Regulations-of-Food-Law-En.pdf",
    remediation: "جدولة تنظيف دورية موثّقة بسجلات وتدريب العاملين على استخدام منظفات معتمدة",
    when: "30 يوم",
  },
  {
    id: "SFDA-24", authority: "الغذاء والدواء",
    title: "تسرب في شبكات الصرف الصحي داخل المنشأة الغذائية",
    applies: (d) => d.activity === "مطعم",
    isCompliant: (d) => d.facilityHygiene === "نعم",
    severity: "medium",
    fine: "1,000 - 4,000 ريال",
    fineConfidence: "high",
    reference: "نظام الغذاء — اللائحة التنفيذية (4/2)",
    sourceUrl: "https://www.sfda.gov.sa/sites/default/files/2021-06/Implementing-Regulations-of-Food-Law-En.pdf",
    remediation: "إصلاح فوري لأي تسرب والتعاقد مع مقاول صيانة معتمد للفحص الدوري",
    when: "فوري",
  },
  {
    id: "SFDA-25", authority: "الغذاء والدواء",
    title: "عدم وجود ميزان حرارة أو مقياس حموضة أو جهاز فحص زيت الطعام",
    applies: (d) => d.activity === "مطعم",
    isCompliant: (d) => d.foodSafetyPractices === "نعم",
    severity: "low",
    fine: "1,000 - 5,000 ريال",
    fineConfidence: "high",
    reference: "نظام الغذاء — اللائحة التنفيذية (3/2)",
    sourceUrl: "https://www.sfda.gov.sa/sites/default/files/2021-06/Implementing-Regulations-of-Food-Law-En.pdf",
    remediation: "توفير الأجهزة المعتمدة، معايرتها دورياً، وتوثيق القراءات في سجلات",
    when: "30 يوم",
  },
  {
    id: "SFDA-26", authority: "الغذاء والدواء",
    title: "استخدام حاويات أو أوعية غير نظيفة أو غير مناسبة للمواد الغذائية",
    applies: (d) => d.activity === "مطعم",
    isCompliant: (d) => d.foodSafetyPractices === "نعم",
    severity: "low",
    fine: "500 - 1,000 ريال",
    fineConfidence: "high",
    reference: "نظام الغذاء — اللائحة التنفيذية",
    sourceUrl: "https://www.sfda.gov.sa/sites/default/files/2021-06/Implementing-Regulations-of-Food-Law-En.pdf",
    remediation: "استخدام حاويات مخصصة للغذاء (food-grade)، تعقيمها دورياً، استبدال التالف",
    when: "30 يوم",
  },
  {
    id: "SFDA-29", authority: "الغذاء والدواء",
    title: "عدم وجود سجل رقابة صحية داخلي أو عدم إظهاره للمختصين",
    applies: (d) => d.activity === "مطعم",
    isCompliant: (d) => d.healthRecordsAndCooperation === "نعم",
    severity: "medium",
    fine: "2,000 ريال",
    fineConfidence: "high",
    reference: "نظام الغذاء — اللائحة التنفيذية",
    sourceUrl: "https://www.sfda.gov.sa/sites/default/files/2021-06/Implementing-Regulations-of-Food-Law-En.pdf",
    remediation: "إنشاء سجل رقابة صحية يومي وتعيين مسؤول لتحديثه بانتظام",
    when: "30 يوم",
  },
  {
    id: "SFDA-30", authority: "الغذاء والدواء",
    title: "عدم إبلاغ الهيئة عند حدوث تغيير في المنشأة (نشاط/موقع/ملكية/توقف)",
    applies: (d) => d.activity === "مطعم",
    isCompliant: (d) => d.healthRecordsAndCooperation === "نعم",
    severity: "medium",
    fine: "5,000 ريال",
    fineConfidence: "high",
    reference: "نظام الغذاء — جدول تصنيف المخالفات",
    sourceUrl: "https://istitlaa.ncc.gov.sa/ar/health/sfda/foodviolationspenalties/Documents/",
    remediation: "إبلاغ الهيئة خلال 30 يوم من أي تغيير وتحديث النظام الإلكتروني",
    when: "30 يوم",
  },

  {
    id: "SFDA-06", authority: "الغذاء والدواء",
    title: "تداول منتج غذائي غير مسجل لدى الهيئة",
    applies: (d) => ["مطعم", "تجزئة"].includes(d.activity),
    isCompliant: (d) => d.foodLicensingCompliant === "نعم",
    severity: "high",
    fine: "حتى 50,000 ريال",
    fineConfidence: "high",
    reference: "نظام الغذاء — جدول تصنيف المخالفات (2/1/6)",
    sourceUrl: "https://istitlaa.ncc.gov.sa/ar/health/sfda/ViolationsPenaltiesClassificationFoodLaw/Pages/default.aspx",
    remediation: "التسجيل في نظام 'غذاء' قبل الاستيراد أو العرض والحصول على رقم تسجيل لكل منتج",
    when: "30 يوم",
  },
  {
    id: "SFDA-09", authority: "الغذاء والدواء",
    title: "مزاولة نشاط إضافي غير مدرج بالترخيص",
    applies: (d) => d.activity === "مطعم",
    isCompliant: (d) => d.baladiLicensing === "نعم",
    severity: "medium",
    fine: "10,000 ريال",
    fineConfidence: "high",
    reference: "نظام الغذاء — جدول تصنيف المخالفات (2/2)",
    sourceUrl: "https://istitlaa.ncc.gov.sa/ar/health/sfda/ViolationsPenaltiesClassificationFoodLaw/Pages/default.aspx",
    remediation: "تعديل الترخيص لإضافة النشاط واستيفاء اشتراطاته",
    when: "30 يوم",
  },
  {
    id: "SFDA-14", authority: "الغذاء والدواء",
    title: "استخدام إضافات غذائية مخالفة للوائح الفنية",
    applies: (d) => d.activity === "مطعم",
    isCompliant: (d) => d.foodSafetyPractices === "نعم",
    severity: "high",
    fine: "10,000 - 20,000 ريال",
    fineConfidence: "high",
    reference: "نظام الغذاء — اللائحة التنفيذية (7/5)",
    sourceUrl: "https://www.sfda.gov.sa/sites/default/files/2021-06/Implementing-Regulations-of-Food-Law-En.pdf",
    remediation: "الرجوع لقائمة الإضافات المسموحة من الهيئة وفحص كل دفعة قبل الاستخدام",
    when: "فوري",
  },
  {
    id: "SFDA-27", authority: "الغذاء والدواء",
    title: "وجود مواد غريبة أو غير مرغوبة في المواد الغذائية",
    applies: (d) => d.activity === "مطعم",
    isCompliant: (d) => d.foodSafetyPractices === "نعم",
    severity: "high",
    fine: "5,000 - 10,000 ريال",
    fineConfidence: "high",
    reference: "نظام الغذاء — اللائحة التنفيذية (7/4)",
    sourceUrl: "https://www.sfda.gov.sa/sites/default/files/2021-06/Implementing-Regulations-of-Food-Law-En.pdf",
    remediation: "فحص المواد قبل الاستخدام واستخدام مصافي وتوثيق أي حالة شاذة",
    when: "فوري",
  },
  {
    id: "SFDA-28", authority: "الغذاء والدواء",
    title: "منع أو عرقلة عمل المختصين بالرقابة الصحية",
    applies: (d) => ["مطعم", "تجزئة"].includes(d.activity) && d.locationType !== "اونلاين",
    isCompliant: (d) => d.healthRecordsAndCooperation === "نعم",
    severity: "high",
    fine: "1,000 ريال + مضاعفة + إغلاق محتمل",
    fineConfidence: "high",
    reference: "نظام الغذاء — اللائحة التنفيذية",
    sourceUrl: "https://www.sfda.gov.sa/sites/default/files/2021-06/Implementing-Regulations-of-Food-Law-En.pdf",
    remediation: "التعاون الكامل مع المفتشين وتخصيص مسؤول للرقابة الصحية",
    when: "فوري",
  },

  /* ═══════════════ الزكاة والضريبة (زاتكا) ═══════════════ */
  {
    id: "ZAT-01", authority: "الزكاة والضريبة",
    title: "الفوترة الإلكترونية غير مطبّقة أو غير مربوطة بالهيئة",
    applies: (d) => d.vatRegistered === "نعم",
    isCompliant: (d) => d.eInvoicing === "نعم",
    severity: "high",
    fine: "5,000 - 10,000 ريال (تصاعدياً عند التكرار)",
    fineConfidence: "medium",
    reference: "الدليل الإرشادي لتصنيف مخالفات ضريبة القيمة المضافة",
    sourceUrl: "https://zatca.gov.sa/ar/E-Invoicing/Introduction/Guidelines/Documents/E-Invoice%20VAT.pdf",
    remediation: "تطبيق حل فوترة إلكترونية معتمد ومربوط بالهيئة (المرحلة الثانية)",
    when: "30 يوم",
  },
  {
    id: "ZAT-13", authority: "الزكاة والضريبة",
    title: "عدم مشاركة الفواتير الإلكترونية مع الهيئة في الوقت المحدد",
    applies: (d) => d.vatRegistered === "نعم" && d.eInvoicing === "نعم",
    isCompliant: (d) => d.taxObligationsOnTime === "نعم",
    severity: "medium",
    fine: "1,000 ريال/يوم عن كل فاتورة متأخرة (تقديري)",
    fineConfidence: "medium",
    reference: "الدليل الإرشادي لتصنيف مخالفات ضريبة القيمة المضافة",
    sourceUrl: "https://zatca.gov.sa/ar/E-Invoicing/Introduction/Guidelines/Documents/E-Invoice%20VAT.pdf",
    remediation: "مراجعة إعدادات المزامنة التلقائية مع أنظمة زاتكا",
    when: "فوري",
  },
  {
    id: "ZAT-17", authority: "الزكاة والضريبة",
    title: "عدم الاحتفاظ بالسجلات الضريبية والمحاسبية",
    applies: (d) => d.vatRegistered === "نعم",
    isCompliant: (d) => d.eInvoicingCompliant === "نعم",
    severity: "medium", fine: null, fineConfidence: "medium",
    reference: "اللائحة التنفيذية لنظام ضريبة القيمة المضافة",
    sourceUrl: "https://zatca.gov.sa/ar/RulesRegulations/Taxes/Documents/",
    remediation: "الاحتفاظ بالسجلات والفواتير لمدة لا تقل عن 6 سنوات",
    when: "90 يوم",
  },

  {
    id: "ZAT-02", authority: "الزكاة والضريبة",
    title: "عدم التسجيل في ضريبة القيمة المضافة خلال المدة النظامية",
    applies: (d) => d.vatRegistered === "نعم",
    isCompliant: (d) => d.taxObligationsOnTime === "نعم",
    severity: "high",
    fine: "10,000 ريال",
    fineConfidence: "high",
    reference: "نظام ضريبة القيمة المضافة — جدول العقوبات والغرامات",
    sourceUrl: "https://zatca.gov.sa/ar/RulesRegulations/VAT/Pages/Penalties.aspx",
    remediation: "التسجيل الفوري عبر موقع زاتكا عند بلوغ حد التسجيل الإلزامي",
    when: "فوري",
  },
  {
    id: "ZAT-03", authority: "الزكاة والضريبة",
    title: "عدم تقديم الإقرار الضريبي خلال المدة النظامية",
    applies: (d) => d.vatRegistered === "نعم",
    isCompliant: (d) => d.taxObligationsOnTime === "نعم",
    severity: "high",
    fine: "5% - 25% من قيمة الضريبة التي كان يتعين الإقرار بها",
    fineConfidence: "high",
    reference: "نظام ضريبة القيمة المضافة — جدول العقوبات",
    sourceUrl: "https://zatca.gov.sa/ar/RulesRegulations/VAT/Pages/Penalties.aspx",
    remediation: "تقديم الإقرار في الموعد عبر موقع زاتكا وتفعيل التذكيرات التلقائية",
    when: "فوري",
  },
  {
    id: "ZAT-04", authority: "الزكاة والضريبة",
    title: "عدم سداد الضريبة المستحقة خلال المدة النظامية",
    applies: (d) => d.vatRegistered === "نعم",
    isCompliant: (d) => d.taxObligationsOnTime === "نعم",
    severity: "high",
    fine: "5% من قيمة الضريبة غير المسددة عن كل شهر أو جزء منه",
    fineConfidence: "high",
    reference: "نظام ضريبة القيمة المضافة — جدول العقوبات",
    sourceUrl: "https://zatca.gov.sa/ar/RulesRegulations/VAT/Pages/Penalties.aspx",
    remediation: "سداد الضريبة مع الإقرار وتفعيل السداد التلقائي",
    when: "فوري",
  },
  {
    id: "ZAT-08", authority: "الزكاة والضريبة",
    title: "عدم حفظ الفواتير الإلكترونية",
    applies: (d) => d.vatRegistered === "نعم" && d.eInvoicing === "نعم",
    isCompliant: (d) => d.eInvoicingCompliant === "نعم",
    severity: "medium",
    fine: "5,000 - 50,000 ريال",
    fineConfidence: "high",
    reference: "نظام الفوترة الإلكترونية",
    sourceUrl: "https://zatca.gov.sa/ar/RulesRegulations/VAT/Pages/Penalties.aspx",
    remediation: "حفظ الفواتير إلكترونياً لمدة 6 سنوات واستخدام نظام أرشفة آمن",
    when: "90 يوم",
  },
  {
    id: "ZAT-11", authority: "الزكاة والضريبة",
    title: "إصدار فاتورة ضريبية مبسطة دون رمز الاستجابة السريعة (QR)",
    applies: (d) => d.vatRegistered === "نعم" && d.eInvoicing === "نعم",
    isCompliant: (d) => d.eInvoicingCompliant === "نعم",
    severity: "medium",
    fine: "إنذار ← 10,000 ريال",
    fineConfidence: "high",
    reference: "نظام الفوترة الإلكترونية — المرحلة الأولى",
    sourceUrl: "https://zatca.gov.sa/ar/RulesRegulations/VAT/Pages/Penalties.aspx",
    remediation: "استخدام جهاز نقاط بيع معتمد يولّد QR تلقائياً",
    when: "30 يوم",
  },
  {
    id: "ZAT-20", authority: "الزكاة والضريبة",
    title: "استخدام فواتير ورقية أو PDF عادي بعد إلزام الفوترة الإلكترونية",
    applies: (d) => d.vatRegistered === "نعم",
    isCompliant: (d) => d.eInvoicingCompliant === "نعم",
    severity: "high",
    fine: "5,000 - 50,000 ريال",
    fineConfidence: "high",
    reference: "نظام الفوترة الإلكترونية",
    sourceUrl: "https://zatca.gov.sa/ar/RulesRegulations/VAT/Pages/Penalties.aspx",
    remediation: "التحول الكامل لحلول الفوترة الإلكترونية المعتمدة وإيقاف الفواتير الورقية",
    when: "30 يوم",
  },

  /* ═══════════════ الدفاع المدني ═══════════════ */
  {
    id: "CD-01", authority: "الدفاع المدني",
    title: "عدم الحصول على ترخيص السلامة (شهادة السلامة) من الدفاع المدني",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.civilDefense === "سارية",
    severity: "critical",
    fine: "حتى 60,000 ريال (غرامة تجديد الترخيص)",
    fineConfidence: "medium",
    reference: "لائحة النظر في مخالفات نظام ولوائح الدفاع المدني — جدول مخالفات السلامة (5/1)",
    sourceUrl: "https://998.gov.sa/Ar/CivilDefenseLists/Pages/civil_defense_lists.aspx",
    remediation: "التسجيل في بوابة سلامة، تقديم المخططات، التعاقد مع شركة سلامة مرخّصة، اجتياز التفتيش",
    when: "فوري",
  },
  {
    id: "CD-02", authority: "الدفاع المدني",
    title: "عدم الالتزام العام بمتطلبات الأمن والسلامة الصادرة من الدفاع المدني",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.fireSafetyEquipment === "نعم",
    severity: "high",
    fine: "5,000 ريال",
    fineConfidence: "high",
    reference: "جدول مخالفات الأمن والسلامة الملحق بلائحة المخالفات والجزاءات — المادة (5/1)",
    sourceUrl: "https://qistas.com/legislations/ksa/view/NzU5OTIyMA==",
    remediation: "الالتزام باشتراطات السلامة بحسب نوع النشاط وتعيين مسؤول سلامة",
    when: "30 يوم",
  },
  {
    id: "CD-09", authority: "الدفاع المدني",
    title: "عدم إزالة الأشجار الميتة والمواد القابلة للاشتعال من محيط المنشأة",
    applies: (d) => d.locationType === "مستودع",
    isCompliant: (d) => d.fireSafetyEquipment === "نعم",
    severity: "high",
    fine: "500 - 10,000 ريال",
    fineConfidence: "high",
    reference: "جدول مخالفات الأمن والسلامة — المادة (5/9، 5/10)",
    sourceUrl: "https://qistas.com/legislations/ksa/view/NzU5OTIyMA==",
    remediation: "تنظيف المحيط دورياً من المواد القابلة للاشتعال وتقليم الأشجار",
    when: "30 يوم",
  },
  {
    id: "CD-13", authority: "الدفاع المدني",
    title: "عدم توفير أنظمة إنذار الحريق أو مخارج الطوارئ اللازمة",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.fireSafetyEquipment === "نعم",
    severity: "critical", fine: null, fineConfidence: "low",
    reference: "لائحة النظر في مخالفات نظام ولوائح الدفاع المدني — المادة (2/4)",
    sourceUrl: "https://998.gov.sa/Ar/CivilDefenseLists/Pages/civil_defense_lists.aspx",
    remediation: "تركيب كواشف دخان ولوحة تحكم مركزية ومخارج طوارئ بإضاءة طوارئ",
    when: "فوري",
  },
  {
    id: "CD-14", authority: "الدفاع المدني",
    title: "عدم توفير طفايات حريق مناسبة أو عدم صيانتها",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.fireSafetyEquipment === "نعم",
    severity: "high", fine: null, fineConfidence: "low",
    reference: "اشتراطات السلامة في المباني",
    sourceUrl: "https://998.gov.sa/Ar/CivilDefenseLists/Pages/civil_defense_lists.aspx",
    remediation: "توزيع طفايات مناسبة (بحد أقصى 15م بين أي نقطة وأقرب طفاية) وصيانتها كل 6 أشهر",
    when: "30 يوم",
  },
  {
    id: "CD-17", authority: "الدفاع المدني",
    title: "عدم إجراء تدريبات إخلاء دورية",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType) && d.totalEmployees >= 3,
    isCompliant: (d) => d.evacuationDrills === "نعم",
    severity: "high", fine: null, fineConfidence: "low",
    reference: "لائحة التنظيمية لعمليات الإخلاء والإيواء",
    sourceUrl: "https://998.gov.sa/Ar/CivilDefenseLists/Pages/civil_defense_lists.aspx",
    remediation: "إجراء تدريب إخلاء كل 6 أشهر وتوثيقه",
    when: "90 يوم",
  },
  {
    id: "CD-18", authority: "الدفاع المدني",
    title: "عدم تجديد شهادة السلامة (الدفاع المدني) قبل انتهائها",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.civilDefense === "سارية",
    severity: "high",
    fine: "حتى 60,000 ريال (غرامة تأخير التجديد)",
    fineConfidence: "medium",
    reference: "لائحة النظر في مخالفات نظام ولوائح الدفاع المدني",
    sourceUrl: "https://almrj3.com/regulations-for-examining-violations-of-civil-defense-system-and-regulations/",
    remediation: "تجديد شهادة السلامة قبل 90 يوماً من الانتهاء عبر منصة سلامة",
    when: "فوري",
  },
  {
    id: "CD-07", authority: "الدفاع المدني",
    title: "إشعال نار داخل المنشأة أو لإحراق المخلفات",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType),
    isCompliant: (d) => d.fireSafetyEquipment === "نعم",
    severity: "high",
    fine: "10,000 ريال",
    fineConfidence: "high",
    reference: "جدول مخالفات الأمن والسلامة — المادة (5/6)",
    sourceUrl: "https://qistas.com/legislations/ksa/view/NzU5OTIyMA==",
    remediation: "منع إشعال النار داخل المنشأة والتعاقد مع شركات جمع مخلفات مرخصة",
    when: "فوري",
  },
  {
    id: "CD-10", authority: "الدفاع المدني",
    title: "عدم وضع سياج أو لوحات تحذيرية عاكسة عند منطقة العمل",
    applies: (d) => ["محل", "مكتب", "مستودع"].includes(d.locationType) && d.warningSignage !== "لا ينطبق",
    isCompliant: (d) => d.fireSafetyEquipment === "نعم",
    severity: "medium",
    fine: "1,000 ريال",
    fineConfidence: "high",
    reference: "جدول مخالفات الأمن والسلامة — المادة (5/11)",
    sourceUrl: "https://qistas.com/legislations/ksa/view/NzU5OTIyMA==",
    remediation: "وضع سياج ولوحات تحذيرية عاكسة وصيانتها دورياً",
    when: "30 يوم",
  },

];

/* ═══════════════ المحرّك ═══════════════ */

export function displayFine(rule: Rule): string {
  if (rule.fineConfidence === "low" || !rule.fine) {
    return rule.fineNote || "تُحدَّد وفق الجهة المختصة — راجع المرجع النظامي";
  }
  return rule.fine;
}

export function runEngine(data: AuditInput): EngineResult {
  const violations: Violation[] = [];
  const checklist: ChecklistItem[] = [];
  const counts: EngineCounts = { critical: 0, high: 0, medium: 0, compliant: 0 };
  let applicable = 0;
  let compliant = 0;

  for (const rule of RULES) {
    if (!rule.applies(data)) {
      checklist.push({ authority: rule.authority, item: rule.title, status: "na" });
      continue;
    }
    applicable++;
    if (rule.isCompliant(data)) {
      compliant++;
      counts.compliant++;
      checklist.push({ authority: rule.authority, item: rule.title, status: "ok" });
    } else {
      counts[rule.severity] = (counts[rule.severity] || 0) + 1;
      violations.push({ ...rule, displayedFine: displayFine(rule) });
      checklist.push({ authority: rule.authority, item: rule.title, status: "fail" });
    }
  }

  const order: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
  violations.sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9));

  return {
    score: applicable ? Math.round((compliant / applicable) * 100) : 100,
    applicable,
    compliant,
    violations,
    checklist,
    counts,
  };
}
