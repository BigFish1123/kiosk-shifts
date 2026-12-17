# kiosk-shifts · real-phone test page

A one-page test for the kiosk shift app, run before the real build. It checks the two biggest risks on real phones: getting from a WhatsApp link into a home-screen app without losing who you are, and sending the weekly schedule picture to WhatsApp. It also checks phone notifications, since reminders will go by notification only.

No names, no real schedule, no database, no server. Everything stays on the phone.

Live page: https://bigfish1123.github.io/kiosk-shifts/

The page has the same look as the prototype (Dec 18 design pass): IBM Plex Sans Hebrew with narrow IBM Plex Sans Condensed digits, black for the main buttons, the pinker evening colour, 6px corners, light/dark following the phone, plus the accessibility fixes that fit a test page (named sections for screen readers, the deeper amber frame on notes, larger shift letters in the sample picture). The fonts are served from this site (fonts/, SIL Open Font License), not from Google, so they load on any phone and stay cached in the home-screen app; section 6 shows a "גופן האפליקציה" line that says whether they loaded. If an older "סידור" icon is already on a home screen, delete it and add the page again, so the name, icon and identity test start fresh.

## Test checklist (about 15 minutes per phone)

Phones: Eddy's iPhone, plus one teammate's Android. Send the link to yourself (or a test chat) in WhatsApp first. Take a screenshot of section 6 "תוצאות" at each "Screenshot" step.

**A. From WhatsApp**
1. Tap the link in WhatsApp. On iPhone, in section 1 pick "חלון של וואטסאפ" (the iPhone can't tell on its own).
2. In section 2 tap **כניסה לסידור**. A test number like T-4821 appears. Write it down.
3. Screenshot.

**B. In Safari / Chrome**
4. Open the same page in the real browser. iPhone: the Safari button at the bottom corner of WhatsApp's window. Android: ⋮ → Open in Chrome (skip if WhatsApp already opened Chrome).
5. Check section 2: is it the same number? (iPhone: WhatsApp's window and Safari usually don't share, so a "not found" here is useful to know, not a failure.)
6. If there's no number, tap **כניסה לסידור** again here.
7. Section 4: tap **שיתוף תמונה + טקסט**, send it to yourself in WhatsApp, then tap what arrived (picture + text / only picture / only text / nothing). Repeat with **תמונה בלבד** and **טקסט בלבד**.
8. Screenshot.

**C. Add to home screen**
9. iPhone: Safari share button → Add to Home Screen → Add. Android: the install button in section 3, or ⋮ → Add to Home screen / Install app.
10. Close the browser and open **משמרות** from the home screen. Section 1 should say "אפליקציה ממסך הבית".
11. Section 2: is it the same T-number as in Safari/Chrome? (iPhone needs iOS 17.2 or newer for this.)

**D. Notifications (from the home-screen app)**
12. Tap **אישור התראות** and allow.
13. Tap **התראה עכשיו**. Did it show?
14. Tap **התראה בעוד 10 שניות**, then lock the phone. Did it show while locked? (Expected: probably not. Real reminders will come from a server push, which is what the next button checks.)
15. Tap **בדיקת Push**. It should say "מנוי Push הצליח".
16. Tap a notification when one shows. Does the app open?
17. Optional: **מספר על הסמל**, go to the home screen, is there a 3 on the icon?
18. Section 4 again from here: share picture + text once more.
19. Screenshot.

**E. Send back**
20. Send the 3 screenshots from each phone, or tap **שליחת התוצאות** in each place.

To start over: **איפוס הבדיקה** in section 2 (it only clears the place you're in; on iPhone, delete the home-screen icon too).

---

## רשימת בדיקה (קצר)

1. לוחצים על הקישור בוואטסאפ. באייפון בוחרים "חלון של וואטסאפ" בחלק 1.
2. לוחצים **כניסה לסידור** ורושמים את המספר (T-…). צילום מסך.
3. פותחים בספארי / כרום. בודקים אם זה אותו מספר. אם אין, לוחצים שוב כניסה.
4. שיתוף: תמונה + טקסט, תמונה בלבד, טקסט בלבד. אחרי כל אחד מסמנים מה הגיע בוואטסאפ. צילום מסך.
5. מוסיפים למסך הבית, סוגרים את הדפדפן ופותחים את "משמרות" מהסמל.
6. בודקים אם זה אותו מספר.
7. התראות: אישור, התראה עכשיו, התראה בעוד 10 שניות עם מסך נעול, בדיקת Push, לחיצה על התראה.
8. שיתוף פעם נוספת מתוך האפליקציה. צילום מסך.
9. שולחים את צילומי המסך מכל טלפון.

## Files

- `fonts/`: IBM Plex Sans Hebrew (400 to 700, Hebrew and Latin) and IBM Plex Sans Condensed (500, 600) as woff2, with the font licence.

- `index.html`, `style.css`, `app.js`: the page
- `sw.js`: service worker (offline copy, notification clicks, ready for real push)
- `manifest.webmanifest`, `icons/`: what makes it installable
