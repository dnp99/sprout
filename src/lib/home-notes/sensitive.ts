/** Spending nobody should be teased about: health, debt, gifts, faith, vices and
 * anything about children. Kept broad on purpose, since a missed joke costs nothing
 * and a bad one can hurt. Latin words match from a word start, so "Barber" is not
 * a bar; Chinese has no word breaks, so those match anywhere. */
const SENSITIVE_WORDS = [
  // Health and care
  "health|medic|pharm|drug|doctor|dr|dent|hospital|clinic|therap|counsel|psych|physio|optic|vision",
  "vet|veterinar|fertil|pregnan|santé|médic|hôpital|clinique|thérap|rexall|jean coutu|cvs|walgreens",
  // Money trouble, law and tax
  "insur|debt|loan|credit|interest|fee|fees|fine|fines|legal|law|lawyer|attorney|tax|taxes|pawn|payday|bank",
  "assur|dette|prêt|crédit|frais|impôt|avocat|alimony|support",
  // Giving, faith and loss
  "gift|gifts|donat|charit|tithe|church|mosque|temple|synagogue|relig|funeral|memorial|cadeau|église|don|dons",
  // Vices
  "alcohol|liquor|beer|wine|bar|pub|tavern|brewery|lcbo|saq|cannabis|weed|dispensary|tobacco|cigar|vape|smok",
  "casino|lotter|lotto|gambl|betting|alcool|bière|tabac|loterie|adult",
  // Children
  "child|children|kid|kids|baby|daycare|school|tuition|enfant|garderie|école",
].join("|");
/** Words this short would also match "drive" or "donut", so they must stand alone. */
const WHOLE = new Set(
  "dr,vet,fee,fees,fine,fines,law,tax,taxes,bank,don,dons,bar,pub,beer,wine,weed,kid,kids,gift,gifts".split(
    ",",
  ),
);
const latin = new RegExp(
  // No lookbehind: Safari before 16.4 rejects it and would fail to load the page.
  `(?:^|[^\\p{L}])(?:${SENSITIVE_WORDS.split("|")
    .map((word) => (WHOLE.has(word) ? `${word}(?![\\p{L}])` : word))
    .join("|")})`,
  "iu",
);
const chinese =
  /医|醫|药|藥|诊|診|牙|健康|心理|保险|保險|贷|貸|债|債|利息|手续费|手續費|罚|罰|税|稅|律师|律師|礼|禮|捐|慈善|宗教|教会|教會|丧|喪|酒|烟|菸|赌|賭|彩票|儿童|兒童|孩|婴|嬰|学费|學費/;

/** Fixed costs move with due dates, not habits, so a drop there means little. */
const FIXED =
  /rent\b|mortgage|housing|utilit|phone|internet|wi-?fi|\bbill|subscription|loyer|logement|hypoth|factur|téléphone|abonnement|房租|房贷|房貸|住房|水电|水電|账单|帳單|电话|電話|订阅|訂閱/i;

export function isSensitive(...names: (string | null | undefined)[]): boolean {
  return names.some((name) => !!name && (latin.test(name) || chinese.test(name)));
}
export function isFixedCost(name: string): boolean {
  return FIXED.test(name);
}
