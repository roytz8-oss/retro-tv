"""Builds web/catalog.js from the episode lists in data/ (key=number.videoId.number.videoId...)."""
import glob, json, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
raw = {}
for path in sorted(glob.glob(os.path.join(ROOT, 'data', '*.txt'))):
    for line in open(path, encoding='utf-8'):
        k, _, v = line.rstrip('\n').partition('=')
        if v: raw[k] = v
SES_HE = '''קיפי בבית ספר|קיפי פוגש את נתן|חנוכה|מים|קיפי מוצא חמור|ט"ו בשבט|פסח|כדורסל|סביבונים|קיפי פוגש את גבי|שבועות|קיפי המיוחד|החנות של אופניק|פורים|קיפי יהודה המכבי|נתן במילואים|המכונית של מוישה אופניק|לפעמים אני עצוב, לפעמים שמח|מוזיקת לילה זעירה|מסיבת הבית|טיול נהדר|בפנים ובחוץ|צלילי המוזיקה|תרנגול קורא בקול|הסבתא של נתן|מקרה שולחן|האוסף של קיפי|זכרונות מהמושב|קיפי מגלה עתידות|הכנות לירושלים|למה כדאי להקשיב לנתן|סוד החצוצרה|קיפי בקיבוץ|החברה של אלברט|לשמור על כושר|ניגודים נמשכים|קיפי מודד את האף|קיפי והאפרוחים|קיפי והמפתחות האבודים|קיפי הולך לבית הספר|קיפי מתעקש לשאול|קיפי בונה חנוכיה|קיפי והמטמון|אורחת מאמריקה|מחבואים|חבר של קבע|קיפי חושב שהוא שולחן|קיפי הבלש|הכי אחי|הבכורה של מוישה אופניק|אבנר מתגעגע|הנעליים של אבנר|געגועים לחברים|אבנר יוצא למילואים|המנוף של אבנר וקיפי|אולסי פרי מתארח|איך מריחים|ממלכת אין-כיסא|שריפה|לו הייתי אופניק|לאהוב יותר מאדם אחד|אביב הגיע, פסח בא|אוסקר והזריחה|אופירה יוספי מתארחת'''.split('|')
STORY = ['הכלה האמיתית', 'סאפסורו', 'שלושת העורבים', 'החייל והמוות', 'הענק בלי הלב', 'ילד המזל', 'סיפור אחד חסר', 'בלי פחד', 'הנס הקיפוד']
def pairs(key):
    p = raw[key].split('.'); return list(zip(p[::2], p[1::2]))
def plain(key):
    out = []
    for n, v in pairs(key):
        part = {'a': ', חלק א', 'b': ', חלק ב'}.get(n[-1], '')
        out.append([f"פרק {n.rstrip('ab')}{part}", v])
    return out
def seasons(key): return [[f'עונה {int(n)//100}, פרק {int(n)%100}', v] for n, v in pairs(key)]
def titled(key, titles):
    ps = pairs(key); assert len(ps) == len(titles), (key, len(ps), len(titles))
    return [[t, v] for (_, v), t in zip(ps, titles)]
# YouTube translated these two titles, but the videos themselves are the English ones.
raw['moomHe'] = raw['moomHe'].replace('56.KsCZPdRNQJk', '56a.1hpMg2pr7P4.56b.NZT_74iFOH4').replace('60.rFtV_3C_Nc4.', '')
def S(id, name, cat, year, desc, c1, c2, langs, age=0):
    return dict(id=id, name=name, cat=cat, year=year, desc=desc, c1=c1, c2=c2, age=age, langs=langs)
C, K = 'מצוירים', 'ילדים ונוער'
cat = [
 S('marco', 'הלב', C, 1976, 'ילד אחד חוצה אוקיינוס בדרך לאמא', '#C93F2B', '#F0A33A', {'he': plain('marco')}),
 S('moomins', 'המומינים', C, 1990, 'עמק שקט והרפתקאות לא שקטות', '#B23A7C', '#F2A5C4', {'he': plain('moomHe'), 'en': plain('moomEn')}),
 S('nils', 'נילס הולגרסון', C, 1980, 'ילד קטן על גב אווז בר', '#2E6FC4', '#8CC4E8', {'he': plain('nils')}),
 S('gadget', 'חוש חש הבלש', C, 1983, 'גאדג\'ט לכל צרה, בערך', '#2F8F5B', '#F7D27A', {'he': plain('gaHe'), 'en': seasons('gaEn')}),
 S('pinocchio', 'פינוקיו', C, 1976, 'בובת עץ שרוצה להיות ילד', '#D9822B', '#F7D27A', {'he': plain('pin')}),
 S('pepperpot', 'גברת פלפלת', C, 1983, 'קטנה כמו כפית, אמיצה כמו גדולה', '#C93F2B', '#F2A5C4', {'he': plain('pep')}),
 S('tmnt', "צבי הנינג'ה", C, 1987, 'ארבעה אחים מתחת לעיר', '#2F8F5B', '#F0A33A', {'he': seasons('tmHe'), 'en': plain('tmEn') + [[f'מקבץ {n}', v] for n, v in pairs('tmMix')]}, 8),
 S('cats', 'החתולים הסמוראים', C, 1990, 'פיצרייה ביום, גיבורים בלילה', '#2E6FC4', '#F0A33A', {'he': plain('catHe'), 'en': plain('catEn'), 'ja': plain('catJa')}),
 S('sesame', 'רחוב סומסום', K, 0, 'הרחוב שכולם מכירים', '#2F8F5B', '#F7D27A', {'he': titled('sesHe', SES_HE), 'en': titled('sesEn', raw['titles'].split('|'))}),
 S('fraggle', 'פראגל רוק', K, 1983, 'עולם שלם מתחת לרצפה', '#B23A7C', '#8CC4E8', {'en': seasons('frag')}),
 S('storyteller', 'סיפורי עמים', K, 1988, 'מספר אחד, כלב ואגדה ישנה', '#D9822B', '#8CC4E8', {'en': titled('story', STORY)}, 8),
]
ids = [v for s in cat for l in s['langs'].values() for _, v in l]
assert all(len(v) == 11 for v in ids) and len(ids) == len(set(ids)), 'bad or repeated video id'
with open(os.path.join(ROOT, 'web', 'catalog.js'), 'w', encoding='utf-8') as f:
    f.write('window.CATALOG = ' + json.dumps(cat, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(cat), 'series,', len(ids), 'videos', {s['name']: {k: len(v) for k, v in s['langs'].items()} for s in cat})
