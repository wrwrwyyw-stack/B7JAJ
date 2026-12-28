import type { LandmarkDef } from './types.ts';
import { EXPANSION_SITES as S, UNDERGROUND as U } from './expansionData';
import { CITADEL_HEIGHT, CITADEL_X, CITADEL_Z, RUNWAY_Z } from './terrain.ts';
import { GLASS_PASSAGE as P } from './marineData';

export const LANDMARKS: LandmarkDef[] = [
  {
    id: 'boulevard',
    nameAr: 'بوليفارد العبدلي وبرج روتانا',
    shortAr: 'البوليفارد',
    x: -142,
    z: -162,
    labelHeight: 142,
    carSpawn: { x: -142, z: -72, yaw: 0 },
    planeSpawn: { x: -310, y: 120, z: -162, yaw: Math.PI * 0.5 },
    droneSpawn: { x: -68, y: 7.4, z: -162, yaw: -Math.PI * 0.5, pitch: 0.03 },
    radius: 85,
    factAr:
      'يتوسط بوليفارد العبدلي قلب عمّان الحديث ويعلوه برج روتانا المنحني بواجهة زجاجية وزعانف ألمنيوم فضية، وتحيطه في نسخة 2040 أبراج خضراء شاهقة وجسور مشاة معلقة.',
    tipAr: 'فعّل وضع 2040 لترى ناطحات السحاب البيئية والقطار المعلق والتكاسي الطائرة فوق البوليفارد.',
  },
  {
    id: 'sky_district_2040',
    nameAr: 'حي عمّان 2040 للأبراج الذكية',
    shortAr: 'حي 2040',
    x: -316,
    z: -162,
    labelHeight: 158,
    carSpawn: { x: -250, z: -162, yaw: -Math.PI * 0.5 },
    planeSpawn: { x: -420, y: 138, z: -162, yaw: Math.PI * 0.5 },
    droneSpawn: { x: -135, y: 122, z: -20, yaw: -2.28, pitch: -0.18 },
    radius: 82,
    factAr:
      'رؤية مستقبلية تخيلية لغرب عمّان عام 2040 تضم ناطحات سحاب ملتوية بحدائق عمودية وألواح شمسية ومهبطاً جوياً للتكاسي الكهربائية الذاتية.',
    tipAr: 'يمكنك المقارنة فوراً بين الحاضر 2026 والمستقبل 2040 من شريط الأدوات السفلي.',
  },
  {
    id: 'roman_theater',
    nameAr: 'المدرج الروماني والساحة الهاشمية',
    shortAr: 'المدرج الروماني',
    x: 280,
    z: -158,
    labelHeight: 54,
    carSpawn: { x: 280, z: -246, yaw: 0 },
    planeSpawn: { x: 280, y: 105, z: -310, yaw: 0 },
    droneSpawn: { x: 280, y: 66, z: -262, yaw: 0, pitch: -0.35 },
    radius: 78,
    factAr:
      'معلم أثري من القرن الثاني الميلادي يتسع لنحو 6,000 متفرج على ثلاث طبقات حجرية محفورة في الجبل، يواجه الشمال لحماية الجمهور من شمس الظهيرة وتقابله الساحة الهاشمية.',
    tipAr: 'من هذه الزاوية ترى الطبقات الثلاث والأروقة الكورنثية ومسرح الأوديون المجاور بوضوح تام.',
  },
  {
    id: 'citadel',
    nameAr: 'جبل القلعة وسارية رغدان',
    shortAr: 'جبل القلعة',
    x: CITADEL_X,
    z: CITADEL_Z,
    labelHeight: CITADEL_HEIGHT + 72,
    carSpawn: { x: CITADEL_X, z: -252, yaw: Math.PI },
    planeSpawn: { x: 115, y: 130, z: CITADEL_Z, yaw: Math.PI * 0.5 },
    droneSpawn: { x: 190, y: CITADEL_HEIGHT + 52, z: -230, yaw: -2.28, pitch: -0.18 },
    radius: 82,
    factAr:
      'تتربع قلعة عمّان فوق هضبة تاريخية وتحتضن معبد هرقل ذي الأعمدة العملاقة والقصر الأموي وسارية العلم الأردني الشاهقة المطلة على وسط البلد.',
    tipAr: 'شاهد العلم الأردني وهو يرفرف في الأعلى مع إطلالة بانورامية على كامل العاصمة.',
  },
  {
    id: 'abdoun_bridge',
    nameAr: 'جسر عبدون المعلق',
    shortAr: 'جسر عبدون',
    x: -30,
    z: 0,
    labelHeight: 94,
    carSpawn: { x: -22.2, z: -66, yaw: 0 },
    planeSpawn: { x: -30, y: 108, z: -210, yaw: 0 },
    droneSpawn: { x: 140, y: 54, z: 32, yaw: 1.76, pitch: -0.02 },
    radius: 82,
    factAr:
      'الجسر المعلق الوحيد في الأردن، يمتد مستقيماً وأفقياً بارتفاع شاهق فوق وادي عبدون بين جبل عمّان شمالاً وجبل عبدون جنوباً، وتدعمه ثلاثة أبراج خرسانية على شكل حرف Y مع 60 كابلاً فولاذياً مشدوداً.',
    tipAr: 'شاهد الجسر مستقيماً ومعلقاً بين الجبلين أو قُد سيارتك فوق سطحه المرتفع وتحته على الكورنيش.',
  },
  {
    id: 'corniche',
    nameAr: 'نهر عمّان الصناعي والكورنيش',
    shortAr: 'النهر والكورنيش',
    x: 68,
    z: 0,
    labelHeight: 28,
    carSpawn: { x: 35, z: -62, yaw: Math.PI * 0.5 },
    planeSpawn: { x: -240, y: 62, z: 0, yaw: Math.PI * 0.5 },
    droneSpawn: { x: 18, y: 28, z: -48, yaw: -0.78, pitch: -0.22 },
    radius: 72,
    factAr:
      'ممر مائي صناعي حديث يعبر قلب عمّان تحيط به أرصفة حجرية عريضة وأشجار النخيل ومقاهٍ مظللة وقوارب نزهة، وتعلوه في 2040 أقواس إضاءة ذكية بالطاقة الشمسية.',
    tipAr: 'انتقل إلى وضع الغروب لمشاهدة انعكاس الشمس الذهبية فوق مياه النهر.',
  },
  {
    id: 'mosque',
    nameAr: 'مسجد الملك عبدالله الأول',
    shortAr: 'مسجد الملك عبدالله',
    x: 72,
    z: -162,
    labelHeight: 64,
    carSpawn: { x: 72, z: -72, yaw: Math.PI * 0.5 },
    planeSpawn: { x: 72, y: 102, z: -260, yaw: 0 },
    droneSpawn: { x: 146, y: 48, z: -88, yaw: 2.38, pitch: -0.25 },
    radius: 76,
    factAr:
      'من أيقونات عمّان المعمارية بقبته الفسيفسائية الزرقاء المهيبة التي يبلغ قطرها 35 متراً وساحته الواسعة وأروقته ومئذنتيه التوأم.',
    tipAr: 'تم إبعاد جميع المباني عن ساحته ليظهر المسجد كاملاً ومتناسقاً من كل زاوية.',
  },
  {
    id: 'stadium',
    nameAr: 'ستاد عمّان الدولي',
    shortAr: 'الملعب الدولي',
    x: -142,
    z: 162,
    labelHeight: 62,
    carSpawn: { x: -142, z: 74, yaw: Math.PI * 0.5 },
    planeSpawn: { x: -290, y: 112, z: 162, yaw: Math.PI * 0.5 },
    droneSpawn: { x: -56, y: 66, z: 78, yaw: 2.35, pitch: -0.36 },
    radius: 82,
    factAr:
      'الملعب الوطني الرئيسي في مدينة الحسين للشباب، يضم مدرجات بيضاوية ومظلة بيضاء أنيقة ومضمار جري وأربعة أبراج كشافات عملاقة وشاشة نتيجة حديثة.',
    tipAr: 'فعّل وضع الليل لتشاهد إضاءة الملعب القوية تنعكس فوق العشب الأخضر.',
  },
  {
    id: 'airport',
    nameAr: 'مطار عمّان الدولي ومهبط الطائرات',
    shortAr: 'المطار والمهبط',
    x: 225,
    z: RUNWAY_Z,
    labelHeight: 54,
    carSpawn: { x: 185, z: 248, yaw: Math.PI * 0.5 },
    planeSpawn: { x: 64, y: 0.05, z: RUNWAY_Z, yaw: Math.PI * 0.5 },
    droneSpawn: { x: 35, y: 48, z: 215, yaw: -1.18, pitch: -0.22 },
    radius: 95,
    factAr:
      'مطار متكامل بمدرج طويل (390 م) وصالة ركاب زجاجية حديثة وجسور صعود وحظيرة طائرات وبرج مراقبة دوّار ومهبطي طائرات مروحية وتكاسي طائرة.',
    tipAr: 'اختر الطائرة واضغط W للانطلاق بأقصى دفع ثم Space للإقلاع والتحليق فوق عمّان 2040.',
  },
  {
    id: 'dabouq',
    nameAr: 'ضاحية دابوق ومسجدها',
    shortAr: 'دابوق',
    x: -490,
    z: -720,
    labelHeight: 46,
    carSpawn: { x: -490, z: -568, yaw: Math.PI },
    planeSpawn: { x: -650, y: 120, z: -720, yaw: Math.PI * 0.5 },
    droneSpawn: { x: -410, y: 58, z: -610, yaw: 2.35, pitch: -0.24 },
    radius: 115,
    factAr:
      'ضاحية دابوق في شمال غرب عمّان تشتهر بفللها الحجرية ذات القرميد الأحمر وأشجار السرو والزيتون ومسجدها الأبيض ذي القبة الزرقاء المتصلة بالحزام الدائري الشمالي.',
    tipAr: 'استكشف الطريق الدائري الشمالي المؤدي مباشرة إلى ضاحية دابوق وتلاع العلي.',
  },
  {
    id: 'khalda',
    nameAr: 'ضاحية خلدا والطريق السريع الغربي',
    shortAr: 'خلدا',
    x: -820,
    z: -260,
    labelHeight: 54,
    carSpawn: { x: -646, z: -260, yaw: -Math.PI * 0.5 },
    planeSpawn: { x: -960, y: 125, z: -260, yaw: Math.PI * 0.5 },
    droneSpawn: { x: -690, y: 64, z: -155, yaw: -2.2, pitch: -0.22 },
    radius: 115,
    factAr:
      'خلدا بوابة عمّان الغربية، تضم مجمعات تجارية حديثة ومكاتب زجاجية متصلة بالطريق الدائري الغربي وطريق السلط السريع.',
    tipAr: 'توجه غرباً عبر طريق السلط لمشاهدة شلال الجبل الثلجي في نهاية الوادي.',
  },
  {
    id: 'marka_east',
    nameAr: 'ماركا الشرقية ومزرعة الطاقة الشمسية',
    shortAr: 'ماركا الشرقية',
    x: 825,
    z: -265,
    labelHeight: 38,
    carSpawn: { x: 648, z: -265, yaw: Math.PI * 0.5 },
    planeSpawn: { x: 960, y: 120, z: -265, yaw: -Math.PI * 0.5 },
    droneSpawn: { x: 700, y: 62, z: -150, yaw: -0.82, pitch: -0.26 },
    radius: 120,
    factAr:
      'توسع شرق عمّان على امتداد طريق الزرقاء السريع، ويضم حقولاً واسعة للألواح الشمسية ومستودعات لوجستية حديثة وأحياء سكنية شرقية.',
    tipAr: 'شاهد لمعان الألواح الشمسية وقت الظهيرة أو الغروب من الطائرة أو الدرون.',
  },
  {
    id: 'al_muqabalayn',
    nameAr: 'المقابلين وبرج التلفزيون الأردني',
    shortAr: 'المقابلين',
    x: -95,
    z: 745,
    labelHeight: 132,
    carSpawn: { x: -95, z: 568, yaw: 0 },
    planeSpawn: { x: -290, y: 145, z: 745, yaw: Math.PI * 0.5 },
    droneSpawn: { x: 48, y: 112, z: 545, yaw: -2.48, pitch: -0.14 },
    radius: 125,
    factAr:
      'تطل ضاحية المقابلين جنوب عمّان على العاصمة من خلال برج التلفزيون الأردني الشاهق ومبنى الإذاعة، وترتبط مباشرة بالحزام الدائري الجنوبي وطريق المطار الصحراوي.',
    tipAr: 'فعّل وضع الليل لترى منارة الطيران الحمراء تومض فوق قمة البرج.',
  },
  ...([
    ['japan', 'الحي الياباني وحدائق الساكورا', 'الحي الياباني', S.japan, 110],
    ['berk', 'جزيرة بيرك الثلجية', 'جزيرة بيرك', S.berk, 115],
    ['dexter', 'منزل ديكستر وفريق سكوبي دو', 'منزل ديكستر', S.dexter, 35],
    ['base', 'قاعدة السهل العسكرية', 'القاعدة', S.base, 112],
    ['coastal_airport', 'مطار الساحل الدولي', 'مطار الساحل', S.airport, 75],
    ['harbor', 'مرسى الساحل والكهوف البحرية', 'مرسى الساحل', S.harbor, 25],
    ['baroque_palace', 'قصر الباروك وحدائقه', 'قصر الباروك', S.palace, 130],
    ['gothic_castle', 'القلعة القوطية', 'القلعة القوطية', S.castle, 38],
  ] as const).map(([id, nameAr, shortAr, s, offset]) => ({
    id, nameAr, shortAr, x:s.x, z:s.z, labelHeight:s.height+45,
    carSpawn: id==='coastal_airport' ? {x:s.x,z:s.z+48,yaw:Math.PI} : id==='dexter' ? {x:s.x-24,z:s.z+17,yaw:Math.PI} : {x:s.x,z:s.z+offset,yaw:Math.PI},
    planeSpawn:{x:s.x-160,y:s.height+110,z:s.z+120,yaw:Math.PI/2},
    droneSpawn:{x:s.x-65,y:s.height+38,z:s.z+90,yaw:2.5,pitch:-0.22},
    radius:90,
    factAr:id==='baroque_palace' ? 'قصر بواجهات حجرية وقبة وحدائق هندسية ونوافير وقاعة مزخرفة.' : id==='gothic_castle' ? 'قلعة بأبراج مدببة وساحة داخلية وقاعة يمكن دخولها.' : 'منطقة جديدة في عالم الاستكشاف الموسع.',
    tipAr:id==='berk' ? 'اعبر الجسر نحو القاعة الخشبية وحلبة التنانين.' : id==='baroque_palace' ? 'اتبع الممر بين النوافير وادخل القاعة لصعود الدرج.' : 'استكشف المكان سيراً على الأقدام لرؤية التفاصيل.',
  })),
  {
    id:'glass_passage',nameAr:'الممر الزجاجي تحت الماء',shortAr:'الممر البحري',
    x:P.x,z:P.z,labelHeight:0,
    carSpawn:{x:P.x,z:P.z+26,yaw:Math.PI},
    planeSpawn:{x:P.x-100,y:60,z:P.z,yaw:Math.PI/2},
    droneSpawn:{x:P.x,y:15,z:P.z+50,yaw:Math.PI,pitch:-0.3},
    radius:18,factAr:'ممر زجاجي يطل على الشعاب والأسماك.',
    tipAr:'انتقل إلى الممر من الخريطة أو اسبح باستخدام Shift للغوص وSpace للصعود.',
  },
  {
    id:'underground', nameAr:'محطة مترو الكورنيش تحت الأرض', shortAr:'المترو الأرضي',
    x:U.entranceX,z:U.entranceZ,labelHeight:8,
    carSpawn:{x:U.entranceX,z:U.entranceZ+3,yaw:0},
    planeSpawn:{x:U.entranceX-100,y:65,z:U.entranceZ,yaw:Math.PI/2},
    droneSpawn:{x:U.entranceX+20,y:28,z:U.entranceZ+20,yaw:-2.3,pitch:-0.5},
    radius:12, factAr:'مدخل إلى رصيف المترو تحت الكورنيش.',
    tipAr:'اختر المشي واقترب من المدخل ثم اضغط E للدخول أو الخروج.',
  },
  ...([['alpine','كهوف الجبال الشمالية',S.alpine],['valley','وادي الجنوب',S.valley],['sports','المدينة الرياضية والقصور',S.sports],['maya','أهرامات المايا',S.maya]] as const).map(([id,name,s])=>({
    id, nameAr:name, shortAr:name, x:s.x,z:s.z,labelHeight:s.height+25,
    carSpawn:{x:s.x,z:s.z+35,yaw:Math.PI}, planeSpawn:{x:s.x-100,y:s.height+95,z:s.z,yaw:Math.PI/2},
    droneSpawn:{x:s.x-40,y:s.height+40,z:s.z+65,yaw:2.5,pitch:-0.3},radius:65,
    factAr:'منطقة جبلية جديدة تضم ممراً صخرياً وإطلالة على الوادي.',tipAr:'استكشف الكهف سيراً على الأقدام.'
  })),
];

