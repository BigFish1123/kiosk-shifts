/* Kiosk shifts: real-phone test page. No names, no real schedules, no server. */
(function () {
  'use strict';
  var VERSION = '2026-12-18.1';
  var $ = function (id) { return document.getElementById(id); };
  var ua = navigator.userAgent || '';
  var DIR = location.pathname.replace(/[^/]*$/, '') || '/';
  var COOKIE_ID = 'kshift_id', COOKIE_TRAIL = 'kshift_trail', LS_ID = 'kshift_id', LS_RES = 'kshift_results';

  /* ---------- small helpers ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hm(d) { d = d || new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dm(d) { d = d || new Date(); return pad(d.getDate()) + '.' + pad(d.getMonth() + 1); }
  function stamp(d) { return dm(d) + ' ' + hm(d); }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function getCookie(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }
  function setCookie(name, value) {
    document.cookie = name + '=' + encodeURIComponent(value) + '; Max-Age=31536000; Path=' + DIR + '; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
  }
  function delCookie(name) { document.cookie = name + '=; Max-Age=0; Path=' + DIR; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function parse(s) { try { return JSON.parse(s); } catch (e) { return null; } }
  function li(kind, text) {
    var sym = kind === 'ok' ? '✓' : kind === 'no' ? '✕' : '!';
    return '<li><span class="mark ' + kind + '">' + sym + '</span><span>' + text + '</span></li>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- device and context ---------- */
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  var iosVer = (function () { var m = ua.match(/OS (\d+)_(\d+)/); return m ? parseFloat(m[1] + '.' + m[2]) : null; })();
  var androidVer = (function () { var m = ua.match(/Android (\d+(\.\d+)?)/); return m ? m[1] : null; })();
  var standalone = (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches)) || navigator.standalone === true;
  var uaInApp = /WhatsApp|FBAN|FBAV|Instagram|Line\/|; wv\)/i.test(ua);
  var iosOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  var launchedFromIcon = /[?&]app=1/.test(location.search);

  var CTX_NAMES = { home: 'אפליקציה ממסך הבית', wa: 'חלון של וואטסאפ', browser: isIOS ? (iosOtherBrowser ? 'דפדפן (לא ספארי)' : 'ספארי') : 'כרום / דפדפן' };
  var CTX_SHORT = { home: 'מסך הבית', wa: 'וואטסאפ', browser: isIOS ? 'ספארי' : 'דפדפן' };

  function autoContext() {
    if (standalone) return { ctx: 'home', sure: true };
    if (uaInApp) return { ctx: 'wa', sure: true };
    // iPhone: WhatsApp opens links in a Safari window that looks like Safari to the page.
    // Android: WhatsApp usually opens Chrome (or a Chrome tab inside WhatsApp).
    return { ctx: 'browser', sure: false };
  }
  var manualCtx = null;
  try { manualCtx = sessionStorage.getItem('kshift_ctx'); } catch (e) {}
  var auto = autoContext();
  function ctx() { return (auto.sure || !manualCtx) ? auto.ctx : manualCtx; }

  function renderContext() {
    var c = ctx(), b = $('ctxBadge');
    b.textContent = CTX_NAMES[c];
    b.className = 'ctx-badge ' + c;
    var how;
    if (auto.sure && c === 'home') how = 'הדף רץ כאפליקציה מותקנת (בלי שורת כתובת).' + (launchedFromIcon ? ' נפתח מהסמל.' : '');
    else if (auto.sure && c === 'wa') how = 'הדפדפן מסמן שזה חלון בתוך אפליקציה.';
    else if (manualCtx) how = 'נבחר ידנית. אפשר לשנות למטה.';
    else how = isIOS ? 'באייפון החלון של וואטסאפ נראה לדף כמו ספארי. אם פתחתם מהקישור בוואטסאפ, בחרו "חלון של וואטסאפ".' : 'אם פתחתם מהקישור בוואטסאפ והוא נפתח בתוך וואטסאפ, בחרו "חלון של וואטסאפ".';
    $('ctxHow').textContent = how;
    $('ctxPick').hidden = auto.sure;
    Array.prototype.forEach.call(document.querySelectorAll('[data-ctx]'), function (el) {
      el.classList.toggle('on', el.getAttribute('data-ctx') === c && !!manualCtx);
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-ctx]'), function (el) {
    el.addEventListener('click', function () {
      manualCtx = el.getAttribute('data-ctx');
      try { sessionStorage.setItem('kshift_ctx', manualCtx); } catch (e) {}
      renderContext(); renderIdentity(); renderInstall(); renderResults();
    });
  });

  /* ---------- results store (per place: each place has its own storage) ---------- */
  var res = parse(lsGet(LS_RES)) || {};
  function setRes(key, val) { res[key] = { v: val, t: hm() }; lsSet(LS_RES, JSON.stringify(res)); renderResults(); }

  /* ---------- identity ---------- */
  var cookieRaw = getCookie(COOKIE_ID);
  var cookieId = parse(cookieRaw);
  var lsId = parse(lsGet(LS_ID));
  var foundAtLoad = { cookie: !!cookieId, ls: !!lsId };

  function trail() { return (getCookie(COOKIE_TRAIL) || '').split('|').filter(Boolean); }
  function addTrail(label) {
    var t = trail(); t.push(label + '@' + hm()); if (t.length > 8) t = t.slice(-8);
    setCookie(COOKIE_TRAIL, t.join('|'));
  }

  function renderIdentity() {
    var id = cookieId || lsId;
    $('idValue').textContent = id ? id.id : 'אין עדיין';
    $('idBorn').textContent = id ? ('נוצרה ב' + (CTX_SHORT[id.ctx] || id.ctx) + ', ' + id.born) : '';
    var html = '';
    if (!foundAtLoad.cookie && !foundAtLoad.ls && cookieId) {
      html += li('ok', 'הזהות נוצרה ונשמרה כאן (עוגייה + אחסון מקומי). עכשיו פותחים את הדף במקום הבא.');
    } else if (!foundAtLoad.cookie && !foundAtLoad.ls) {
      html += li('maybe', 'בפתיחה של הדף לא נמצאה זהות בטלפון. אם זו הפתיחה הראשונה, זה תקין.');
    } else {
      html += li(foundAtLoad.cookie ? 'ok' : 'no', 'עוגייה (cookie): ' + (foundAtLoad.cookie ? 'נמצאה בפתיחה' : 'לא נמצאה בפתיחה'));
      html += li(foundAtLoad.ls ? 'ok' : 'no', 'אחסון מקומי (localStorage): ' + (foundAtLoad.ls ? 'נמצא בפתיחה' : 'לא נמצא בפתיחה'));
      if (cookieId && lsId && cookieId.id !== lsId.id) html += li('no', 'שני מספרים שונים: ' + esc(cookieId.id) + ' / ' + esc(lsId.id));
    }
    $('idChecks').innerHTML = html;
    $('enterBtn').textContent = id ? 'כניסה לסידור (הזהות קיימת)' : 'כניסה לסידור';
    var t = trail();
    $('trailList').innerHTML = t.length ? t.map(function (x) {
      var p = x.split('@'); return '<li>' + esc(CTX_SHORT[p[0]] || p[0]) + ' · ' + esc(p[1] || '') + '</li>';
    }).join('') : '<li>עוד אין</li>';
  }

  function recordLoadIdentity() {
    var key = 'id_' + ctx();
    if (foundAtLoad.cookie || foundAtLoad.ls) {
      var both = foundAtLoad.cookie && foundAtLoad.ls, idNow = cookieId || lsId;
      var how = both ? '(עוגייה + אחסון)' : foundAtLoad.cookie ? '(עוגייה בלבד)' : '(אחסון בלבד)';
      setRes(key, (idNow.ctx === ctx() ? 'נשמרה כאן ' : 'עברה לכאן ') + idNow.id + ' ' + how);
      addTrail(ctx());
      // Make both stores hold it from here on, so the next place gets the best chance.
      var id = cookieId || lsId;
      if (!foundAtLoad.cookie) { setCookie(COOKIE_ID, JSON.stringify(id)); cookieId = id; }
      if (!foundAtLoad.ls) { lsSet(LS_ID, JSON.stringify(id)); lsId = id; }
    } else if (res[key] && res[key].v.indexOf('נוצרה') === 0) {
      // Created here before but gone now: worth knowing.
      setRes(key, 'נעלמה (נוצרה כאן קודם)');
    }
  }

  $('enterBtn').addEventListener('click', function () {
    var id = cookieId || lsId;
    if (!id) {
      id = { id: 'T-' + Math.floor(1000 + Math.random() * 9000), born: stamp(), ctx: ctx() };
      setCookie(COOKIE_ID, JSON.stringify(id));
      lsSet(LS_ID, JSON.stringify(id));
      cookieId = id; lsId = id;
      addTrail(ctx());
      setRes('id_' + ctx(), 'נוצרה כאן ' + id.id);
      toast('נוצרה זהות ' + id.id + '. עכשיו פותחים את הדף במקום הבא.');
    } else {
      toast('הזהות ' + id.id + ' כבר שמורה בטלפון.');
    }
    renderIdentity();
  });

  $('resetBtn').addEventListener('click', function () {
    if (!confirm('למחוק את זהות הבדיקה והתוצאות במקום הזה?')) return;
    delCookie(COOKIE_ID); delCookie(COOKIE_TRAIL); lsDel(LS_ID); lsDel(LS_RES);
    try { sessionStorage.removeItem('kshift_ctx'); } catch (e) {}
    location.replace(location.pathname);
  });

  /* ---------- home screen ---------- */
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferredPrompt = e; setRes('install_offer', 'הדפדפן מציע התקנה'); renderInstall();
  });
  window.addEventListener('appinstalled', function () { setRes('install', 'הותקנה'); toast('הותקנה. פותחים מהסמל במסך הבית.'); });
  $('installBtn').addEventListener('click', function () {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function (c) { setRes('install', c.outcome === 'accepted' ? 'אושרה' : 'בוטלה'); deferredPrompt = null; renderInstall(); });
  });

  function renderInstall() {
    var c = ctx(), box = $('installSteps'), s;
    if (c === 'home') {
      s = '<ul class="checks">' + li('ok', 'הדף פתוח מהסמל במסך הבית. כאן בודקים אם הזהות עברה (חלק 2) ואת ההתראות (חלק 5).') + '</ul>';
    } else if (isIOS && c === 'wa') {
      s = '<ol class="steps"><li>קודם לוחצים "כניסה לסידור" בחלק 2.</li><li>אחר כך פותחים בספארי: בחלון של וואטסאפ יש כפתור של ספארי בפינה התחתונה.</li><li>בספארי ממשיכים מכאן.</li></ol>';
    } else if (isIOS && iosOtherBrowser) {
      s = '<ol class="steps"><li>לבדיקה הזו פותחים את הדף בספארי.</li></ol>';
    } else if (isIOS) {
      s = '<ol class="steps"><li>לוחצים על כפתור השיתוף של ספארי (ריבוע עם חץ למעלה).</li><li>גוללים ובוחרים "הוספה למסך הבית".</li><li>בוחרים "פתיחה כאפליקציית רשת" אם מופיע, ולוחצים "הוספה".</li><li>סוגרים את ספארי ופותחים את "משמרות" ממסך הבית.</li></ol>' +
        (iosVer && iosVer < 17.2 ? '<ul class="checks">' + li('maybe', 'גרסת iOS ' + iosVer + '. העברת הזהות למסך הבית נתמכת מגרסה 17.2.') + '</ul>' : '');
    } else if (isAndroid) {
      s = '<ol class="steps"><li>אם הדף נפתח בתוך וואטסאפ: תפריט שלוש הנקודות ← "פתיחה בכרום".</li><li>בכרום: הכפתור למטה, או תפריט שלוש הנקודות ← "הוספה למסך הבית" / "התקנת אפליקציה".</li><li>פותחים את "משמרות" ממסך הבית.</li></ol>';
    } else {
      s = '<p class="muted">הבדיקה מיועדת לטלפון. במחשב אפשר רק לראות את הדף.</p>';
    }
    box.innerHTML = s;
    $('installBtn').hidden = !deferredPrompt || c === 'home';
  }

  /* ---------- share ---------- */
  var SHARE_TEXT = 'סידור העבודה לשבוע הבא מוכן (הודעת בדיקה, לא סידור אמיתי).';
  function shareText() { return SHARE_TEXT + '\n' + location.origin + DIR; }
  var shotFile = null, shotBlob = null, shotTime = '';

  function drawShot() {
    // Same layout as the app's WhatsApp picture: names down the side, days across the top,
    // one shift tag per cell (letter + start + end). Always light, so it reads well on any phone.
    var cv = $('shot'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
    var F = "'IBM Plex Sans Hebrew', system-ui, -apple-system, Arial, sans-serif";
    var FD = "'IBM Plex Sans Condensed', 'IBM Plex Sans Hebrew', system-ui, sans-serif"; // narrow digits for hours
    var C = { card: '#FFFFFF', ink: '#14171C', muted: '#525965', grid: '#D7DBE1', bg: '#ECEEF1' };
    var T = {
      m: { n: 'בוקר', L: 'ב', s: '06:00', e: '14:00', c: '#643A00', b: '#F6D99A' },
      d: { n: 'צהריים', L: 'צ', s: '10:00', e: '18:00', c: '#07564E', b: '#BCE9DF' },
      v: { n: 'ערב', L: 'ע', s: '14:00', e: '22:00', c: '#6A1B8F', b: '#ECCFF4' },
      n: { n: 'לילה', L: 'ל', s: '22:00', e: '06:00', c: '#1C2C80', b: '#C8D5F5' }
    };
    // 6 placeholder workers x 7 days. '-' = day off. No real names, no real schedule.
    var plan = ['mm-vvdn', 'vnn-dmm', 'n-mmvv-', 'mvv-nn-', '-dmmd-v', 'mn-dvvn'];
    shotTime = stamp();
    try { g.direction = 'rtl'; } catch (e) {}
    g.textBaseline = 'alphabetic';
    g.fillStyle = C.card; g.fillRect(0, 0, W, H);

    var M = 40, R = W - M;
    // header: logo + app name on the right, week on the left
    drawLogo(g, R - 64, 44, 64);
    g.textAlign = 'right'; g.fillStyle = C.ink; g.font = '700 50px ' + F; g.fillText('משמרות', R - 84, 94);
    g.textAlign = 'left'; g.font = '600 40px ' + F; g.fillText('שבוע לדוגמה', M, 94);
    g.fillStyle = C.grid; g.fillRect(M, 136, W - 2 * M, 2);

    var nameW = 150, cols = 7, cw = (W - 2 * M - nameW) / cols, top = 138, headH = 100, rowH = 152;
    var days = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'], dates = ['20.12', '21.12', '22.12', '23.12', '24.12', '25.12', '26.12'];
    function colX(d) { return R - nameW - cw * (d + 1); } // right-to-left
    g.textAlign = 'center';
    for (var d = 0; d < cols; d++) {
      var cx = colX(d) + cw / 2;
      g.fillStyle = C.grid; g.fillRect(colX(d) + cw - 1, top, 2, headH + rowH * plan.length);
      g.fillStyle = C.ink; g.font = '700 42px ' + F; g.fillText(days[d], cx, top + 54);
      g.fillStyle = C.muted; g.font = '500 32px ' + FD; ltrCenter(g, dates[d], cx, top + 88);
    }
    var used = {};
    for (var r = 0; r < plan.length; r++) {
      var y = top + headH + r * rowH;
      g.fillStyle = C.grid; g.fillRect(M, y, W - 2 * M, 2);
      g.textAlign = 'right'; g.fillStyle = C.ink; g.font = '600 36px ' + F;
      g.fillText('עובד', R - 10, y + rowH / 2 - 4); g.fillText(String(r + 1), R - 10, y + rowH / 2 + 38);
      for (d = 0; d < cols; d++) {
        var k = plan[r].charAt(d); if (k === '-') continue;
        var t = T[k]; used[k] = true;
        var bx = colX(d) + 7, bw = cw - 14, by = y + 10, bh = rowH - 20;
        g.fillStyle = t.b; roundRect(g, bx, by, bw, bh, 10); g.fill();
        g.fillStyle = t.c; g.textAlign = 'center';
        g.font = '700 34px ' + F; g.fillText(t.L, bx + bw / 2, by + 40);
        g.font = '600 38px ' + FD; ltrCenter(g, t.s, bx + bw / 2, by + 82); ltrCenter(g, t.e, bx + bw / 2, by + 120);
      }
    }
    var gy = top + headH + plan.length * rowH;
    g.fillStyle = C.grid; g.fillRect(M, gy, W - 2 * M, 2);
    // legend: every colour with its word
    var keys = ['m', 'd', 'v', 'n'].filter(function (k) { return used[k]; });
    g.font = '500 30px ' + F;
    var items = keys.map(function (k) { return { t: T[k], w: 44 + 12 + g.measureText(T[k].n).width }; });
    var total = items.reduce(function (a, it) { return a + it.w; }, 0) + 40 * (items.length - 1);
    var x = W / 2 + total / 2, ly = gy + 70;
    items.forEach(function (it) {
      g.fillStyle = it.t.c; roundRect(g, x - 44, ly - 34, 44, 44, 8); g.fill();
      g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.font = '700 28px ' + F; g.fillText(it.t.L, x - 22, ly - 2);
      g.fillStyle = C.muted; g.textAlign = 'right'; g.font = '500 30px ' + F; g.fillText(it.t.n, x - 56, ly);
      x -= it.w + 40;
    });
    // caption inside the picture, so it survives if the text is dropped
    g.textAlign = 'center'; g.fillStyle = C.muted; g.font = '500 28px ' + F;
    g.fillText('הודעת בדיקה, בלי שמות אמיתיים · נוצר \u200E' + shotTime + '\u200F', W / 2, H - 40);
    cv.toBlob(function (bl) {
      shotBlob = bl;
      try { shotFile = new File([bl], 'mishmarot-test.png', { type: 'image/png' }); } catch (e) { shotFile = null; }
    }, 'image/png');
  }
  function ltrCenter(g, text, cx, y) {
    var saved = g.textAlign;
    try { g.direction = 'ltr'; } catch (e) {}
    g.textAlign = 'center'; g.fillText(text, cx, y);
    try { g.direction = 'rtl'; } catch (e) {}
    g.textAlign = saved;
  }
  function drawLogo(g, x, y, size) {
    var k = size / 60;
    function rr(rx, ry, w, h, r, c) { g.fillStyle = c; roundRect(g, x + rx * k, y + ry * k, w * k, h * k, r * k); g.fill(); }
    rr(0, 0, 60, 60, 14, '#1D4ED8'); rr(11, 14, 38, 34, 6, '#FFFFFF'); rr(11, 14, 38, 9, 6, '#BFD0FF');
    g.fillStyle = '#BFD0FF'; g.fillRect(x + 11 * k, y + 19 * k, 38 * k, 4 * k);
    rr(19, 9, 4, 9, 2, '#FFFFFF'); rr(37, 9, 4, 9, 2, '#FFFFFF');
    rr(15, 27, 13, 5, 2.5, '#F5B83D'); rr(31, 27, 14, 5, 2.5, '#F5B83D'); rr(15, 34, 18, 5, 2.5, '#8B5CF6'); rr(24, 41, 21, 5, 2.5, '#3730A3');
  }
  // Hours and times are numbers: draw them left to right so 06–14 doesn't flip.
  function ltr(g, text, xRight, y) {
    var saved = g.textAlign;
    try { g.direction = 'ltr'; } catch (e) {}
    g.textAlign = 'right'; g.fillText(text, xRight, y);
    try { g.direction = 'rtl'; } catch (e) {}
    g.textAlign = saved;
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  function canShareFiles() {
    return !!(shotFile && navigator.canShare && navigator.canShare({ files: [shotFile] }));
  }
  function shareReport(path, outcome) {
    $('shareLast').textContent = 'אחרון: ' + path + ' · ' + outcome;
    setRes('share_' + ctx(), path + ' · ' + outcome);
    if (outcome.indexOf('נפתח') === 0 || outcome.indexOf('הועתק') === 0 || outcome.indexOf('נשמר') === 0) $('shareAsk').hidden = false;
  }
  function doShare(kind) {
    var data, path;
    if (kind === 'text') { data = { text: shareText() }; path = 'טקסט בשיתוף'; }
    else {
      if (!canShareFiles()) return fallback(kind);
      data = kind === 'both' ? { files: [shotFile], text: shareText() } : { files: [shotFile] };
      path = kind === 'both' ? 'תמונה + טקסט בשיתוף' : 'תמונה בשיתוף';
    }
    if (!navigator.share) return fallback(kind);
    navigator.share(data).then(function () { shareReport(path, 'נפתח ונשלח'); })
      .catch(function (e) {
        if (e && e.name === 'AbortError') shareReport(path, 'בוטל או נסגר');
        else { shareReport(path, 'שגיאה: ' + (e && e.name || e)); fallback(kind); }
      });
  }
  function fallback(kind) {
    if (kind === 'text' || kind === 'both') copyText(true);
    if (kind !== 'text') saveImg(true);
  }
  function copyText(isFallback) {
    var t = shareText(), p = isFallback ? 'גיבוי: העתקה' : 'העתקת טקסט';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () { shareReport(p, 'הועתק'); toast('הטקסט הועתק. מדביקים בוואטסאפ.'); })
        .catch(function () { shareReport(p, 'ההעתקה נכשלה'); });
    } else { shareReport(p, 'אין העתקה בדפדפן הזה'); }
  }
  function saveImg(isFallback) {
    if (!shotBlob) return;
    var url = URL.createObjectURL(shotBlob), a = document.createElement('a');
    a.href = url; a.download = 'sidur-test.png'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
    shareReport(isFallback ? 'גיבוי: שמירת תמונה' : 'שמירת תמונה', 'נשמר / נפתח');
  }
  $('shareBoth').addEventListener('click', function () { doShare('both'); });
  $('shareImg').addEventListener('click', function () { doShare('img'); });
  $('shareText').addEventListener('click', function () { doShare('text'); });
  $('saveImg').addEventListener('click', function () { saveImg(false); });
  $('copyText').addEventListener('click', function () { copyText(false); });
  var GOT = { both: 'תמונה + טקסט', img: 'רק תמונה', text: 'רק טקסט', none: 'כלום' };
  Array.prototype.forEach.call(document.querySelectorAll('[data-got]'), function (el) {
    el.addEventListener('click', function () {
      var k = el.getAttribute('data-got'), last = ($('shareLast').textContent || '').replace('אחרון: ', '').split(' · ')[0];
      setRes('got_' + ctx(), GOT[k] + (last ? ' (אחרי: ' + last + ')' : ''));
      Array.prototype.forEach.call(document.querySelectorAll('[data-got]'), function (x) { x.classList.toggle('on', x === el); });
      toast('נרשם.');
    });
  });

  /* ---------- notifications ---------- */
  var swReg = null;
  function notifSupport() {
    return {
      sw: 'serviceWorker' in navigator,
      notif: 'Notification' in window,
      push: 'PushManager' in window,
      badge: 'setAppBadge' in navigator,
      perm: ('Notification' in window) ? Notification.permission : 'none'
    };
  }
  var PERM = { granted: 'מאושר', denied: 'נחסם', 'default': 'עוד לא נשאל', none: 'אין' };
  function renderNotif() {
    var s = notifSupport(), h = '';
    h += li(s.sw ? (swReg ? 'ok' : 'maybe') : 'no', 'Service worker: ' + (s.sw ? (swReg ? 'פעיל' : 'נטען…') : 'לא נתמך'));
    var expectNone = isIOS && ctx() !== 'home';
    h += li(s.notif ? 'ok' : (expectNone ? 'maybe' : 'no'), 'התראות בדפדפן הזה: ' + (s.notif ? 'נתמכות' : expectNone ? 'לא כאן, וזה צפוי' : 'לא נתמכות כאן'));
    h += li(s.perm === 'granted' ? 'ok' : (s.perm === 'denied' && !expectNone) ? 'no' : 'maybe', 'הרשאה: ' + PERM[s.perm]);
    h += li(s.push ? 'ok' : (expectNone ? 'maybe' : 'no'), 'Push מהשרת (לתזכורות אמיתיות): ' + (s.push ? 'יש תמיכה' : expectNone ? 'לא כאן, וזה צפוי' : 'אין תמיכה כאן'));
    $('notifChecks').innerHTML = h;
    var hint = '';
    if (isIOS && ctx() !== 'home') hint = 'באייפון התראות עובדות רק מהסמל במסך הבית (iOS 16.4 ומעלה), אז כאן זה צפוי. את החלק הזה עושים אחרי שלב 3, מהסמל.';
    else if (s.perm === 'denied') hint = isIOS ? 'ההתראות כבויות כרגע. כדי להדליק: הגדרות הטלפון ← התראות ← משמרות ← לאפשר.' : 'ההתראות כבויות כרגע לאתר הזה. כדי להדליק: בכרום, הגדרות האתר ← התראות ← לאפשר.';
    $('notifHint').textContent = hint;
    setRes('notif_support_' + ctx(), (s.notif ? 'כן' : 'לא') + ' · הרשאה: ' + PERM[s.perm] + ' · Push: ' + (s.push ? 'כן' : 'לא'));
  }
  function notifReport(key, text) { $('notifLast').textContent = text; setRes(key + '_' + ctx(), text); }

  $('permBtn').addEventListener('click', function () {
    if (!('Notification' in window)) { notifReport('perm', 'אין התראות כאן'); return; }
    var p = Notification.requestPermission(function (r) { done(r); });
    if (p && p.then) p.then(done);
    function done(r) { if (done.ran) return; done.ran = true; notifReport('perm', 'תשובה לבקשה: ' + (PERM[r] || r)); renderNotif(); }
  });
  function showNotif(title, body) {
    var opts = { body: body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'kshift-test', renotify: true, data: { url: DIR + '?from=notif' }, dir: 'rtl', lang: 'he' };
    if (swReg && swReg.showNotification) return swReg.showNotification(title, opts);
    if ('Notification' in window) { new Notification(title, opts); return Promise.resolve(); }
    return Promise.reject(new Error('no-notification'));
  }
  $('notifNow').addEventListener('click', function () {
    if (!('Notification' in window) || Notification.permission !== 'granted') { notifReport('notif_now', 'קודם מאשרים התראות'); return; }
    showNotif('תזכורת לבדיקה', 'הבקשות לשבוע הבא נסגרות מחר ב-20:00. (הודעת בדיקה)')
      .then(function () { notifReport('notif_now', 'נשלחה ' + hm() + '. הופיעה?'); })
      .catch(function (e) { notifReport('notif_now', 'שגיאה: ' + (e && e.message || e)); });
  });
  $('notifLater').addEventListener('click', function () {
    if (!('Notification' in window) || Notification.permission !== 'granted') { notifReport('notif_later', 'קודם מאשרים התראות'); return; }
    notifReport('notif_later', 'מחכה 10 שניות. משאירים את האפליקציה פתוחה, או נועלים את המסך ורואים מה קורה.');
    setTimeout(function () {
      showNotif('הסידור פורסם', 'הסידור לשבוע הבא מוכן. (הודעת בדיקה)')
        .then(function () { notifReport('notif_later', 'נשלחה אחרי 10 שניות (' + hm() + ')'); })
        .catch(function (e) { notifReport('notif_later', 'שגיאה: ' + (e && e.message || e)); });
    }, 10000);
  });
  $('pushBtn').addEventListener('click', function () {
    if (!swReg || !swReg.pushManager) { notifReport('push', 'אין Push כאן'); return; }
    if (!('Notification' in window) || Notification.permission !== 'granted') { notifReport('push', 'קודם מאשרים התראות'); return; }
    if (!(window.crypto && crypto.subtle)) { notifReport('push', 'אין crypto.subtle'); return; }
    notifReport('push', 'בודק…');
    // A throwaway key: only checks that the phone agrees to a push subscription. No server sends anything.
    crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])
      .then(function (kp) { return crypto.subtle.exportKey('raw', kp.publicKey); })
      .then(function (raw) { return swReg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array(raw) }); })
      .then(function (sub) {
        var host = ''; try { host = new URL(sub.endpoint).host; } catch (e) {}
        notifReport('push', 'מנוי Push הצליח (' + host + ')');
        return sub.unsubscribe();
      })
      .catch(function (e) { notifReport('push', 'מנוי Push נכשל: ' + (e && (e.name + ' ' + e.message) || e)); });
  });
  var badgeOn = false;
  $('badgeBtn').addEventListener('click', function () {
    if (!('setAppBadge' in navigator)) { notifReport('badge', 'אין מספר על הסמל כאן'); return; }
    var p = badgeOn ? navigator.clearAppBadge() : navigator.setAppBadge(3);
    p.then(function () { badgeOn = !badgeOn; notifReport('badge', badgeOn ? 'הוצב 3 על הסמל. יוצאים למסך הבית ובודקים.' : 'המספר הוסר'); })
      .catch(function (e) { notifReport('badge', 'שגיאה: ' + (e && e.name || e)); });
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js', { scope: './' }).then(function () { return navigator.serviceWorker.ready; })
      .then(function (reg) { swReg = reg; renderNotif(); })
      .catch(function (e) { setRes('sw', 'שגיאה: ' + (e && e.message || e)); renderNotif(); });
    navigator.serviceWorker.addEventListener('message', function (ev) {
      if (ev.data && ev.data.type === 'notif-click') { setRes('notif_click', 'נלחצה התראה ' + hm()); toast('נלחצה התראה, האפליקציה נפתחה.'); }
    });
  }

  /* ---------- results panel ---------- */
  var LABELS = {
    id_wa: 'זהות · וואטסאפ', id_browser: 'זהות · ' + CTX_SHORT.browser, id_home: 'זהות · מסך הבית',
    install_offer: 'הצעת התקנה', install: 'התקנה',
    share_wa: 'שיתוף · וואטסאפ', share_browser: 'שיתוף · ' + CTX_SHORT.browser, share_home: 'שיתוף · מסך הבית',
    got_wa: 'מה הגיע · וואטסאפ', got_browser: 'מה הגיע · ' + CTX_SHORT.browser, got_home: 'מה הגיע · מסך הבית',
    notif_support_wa: 'התראות · וואטסאפ', notif_support_browser: 'התראות · ' + CTX_SHORT.browser, notif_support_home: 'התראות · מסך הבית',
    perm_home: 'בקשת הרשאה', perm_browser: 'בקשת הרשאה · דפדפן', perm_wa: 'בקשת הרשאה · וואטסאפ',
    notif_now_home: 'התראה מיידית', notif_now_browser: 'התראה מיידית · דפדפן', notif_now_wa: 'התראה מיידית · וואטסאפ',
    notif_later_home: 'התראה אחרי 10 שניות', notif_later_browser: 'התראה אחרי 10 ש׳ · דפדפן', notif_later_wa: 'התראה אחרי 10 ש׳ · וואטסאפ',
    push_home: 'מנוי Push', push_browser: 'מנוי Push · דפדפן', push_wa: 'מנוי Push · וואטסאפ',
    badge_home: 'מספר על הסמל', badge_browser: 'מספר על הסמל · דפדפן', badge_wa: 'מספר על הסמל · וואטסאפ',
    notif_click: 'לחיצה על התראה', sw: 'Service worker', font: 'גופן האפליקציה'
  };
  function envRows() {
    var dev = isIOS ? ('אייפון · iOS ' + (iosVer || '?')) : isAndroid ? ('אנדרואיד ' + (androidVer || '?')) : 'מחשב / אחר';
    var id = cookieId || lsId;
    return [
      ['מכשיר', dev],
      ['איפה עכשיו', CTX_NAMES[ctx()] + (auto.sure ? '' : manualCtx ? ' (ידני)' : ' (משוער)')],
      ['זהות', id ? id.id : 'אין'],
      ['שעה', stamp()]
    ];
  }
  function renderResults() {
    var rows = envRows().map(function (r) { return '<tr><th>' + r[0] + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('');
    var keys = Object.keys(LABELS).filter(function (k) { return res[k]; });
    if (keys.length) {
      rows += '<tr class="sec"><th colspan="2">מה נבדק במקום הזה</th></tr>';
      rows += keys.map(function (k) { return '<tr><th>' + LABELS[k] + '</th><td>' + esc(res[k].v) + ' <span class="when">' + res[k].t + '</span></td></tr>'; }).join('');
    }
    $('resTable').tBodies[0].innerHTML = rows;
  }
  function resultsText() {
    var lines = ['בדיקת טלפון · משמרות (' + VERSION + ')'];
    envRows().forEach(function (r) { lines.push(r[0] + ': ' + r[1]); });
    Object.keys(LABELS).forEach(function (k) { if (res[k]) lines.push(LABELS[k] + ': ' + res[k].v + ' (' + res[k].t + ')'); });
    lines.push('UA: ' + ua);
    return lines.join('\n');
  }
  $('copyRes').addEventListener('click', function () {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(resultsText()).then(function () { toast('התוצאות הועתקו.'); }, function () { toast('ההעתקה לא עבדה כאן. צילום מסך עושה את אותה עבודה.'); });
    else toast('אין העתקה כאן. צילום מסך עושה את אותה עבודה.');
  });
  $('shareRes').addEventListener('click', function () {
    if (navigator.share) navigator.share({ text: resultsText() }).catch(function () {});
    else toast('אין שיתוף כאן. צילום מסך עושה את אותה עבודה.');
  });

  $('toResults').addEventListener('click', function () {
    renderResults();
    var el = $('results'), smooth = !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  });

  /* ---------- start ---------- */
  $('ver').textContent = VERSION;
  $('ua').textContent = ua;
  renderContext();
  recordLoadIdentity();
  renderIdentity();
  renderInstall();
  renderNotif();
  renderResults();
  if (/[?&]from=notif/.test(location.search)) setRes('notif_click', 'האפליקציה נפתחה מהתראה ' + hm());
  // Wait for the page's own font files (Hebrew letters and narrow digits) before drawing the picture.
  var fontsReady = (document.fonts && document.fonts.load) ? Promise.all([
    document.fonts.load("700 40px 'IBM Plex Sans Hebrew'", 'משמרות'), document.fonts.load("600 40px 'IBM Plex Sans Hebrew'", 'עובד'),
    document.fonts.load("500 40px 'IBM Plex Sans Hebrew'", 'בוקר'), document.fonts.load("600 40px 'IBM Plex Sans Condensed'", '0123456789:'),
    document.fonts.load("500 40px 'IBM Plex Sans Condensed'", '0123456789.')
  ]) : Promise.resolve();
  function fontCheck() {
    var ok = !!(document.fonts && document.fonts.check && document.fonts.check("600 16px 'IBM Plex Sans Hebrew'", 'משמרות') && document.fonts.check("600 16px 'IBM Plex Sans Condensed'", '06:00'));
    setRes('font', ok ? 'נטען (IBM Plex)' : 'לא נטען, מוצג גופן הטלפון');
  }
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 2500); })]).then(function () { fontCheck(); drawShot(); }, function () { fontCheck(); drawShot(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { renderNotif(); renderResults(); } });
})();
