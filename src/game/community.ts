import { CommunityContributorId, CommunityFeatureToggles, CustomerReview } from './types';

export interface CommunityContributorInfo {
  id: CommunityContributorId | 'malek';
  toggleId?: CommunityContributorId;
  name: string;
  handle: string | null;
  icon: string;
  featureTitle: string;
  featureSummary: string;
  accentHex: string;
  comingSoon?: boolean;
}

export const CREATOR_INSTAGRAM_HANDLE = '@k.a.juniors';

export function getInstagramUrl(handle: string): string {
  const clean = handle.replace(/^@+/, '').trim();
  return `https://www.instagram.com/${encodeURIComponent(clean)}/`;
}

export const DEFAULT_COMMUNITY_TOGGLES: CommunityFeatureToggles = {
  farida: true,
  adam: true,
  yassin: true,
  soska: true,
  yahia: true,
  adam3omar: true,
  jana: true,
  adam878443: true,
};

export const COMMUNITY_CONTRIBUTORS: CommunityContributorInfo[] = [
  {
    id: 'farida',
    toggleId: 'farida',
    name: 'Farida',
    handle: '@itss_faridaaa',
    icon: '⭐',
    featureTitle: 'العربية المنافسة، الفصال، ولافتة التقييمات',
    featureSummary:
      'عربية كبدة منافسة تفتح قدامك بأسعار أرخص، زر تخفيض الأسعار (-20%)، ولافتة تقييمات حية بتعليقات الزباين وتأثيرها على سرعة الشغل.',
    accentHex: '#f59e0b',
  },
  {
    id: 'adam',
    toggleId: 'adam',
    name: 'Adam Ayman',
    handle: '@adam_ayman_khairy',
    icon: '🐕',
    featureTitle: 'محصل الضرايب "آدم" والكلاب البلدي',
    featureSummary:
      'محصل الضرايب آدم بيعدي كل 5 أيام (ادفع أو اعزمه على ساندوتش كبدة!) وكلاب الشارع البلدي لو أكلتهم بواقي كبدة بيساعدوك ويبسطوا الزباين.',
    accentHex: '#38bdf8',
  },
  {
    id: 'yassin',
    toggleId: 'yassin',
    name: 'يَس',
    handle: '@_yas_s_in',
    icon: '🏏',
    featureTitle: 'العصاية "عزيزة" للزباين الهربانة',
    featureSummary:
      'الزبون اللي ياخد الطلب ويجري من غير ما يدفع، الحقه بالعصاية "عزيزة" جنب الطاولة وطلّع منه 1.5x–2x الفلوس!',
    accentHex: '#ef4444',
  },
  {
    id: 'soska',
    toggleId: 'soska',
    name: 'Soska',
    handle: '@sosk.a1318',
    icon: '🕺',
    featureTitle: 'مجنون الحارة (المنادي الأخرس)',
    featureSummary:
      'ترقية في المتجر بـ 2,400 ج.م تجيبلك منادي أخرس بيشاور وينط للناس في الشارع من غير كلام ويزود سرعة الزباين +25%.',
    accentHex: '#a855f7',
  },
  {
    id: 'yahia',
    toggleId: 'yahia',
    name: 'Yahia Ibrahem',
    handle: '@bnokyo_1',
    icon: '🎵',
    featureTitle: 'تراك الكبدة في الراديو',
    featureSummary:
      'تراك الكبدة (عفروتو) شغال مباشرة على محطة الراديو الرئيسية في العربية عشان تعيش أجواء الشارع على حق.',
    accentHex: '#22c55e',
  },
  {
    id: 'adam3omar',
    toggleId: 'adam3omar',
    name: 'Adam 3omar',
    handle: '@adam.gemawe',
    icon: '🗣️',
    featureTitle: 'أصوات الكلام (Voice Blips) وردح وتعليقات الزباين المتنوعة',
    featureSummary:
      'أصوات كلام تفاعلية متزامنة حرف بحرف مع كلام الزباين وأكتر من 45 جملة مصرية متنوعة بين الطلب والانتظار والردح والتشجيع.',
    accentHex: '#f97316',
  },
  {
    id: 'jana',
    toggleId: 'jana',
    name: 'Jana',
    handle: '@janaehab.00',
    icon: '☕',
    featureTitle: 'راديو الزمن الجميل (أم كلثوم وجورج وسوف) + ركن القهوة في المطعم الكبير',
    featureSummary:
      'محطات طرب أصيل في الراديو (أم كلثوم، جورج وسوف، الحب مالي بيتنا) + ركن قهوة مصري بالسبرتاية والكنكة (سادة / مظبوط / زيادة) في المطعم الحديث.',
    accentHex: '#d97706',
  },
  {
    id: 'adam878443',
    toggleId: 'adam878443',
    name: 'آدم',
    handle: '@adam878443',
    icon: '💧',
    featureTitle: 'رش المية بالخرطوم قدام المحل كل يوم الصبح 💧',
    featureSummary:
      'كل يوم الصبح في ستوري مود امسك الخرطوم الأخضر ورش المية على التراب قدام عربيتك أو مطعمك لحد 100% عشان تاخد بركة الصبح (+15% زباين وبقشيش طول اليوم)!',
    accentHex: '#06b6d4',
  },
  {
    id: 'malek',
    name: 'Malek',
    handle: '@malekqotb',
    icon: '🎬',
    featureTitle: 'ستوري مود (لعبة 3D بالعرض)',
    featureSummary:
      'مود قصة 3D بالعرض تتحرك فيه بحرية وتروح وتيجي في الشارع — بيتفتح لما توصل اليوم 50.',
    accentHex: '#ec4899',
    comingSoon: false,
  },
];

