/* Language switch. The page is written in English; when Arabic is chosen, every piece of interface text that has an
   entry below is swapped on the page as it appears, and the page turns right to left. Names, notes and other things
   people typed are never changed. The poster asks FTLang directly for dates and labels. */
(() => {
'use strict';
const KEY = 'family-tree-lang';
const AR_MON = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
const EN_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* Eastern Arabic digits, as used in Iraq */
const AR_DIG = '٠١٢٣٤٥٦٧٨٩';
const arNum = v => String(v).replace(/[0-9]/g, d => AR_DIG[d]);

/* place names: each part between commas is looked up; anything unknown stays as it was typed */
const pnorm = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`.]/g, '').replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();
let lands = null;
function land(n) {
  if (!lands) {
    lands = {};
    try {
      const en = new Intl.DisplayNames(['en'], { type: 'region' }), ar = new Intl.DisplayNames(['ar'], { type: 'region' }), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) {
        const cc = A[i] + A[j]; let e = '', a = '';
        try { e = en.of(cc); a = ar.of(cc); } catch (x) { continue; }
        if (e && e !== cc && a && a !== cc) lands[pnorm(e)] = a;
      }
    } catch (x) {}
  }
  return lands[n] || '';
}
function placePart(raw, i) {
  const P0 = window.FTPlacesAr || { names: {}, states: {} }, t = raw.trim();
  if (!t || /[\u0600-\u06ff]/.test(t)) return t;
  if (i > 0 && /^[A-Z]{2}$/.test(t) && P0.states[t]) return P0.names[P0.states[t]] || t;
  const n = pnorm(t), bare = n.replace(/^(al|el|ad|as|an|ar|ash|at|az) /, '');
  return P0.names[n] || P0.names[bare] || land(n) || land(bare) || (n.startsWith('the ') && land(n.slice(4))) || t;
}
const placeAr = t => String(t || '').split(',').map((x, i) => placePart(x, i)).filter(Boolean).join('، ');

/* zodiac signs from the month and day of birth */
const ZODIAC = [
  ['capricorn', 'Capricorn', 'الجدي', '♑', 1, 19], ['aquarius', 'Aquarius', 'الدلو', '♒', 2, 18], ['pisces', 'Pisces', 'الحوت', '♓', 3, 20],
  ['aries', 'Aries', 'الحمل', '♈', 4, 19], ['taurus', 'Taurus', 'الثور', '♉', 5, 20], ['gemini', 'Gemini', 'الجوزاء', '♊', 6, 20],
  ['cancer', 'Cancer', 'السرطان', '♋', 7, 22], ['leo', 'Leo', 'الأسد', '♌', 8, 22], ['virgo', 'Virgo', 'العذراء', '♍', 9, 22],
  ['libra', 'Libra', 'الميزان', '♎', 10, 22], ['scorpio', 'Scorpio', 'العقرب', '♏', 11, 21], ['sagittarius', 'Sagittarius', 'القوس', '♐', 12, 21]
];
function zodiac(m, d) {
  if (!m || !d) return null;
  let z = ZODIAC.find(x => x[4] === m && d <= x[5]) || ZODIAC.find(x => x[4] === m % 12 + 1);
  return { key: z[0], en: z[1], ar: z[2], sym: z[3] + '\uFE0E' };
}

const D = {
  /* toolbar and status */
  'Undo': 'تراجع', 'Fit': 'ملء الشاشة', 'Add uncle or aunt': 'إضافة عمّ أو خال', 'More': 'المزيد', 'Save picture': 'حفظ الصورة', 'Sign in': 'تسجيل الدخول',
  'Admin': 'المشرف', 'Account': 'حسابي', 'Zoom out': 'تصغير', 'Zoom in': 'تكبير', 'Back': 'رجوع', 'Close': 'إغلاق', 'Done': 'تم',
  'Tap a person to add a photo or fix a name.': 'اضغط على أي شخص لإضافة صورة أو تصحيح اسم.',
  'Looking only. Sign in to add or change things.': 'للمشاهدة فقط. سجّل الدخول للإضافة أو التعديل.',
  'That part is locked.': 'هذا الجزء مقفل.', 'Sign in and join the family to change things.': 'سجّل الدخول وانضمّ إلى العائلة لتتمكن من التعديل.',
  'Saving…': 'جارٍ الحفظ…', 'Saved': 'تم الحفظ', 'That part is locked, so the change was not saved.': 'هذا الجزء مقفل، فلم يُحفظ التغيير.',
  'Your last change did not save. Check your connection and try again.': 'لم يُحفظ آخر تغيير. تحقّق من الاتصال وحاول مرة أخرى.',
  /* person panel */
  'Edit person': 'تعديل الشخص', 'This is me': 'هذا أنا', 'This is not me': 'هذا ليس أنا',
  'Lock my profile so nobody else can change it': 'اقفل ملفي حتى لا يغيّره أحد غيري', 'Locked by its owner': 'مقفل من صاحبه',
  'Admin lock: only the admin can change this profile': 'قفل المشرف: لا يغيّر هذا الملف إلا المشرف', 'This profile belongs to': 'هذا الملف يخصّ',
  'Nobody yet': 'لا أحد بعد', 'A relative': 'أحد الأقارب', 'a relative': 'أحد الأقارب', 'No photo yet': 'لا توجد صورة بعد', 'Upload photo': 'رفع صورة', 'Replace photo': 'تغيير الصورة',
  'Remove photo': 'حذف الصورة', 'Zoom': 'تكبير', 'Drag the photo to center the face.': 'اسحب الصورة لتوسيط الوجه.',
  'Name': 'الاسم', 'Name in Arabic': 'الاسم بالعربية', 'Nickname or other name': 'اللقب أو اسم آخر', 'Relation': 'صلة القرابة',
  'Brother, aunt, grandfather': 'أخ، عمّة، جدّ', 'Born': 'تاريخ الميلاد', 'Birthplace': 'مكان الميلاد', 'Lives in': 'يقيم في',
  'City, then state or country': 'المدينة ثم الولاية أو البلد', 'Wedding date': 'تاريخ الزواج', 'Note': 'ملاحظة',
  'Kept here for the family. It is not printed on the poster.': 'تبقى هنا للعائلة ولا تُطبع على اللوحة.',
  'Main person, shown in the large frame': 'الشخص الرئيسي، يظهر في الإطار الكبير', 'More photos of this person': 'صور أخرى لهذا الشخص',
  'Add photos': 'إضافة صور', 'Add family or change the order': 'إضافة أقارب أو تغيير الترتيب', 'Add spouse': 'إضافة زوج أو زوجة', 'Add child': 'إضافة ابن أو ابنة',
  'Add brother or sister': 'إضافة أخ أو أخت', 'Add parents above': 'إضافة الوالدين في الأعلى', 'Move left': 'تحريك لليسار', 'Move right': 'تحريك لليمين',
  'Remove from tree': 'حذف من الشجرة', 'Remove': 'حذف', 'Keep': 'إبقاء', 'Tap again to remove': 'اضغط مرة أخرى للحذف',
  'This person anchors the top of the tree, so they stay. Change the name or photo instead.': 'هذا الشخص هو رأس الشجرة فلا يُحذف. يمكنك تغيير الاسم أو الصورة.',
  'Locked by the admin. Only the admin can change this profile.': 'مقفل من المشرف. لا يغيّر هذا الملف إلا المشرف.',
  'You locked your profile. Only you and the admin can change it.': 'لقد قفلت ملفك. لا يغيّره إلا أنت والمشرف.',
  'This is your profile.': 'هذا ملفك.', 'You are looking only. Sign in and join the family to change things.': 'أنت تشاهد فقط. سجّل الدخول وانضمّ إلى العائلة لتتمكن من التعديل.',
  'The admin has locked the tree. You can change only your own profile.': 'قفل المشرف الشجرة. يمكنك تعديل ملفك فقط.',
  'This is now your profile. You can lock it so only you can change it.': 'أصبح هذا ملفك. يمكنك قفله حتى لا يغيّره أحد غيرك.',
  'Month': 'الشهر', 'Day': 'اليوم', 'Year': 'السنة',
  'Saving the photo…': 'جارٍ حفظ الصورة…', 'Adding the photo…': 'جارٍ إضافة الصورة…', 'That file could not be read. Try another photo.': 'تعذّرت قراءة الملف. جرّب صورة أخرى.',
  'That file is not a photo this browser can open. Try a JPG or PNG.': 'هذا الملف ليس صورة يمكن فتحها هنا. جرّب JPG أو PNG.',
  'Loading photos…': 'جارٍ تحميل الصور…', 'None yet.': 'لا يوجد شيء بعد.', 'This person already has 24 extra photos.': 'لهذا الشخص 24 صورة إضافية بالفعل.',
  'Adding photos…': 'جارٍ إضافة الصور…', 'Photos added': 'أُضيفت الصور', 'The photo could not be removed. Try again.': 'تعذّر حذف الصورة. حاول مرة أخرى.',
  'Photo removed': 'حُذفت الصورة', 'Use in the frame': 'استخدمها في الإطار', 'Removed. Use Undo to bring them back.': 'تم الحذف. استخدم «تراجع» للاسترجاع.',
  /* title, uncles */
  'The title': 'العنوان', 'Title on the ribbon': 'العنوان على الشريط', 'Add an uncle or aunt': 'إضافة عمّ أو خال',
  'Which side of the family? They appear in the top row, next to their brother or sister. Open them afterwards to add their spouse and children, your cousins.': 'من أي جهة من العائلة؟ يظهرون في الصف العلوي بجانب أخيهم أو أختهم. افتحهم بعد ذلك لإضافة أزواجهم وأولادهم.',
  /* more menu */
  'Find a person': 'البحث عن شخص', 'Upcoming birthdays': 'أعياد الميلاد القادمة', 'Family timeline': 'تاريخ العائلة', 'Map of where everyone lives': 'خريطة أماكن السكن',
  'Colors': 'الألوان', 'Save a large picture for printing': 'حفظ صورة كبيرة للطباعة', 'Backup and restore': 'النسخ الاحتياطي والاسترجاع',
  'Show birth dates and places on the poster': 'إظهار تواريخ وأماكن الميلاد على اللوحة', 'Name, relation or city': 'الاسم أو صلة القرابة أو المدينة',
  'Nobody in the tree matches that.': 'لا يوجد أحد في الشجرة بهذا الوصف.', 'Soonest first.': 'الأقرب أولًا.',
  'No birthdays yet. Open a person and fill in the month and day they were born.': 'لا توجد أعياد ميلاد بعد. افتح شخصًا واملأ شهر ويوم ميلاده.',
  'Births and weddings appear here on their own once their dates are filled in. Add any other moment below.': 'تظهر الولادات والزيجات هنا تلقائيًا عند تعبئة تواريخها. أضف أي حدث آخر في الأسفل.',
  'Add a moment': 'إضافة حدث', 'When': 'متى', 'What happened': 'ماذا حدث', 'Add moment': 'إضافة الحدث', 'Nothing on the timeline yet.': 'لا يوجد شيء في تاريخ العائلة بعد.',
  'Give the moment a month or year, and a few words.': 'اكتب شهر أو سنة الحدث وبضع كلمات عنه.', 'Moment added': 'أُضيف الحدث', 'In use': 'مستخدم',
  'Night and gold': 'ليلي وذهبي', 'Dark stone with the gold ring': 'حجر داكن مع الحلقة الذهبية', 'Midnight blue and gold': 'أزرق ليلي وذهبي', 'Emerald and gold': 'زمرّدي وذهبي', 'Burgundy and gold': 'خمري وذهبي', 'Black and silver': 'أسود وفضّي',
  'Where everyone lives': 'أين يسكن الجميع', 'Loading the map…': 'جارٍ تحميل الخريطة…', 'The map could not be loaded. Close this and try again.': 'تعذّر تحميل الخريطة. أغلق وحاول مرة أخرى.',
  'Nobody has a city yet. Open a person and fill in “Lives in” to place them here.': 'لا توجد مدينة لأي شخص بعد. افتح شخصًا واملأ «يقيم في» ليظهر هنا.',
  'Making the picture…': 'جارٍ إنشاء الصورة…', 'The picture could not be made. Try again.': 'تعذّر إنشاء الصورة. حاول مرة أخرى.',
  'Your picture is ready': 'صورتك جاهزة', 'Download it, or press and hold the picture and choose Save.': 'نزّلها، أو اضغط مطوّلًا على الصورة واختر «حفظ».', 'Download': 'تنزيل',
  'A backup is one file holding every name, date and photo. Keep it somewhere safe; it can rebuild the whole tree. Only the admin can make or restore one.': 'النسخة الاحتياطية ملف واحد يحفظ كل الأسماء والتواريخ والصور. احتفظ به في مكان آمن؛ يمكنه إعادة بناء الشجرة كلها. المشرف فقط ينشئها أو يسترجعها.',
  'Download a backup file': 'تنزيل نسخة احتياطية', 'Restore from a backup file': 'استرجاع من نسخة احتياطية', 'Replace the tree': 'استبدال الشجرة', 'Keep the current tree': 'إبقاء الشجرة الحالية',
  'Preparing the backup…': 'جارٍ تجهيز النسخة…', 'Backup saved': 'حُفظت النسخة', 'Restoring…': 'جارٍ الاسترجاع…', 'Backup restored': 'تم الاسترجاع',
  'The restore stopped part way. Check your connection and restore the file again.': 'توقف الاسترجاع في منتصفه. تحقّق من الاتصال واسترجع الملف مرة أخرى.',
  'That file could not be read.': 'تعذّرت قراءة الملف.', 'That is not a family tree backup file.': 'هذا ليس ملف نسخة احتياطية لشجرة العائلة.',
  /* account and admin */
  'Your account': 'حسابك', 'Family settings': 'إعدادات العائلة', 'You are the admin of this family tree.': 'أنت مشرف هذه الشجرة.', 'You are a member of this family tree.': 'أنت عضو في هذه الشجرة.',
  'You are looking only. Enter the family code to add or change things.': 'أنت تشاهد فقط. أدخل رمز العائلة لتتمكن من الإضافة أو التعديل.',
  'You have not picked your profile yet. Tap your own frame on the tree, then choose “This is me”.': 'لم تختر ملفك بعد. اضغط على إطارك في الشجرة ثم اختر «هذا أنا».',
  'Your name, as the family sees it': 'اسمك كما تراه العائلة', 'Show my profile': 'أظهر ملفي', 'Enter the family code': 'أدخل رمز العائلة', 'Sign out': 'تسجيل الخروج',
  'Family code': 'رمز العائلة', 'Save the code': 'حفظ الرمز', 'Family members': 'أفراد العائلة',
  'Give relatives this code and the link to this site. Anyone with both can join and add to the tree. Change it to stop new people joining with the old one.': 'أعطِ الأقارب هذا الرمز ورابط الموقع. من يملك الاثنين يستطيع الانضمام والإضافة. غيّره لمنع انضمام أحد بالرمز القديم.',
  'Lock the whole tree: relatives can change only their own profile': 'قفل الشجرة كلها: يعدّل كل قريب ملفه فقط', 'Anyone with the link can look, without signing in': 'أي شخص لديه الرابط يستطيع المشاهدة دون تسجيل الدخول',
  'Name saved': 'حُفظ الاسم', 'Your name did not save. Try again.': 'لم يُحفظ اسمك. حاول مرة أخرى.', 'Make the family code at least 6 characters.': 'اجعل رمز العائلة 6 أحرف على الأقل.',
  'Family code saved': 'حُفظ رمز العائلة', 'The code did not save. Try again.': 'لم يُحفظ الرمز. حاول مرة أخرى.', 'That did not save. Try again.': 'لم يتم الحفظ. حاول مرة أخرى.',
  /* the admin's control */
  'New relatives wait for me to let them in': 'الأقارب الجدد ينتظرون حتى أسمح لهم بالدخول', 'Waiting to join': 'بانتظار الانضمام',
  'What relatives can do': 'ما يستطيع الأقارب فعله',
  'Anything switched off, only you can do. Relatives can still suggest a change for you to accept, and lock their own profile.': 'كل ما هو مُطفأ لا يفعله إلا أنت. يبقى بإمكان الأقارب اقتراح تعديل لتقبله، وقفل ملفاتهم.',
  'Change their own profile and photo': 'تعديل ملفهم وصورتهم', 'Fix other people’s profiles and photos, unless locked': 'تصحيح ملفات وصور الآخرين ما لم تكن مقفلة',
  'Add, move and remove people, and change the title, colors and timeline': 'إضافة الأشخاص ونقلهم وحذفهم، وتغيير العنوان والألوان وتاريخ العائلة',
  'Post family news and comments': 'نشر أخبار العائلة والتعليقات', 'Add stories and voice recordings': 'إضافة الحكايات والتسجيلات الصوتية', 'Add recipes': 'إضافة الأطباق',
  'Blocked': 'محظور', 'Let in': 'السماح بالدخول', 'Turn away': 'رفض', 'Block': 'حظر', 'Unblock': 'إلغاء الحظر', 'Tap again to block': 'اضغط مرة أخرى للحظر', 'Unblocked': 'أُلغي الحظر',
  'Only the admin changes this profile. You can suggest a change.': 'المشرف وحده يعدّل هذا الملف. يمكنك اقتراح تعديل.',
  'Only the admin changes it.': 'المشرف وحده يعدّله.', 'You can suggest a change.': 'يمكنك اقتراح تعديل.',
  'Thank you. The admin will let you in soon. The family tree opens here as soon as they do.': 'شكرًا لك. سيسمح لك المشرف بالدخول قريبًا، وستُفتح شجرة العائلة هنا فور ذلك.',
  'The admin has removed you from this family tree.': 'أزالك المشرف من شجرة العائلة هذه.', 'The admin then lets you in.': 'ثم يسمح لك المشرف بالدخول.',
  'Make the family code at least 6 characters. It was not changed.': 'اجعل رمز العائلة 6 أحرف على الأقل. لم يتغيّر الرمز.',
  'The code did not save. Check your connection and try again.': 'لم يُحفظ الرمز. تحقّق من الاتصال وحاول مرة أخرى.',
  /* sign-in */
  'Family Tree': 'شجرة العائلة', 'Opening the family tree…': 'جارٍ فتح شجرة العائلة…', 'Continue with Google': 'المتابعة بحساب Google', 'or use email': 'أو استخدم البريد الإلكتروني',
  'Your name': 'اسمك', 'Email': 'البريد الإلكتروني', 'Password': 'كلمة المرور', 'Create a new account': 'إنشاء حساب جديد', 'I forgot my password': 'نسيت كلمة المرور',
  'Create account': 'إنشاء الحساب', 'I already have an account': 'لديّ حساب', 'Join the family tree': 'الانضمام إلى شجرة العائلة',
  'Make me the admin and start the tree': 'اجعلني المشرف وابدأ الشجرة', 'Just look for now': 'أشاهد فقط الآن',
  'This family tree is new. Sign in to set it up.': 'هذه الشجرة جديدة. سجّل الدخول لإعدادها.', 'Sign in to see the family tree and add to it.': 'سجّل الدخول لمشاهدة شجرة العائلة والإضافة إليها.',
  'This copy is a demo that stays on this device.': 'هذه نسخة تجريبية تبقى على هذا الجهاز.',
  'If the Google button does not open here, open this page in Safari or Chrome, or use email and a password.': 'إذا لم يفتح زر Google هنا، افتح الصفحة في Safari أو Chrome، أو استخدم البريد وكلمة مرور.',
  'The tree has not been started yet. Start it now.': 'لم تبدأ الشجرة بعد. ابدأها الآن.',
  'You are the first one here. The first person becomes the admin, who manages the family and can lock things.': 'أنت أول من وصل. أول شخص يصبح المشرف الذي يدير العائلة ويستطيع القفل.',
  'Enter the family code to join. The admin of this tree can give it to you.': 'أدخل رمز العائلة للانضمام. مشرف الشجرة يعطيك إياه.',
  'This browser blocked the Google window. Use email and a password instead.': 'منع المتصفح نافذة Google. استخدم البريد وكلمة مرور.',
  'That email and password do not match an account.': 'البريد وكلمة المرور لا يطابقان أي حساب.', 'That email already has an account. Sign in instead.': 'لهذا البريد حساب بالفعل. سجّل الدخول.',
  'Choose a password of at least 6 characters.': 'اختر كلمة مرور من 6 أحرف على الأقل.', 'Enter a full email address.': 'أدخل بريدًا إلكترونيًا كاملًا.',
  'Too many tries. Wait a few minutes, then try again.': 'محاولات كثيرة. انتظر بضع دقائق ثم حاول.', 'No connection. Check the internet and try again.': 'لا يوجد اتصال. تحقّق من الإنترنت وحاول مرة أخرى.',
  'Sign-in is not switched on for this site yet. Tell the admin.': 'تسجيل الدخول غير مفعّل لهذا الموقع بعد. أخبر المشرف.', 'That did not work. Try again.': 'لم ينجح ذلك. حاول مرة أخرى.',
  'Someone else already set this tree up. Reload the page.': 'شخص آخر أعدّ هذه الشجرة. أعد تحميل الصفحة.', 'Setting up did not work. Check your connection and try again.': 'لم ينجح الإعداد. تحقّق من الاتصال وحاول مرة أخرى.',
  'Type your name first.': 'اكتب اسمك أولًا.', 'Type the family code.': 'اكتب رمز العائلة.', 'Welcome. Tap your own frame and choose “This is me”.': 'أهلًا بك. اضغط على إطارك واختر «هذا أنا».',
  'That code is not right. Check it with the admin.': 'الرمز غير صحيح. تأكّد منه مع المشرف.', 'Joining did not work. Check your connection and try again.': 'لم ينجح الانضمام. تحقّق من الاتصال وحاول مرة أخرى.',
  'Type your password.': 'اكتب كلمة المرور.', 'Type your name.': 'اكتب اسمك.', 'Type your email above first, then tap this again.': 'اكتب بريدك في الأعلى أولًا ثم اضغط هنا مرة أخرى.',
  'The family tree could not connect. Check your internet connection, then reload this page.': 'تعذّر الاتصال بشجرة العائلة. تحقّق من الإنترنت ثم أعد تحميل الصفحة.',
  /* words on the poster and relations */
  'Add name': 'أضف الاسم', 'Married': 'الزواج', 'this person': 'هذا الشخص', 'You': 'أنت',
  'Father': 'الأب', 'Mother': 'الأم', 'Brother': 'الأخ', 'Sister': 'الأخت', 'Son': 'الابن', 'Daughter': 'الابنة', 'Wife': 'الزوجة', 'Husband': 'الزوج', 'Spouse': 'الزوج / الزوجة',
  'Grandfather': 'الجدّ', 'Grandmother': 'الجدّة', 'Uncle': 'العمّ / الخال', 'Aunt': 'العمّة / الخالة', 'Uncle or aunt': 'عمّ أو خال', 'Cousin': 'ابن العمّ / الخال',
  'Nephew': 'ابن الأخ / الأخت', 'Niece': 'ابنة الأخ / الأخت', 'Niece or nephew': 'ابن الأخ / الأخت', 'Brother or sister': 'أخ أو أخت', 'Child': 'ابن / ابنة',
  'Brother-in-law': 'الصهر', 'Sister-in-law': 'زوجة الأخ', 'Family cat': 'قطّة العائلة', 'Zodiac sign': 'البرج'
};

/* text that is put together from parts */
const P = [
  [/^Locked by (.+)\. Only they and the admin can change it\.$/, m => 'مقفل من ' + m[1] + '. لا يغيّره إلا صاحبه والمشرف.'],
  [/^This is the profile of (.+)\.$/, m => 'هذا ملف ' + m[1] + '.'],
  [/^Your profile on the tree: (.+)\.$/, m => 'ملفك في الشجرة: ' + m[1] + '.'],
  [/^On the side of (.+)$/, m => 'من جهة ' + m[1]],
  [/^(.+), turning (\d+)$/, m => m[1] + '، يبلغ ' + arNum(m[2])],
  [/^(.+), in (\d+) days?$/, m => m[1] + '، بعد ' + arNum(m[2]) + (m[2] === '1' ? ' يوم' : ' يومًا')],
  [/^(.+), today$/, m => m[1] + '، اليوم'],
  [/^(.+) was born in (.+)$/, m => 'ولادة ' + m[1] + ' في ' + placeAr(m[2])],
  [/^(.+) was born$/, m => 'ولادة ' + m[1]],
  [/^(.+) passed away$/, m => 'وفاة ' + m[1]],
  [/^(.+) and (.+) were married$/, m => 'زواج ' + m[1] + ' و' + m[2]],
  [/^(\d+) places? on the map\. To add more, open a person and fill in “Lives in”\.$/, m => arNum(m[1]) + ' على الخريطة. للإضافة افتح شخصًا واملأ «يقيم في».'],
  [/^Not found on the map: (.+)\. Try the nearest large city, or add the country after a comma\.$/, m => 'غير موجود على الخريطة: ' + m[1] + '. جرّب أقرب مدينة كبيرة، أو أضف البلد بعد فاصلة.'],
  [/^This backup holds (\d+) people(?:, saved (.+))?\. Replace the tree you see now with it\?$/, m => 'تحتوي هذه النسخة على ' + arNum(m[1]) + ' شخصًا' + (m[2] ? '، حُفظت في ' + m[2] : '') + '. هل تستبدل الشجرة الحالية بها؟'],
  [/^Remove (.+) from the tree\?( Everyone attached only through them will be removed too\.)?$/, m => 'حذف ' + m[1] + ' من الشجرة؟' + (m[2] ? ' سيُحذف أيضًا كل من يرتبط بالشجرة عن طريقه فقط.' : '')],
  [/^(.+) is locked or belongs to someone, so this cannot be removed\.$/, m => m[1] + ' مقفل أو يخصّ أحدًا، فلا يمكن الحذف.'],
  [/^A link to reset your password is on its way to (.+)\.$/, m => 'أُرسل رابط إعادة تعيين كلمة المرور إلى ' + m[1] + '.'],
  [/^(\d+) of the photos could not be added\.$/, m => 'تعذّرت إضافة ' + m[1] + ' من الصور.'],
  [/^(.*?)(?:, )?profile: (.+)$/, m => (m[1] ? m[1] + '، ' : '') + 'الملف: ' + m[2]],
  [/^Saved\. New relatives use “(.+)” from now on\.$/, m => 'تم الحفظ. يستخدم الأقارب الجدد «' + m[1] + '» من الآن.'],
  [/^(.*?)(?:, )?invited as (.+)$/, m => (m[1] ? m[1] + '، ' : '') + 'مدعو باسم ' + m[2]],
  [/^(.*?)(?:, )?no profile picked$/, m => (m[1] ? m[1] + '، ' : '') + 'لم يختر ملفًا'],
  [/^Print picture ready, (\d+) by (\d+) pixels$/, m => 'صورة الطباعة جاهزة، ' + m[1] + ' × ' + m[2]]
];
/* labels read aloud by screen readers only */
const PA = [[/^Edit (.+)$/, m => 'تعديل ' + m[1]], [/^Open (.+)$/, m => 'فتح ' + m[1]], [/^Remove (.+)$/, m => 'حذف ' + m[1]]];

let lang = 'en';
try { lang = localStorage.getItem(KEY) || (/^ar\b/i.test(navigator.language || '') ? 'ar' : 'en'); } catch (e) {}
if (lang !== 'ar') lang = 'en';
const listeners = [];

function one(s, spoken) {
  if (Object.prototype.hasOwnProperty.call(D, s)) return D[s];
  for (let i = 0; i < P.length; i++) { const m = s.match(P[i][0]); if (m) return P[i][1](m); }
  if (spoken) for (let i = 0; i < PA.length; i++) { const m = s.match(PA[i][0]); if (m) return PA[i][1](m); }
  return null;
}
function tr(s, spoken) {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), core = m[2];
  if (!core || !/[A-Za-z]/.test(core)) return null;
  let hit = one(core, spoken);
  if (hit == null) {
    /* several sentences put together: translate each one */
    const parts = core.match(/[^.?!…]+[.?!…]*\s*/g) || [];
    if (parts.length > 1) { const out = parts.map(x => one(x.trim())); if (out.every(x => x != null)) hit = out.join(' '); }
  }
  return hit == null ? null : m[1] + hit + m[3];
}

/* swapping what is on the page */
const texts = new WeakMap(), attrs = new WeakMap(), ATTR = ['placeholder', 'aria-label', 'title', 'alt'];
const skip = n => { const p = n.parentNode; return !p || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.nodeName === 'TEXTAREA' || (p.closest && p.closest('[data-keep]')); };
function textNode(n) {
  const o = texts.get(n);
  if (lang !== 'ar') { if (o && n.data === o.ar) n.data = o.en; return; }
  if (o && n.data === o.ar) return;
  if (skip(n)) return;
  const mi = n.parentNode.nodeName === 'OPTION' ? EN_MON.indexOf(n.data.trim()) : -1;
  const t = mi >= 0 ? AR_MON[mi] : tr(n.data);
  if (t != null && t !== n.data) { texts.set(n, { en: n.data, ar: t }); n.data = t; }
}
function attrNode(el) {
  let rec = attrs.get(el);
  ATTR.forEach(a => {
    if (!el.hasAttribute(a)) return;
    const v = el.getAttribute(a), o = rec && rec[a];
    if (lang !== 'ar') { if (o && v === o.ar) el.setAttribute(a, o.en); return; }
    if (o && v === o.ar) return;
    const t = tr(v, a !== 'placeholder');
    if (t != null && t !== v) { if (!rec) { rec = {}; attrs.set(el, rec); } rec[a] = { en: v, ar: t }; el.setAttribute(a, t); }
  });
}
function sweep(root) {
  if (root.nodeType === 3) { textNode(root); return; }
  if (root.nodeType !== 1) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) textNode(n);
  if (root.matches && root.matches('[placeholder],[aria-label],[title],[alt]')) attrNode(root);
  root.querySelectorAll('[placeholder],[aria-label],[title],[alt]').forEach(attrNode);
}
function dress() {
  const h = document.documentElement;
  h.lang = lang; h.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-lang-switch]').forEach(b => { b.textContent = lang === 'ar' ? 'English' : 'عربي'; b.setAttribute('lang', lang === 'ar' ? 'en' : 'ar'); });
}
new MutationObserver(list => {
  if (lang !== 'ar') return;
  list.forEach(m => {
    if (m.type === 'characterData') textNode(m.target);
    else if (m.type === 'attributes') attrNode(m.target);
    else m.addedNodes.forEach(sweep);
  });
}).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });

const api = window.FTLang = {
  get ar() { return lang === 'ar'; },
  get lang() { return lang; },
  set(next) {
    lang = next === 'ar' ? 'ar' : 'en';
    try { localStorage.setItem(KEY, lang); } catch (e) {}
    dress(); sweep(document.body);
    listeners.forEach(fn => { try { fn(lang); } catch (e) { console.error(e); } });
    sweep(document.body);
  },
  toggle() { api.set(lang === 'ar' ? 'en' : 'ar'); },
  onChange(fn) { listeners.push(fn); },
  /* one string, in the language on screen */
  t(s) { if (lang !== 'ar' || !s) return s; const x = tr(s); return x == null ? s : x; },
  /* pick between two ready sentences */
  pick(en, ar) { return lang === 'ar' ? ar : en; },
  add(more) { Object.assign(D, more); },
  months() { return lang === 'ar' ? AR_MON : EN_MON; },
  arMonths: AR_MON,
  date(q) { return lang === 'ar' ? [q.d ? arNum(q.d) : '', q.m ? AR_MON[q.m - 1] : '', q.y ? arNum(q.y) : ''].filter(Boolean).join(' ') : ''; },
  day(q, mon) { return lang === 'ar' ? arNum(q.d) + ' ' + AR_MON[q.m - 1] : mon[q.m - 1] + ' ' + q.d; },
  born(b, pl, sign) {
    return lang === 'ar' ? 'الميلاد' + (b ? ' ' + b : '') + (pl ? '، ' + placeAr(pl) : '') + (sign ? ' · برج ' + sign.ar : '')
      : 'Born' + (b ? ' ' + b : '') + (pl ? ' in ' + pl : '') + (sign ? ' · ' + sign.en : '');
  },
  lives(c) { return lang === 'ar' ? 'السكن: ' + placeAr(c) : 'Lives in ' + c; },
  /* a place, a number or a year in the language on screen */
  place(t) { return lang === 'ar' ? placeAr(t) : t; },
  num(v) { return lang === 'ar' ? arNum(v) : String(v); },
  arNum, placeAr, zodiac,
  /* the painted figure for a sign, from the family's zodiac painting */
  signImg(z, cls) { if (!z) return null; const im = document.createElement('img'); im.src = 'art/zodiac/' + z.key + '.webp'; im.alt = ''; im.className = 'zfig' + (cls ? ' ' + cls : ''); im.decoding = 'async'; return im; },
  signName(z) { return z ? (lang === 'ar' ? 'برج ' + z.ar : z.en) : ''; },
  signText(z) { return z ? (lang === 'ar' ? z.sym + ' برج ' + z.ar : z.sym + ' ' + z.en) : ''; }
};
dress();
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-lang-switch]'); if (b) api.toggle(); });
if (lang === 'ar') sweep(document.body);
})();
