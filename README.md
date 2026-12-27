# הטלוויזיה של פעם

אפליקציה ביתית לטלוויזיה: מדף של סדרות ילדים ישנות מעל נגן YouTube הרשמי.

- `web/` האתר. `app.js` הלוגיקה, `app.css` העיצוב, `catalog.js` הקטלוג (נוצר אוטומטית), `test.html` דף הבדיקה.
- `data/` רשימות הפרקים (`named.lst` עם שמות). אחרי שינוי מריצים `python3 tools/build_catalog.py`.
- `android/` אפליקציה דקה ל-Google TV שמציגה את האתר ומעבירה אליו את מקשי השלט.

כל שינוי ב-`main` מעלה את האתר ל-GitHub Pages. שינוי ב-`android/` בונה את `retro-tv.apk` תחת Releases.
אחרי שינוי ב-`app.js`, `app.css` או `catalog.js` מעלים את המספר `?v=` ב-`index.html`.
