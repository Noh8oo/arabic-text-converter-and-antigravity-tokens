(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.ArabicTextTool = root.ArabicTextTool || {};
  Object.assign(root.ArabicTextTool, api);
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  const DIACRITICS_REGEX = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/g;
  const HAS_HARAKA_REGEX = /[\u064B-\u065F\u0670]/;
  const URL_MASK_REGEX = /https?:\/\/[^\s،؛؟«»<>]+/g;

  const ARABIC_BOUNDARY_BEFORE = '(?<![\\u0621-\\u064A\\u064B-\\u065F\\u0670])';
  const ARABIC_BOUNDARY_AFTER = '(?![\\u0621-\\u064A\\u064B-\\u065F\\u0670])';

  const HARAKAT_PALETTE = [
    { char: '\u064E', name: 'فتحة', sample: 'بَ' },
    { char: '\u064F', name: 'ضمة', sample: 'بُ' },
    { char: '\u0650', name: 'كسرة', sample: 'بِ' },
    { char: '\u0652', name: 'سكون', sample: 'بْ' },
    { char: '\u0651', name: 'شدة', sample: 'بّ' },
    { char: '\u064B', name: 'تنوين فتح', sample: 'بً' },
    { char: '\u064C', name: 'تنوين ضم', sample: 'بٌ' },
    { char: '\u064D', name: 'تنوين كسر', sample: 'بٍ' },
  ];

  // الحروف الشمسية الأربعة عشر
  const SUN_LETTERS = new Set([
    'ت', 'ث', 'د', 'ذ', 'ر', 'ز', 'س',
    'ش', 'ص', 'ض', 'ط', 'ظ', 'ل', 'ن',
  ]);

  // قاموس العبارات العربية الشائعة (الأطول أولاً)
  const PHRASE_DICTIONARY = [
    ['بسم الله الرحمن الرحيم', 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ'],
    ['السلام عليكم ورحمة الله وبركاته', 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ'],
    ['الحمد لله رب العالمين', 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ'],
    ['على سبيل المثال', 'عَلَى سَبِيلِ الْمِثَالِ'],
    ['على الرغم من', 'عَلَى الرَّغْمِ مِنْ'],
    ['جزاك الله خيرا', 'جَزَاكَ اللَّهُ خَيْرًا'],
    ['بارك الله فيك', 'بَارَكَ اللَّهُ فِيكَ'],
    ['إن شاء الله', 'إِنْ شَاءَ اللَّهُ'],
    ['ان شاء الله', 'إِنْ شَاءَ اللَّهُ'],
    ['ما شاء الله', 'مَا شَاءَ اللَّهُ'],
    ['السلام عليكم', 'السَّلَامُ عَلَيْكُمْ'],
    ['وعليكم السلام', 'وَعَلَيْكُمُ السَّلَامُ'],
    ['الحمد لله', 'الْحَمْدُ لِلَّهِ'],
    ['سبحان الله', 'سُبْحَانَ اللَّهِ'],
    ['اللغة العربية', 'اللُّغَةُ الْعَرَبِيَّةُ'],
    ['باللغة العربية', 'بِاللُّغَةِ الْعَرَبِيَّةِ'],
    ['للغة العربية', 'لِلُّغَةِ الْعَرَبِيَّةِ'],
    ['صناع المحتوى', 'صُنَّاعُ الْمُحْتَوَى'],
    ['لصناع المحتوى', 'لِصُنَّاعِ الْمُحْتَوَى'],
    ['عدد الكلمات', 'عَدَدُ الْكَلِمَاتِ'],
    ['وقت القراءة', 'وَقْتُ الْقِرَاءَةِ'],
    ['الذكاء الاصطناعي', 'الذَّكَاءُ الِاصْطِنَاعِيُّ'],
    ['التحول الرقمي', 'التَّحَوُّلُ الرَّقْمِيُّ'],
    ['بالإضافة إلى', 'بِالْإِضَافَةِ إِلَى'],
    ['في البداية', 'فِي الْبِدَايَةِ'],
    ['في النهاية', 'فِي النِّهَايَةِ'],
    ['في الحقيقة', 'فِي الْحَقِيقَةِ'],
    ['بشكل عام', 'بِشَكْلٍ عَامٍّ'],
    ['من أجل', 'مِنْ أَجْلِ'],
    ['أهلا بكم', 'أَهْلًا بِكُمْ'],
    ['شكرا جزيلا', 'شُكْرًا جَزِيلًا'],
    ['شكرا لك', 'شُكْرًا لَكَ'],
    ['العلم نور', 'الْعِلْمُ نُورٌ'],
    ['بكل سرور', 'بِكُلِّ سُرُورٍ'],
  ];

  // قاموس الكلمات العربية عالية التكرار (270+ كلمة)
  const WORD_DICTIONARY = {
    // حروف الجر والعطف والأدوات والضمائر
    في: 'فِي',
    من: 'مِنْ',
    إلى: 'إِلَى',
    الى: 'إِلَى',
    على: 'عَلَى',
    عن: 'عَنْ',
    مع: 'مَعَ',
    بين: 'بَيْنَ',
    حتى: 'حَتَّى',
    منذ: 'مُنْذُ',
    خلال: 'خِلَالَ',
    حول: 'حَوْلَ',
    فوق: 'فَوْقَ',
    تحت: 'تَحْتَ',
    أمام: 'أَمَامَ',
    خلف: 'خَلْفَ',
    عند: 'عِنْدَ',
    لدى: 'لَدَى',
    نحو: 'نَحْوَ',
    ضد: 'ضِدَّ',
    دون: 'دُونَ',
    سوى: 'سِوَى',
    عبر: 'عَبْرَ',
    أثناء: 'أَثْنَاءَ',
    قبل: 'قَبْلَ',
    بعد: 'بَعْدَ',
    هذا: 'هَٰذَا',
    هذه: 'هَٰذِهِ',
    هؤلاء: 'هَٰؤُلَاءِ',
    ذلك: 'ذَٰلِكَ',
    تلك: 'تِلْكَ',
    أولئك: 'أُولَٰئِكَ',
    هنا: 'هُنَا',
    هناك: 'هُنَاكَ',
    الذي: 'الَّذِي',
    التي: 'الَّتِي',
    الذين: 'الَّذِينَ',
    اللواتي: 'اللَّوَاتِي',
    اللاتي: 'اللَّاتِي',
    ما: 'مَا',
    متى: 'مَتَى',
    أين: 'أَيْنَ',
    كيف: 'كَيْفَ',
    لماذا: 'لِمَاذَا',
    كم: 'كَمْ',
    هل: 'هَلْ',
    أي: 'أَيُّ',
    أنا: 'أَنَا',
    نحن: 'نَحْنُ',
    أنت: 'أَنْتَ',
    أنتم: 'أَنْتُمْ',
    هو: 'هُوَ',
    هي: 'هِيَ',
    هم: 'هُمْ',
    هن: 'هُنَّ',
    إن: 'إِنَّ',
    أن: 'أَنَّ',
    لأن: 'لِأَنَّ',
    لكن: 'لَٰكِنَّ',
    لعل: 'لَعَلَّ',
    ليت: 'لَيْتَ',
    كأن: 'كَأَنَّ',
    إذا: 'إِذَا',
    إذ: 'إِذْ',
    لو: 'لَوْ',
    قد: 'قَدْ',
    لقد: 'لَقَدْ',
    سوف: 'سَوْفَ',
    لن: 'لَنْ',
    لم: 'لَمْ',
    لا: 'لَا',
    نعم: 'نَعَمْ',
    بلى: 'بَلَى',
    أجل: 'أَجَلْ',
    بل: 'بَلْ',
    أو: 'أَوْ',
    أم: 'أَمْ',
    ثم: 'ثُمَّ',
    فقط: 'فَقَطْ',
    أيضا: 'أَيْضًا',
    ايضا: 'أَيْضًا',
    جدا: 'جِدًّا',
    دائما: 'دَائِمًا',
    أحيانا: 'أَحْيَانًا',
    غالبا: 'غَالِبًا',
    تقريبا: 'تَقْرِيبًا',
    مثلا: 'مَثَلًا',
    شكرا: 'شُكْرًا',
    عفوا: 'عَفْوًا',
    مرحبا: 'مَرْحَبًا',
    أهلا: 'أَهْلًا',
    اليوم: 'الْيَوْمَ',
    أمس: 'أَمْسِ',
    غدا: 'غَدًا',
    الآن: 'الْآنَ',
    كل: 'كُلُّ',
    بعض: 'بَعْضُ',
    جميع: 'جَمِيعُ',
    معظم: 'مُعْظَمُ',
    غير: 'غَيْرُ',
    نفس: 'نَفْسُ',
    ذات: 'ذَاتُ',
    أكثر: 'أَكْثَرُ',
    أقل: 'أَقَلُّ',
    أفضل: 'أَفْضَلُ',
    أحسن: 'أَحْسَنُ',
    أهم: 'أَهَمُّ',
    أكبر: 'أَكْبَرُ',
    أصغر: 'أَصْغَرُ',
    أول: 'أَوَّلُ',
    آخر: 'آخِرُ',
    ثاني: 'ثَانِي',
    ثالث: 'ثَالِثُ',
    رابع: 'رَابِعُ',

    // الأفعال الشائعة
    كان: 'كَانَ',
    كانت: 'كَانَتْ',
    يكون: 'يَكُونُ',
    تكون: 'تَكُونُ',
    ليس: 'لَيْسَ',
    ليست: 'لَيْسَتْ',
    قال: 'قَالَ',
    قالت: 'قَالَتْ',
    يقول: 'يَقُولُ',
    تقول: 'تَقُولُ',
    كتب: 'كَتَبَ',
    يكتب: 'يَكْتُبُ',
    تكتب: 'تَكْتُبُ',
    قرأ: 'قَرَأَ',
    يقرأ: 'يَقْرَأُ',
    تقرأ: 'تَقْرَأُ',
    علم: 'عَلِمَ',
    يعلم: 'يَعْلَمُ',
    تعلم: 'تَعَلَّمَ',
    يتعلم: 'يَتَعَلَّمُ',
    فهم: 'فَهِمَ',
    يفهم: 'يَفْهَمُ',
    عمل: 'عَمِلَ',
    يعمل: 'يَعْمَلُ',
    تعمل: 'تَعْمَلُ',
    فعل: 'فَعَلَ',
    يفعل: 'يَفْعَلُ',
    ذهب: 'ذَهَبَ',
    يذهب: 'يَذْهَبُ',
    جاء: 'جَاءَ',
    وصل: 'وَصَلَ',
    يصل: 'يَصِلُ',
    بدأ: 'بَدَأَ',
    يبدأ: 'يَبْدَأُ',
    انتهى: 'انْتَهَى',
    ينتهي: 'يَنْتَهِي',
    أصبح: 'أَصْبَحَ',
    يصبح: 'يُصْبِحُ',
    صار: 'صَارَ',
    يصير: 'يَصِيرُ',
    ساعد: 'سَاعَدَ',
    يساعد: 'يُسَاعِدُ',
    تساعد: 'تُسَاعِدُ',
    استخدم: 'اسْتَخْدَمَ',
    يستخدم: 'يَسْتَخْدِمُ',
    تستخدم: 'تَسْتَخْدِمُ',
    أضاف: 'أَضَافَ',
    يضيف: 'يُضِيفُ',
    حذف: 'حَذَفَ',
    يحذف: 'يَحْذِفُ',
    أزال: 'أَزَالَ',
    يزيل: 'يُزِيلُ',
    يحول: 'يُحَوِّلُ',
    صحح: 'صَحَّحَ',
    يصحح: 'يُصَحِّحُ',
    حسب: 'حَسَبَ',
    يحسب: 'يَحْسُبُ',
    وجد: 'وَجَدَ',
    يجد: 'يَجِدُ',
    أخذ: 'أَخَذَ',
    يأخذ: 'يَأْخُذُ',
    أعطى: 'أَعْطَى',
    يعطي: 'يُعْطِي',
    رأى: 'رَأَى',
    يرى: 'يَرَى',
    سمع: 'سَمِعَ',
    يسمع: 'يَسْمَعُ',
    عرف: 'عَرَفَ',
    يعرف: 'يَعْرِفُ',
    أراد: 'أَرَادَ',
    يريد: 'يُرِيدُ',
    استطاع: 'اسْتَطَاعَ',
    يستطيع: 'يَسْتَطِيعُ',
    أحب: 'أَحَبَّ',
    يحب: 'يُحِبُّ',
    بحث: 'بَحَثَ',
    يبحث: 'يَبْحَثُ',
    تحدث: 'تَحَدَّثَ',
    يتحدث: 'يَتَحَدَّثُ',
    نتحدث: 'نَتَحَدَّثُ',
    شرح: 'شَرَحَ',
    يشرح: 'يَشْرَحُ',
    عرض: 'عَرَضَ',
    يعرض: 'يَعْرِضُ',
    بنى: 'بَنَى',
    يبني: 'يَبْنِي',
    تبني: 'تَبْنِي',
    أضاء: 'أَضَاءَ',
    يضيء: 'يُضِيءُ',
    أثر: 'أَثَّرَ',
    يؤثر: 'يُؤَثِّرُ',
    وفر: 'وَفَّرَ',
    يوفر: 'يُوَفِّرُ',
    ظهر: 'ظَهَرَ',
    يظهر: 'يَظْهَرُ',
    تظهر: 'تَظْهَرُ',
    طلب: 'طَلَبَ',
    يطلب: 'يَطْلُبُ',
    حفظ: 'حَفِظَ',
    يحفظ: 'يَحْفَظُ',
    نسخ: 'نَسَخَ',
    ينسخ: 'يَنْسَخُ',
    فتح: 'فَتَحَ',
    يفتح: 'يَفْتَحُ',
    أغلق: 'أَغْلَقَ',
    يجب: 'يَجِبُ',
    يمكن: 'يُمْكِنُ',
    يوجد: 'يُوجَدُ',
    توجد: 'تُوجَدُ',
    يحتاج: 'يَحْتَاجُ',
    تحتاج: 'تَحْتَاجُ',
    يعيش: 'يَعِيشُ',
    يدرس: 'يَدْرُسُ',

    // الأسماء والصفات الشائعة
    الله: 'اللَّهُ',
    لله: 'لِلَّهِ',
    بالله: 'بِاللَّهِ',
    رب: 'رَبُّ',
    إسلام: 'إِسْلَامٌ',
    قرآن: 'قُرْآنٌ',
    كتاب: 'كِتَابٌ',
    الكتب: 'الْكُتُبُ',
    قلم: 'قَلَمٌ',
    مدرسة: 'مَدْرَسَةٌ',
    جامعة: 'جَامِعَةٌ',
    طالب: 'طَالِبٌ',
    طلاب: 'طُلَّابٌ',
    طالبة: 'طَالِبَةٌ',
    معلم: 'مُعَلِّمٌ',
    أستاذ: 'أُسْتَاذٌ',
    باحث: 'بَاحِثٌ',
    درس: 'دَرْسٌ',
    دروس: 'دُرُوسٌ',
    امتحان: 'امْتِحَانٌ',
    اختبار: 'اخْتِبَارٌ',
    مقال: 'مَقَالٌ',
    مقالة: 'مَقَالَةٌ',
    قصة: 'قِصَّةٌ',
    رواية: 'رِوَايَةٌ',
    شعر: 'شِعْرٌ',
    أدب: 'أَدَبٌ',
    تاريخ: 'تَارِيخٌ',
    علوم: 'عُلُومٌ',
    رياضيات: 'رِيَاضِيَّاتٌ',
    حاسوب: 'حَاسُوبٌ',
    برمجة: 'بَرْمَجَةٌ',
    برنامج: 'بَرْنَامَجٌ',
    تطبيق: 'تَطْبِيقٌ',
    موقع: 'مَوْقِعٌ',
    صفحة: 'صَفْحَةٌ',
    رابط: 'رَابِطٌ',
    ملف: 'مَلَفٌّ',
    نص: 'نَصٌّ',
    نصوص: 'نُصُوصٌ',
    كلمة: 'كَلِمَةٌ',
    كلمات: 'كَلِمَاتٌ',
    حرف: 'حَرْفٌ',
    حروف: 'حُرُوفٌ',
    أحرف: 'أَحْرُفٌ',
    جملة: 'جُمْلَةٌ',
    جمل: 'جُمَلٌ',
    فقرة: 'فَقْرَةٌ',
    فقرات: 'فَقَرَاتٌ',
    لغة: 'لُغَةٌ',
    لغات: 'لُغَاتٌ',
    عربي: 'عَرَبِيٌّ',
    عربية: 'عَرَبِيَّةٌ',
    عربيا: 'عَرَبِيًّا',
    إنجليزي: 'إِنْجِلِيزِيٌّ',
    إنجليزية: 'إِنْجِلِيزِيَّةٌ',
    فصحى: 'فُصْحَى',
    صرف: 'صَرْفٌ',
    إملاء: 'إِمْلَاءٌ',
    إملائي: 'إِمْلَائِيٌّ',
    تشكيل: 'تَشْكِيلٌ',
    تطويل: 'تَطْوِيلٌ',
    ترقيم: 'تَرْقِيمٌ',
    مسافة: 'مَسَافَةٌ',
    مسافات: 'مَسَافَاتٌ',
    سطر: 'سَطْرٌ',
    أسطر: 'أَسْطُرٌ',
    رقم: 'رَقْمٌ',
    أرقام: 'أَرْقَامٌ',
    عدد: 'عَدَدٌ',
    أعداد: 'أَعْدَادٌ',
    نسبة: 'نِسْبَةٌ',
    معدل: 'مُعَدَّلٌ',
    سرعة: 'سُرْعَةٌ',
    وقت: 'وَقْتٌ',
    زمن: 'زَمَنٌ',
    دقيقة: 'دَقِيقَةٌ',
    دقيقتين: 'دَقِيقَتَيْنِ',
    دقائق: 'دَقَائِقُ',
    ثانية: 'ثَانِيَةٌ',
    ساعة: 'سَاعَةٌ',
    ساعات: 'سَاعَاتٌ',
    يوم: 'يَوْمٌ',
    أيام: 'أَيَّامٌ',
    أسبوع: 'أُسْبُوعٌ',
    شهر: 'شَهْرٌ',
    سنة: 'سَنَةٌ',
    عام: 'عَامٌ',
    عصر: 'عَصْرٌ',
    أداة: 'أَدَاةٌ',
    أدوات: 'أَدَوَاتٌ',
    طريقة: 'طَرِيقَةٌ',
    طرق: 'طُرُقٌ',
    وسيلة: 'وَسِيلَةٌ',
    نتيجة: 'نَتِيجَةٌ',
    نتائج: 'نَتَائِجُ',
    هدف: 'هَدَفٌ',
    أهداف: 'أَهْدَافٌ',
    فكرة: 'فِكْرَةٌ',
    أفكار: 'أَفْكَارٌ',
    موضوع: 'مَوْضُوعٌ',
    عنوان: 'عُنْوَانٌ',
    محتوى: 'مُحْتَوًى',
    مقطع: 'مَقْطَعٌ',
    فيديو: 'فِيدْيُو',
    حلقة: 'حَلْقَةٌ',
    صوت: 'صَوْتٌ',
    صوتي: 'صَوْتِيٌّ',
    نطق: 'نُطْقٌ',
    إلقاء: 'إِلْقَاءٌ',
    قراءة: 'قِرَاءَةٌ',
    كتابة: 'كِتَابَةٌ',
    معالجة: 'مُعَالَجَةٌ',
    جودة: 'جَوْدَةٌ',
    دقة: 'دِقَّةٌ',
    عالي: 'عَالِي',
    عالية: 'عَالِيَةٌ',
    بسيط: 'بَسِيطٌ',
    بسيطة: 'بَسِيطَةٌ',
    سهل: 'سَهْلٌ',
    سهلة: 'سَهْلَةٌ',
    صعب: 'صَعْبٌ',
    صعبة: 'صَعْبَةٌ',
    جديد: 'جَدِيدٌ',
    جديدة: 'جَدِيدَةٌ',
    قديم: 'قَدِيمٌ',
    قديمة: 'قَدِيمَةٌ',
    كبير: 'كَبِيرٌ',
    كبيرة: 'كَبِيرَةٌ',
    صغير: 'صَغِيرٌ',
    صغيرة: 'صَغِيرَةٌ',
    طويل: 'طَوِيلٌ',
    طويلة: 'طَوِيلَةٌ',
    قصير: 'قَصِيرٌ',
    قصيرة: 'قَصِيرَةٌ',
    سريع: 'سَرِيعٌ',
    سريعة: 'سَرِيعَةٌ',
    بطيء: 'بَطِيءٌ',
    بطيئة: 'بَطِيئَةٌ',
    مهم: 'مُهِمٌّ',
    مهمة: 'مُهِمَّةٌ',
    ضروري: 'ضَرُورِيٌّ',
    ضروريا: 'ضَرُورِيًّا',
    ضرورية: 'ضَرُورِيَّةٌ',
    مفيد: 'مُفِيدٌ',
    مفيدة: 'مُفِيدَةٌ',
    جميل: 'جَمِيلٌ',
    جميلة: 'جَمِيلَةٌ',
    رائع: 'رَائِعٌ',
    رائعة: 'رَائِعَةٌ',
    جذاب: 'جَذَّابٌ',
    جذابا: 'جَذَّابًا',
    واضح: 'وَاضِحٌ',
    واضحا: 'وَاضِحًا',
    واضحة: 'وَاضِحَةٌ',
    صحيح: 'صَحِيحٌ',
    صحيحة: 'صَحِيحَةٌ',
    خطأ: 'خَطَأٌ',
    أخطاء: 'أَخْطَاءٌ',
    حياة: 'حَيَاةٌ',
    إنسان: 'إِنْسَانٌ',
    ناس: 'نَاسٌ',
    شخص: 'شَخْصٌ',
    عالم: 'عَالَمٌ',
    بلد: 'بَلَدٌ',
    وطن: 'وَطَنٌ',
    مدينة: 'مَدِينَةٌ',
    بيت: 'بَيْتٌ',
    منزل: 'مَنْزِلٌ',
    أسرة: 'أُسْرَةٌ',
    عائلة: 'عَائِلَةٌ',
    صديق: 'صَدِيقٌ',
    مشروع: 'مَشْرُوعٌ',
    نجاح: 'نَجَاحٌ',
    تقدم: 'تَقَدُّمٌ',
    تطور: 'تَطَوُّرٌ',
    مستقبل: 'مُسْتَقْبَلٌ',
    معرفة: 'مَعْرِفَةٌ',
    ثقافة: 'ثَقَافَةٌ',
    تعليم: 'تَعْلِيمٌ',
    تربية: 'تَرْبِيَةٌ',
    صحة: 'صِحَّةٌ',
    طعام: 'طَعَامٌ',
    ماء: 'مَاءٌ',
    نور: 'نُورٌ',
    شمس: 'شَمْسٌ',
    قمر: 'قَمَرٌ',
    أرض: 'أَرْضٌ',
    سماء: 'سَمَاءٌ',
    طريق: 'طَرِيقٌ',
    جسر: 'جِسْرٌ',
    جسور: 'جُسُورٌ',
    تواصل: 'تَوَاصُلٌ',
    خير: 'خَيْرٌ',
    سلام: 'سَلَامٌ',
    حب: 'حُبٌّ',
    أمل: 'أَمَلٌ',
    صبر: 'صَبْرٌ',
    صدق: 'صِدْقٌ',
    حق: 'حَقٌّ',
    عدل: 'عَدْلٌ',
    قوة: 'قُوَّةٌ',
    جهد: 'جُهْدٌ',
    فائدة: 'فَائِدَةٌ',
    ميزة: 'مِيزَةٌ',
    ميزات: 'مِيزَاتٌ',
    خيار: 'خِيَارٌ',
    خيارات: 'خِيَارَاتٌ',
    إعدادات: 'إِعْدَادَاتٌ',
    حساب: 'حِسَابٌ',
    تكلفة: 'تَكْلِفَةٌ',
    سعر: 'سِعْرٌ',
    مجاني: 'مَجَّانِيٌّ',
    مجانية: 'مَجَّانِيَّةٌ',
    محلي: 'مَحَلِّيٌّ',
    محلية: 'مَحَلِّيَّةٌ',
    فوري: 'فَوْرِيٌّ',
    فورية: 'فَوْرِيَّةٌ',
    تلقائي: 'تِلْقَائِيٌّ',
    تلقائية: 'تِلْقَائِيَّةٌ',
    متوقع: 'مُتَوَقَّعٌ',
    مناسب: 'مُنَاسِبٌ',
    ممتاز: 'مُمْتَازٌ',
    كامل: 'كَامِلٌ',
    خفيف: 'خَفِيفٌ',
    شامل: 'شَامِلٌ',
    تحول: 'تَحَوُّلٌ',
    رقمي: 'رَقْمِيٌّ',
    ذكي: 'ذَكِيٌّ',
    ذكاء: 'ذَكَاءٌ',
    اصطناعي: 'اصْطِنَاعِيٌّ',
    صانع: 'صَانِعٌ',
    صناع: 'صُنَّاعٌ',
    طيب: 'طَيِّبٌ',
    طيبة: 'طَيِّبَةٌ',
    جمهور: 'جُمْهُورٌ',
    قارئ: 'قَارِئٌ',
    كاتب: 'كَاتِبٌ',
    تنظيم: 'تَنْظِيمٌ',
    تنظيف: 'تَنْظِيفٌ',
    تصحيح: 'تَصْحِيحٌ',
    تحويل: 'تَحْوِيلٌ',
    تعديل: 'تَعْدِيلٌ',
    تقدير: 'تَقْدِيرٌ',
    قياس: 'قِيَاسٌ',
    استخدام: 'اسْتِخْدَامٌ',
    استعمال: 'اسْتِعْمَالٌ',
    إضافة: 'إِضَافَةٌ',
    إزالة: 'إِزَالَةٌ',
    إدارة: 'إِدَارَةٌ',
    اجتماع: 'اجْتِمَاعٌ',
    اسم: 'اسْمٌ',
    عرب: 'عَرَبٌ',
  };

  // ترتيب السوابق من الأطول إلى الأقصر
  const PROCLITICS = [
    { raw: 'وال', kind: 'al', prefix: 'وَا' },
    { raw: 'فال', kind: 'al', prefix: 'فَا' },
    { raw: 'بال', kind: 'al', prefix: 'بِا' },
    { raw: 'كال', kind: 'al', prefix: 'كَا' },
    { raw: 'لل', kind: 'll', prefix: 'لِ' },
    { raw: 'ال', kind: 'al', prefix: 'ا' },
    { raw: 'و', kind: 'simple', prefix: 'وَ' },
    { raw: 'ف', kind: 'simple', prefix: 'فَ' },
    { raw: 'ب', kind: 'simple', prefix: 'بِ' },
    { raw: 'ل', kind: 'simple', prefix: 'لِ' },
    { raw: 'ك', kind: 'simple', prefix: 'كَ' },
    { raw: 'س', kind: 'future', prefix: 'سَ' },
  ];

  // ترتيب اللواحق من الأطول إلى الأقصر
  const ENCLITICS = [
    { raw: 'ها', vocalized: 'هَا', stemVowel: '\u064F' },
    { raw: 'هم', vocalized: 'هُمْ', stemVowel: '\u064F' },
    { raw: 'هن', vocalized: 'هُنَّ', stemVowel: '\u064F' },
    { raw: 'كم', vocalized: 'كُمْ', stemVowel: '\u064F' },
    { raw: 'نا', vocalized: 'نَا', stemVowel: '\u064F' },
    { raw: 'ات', vocalized: 'َاتٌ', stemVowel: '' },
    { raw: 'ون', vocalized: 'ُونَ', stemVowel: '' },
    { raw: 'ين', vocalized: 'ِينَ', stemVowel: '' },
    { raw: 'ان', vocalized: 'َانِ', stemVowel: '' },
    { raw: 'ة', vocalized: 'َةٌ', stemVowel: '' },
    { raw: 'ه', vocalized: 'هُ', stemVowel: '\u064F' },
    { raw: 'ك', vocalized: 'كَ', stemVowel: '\u064F' },
    { raw: 'ي', vocalized: 'ِي', stemVowel: '' },
  ];

  function toStringSafe(text) {
    return text == null ? '' : String(text);
  }

  function stripDiacritics(str) {
    return str.replace(DIACRITICS_REGEX, '');
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function stripTrailingDiacritics(word) {
    return word.replace(/[\u064B-\u0650\u0652]+$/, '');
  }

  function replaceTanweenWithDefiniteEnding(word, isGenitive) {
    // المعرّف بـ «ال» لا يُنوَّن
    const targetVowel = isGenitive ? '\u0650' : '\u064F';
    if (/[\u064B-\u064D]$/.test(word)) {
      return word.replace(/[\u064B-\u064D]$/, targetVowel);
    }
    return word;
  }

  function applySunMoonPrefix(proclitic, vocalizedStem) {
    const firstBaseMatch = vocalizedStem.match(/^([\u0621-\u064A])([\u064B-\u065F\u0670]*)/);
    if (!firstBaseMatch) {
      return `${proclitic.prefix}ل${vocalizedStem}`;
    }

    const firstLetter = firstBaseMatch[1];
    const firstMarks = firstBaseMatch[2] || '';
    const rest = vocalizedStem.slice(firstBaseMatch[0].length);
    const isGenitive = proclitic.raw === 'بال' || proclitic.raw === 'كال' || proclitic.raw === 'لل';
    const isSun = SUN_LETTERS.has(firstLetter);

    let combined;
    if (isSun) {
      // الحروف الشمسية: لام بلا سكون + شدة على الحرف الشمسي (بترتيب Unicode NFC القياسي)
      const marksWithShadda = firstMarks.includes('\u0651')
        ? firstMarks
        : `${firstMarks || '\u064E'}\u0651`;
      combined = `${proclitic.prefix}ل${firstLetter}${marksWithShadda}${rest}`;
    } else {
      // الحروف القمرية: لام ساكنة (لْ)
      combined = `${proclitic.prefix}لْ${firstLetter}${firstMarks}${rest}`;
    }

    return replaceTanweenWithDefiniteEnding(combined, isGenitive);
  }

  function applyMorphologicalFallback(plainStem) {
    const chars = Array.from(plainStem);
    const len = chars.length;

    // استفعال (7 أحرف: است + ف + ع + ا + ل) مثل: استخدام، استعمال، استكشاف
    if (len === 7 && plainStem.startsWith('است') && chars[5] === 'ا') {
      return `اسْتِ${chars[3]}ْ${chars[4]}َا${chars[6]}`;
    }

    // انفعال (6 أحرف: ان + ف + ع + ا + ل) مثل: انتشار، انطلاق
    if (len === 6 && plainStem.startsWith('ان') && chars[4] === 'ا') {
      return `انْ${chars[2]}ِ${chars[3]}َا${chars[5]}`;
    }

    // افتعال (6 أحرف: ا + ف + ت + ع + ا + ل) مثل: اختبار، اجتماع، احتفال
    if (len === 6 && chars[0] === 'ا' && chars[2] === 'ت' && chars[4] === 'ا') {
      return `ا${chars[1]}ْتِ${chars[3]}َا${chars[5]}`;
    }

    // تفعيل (5 أحرف: ت + ف + ع + ي + ل) مثل: تشكيل، تنظيف، تحويل، تطوير
    if (len === 5 && chars[0] === 'ت' && chars[3] === 'ي') {
      return `تَ${chars[1]}ْ${chars[2]}ِي${chars[4]}`;
    }

    // مفعول (5 أحرف: م + ف + ع + و + ل) مثل: مكتوب، مفهوم، محفوظ، مشهور
    if (len === 5 && chars[0] === 'م' && chars[3] === 'و') {
      return `مَ${chars[1]}ْ${chars[2]}ُو${chars[4]}`;
    }

    // فعالة (5 أحرف: ف + ع + ا + ل + ة) مثل: كتابة، دراسة، صناعة، تجارة
    if (len === 5 && chars[2] === 'ا' && chars[4] === 'ة' && chars[0] !== 'ا') {
      return `${chars[0]}ِ${chars[1]}َا${chars[3]}َةٌ`;
    }

    // فاعل (4 أحرف: ف + ا + ع + ل) مثل: كاتب، باحث، شامل، قارئ
    if (len === 4 && chars[1] === 'ا' && chars[0] !== 'ا' && chars[0] !== 'و') {
      return `${chars[0]}َا${chars[2]}ِ${chars[3]}`;
    }

    return null;
  }

  function lookupStemWithEnclitics(plainStem) {
    if (!plainStem) return null;

    if (WORD_DICTIONARY[plainStem]) {
      return WORD_DICTIONARY[plainStem];
    }

    const morphDirect = applyMorphologicalFallback(plainStem);
    if (morphDirect) {
      return morphDirect;
    }

    for (let i = 0; i < ENCLITICS.length; i += 1) {
      const enc = ENCLITICS[i];
      if (!plainStem.endsWith(enc.raw)) continue;
      const base = plainStem.slice(0, -enc.raw.length);
      if (base.length < 2) continue;

      let dictBase = WORD_DICTIONARY[base];
      let attachTaa = false;
      if (!dictBase && base.endsWith('ت') && base.length >= 3) {
        const femCandidate = `${base.slice(0, -1)}ة`;
        if (WORD_DICTIONARY[femCandidate]) {
          dictBase = WORD_DICTIONARY[femCandidate].replace(/ة[\u064B-\u065F]*$/, 'ت');
          attachTaa = true;
        }
      }

      if (!dictBase) {
        dictBase = applyMorphologicalFallback(base);
      }

      if (dictBase) {
        const cleanBase = stripTrailingDiacritics(dictBase);
        const linkVowel = attachTaa ? '\u064F' : enc.stemVowel;
        return `${cleanBase}${linkVowel}${enc.vocalized}`;
      }
    }

    return null;
  }

  function diacritizeSingleWordFull(plainWord) {
    if (!plainWord) return null;

    // 1. مطابقة مباشرة من القاموس أو الأوزان أو اللواحق
    const direct = lookupStemWithEnclitics(plainWord);
    if (direct) {
      return direct;
    }

    // 2. تحليل السوابق (وال / فال / بال / كال / لل / ال / و / ف / ب / ل / ك / س)
    for (let i = 0; i < PROCLITICS.length; i += 1) {
      const proc = PROCLITICS[i];
      if (!plainWord.startsWith(proc.raw)) continue;

      const remainder = plainWord.slice(proc.raw.length);
      if (remainder.length < 2) continue;

      if (proc.kind === 'future' && !/^[أنيت]/.test(remainder)) {
        continue;
      }

      const vocalizedRemainder = lookupStemWithEnclitics(remainder);
      if (vocalizedRemainder) {
        if (proc.kind === 'al' || proc.kind === 'll') {
          return applySunMoonPrefix(proc, vocalizedRemainder);
        }
        return `${proc.prefix}${vocalizedRemainder}`;
      }

      // حتى لو لم يكن الجذر في القاموس، طبّق قاعدة اللام الشمسية/القمرية على الكلمات المعرفة بـ ال
      if ((proc.kind === 'al' || proc.kind === 'll') && remainder.length >= 3) {
        return applySunMoonPrefix(proc, remainder);
      }
    }

    return null;
  }

  function simplifyToLightDiacritics(fullWord) {
    // التشكيل الخفيف يحافظ على: الشدة، التنوين، علامات اللام الشمسية/القمرية، وحركة داخلية مميزة دون إثقال
    const units = [];
    const chars = Array.from(fullWord);
    for (let i = 0; i < chars.length; i += 1) {
      const ch = chars[i];
      if (/[\u064B-\u065F\u0670]/.test(ch)) {
        if (units.length > 0) {
          units[units.length - 1].marks += ch;
        }
      } else {
        units.push({ base: ch, marks: '' });
      }
    }

    if (units.length === 0) return fullWord;

    // حدد موضع لام التعريف القمرية إن وُجدت (الْ / وَالْ / بِالْ / فَالْ / كَالْ / لِلْ)
    let moonLamIndex = -1;
    if (units.length >= 3 && units[0].base === 'ا' && units[1].base === 'ل' && units[1].marks.includes('\u0652')) {
      moonLamIndex = 1;
    } else if (
      units.length >= 4 &&
      ['و', 'ف', 'ب', 'ك'].includes(units[0].base) &&
      units[1].base === 'ا' &&
      units[2].base === 'ل' &&
      units[2].marks.includes('\u0652')
    ) {
      moonLamIndex = 2;
    } else if (
      units.length >= 3 &&
      units[0].base === 'ل' &&
      units[1].base === 'ل' &&
      units[1].marks.includes('\u0652')
    ) {
      moonLamIndex = 1;
    }

    let keptInternalVowels = 0;
    const result = units.map((unit, idx) => {
      const isLast = idx === units.length - 1;
      const marks = unit.marks;
      if (!marks) return unit.base;

      // احتفظ دائماً بالشدة (مع حركتها) والتنوين والألف الخنجرية
      if (marks.includes('\u0651') || /[\u064B-\u064D\u0670]/.test(marks)) {
        return unit.base + marks;
      }

      // احتفظ بسكون اللام القمرية
      if (idx === moonLamIndex) {
        return `${unit.base}\u0652`;
      }

      // احذف حركة الإعراب الأخيرة البسيطة (فتحة/ضمة/كسرة/سكون) لتخفيف الزحام البصري
      if (isLast) {
        return unit.base;
      }

      // احتفظ بحركة داخلية مميزة (ضمة أو كسرة) بحد أقصى حركتين لتسهيل القراءة
      if (keptInternalVowels < 2 && /[\u064F\u0650]/.test(marks)) {
        keptInternalVowels += 1;
        return unit.base + (marks.includes('\u064F') ? '\u064F' : '\u0650');
      }

      return unit.base;
    });

    const lightWord = result.join('');
    // إذا خلت الكلمة القصيرة (مثل فِي / مِنْ / هَلْ) من أي حركة بعد التبسيط، أبقِ أول حركة داخلية مميزة
    if (!HAS_HARAKA_REGEX.test(lightWord) && HAS_HARAKA_REGEX.test(fullWord)) {
      const firstMarked = units.find((u, idx) => u.marks && (idx < units.length - 1 || units.length <= 2));
      if (firstMarked) {
        return units
          .map((u) => (u === firstMarked ? u.base + u.marks : u.base))
          .join('');
      }
    }

    return lightWord;
  }

  function applyLightToPhrase(fullPhrase) {
    return fullPhrase
      .split(' ')
      .map((w) => simplifyToLightDiacritics(w))
      .join(' ');
  }

  function buildPhraseRegex(plainPhrase) {
    const words = plainPhrase.split(' ');
    const pattern = words
      .map((w) =>
        Array.from(w)
          .map((ch) => `${escapeRegex(ch)}[\\u064B-\\u065F\\u0670]*`)
          .join('')
      )
      .join('[ \\t]+');
    return new RegExp(`${ARABIC_BOUNDARY_BEFORE}${pattern}${ARABIC_BOUNDARY_AFTER}`, 'g');
  }

  const COMPILED_PHRASES = PHRASE_DICTIONARY.map(([plain, full]) => ({
    plain,
    full,
    wordCount: plain.split(' ').length,
    regex: buildPhraseRegex(plain),
  }));

  function diacritizeArabicText(text, options) {
    const raw = toStringSafe(text);
    if (!raw) {
      return { text: '', matchedCount: 0, totalArabicWords: 0 };
    }

    const opts = Object.assign(
      {
        mode: 'full',
        preserveExisting: false,
      },
      options || {}
    );
    const isLight = opts.mode === 'light';

    // إخفاء الروابط مؤقتاً
    const maskedUrls = [];
    let working = raw.replace(URL_MASK_REGEX, (url) => {
      const token = `\uE000URL${maskedUrls.length}\uE001`;
      maskedUrls.push(url);
      return token;
    });

    const ARABIC_WORD_REGEX = /[\u0621-\u064A\u0640\u064B-\u065F\u0670]+/g;
    const allWordMatches = working.match(ARABIC_WORD_REGEX) || [];
    const totalArabicWords = allWordMatches.filter((w) => /[\u0621-\u064A]/.test(w)).length;

    if (totalArabicWords === 0) {
      return { text: raw, matchedCount: 0, totalArabicWords: 0 };
    }

    let matchedCount = 0;

    // 1. مطابقة العبارات الشائعة أولاً وتأمينها برموز مؤقتة حتى لا يُعاد تشكيلها
    const maskedPhrases = [];
    for (let i = 0; i < COMPILED_PHRASES.length; i += 1) {
      const item = COMPILED_PHRASES[i];
      working = working.replace(item.regex, (matchedText) => {
        if (opts.preserveExisting && HAS_HARAKA_REGEX.test(matchedText)) {
          return matchedText;
        }
        const replacement = isLight ? applyLightToPhrase(item.full) : item.full;
        const token = `\uE002PHR${maskedPhrases.length}\uE003`;
        maskedPhrases.push(replacement);
        matchedCount += item.wordCount;
        return token;
      });
    }

    // 2. تشكيل الكلمات العربية المتبقية كلمةً بكلمة
    working = working.replace(ARABIC_WORD_REGEX, (token) => {
      if (!/[\u0621-\u064A]/.test(token)) {
        return token;
      }

      if (opts.preserveExisting && HAS_HARAKA_REGEX.test(token)) {
        return token;
      }

      const plain = stripDiacritics(token);
      if (!plain || plain.includes('\u0640')) {
        // إذا احتوت الكلمة على تطويل، جرّب القاموس بدون تطويل
        const cleanNoTatweel = plain.replace(/\u0640/g, '');
        const fullNoTatweel = diacritizeSingleWordFull(cleanNoTatweel);
        if (!fullNoTatweel) return token;
        matchedCount += 1;
        return isLight ? simplifyToLightDiacritics(fullNoTatweel) : fullNoTatweel;
      }

      const fullWord = diacritizeSingleWordFull(plain);
      if (!fullWord) {
        return token;
      }

      matchedCount += 1;
      return isLight ? simplifyToLightDiacritics(fullWord) : fullWord;
    });

    // استرجاع العبارات المشكّلة
    if (maskedPhrases.length > 0) {
      working = working.replace(/\uE002PHR(\d+)\uE003/g, (_m, idx) => maskedPhrases[Number(idx)]);
    }

    // استرجاع الروابط
    if (maskedUrls.length > 0) {
      working = working.replace(/\uE000URL(\d+)\uE001/g, (_m, idx) => maskedUrls[Number(idx)]);
    }

    return {
      text: working,
      matchedCount: Math.min(matchedCount, totalArabicWords),
      totalArabicWords,
    };
  }

  return {
    HARAKAT_PALETTE,
    diacritizeArabicText,
  };
});
