"""Builds web/catalog.js from data/: *.txt (key=number.videoId.number.videoId...) and named.lst (key line, then videoId+title lines)."""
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
# Languages in which many episodes of a series are missing; the app marks them as partial.
PART = {'kattim': ['en'], 'binba': ['en'], 'flyinghouse': ['en'], 'shoes': ['he'], 'tripods': ['en'], 'blackadder': ['en'], 'comedystore': ['he'], 'zombit': ['he'], 'kitzis': ['he'], 'cameri': ['he'], 'zehuze': ['he'], 'fisfusim': ['he'], 'fawlty': ['en'], 'highlander': ['en'],
        'bennyhill': ['en'], 'tmnt': ['he', 'en'], 'sesame': ['he', 'en'], 'rangers': ['he', 'en'], 'cats': ['he', 'en'],
        'maya': ['he'], 'transformers': ['he'], 'dennis': ['en']}
def S(id, name, cat, year, desc, c1, c2, langs, age=0):
    return dict(part=PART.get(id, []), id=id, name=name, cat=cat, year=year, desc=desc, c1=c1, c2=c2, age=age, langs=langs)
NAMED = {b.split('\n')[0]: [[l[11:], l[:11]] for l in b.split('\n')[1:]] for b in open(os.path.join(ROOT, 'data', 'named.lst'), encoding='utf-8').read().strip().split('\n\n')}
def N(key, *langs): return {l: NAMED[key + l.capitalize()] for l in langs}
C, K, I, F = 'מצוירים', 'ילדים ונוער', 'ישראלי', 'חו"ל'
cat = [
 S('marco', 'הלב', C, 1976, 'ילד אחד חוצה אוקיינוס בדרך לאמא', '#C93F2B', '#F0A33A', {'he': plain('marco')}),
 S('moomins', 'המומינים', C, 1990, 'עמק שקט והרפתקאות לא שקטות', '#B23A7C', '#F2A5C4', {'he': plain('moomHe'), 'en': plain('moomEn')}),
 S('nils', 'נילס הולגרסון', C, 1980, 'ילד קטן על גב אווז בר', '#2E6FC4', '#8CC4E8', {'he': plain('nils')}),
 S('gadget', 'חוש חש הבלש', C, 1983, 'גאדג\'ט לכל צרה, בערך', '#2F8F5B', '#F7D27A', {'he': plain('gaHe'), 'en': seasons('gaEn')}),
 S('pinocchio', 'פינוקיו', C, 1976, 'בובת עץ שרוצה להיות ילד', '#D9822B', '#F7D27A', {'he': plain('pin')}),
 S('pepperpot', 'גברת פלפלת', C, 1983, 'קטנה כמו כפית, אמיצה כמו גדולה', '#C93F2B', '#F2A5C4', {'he': plain('pep')}),
 S('tmnt', "צבי הנינג'ה", C, 1987, 'ארבעה אחים מתחת לעיר', '#2F8F5B', '#F0A33A', {'he': seasons('tmHe'), 'en': plain('tmEn') + [[f'מקבץ {n}', v] for n, v in pairs('tmMix')]}, 8),
 S('cats', 'החתולים הסמוראים', C, 1990, 'פיצרייה ביום, גיבורים בלילה', '#2E6FC4', '#F0A33A', {'he': plain('catHe'), 'en': plain('catEn'), 'ja': plain('catJa')}),
 S('oz', 'הקוסם מארץ עוץ', C, 1986, 'דורותי, טוטו ושביל לבנים צהובות', '#2F8F5B', '#F7D27A', N('oz', 'he', 'en')),
 S('dennis', 'דני שובבני', C, 1986, 'השכן הכי גרוע של מר ווילסון', '#C93F2B', '#8CC4E8', N('den', 'he', 'en')),
 S('life', 'היה היה: החיים', C, 1987, 'מסע בתוך הגוף שלנו', '#B23A7C', '#F7D27A', N('life', 'he', 'en')),
 S('anne', 'האסופית', C, 1979, 'ילדה ג\'ינג\'ית עם דמיון בלי סוף', '#2F8F5B', '#F0A33A', N('ann', 'he', 'en')),
 S('gnome', 'טובטוב הגמד', C, 1985, 'רופא קטן של היער הגדול', '#C93F2B', '#F7D27A', N('gno', 'he', 'en')),
 S('maya', 'הדבורה מאיה', C, 1975, 'דבורה סקרנית שלא נשארת בכוורת', '#D9822B', '#F7D27A', N('may', 'he', 'en')),
 S('kwak', 'שאלתיאל קוואק', C, 1989, 'ברווז אופטימי וחפרפרת טובה', '#2E6FC4', '#F7D27A', N('kwa', 'he', 'en')),
 S('alice', 'עליסה בארץ הפלאות', C, 1983, 'נופלים למחילה ופוגשים מלכה', '#2E6FC4', '#F2A5C4', N('ali', 'he', 'en')),
 S('transformers', 'רובוטריקים', C, 1984, 'יותר ממה שנראה לעין', '#C93F2B', '#8CC4E8', N('tf', 'he', 'en')),
 S('taotao', 'טאו טאו', C, 1983, 'פנדה קטן ואמא שמספרת סיפורים', '#2F8F5B', '#F2A5C4', N('tao', 'he')),
 S('pinkpanther', 'הפנתר הוורוד', C, 1964, 'ורוד, אלגנטי וכמעט בלי מילים', '#F2A5C4', '#B23A7C', N('pink', 'en')),
 S('kattim', 'בארץ הקטקטים', C, 1980, 'גמדים קטנים עם אוזניים גדולות ביער קסום', '#2F8F5B', '#F0A33A', N('kat', 'he', 'en')),
 S('binba', 'היי בינבה', C, 1985, 'מכונית צהובה שבקעה מביצה ומחפשת את אמא', '#D9822B', '#F7D27A', N('bin', 'he', 'en')),
 S('superbook', 'סופרבוק', C, 1981, 'ספר אחד שמחזיר אותם לימי התנ"ך', '#2E6FC4', '#F0A33A', N('sup', 'en')),
 S('flyinghouse', 'הבית המעופף', C, 1982, 'בית שהוא מכונת זמן, ורובוט בפנים', '#C93F2B', '#8CC4E8', N('fly', 'en')),
 S('man', 'היה היה: האדם', C, 1978, 'מבריאת העולם ועד המחר, עם הזקן והשעון', '#2F8F5B', '#F7D27A', N('man', 'he', 'en')),
 S('shoes', 'הנעלולים', C, 1987, 'כשהסנדלר הולך הביתה, הנעליים קמות', '#7A4A2B', '#F2A5C4', N('sho', 'he', 'en')),
 S('gold', 'ערי הזהב הנסתרות', C, 1982, 'אסטבן, הקונדור הגדול ושבע ערי זהב', '#D9822B', '#F7D27A', N('gol', 'fr', 'en')),
 S('sesame', 'רחוב סומסום', K, 0, 'הרחוב שכולם מכירים', '#2F8F5B', '#F7D27A', {'he': titled('sesHe', SES_HE), 'en': titled('sesEn', raw['titles'].split('|'))}),
 S('fraggle', 'פראגל רוק', K, 1983, 'עולם שלם מתחת לרצפה', '#B23A7C', '#8CC4E8', {'en': seasons('frag')}),
 S('storyteller', 'סיפורי עמים', K, 1988, 'מספר אחד, כלב ואגדה ישנה', '#D9822B', '#8CC4E8', {'en': titled('story', STORY)}, 8),
 S('parpar', 'פרפר נחמד', K, 1982, 'עוזי, אפרת, שבי, נולי ובץ', '#D9822B', '#F2A5C4', N('par', 'he')),
 S('rangers', "פאוור ריינג'רס", K, 1993, 'חמישה בני נוער ורובוט ענק', '#C93F2B', '#F7D27A', N('pr', 'he', 'en'), 8),
 S('blisodot', 'בלי סודות', K, 1983, 'גשש בלש פותר את תעלומת האותיות', '#2E6FC4', '#F0A33A', N('bli', 'he')),
 S('dudley', 'רגע עם דודלי', K, 1976, 'רגע, דודלי והרבה שאלות', '#2F8F5B', '#8CC4E8', N('dud', 'he')),
 S('inyan', 'עניין של זמן', K, 1992, 'החיים בתיכון, בלי הנחות', '#B23A7C', '#F0A33A', N('iny', 'he'), 12),
 S('zombit', 'זומביט', K, 1993, 'מחשבים, גאדג\'טים וקיציס הצעיר', '#45545C', '#7BE0A8', N('zom', 'he')),
 S('krovim', 'קרובים קרובים', I, 1983, 'משפחה אחת, בניין אחד, אין פרטיות', '#C93F2B', '#F7D27A', N('kro', 'he')),
 S('zehuze', 'זהו זה', I, 1978, 'מוני, אבי, שלמה, דובל\'ה וגידי', '#2E6FC4', '#F7D27A', N('zeh', 'he')),
 S('shemesh', 'שמש', I, 1997, 'בית קפה, שכונה וצביקה הדר', '#D9822B', '#F7D27A', N('she', 'he'), 8),
 S('cameri', 'החמישייה הקאמרית', I, 1993, 'מערכונים שלא דומים לכלום', '#B23A7C', '#8CC4E8', N('cam', 'he'), 12),
 S('fisfusim', 'פספוסים', I, 1988, 'יגאל שילון תפס את כולם', '#2F8F5B', '#F0A33A', N('pis', 'he')),
 S('kitzis', 'חלומות בהקיציס', I, 1999, 'קיציס, טל פרידמן וז׳ילבר התנין', '#2E6FC4', '#F2A5C4', N('kit', 'he'), 12),
 S('comedystore', 'הקומדי סטור', I, 1994, 'חבורה אחת, במה אחת, אפס מעצורים', '#45545C', '#F0A33A', N('com', 'he'), 8),
 S('bean', 'מיסטר בין', F, 1990, 'איש אחד, דובי אחד, אפס מילים', '#7A4A2B', '#F0A33A', N('bea', 'en')),
 S('jumpstreet', "רחוב ג'אמפ 21", F, 1987, 'שוטרים צעירים סמויים בתיכון', '#2E6FC4', '#F2A5C4', N('jum', 'en'), 12),
 S('poirot', 'פוארו', F, 1989, 'השפם, התאים האפורים והרוצח', '#45545C', '#F7D27A', N('poi', 'en'), 12),
 S('mindlang', 'היזהר בלשונך', F, 1977, 'כיתה אחת, עשר שפות, אפס אנגלית', '#2F8F5B', '#F2A5C4', N('min', 'en'), 8),
 S('highlander', 'איש הנצח', F, 1992, 'בסוף יכול להישאר רק אחד', '#C93F2B', '#8CC4E8', N('hig', 'en'), 12),
 S('bennyhill', 'בני היל', F, 1969, 'רודפים אחריו, מהר ובמוזיקה', '#D9822B', '#8CC4E8', N('ben', 'en'), 16),
 S('fawlty', 'מלון פולטי', F, 1975, 'השירות הכי גרוע באנגליה', '#B23A7C', '#F7D27A', N('faw', 'en'), 8),
 S('sherlock', 'שרלוק הולמס', F, 1984, 'ג\'רמי ברט ברחוב בייקר 221ב', '#45545C', '#F0A33A', N('brt', 'en'), 12),
 S('sherwood', 'רובין משרווד', F, 1984, 'קשת, חבורה ויער עם קסם אפל', '#2F8F5B', '#F0A33A', N('rob', 'en'), 8),
 S('tripods', 'תלת רגל', F, 1984, 'מכונות ענק שולטות בעולם, ושלושה בורחים', '#2E6FC4', '#8CC4E8', N('tri', 'en'), 8),
 S('blackadder', 'הפתן השחור', F, 1983, 'רואן אטקינסון לפני מיסטר בין', '#C93F2B', '#F0A33A', N('bla', 'en'), 12),
]
assert set(PART) <= {s['id'] for s in cat}
ids = [v for s in cat for l in s['langs'].values() for _, v in l]
assert all(len(v) == 11 for v in ids) and len(ids) == len(set(ids)), 'bad or repeated video id'
with open(os.path.join(ROOT, 'web', 'catalog.js'), 'w', encoding='utf-8') as f:
    f.write('window.CATALOG = ' + json.dumps(cat, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(cat), 'series,', len(ids), 'videos', {s['name']: {k: len(v) for k, v in s['langs'].items()} for s in cat})