export const DEFAULT_CART_RATING = 4.8;

export const DEFAULT_CUSTOMER_REVIEWS: CustomerReview[] = [
  {
    id: 'init-1',
    stars: 5,
    text: 'الأكل سخن وجميل ⭐5',
    author: 'أبو يوسف',
    day: 1,
  },
  {
    id: 'init-2',
    stars: 5,
    text: 'الكبدة بالطحينة حكاية والله! 🔥',
    author: 'كريم',
    day: 1,
  },
  {
    id: 'init-3',
    stars: 4,
    text: 'العيش طازة والخلطة مظبوطة 👍',
    author: 'محمود',
    day: 1,
  },
];

export const POSITIVE_REVIEW_TEXTS_5 = [
  'الأكل سخن وجميل ⭐5',
  'أحلى عربية كبدة في الحتة كلها! 🔥',
  'سرعة ونضافة وطعم يجنن 💯',
  'تسلم إيدك يا معلم، طحينة مظبوطة! 👌',
  'الطعم خرافة والخدمة طيارة! ⚡',
];

export const POSITIVE_REVIEW_TEXTS_4 = [
  'الأكل حلو بس كان في زحمة شوية 👍',
  'الكبدة تحفة والعيش سخن 😋',
  'ساندوتش محترم يستاهل تاني 🥖',
];

export const NEGATIVE_REVIEW_TEXTS_SLOW = [
  'الخدمة بطيئة شوية ⭐2',
  'استنيت كتير ومشيت جعان 😤',
  'الزحمة كانت جامدة ومحدش لحقني ⏳',
];

export const NEGATIVE_REVIEW_TEXTS_WRONG = [
  'الطلب طلع غلط يا معلم! ⭐1',
  'مش ده اللي طلبته خالص 😕',
  'ركز شوية في الطلبات يا أسطى! 🧐',
];

export const REVIEW_AUTHORS = [
  'أحمد',
  'يوسف',
  'مريم',
  'مصطفى',
  'سلمى',
  'عم حسن',
  'طارق',
  'ندى',
  'إسلام',
  'هبة',
  'عمر',
  'نور',
];
