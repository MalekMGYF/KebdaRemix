export type DialogueCategory = 'ordering' | 'waiting' | 'angry' | 'happy' | 'spicy';

/**
 * Adam 3omar (@adam.gemawe) — Massive Egyptian Street Dialogue Bank (48 unique lines).
 * Every category carries authentic Cairo street humor and never repeats back-to-back.
 */
export const EGYPTIAN_DIALOGUE_BANK: Record<DialogueCategory, readonly string[]> = {
  ordering: [
    'واحد كبدة متوصي يا معلم!',
    'ساندوتشين سجق وشوية طحينة غرقانة',
    'انجزني بواحد كلاوي عشان مستعجل',
    'أحلى فينو كبدة في الحارة يابا',
    'ظبطلي المخلل والشطة على مزاجك',
    'هات واحد كفتة بلدي يرمّ العضم',
    'يا معلم وصّى على الكبدة الله يباركلك!',
    'واحد بلدي سخن مولّع وكتّر الطحينة يابا!',
    'دوس يا أسطى، الريحة جابتني من آخر الشارع!',
    'ساندوتش كده يعدّل الطاسة بعد الشغل يا نجم!',
    'هاتلي واحد جامد زي بتاع إمبارح يا معلم!',
    'بالله عليك شوية مخلل حلوين جنب الطلب!',
  ],
  waiting: [
    'يا معلم الكبدة استوت ولا لسه بنربي العجل؟',
    'إحنا هنبات هنا ولا إيه يا هندسة؟',
    'أنا جعان يا أسطى انجز الله يكرمك!',
    'الناس اللي ورايا هتتخانق معايا يابا!',
    'الوقت بيجري والساندوتش لسه على الصاج!',
    'يا نجم الطابور واقف وأنا ورايا مشوار!',
    'طوّلنا شوية يا معلم، الصاج نايم ولا إيه؟',
    'بطني بتعمل مزيكا يا أسطى انجز بقى!',
    'فين الأوردر يا كبير؟ ده أنا واقف من العصر!',
    'شد حيلك يا معلم الدنيا زحمة علينا!',
  ],
  angry: [
    'يا عم ده أنا خلفت وعيالي كبروا ولسه الأوردر ما طلعش!',
    'أنت بتسوي كبدة ولا بتبني الهرم؟!',
    'عربية إيه دي ده أنت أبطأ من السلحفاة!',
    'يا عم اقفلها أحسن، هروح لأبو أنس المنافس!',
    'حسبي الله، بطني بتصوصو وأنت واقف تتفرج!',
    'إيه الخدمة اللي ترفع الضغط دي يا جدع!',
    'آخر مرة أقفلك تاني، سلام يا معلم!',
    'يا عم هو أنا طالب خروف مشوي؟ ده ساندوتش!',
    'ده إيه الغلب ده! هاكل فين دلوقتي أنا؟!',
    'أنت شغال بالراحة كده ليه؟ صحصح يابا!',
    'يلا سلام، الشارع مليان عربيات كبدة غيرك!',
    'والله عيب، نص ساعة عشان رغيف واحد؟!',
  ],
  happy: [
    'تسلم إيدك يا فنان، ريحة تجيب آخر الشارع!',
    'عالمي يا معلم، أحلى بقشيش لعيونك!',
    'كبدة تعدل المزاج والله!',
    'سريع وطعمه حكاية، ربنا يوسع عليك!',
    'يا سلام على الصنعة! ده كلام كبير أوي!',
    'أقسم بالله أحلى ساندوتش في مصر كلها!',
    'إيدك تتلف في حرير يا أسطى، جايلك بكرة!',
    'اللهم بارك! الطحينة مع الكبدة مزيكا!',
    'تمام التمام يا معلم، خد البقشيش ده حلالك!',
    'إيه العظمة دي؟ هجيب صحابي كلهم الليلة!',
  ],
  spicy: [
    'يا نهار أبيض! الشطة مولّعة بس عالمية! 🌶️🔥',
    'آآه نار يا معلم! بس طعمها خطير والله! 🥵',
    'وداني بتطلع دخان يا أسطى! تسلم إيدك! 🔥',
    'شطة إيه دي ده بركان في الرغيف! 😂🌶️',
  ],
};

export const TOTAL_DIALOGUE_LINE_COUNT: number = Object.values(EGYPTIAN_DIALOGUE_BANK).reduce(
  (sum, list) => sum + list.length,
  0,
);

/**
 * Picks a random dialogue line from the given category while strictly
 * preventing back-to-back repetition of the same sentence.
 */
export function pickNonRepeatingDialogue(
  category: DialogueCategory,
  lastLine: string | null | undefined,
  rng: () => number = Math.random,
): string {
  const pool = EGYPTIAN_DIALOGUE_BANK[category];
  if (!pool || pool.length === 0) return '';
  if (pool.length === 1) return pool[0];

  const candidates = lastLine ? pool.filter((line) => line !== lastLine) : pool;
  const list = candidates.length > 0 ? candidates : pool;
  const idx = Math.floor(rng() * list.length) % list.length;
  return list[idx];
}

/**
 * Deterministic per-customer voice blip playbackRate in [0.85, 1.25]
 * so every customer at the counter has a distinct Undertale/Deltarune-style voice pitch.
 */
export function getCustomerVoicePitch(customerId: number): number {
  const hash = Math.abs((customerId * 2654435761) % 1000) / 1000;
  return Math.round((0.85 + hash * 0.4) * 100) / 100;
}