export function findNearestLandmark(
  x: number,
  z: number
): { landmark: LandmarkDef; distance: number } {
  let best = LANDMARKS[0];
  let bestDist = Infinity;
  for (let i = 0; i < LANDMARKS.length; i++) {
    const lm = LANDMARKS[i];
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < bestDist) {
      bestDist = d;
      best = lm;
    }
  }
  return { landmark: best, distance: bestDist };
}

export function getNextUndiscovered(discoveredIds: string[]): LandmarkDef | null {
  const set = new Set(discoveredIds);
  for (let i = 0; i < LANDMARKS.length; i++) {
    if (!set.has(LANDMARKS[i].id)) return LANDMARKS[i];
  }
  return null;
}

export function answerGuideQuestion(
  query: string,
  context: { discoveredIds: string[]; fps: number; weather: string }
): { titleAr: string; bodyAr: string; teleportId?: string } {
  const q = query.trim().toLowerCase();

  if(q.includes('قصر') || q.includes('باروك') || q.includes('حدائق القصر')) {
    const lm=LANDMARKS.find(l=>l.id==='baroque_palace')!;
    return {titleAr:lm.nameAr,bodyAr:`${lm.factAr} ${lm.tipAr}`,teleportId:lm.id};
  }
  if(q.includes('قلعة') || q.includes('قوطية')) {
    const lm=LANDMARKS.find(l=>l.id==='gothic_castle')!;
    return {titleAr:lm.nameAr,bodyAr:`${lm.factAr} ${lm.tipAr}`,teleportId:lm.id};
  }

  if (q.includes('2040') || q.includes('مستقبل') || q.includes('ناطح') || q.includes('قطار') || q.includes('حي')) {
    const lm = LANDMARKS[1];
    return { titleAr: lm.nameAr, bodyAr: `${lm.factAr} ${lm.tipAr}`, teleportId: lm.id };
  }
  if (q.includes('بوليفارد') || q.includes('روتانا') || q.includes('عبدلي')) {
    const lm = LANDMARKS[0];
    return { titleAr: lm.nameAr, bodyAr: `${lm.factAr} ${lm.tipAr}`, teleportId: lm.id };
  }
  if (q.includes('مدرج') || q.includes('روماني') || q.includes('هاشم')) {
    const lm = LANDMARKS[2];
    return { titleAr: lm.nameAr, bodyAr: `${lm.factAr} ${lm.tipAr}`, teleportId: lm.id };
  }
  if (q.includes('قلعة') || q.includes('هرقل') || q.includes('سارية') || q.includes('علم')) {
    const lm = LANDMARKS[3];
    return { titleAr: lm.nameAr, bodyAr: `${lm.factAr} ${lm.tipAr}`, teleportId: lm.id };
  }
  if (q.includes('جسر') || q.includes('عبدون')) {
    const lm = LANDMARKS[4];
    return { titleAr: lm.nameAr, bodyAr: `${lm.factAr} ${lm.tipAr}`, teleportId: lm.id };
  }
  if (q.includes('نهر') || q.includes('كورنيش') || q.includes('ماء')) {
    const lm = LANDMARKS[5];
    return { titleAr: lm.nameAr, bodyAr: `${lm.factAr} ${lm.tipAr}`, teleportId: lm.id };
  }
  if (q.includes('مسجد') || q.includes('جامع') || q.includes('عبدالله')) {
    const lm = LANDMARKS[6];
    return { titleAr: lm.nameAr, bodyAr: `${lm.factAr} ${lm.tipAr}`, teleportId: lm.id };
  }
  if (q.includes('ملعب') || q.includes('ستاد') || q.includes('كرة')) {
    const lm = LANDMARKS[7];
    return { titleAr: lm.nameAr, bodyAr: `${lm.factAr} ${lm.tipAr}`, teleportId: lm.id };
  }
  if (q.includes('مطار') || q.includes('مهبط') || q.includes('طائر') || q.includes('طيار') || q.includes('اقلاع')) {
    const lm = LANDMARKS[8];
    return { titleAr: lm.nameAr, bodyAr: `${lm.factAr} ${lm.tipAr}`, teleportId: lm.id };
  }
  if (q.includes('اداء') || q.includes('أداء') || q.includes('لاق') || q.includes('ضعيف') || q.includes('بطي') || q.includes('فريم')) {
    return {
      titleAr: 'نصيحة الأداء الذكية',
      bodyAr: `الأداء الحالي ${Math.round(context.fps)} إطار/ثانية. أبقِ الجودة على "تلقائي AI" أو اختر "أجهزة ضعيفة" لتقليل دقة التصيير والظلال وكثافة المرور مع الحفاظ على سلاسة اللعب.`,
    };
  }
  if (q.includes('طقس') || q.includes('ليل') || q.includes('مطر') || q.includes('غروب') || q.includes('عاصفة')) {
    return {
      titleAr: 'توصية الأجواء',
      bodyAr: 'جرّب "الغروب" لمشاهدة انعكاسات الشمس الدافئة على أبراج 2040 والنهر الصناعي، أو "ليل" لتتألق إضاءة البوليفارد والقطار المعلق وجسر عبدون.',
    };
  }
  if (q.includes('واقع') || q.includes('vr') || q.includes('نظارة')) {
    return {
      titleAr: 'الواقع الافتراضي VR',
      bodyAr: 'اضغط زر VR لتفعيل جلسة WebXR على النظارات المدعومة، أو العرض المجسم المزدوج مباشرة على أي شاشة أو هاتف.',
    };
  }

  const next = getNextUndiscovered(context.discoveredIds);
  if (next) {
    return {
      titleAr: `وجهتك المقترحة: ${next.shortAr}`,
      bodyAr: `اكتشفت ${context.discoveredIds.length} من ${LANDMARKS.length} معالم. أنصحك بالتوجه إلى ${next.nameAr}. ${next.tipAr}`,
      teleportId: next.id,
    };
  }

  return {
    titleAr: 'أتممت استكشاف عمّان 2040!',
    bodyAr: 'مذهل! اكتشفت جميع معالم عمّان التسعة. حلّق بالطائرة فوق أبراج 2040 ليلاً أو جرّب وضع الواقع الافتراضي.',
  };
}
