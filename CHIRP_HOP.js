/* CHIRP HOP game — alag JS file.
   index.html ke saath use hota hai: ChirpGame.open()
   Rules: ek user din mai sirf 5 match khel sakta hai (IST ke hisaab se din).
          Har 1 score = 1 point. Points index ke account (currentAccount.points) mai jaate hain.
   Match start aur score save dono server (Supabase) karta hai: chirp_start / chirp_finish. */
(function () {
  'use strict';

  var DAILY_LIMIT = 5;

  var CSS = "\
#chirpGame .ch{width:100%;color:#f7f7f8}\
#chirpGame .ch *{box-sizing:border-box}\
#chirpGame .ch-bar{display:grid;grid-template-columns:auto 1fr 1fr;align-items:stretch;gap:8px;margin-bottom:8px}\
#chirpGame .ch-bar .back{margin:0;padding:0 10px;border:1px solid rgba(233,199,122,.3);border-radius:12px;background:rgba(255,255,255,.04);color:#cbd1dc;font:700 12px Manrope,sans-serif;white-space:nowrap}\
#chirpGame .ch-card{padding:6px 6px;text-align:center;border:1px solid rgba(233,199,122,.38);border-radius:12px;background:linear-gradient(145deg,rgba(233,199,122,.13),rgba(255,255,255,.025))}\
#chirpGame .ch-card small{display:block;font:700 9px Manrope,sans-serif;letter-spacing:1.5px;color:#8d98ad}\
#chirpGame .ch-card b{display:block;margin-top:3px;font:800 20px Manrope,sans-serif;color:#f8e5b1;line-height:1}\
#chirpGame .ch-card b.s{color:#9bd7ae}\
#chirpGame .ch-stage{height:max(420px,calc(100svh - 125px));display:flex;align-items:center;justify-content:center;border-radius:14px;background:#16203a;border:1px solid rgba(233,199,122,.3);overflow:hidden}\
#chirpGame .ch-canvas{display:block;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;border-radius:6px}\
#chirpGame .ch-msg{text-align:center;margin:8px auto 0;font-size:12px;color:#f0a5a5}\
#chirpGame .ch-msg:empty{display:none}";

  var HTML = '\
<div class="ch">\
  <div class="ch-bar">\
    <button class="back" type="button" id="chBack">← BACK</button>\
    <div class="ch-card"><small>POINTS</small><b id="chPts">0</b></div>\
    <div class="ch-card"><small>MATCHES LEFT</small><b class="s" id="chLeft">5</b></div>\
  </div>\
  <div class="ch-stage" id="chStage"><canvas class="ch-canvas" id="chCanvas" role="img" aria-label="Chirp Hop. Tap to flap the bird through the gaps."></canvas></div>\
  <div class="ch-msg" id="chMsg"></div>\
</div>';

  function $(id) { return document.getElementById(id); }
  function todayIST() { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); }
  function acct() { return window.getCurrentAccount && getCurrentAccount(); }
  function usedToday(a) { return a && a.chirp && a.chirp.date === todayIST() ? (a.chirp.count || 0) : 0; }
  function isActive() { var s = $("chirpGame"); return !!(s && s.classList.contains("active")); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  var built = false, running = false, cv, ctx, stage;
  var left = DAILY_LIMIT;           // aaj ke bache hue matches
  var result = null;                // match ke baad points save ka status

  /* ---------- game constants ---------- */
  var H = 320, W = 180, GROUND = 52, GY = H - GROUND;
  var FLAP = -265, GRAV = 900, SPEED = 66, GAP = 74, PW = 30, CH = 12, SPACING = 116, BX = 58, STEP = 1 / 120;
  var HATS = 6, START_Y = 150;
  var INK = '#2b2340', CREAM = '#fff3d9', RED = '#e5484d';
  var FONT = 'Fredoka, "Baloo 2", "Trebuchet MS", system-ui, sans-serif';
  var fitW = -1, fitH = -1;

  // best / hat / mute sirf is device pe, har account ke liye alag yaad rakhte hain
  function lkey(k) { var a = acct(); return 'chirphop.' + (a ? a.id : 'guest') + '.' + k; }
  function load(k) { try { return window.localStorage.getItem(lkey(k)); } catch (e) { return null; } }
  function save(k, v) { try { window.localStorage.setItem(lkey(k), String(v)); } catch (e) {} }

  var state = 'menu';               // menu | wait | play | dead | over
  var pipes = [], lastTop = 100, parts = [];
  var score = 0, best = 0, hat = 0, muted = false;
  var t = 0, gs = 0, bgOff = 0, flash = 0, shakeT = 0, overT = 0, flapT = 0, scoreT = 0;
  var bird = { y: START_Y, vy: 0, rot: 0, frame: 1 };
  var clouds = [
    { x: 20, y: 52, s: 1 }, { x: 118, y: 92, s: 1.25 },
    { x: 150, y: 34, s: 0.8 }, { x: 66, y: 132, s: 0.9 }
  ];

  /* ---------- canvas gradients + sound + bird/world drawing (original game se) ---------- */
  var skyGrad, pipeBody, pipeCap, dirtGrad, grassGrad;
  function makeGradients() {
    skyGrad = ctx.createLinearGradient(0, 0, 0, GY);
    skyGrad.addColorStop(0, '#3fa9e6'); skyGrad.addColorStop(0.55, '#9fd8f2');
    skyGrad.addColorStop(0.92, '#fbe7c6'); skyGrad.addColorStop(1, '#fbe7c6');
    pipeBody = ctx.createLinearGradient(0, 0, PW, 0);
    pipeCap = ctx.createLinearGradient(-3, 0, PW + 3, 0);
    [pipeBody, pipeCap].forEach(function (g) {
      g.addColorStop(0, '#3a9442'); g.addColorStop(0.2, '#a9ee7c');
      g.addColorStop(0.5, '#69c850'); g.addColorStop(1, '#368a3a');
    });
    dirtGrad = ctx.createLinearGradient(0, GY + 10, 0, H);
    dirtGrad.addColorStop(0, '#ecc681'); dirtGrad.addColorStop(1, '#d1a25c');
    grassGrad = ctx.createLinearGradient(0, GY, 0, GY + 11);
    grassGrad.addColorStop(0, '#9cea56'); grassGrad.addColorStop(1, '#5fba3b');
  }

  var actx = null;
  function ensureAudio() {
    if (!actx) {
      try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
    }
    if (actx && actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
  }
  function tone(f0, f1, dur, type, vol) {
    if (muted || !actx) return;
    try {
      var n = actx.currentTime;
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, n);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), n + dur);
      g.gain.setValueAtTime(vol, n);
      g.gain.exponentialRampToValueAtTime(0.0001, n + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(n); o.stop(n + dur + 0.02);
    } catch (e) {}
  }

/* ---------- drawing helpers ---------- */
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function circ(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
  function ell(x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); }
  function paint(fill, stroke, lw) {
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.lineWidth = lw || 1.3; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function star(x, y, r, fill) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
      var px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); paint(fill);
  }
  function txt(s, x, y, size, fill, align, outline, weight) {
    ctx.font = (weight || 700) + ' ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    var mw = W - 16;
    if (outline) {
      ctx.lineWidth = Math.max(2, size * 0.22);
      ctx.strokeStyle = INK;
      ctx.strokeText(s, x, y, mw);
    }
    ctx.fillStyle = fill;
    ctx.fillText(s, x, y, mw);
  }

  /* ---------- bird and hats ---------- */
  function drawHat(i) {
    var g;
    if (i === 1) { // cap
      g = ctx.createLinearGradient(0, -14, 0, -6);
      g.addColorStop(0, '#f2656b'); g.addColorStop(1, '#d3343b');
      ctx.beginPath(); ctx.ellipse(2, -6.4, 8, 6.6, 0, Math.PI, 0); ctx.closePath(); paint(g, INK, 1.3);
      rr(6.5, -7.6, 10, 2.8, 1.4); paint('#b52f36', INK, 1.1);
      circ(2, -13, 1.3); paint('#b52f36', INK, 1);
    } else if (i === 2) { // crown
      g = ctx.createLinearGradient(0, -15, 0, -6);
      g.addColorStop(0, '#ffe27a'); g.addColorStop(1, '#e0a51e');
      ctx.beginPath();
      ctx.moveTo(-4.5, -6.4); ctx.lineTo(-5, -14); ctx.lineTo(-1.2, -10.4); ctx.lineTo(2.5, -15.5);
      ctx.lineTo(6.2, -10.4); ctx.lineTo(10, -14); ctx.lineTo(9.5, -6.4); ctx.closePath();
      paint(g, INK, 1.3);
      circ(2.5, -8.6, 1.4); paint('#e5484d', INK, 0.8);
      circ(-1.4, -8.2, 0.9); paint('#4aa8ff'); circ(6.4, -8.2, 0.9); paint('#4aa8ff');
    } else if (i === 3) { // top hat
      rr(-2.5, -20, 10, 13.5, 1.5); paint('#3c3254', INK, 1.3);
      ctx.fillStyle = RED; ctx.fillRect(-2.2, -11.6, 9.4, 2.6);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-1, -19, 1.8, 10);
      ell(2.5, -6.6, 10.5, 2.6, 0); paint('#3c3254', INK, 1.3);
    } else if (i === 4) { // party hat
      ctx.save(); ctx.translate(2.5, -6); ctx.rotate(0.14);
      ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(-7.5, 0); ctx.lineTo(7.5, 0); ctx.closePath();
      ctx.fillStyle = '#ff5fa2'; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = '#ffd23f';
      for (var k = -2; k < 4; k++) {
        ctx.beginPath(); ctx.moveTo(-9 + k * 6, 0); ctx.lineTo(-6 + k * 6, 0); ctx.lineTo(-3 + k * 6 + 8, -17); ctx.lineTo(-6 + k * 6 + 8, -17); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(-7.5, 0); ctx.lineTo(7.5, 0); ctx.closePath();
      ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      circ(0, -17.4, 2.3); paint('#ffffff', INK, 1);
      ctx.restore();
    } else if (i === 5) { // wizard hat
      g = ctx.createLinearGradient(0, -23, 0, -6);
      g.addColorStop(0, '#8a5be0'); g.addColorStop(1, '#5a33b0');
      ctx.beginPath();
      ctx.moveTo(-6, -6.4); ctx.quadraticCurveTo(-1, -12, 4, -17); ctx.quadraticCurveTo(7, -20, 10.5, -19);
      ctx.quadraticCurveTo(8, -14, 9, -6.4); ctx.closePath();
      paint(g, INK, 1.3);
      ell(2.5, -6.2, 11.5, 2.8, 0); paint('#4b2a96', INK, 1.3);
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(-4.6, -9.4, 12.2, 2);
      star(2, -12.6, 2.1, '#ffd23f');
    }
  }

  function drawBird(frame, withHat) {
    var g;
    // tail
    ctx.beginPath();
    ctx.moveTo(-9, -1.5); ctx.lineTo(-17, -5); ctx.lineTo(-15.2, 0); ctx.lineTo(-17.2, 4.6); ctx.lineTo(-9, 3);
    ctx.closePath(); paint('#3a47b5', INK, 1.3);
    // body
    g = ctx.createLinearGradient(0, -9, 0, 9);
    g.addColorStop(0, '#93a2fa'); g.addColorStop(0.55, '#5b6ee1'); g.addColorStop(1, '#4452c4');
    ell(0, 0, 11.5, 9, 0); paint(g, INK, 1.4);
    // belly
    ctx.save(); ell(0, 0, 11.5, 9, 0); ctx.clip();
    ell(2, 6, 10, 6, 0); ctx.fillStyle = '#fff3d9'; ctx.fill();
    ctx.restore();
    ell(0, 0, 11.5, 9, 0); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
    // wing
    var ang = [-0.65, 0.05, 0.7][frame];
    ctx.save(); ctx.translate(-3.5, 1.5); ctx.rotate(ang);
    ell(-1.5, 0, 7, 3.8, 0); paint('#3a47b5', INK, 1.2);
    ell(-2.5, -0.9, 3.8, 1.1, 0); paint('rgba(255,255,255,0.28)');
    ctx.restore();
    // cheek
    circ(3.2, 3.2, 2); paint('rgba(255,125,150,0.55)');
    // eye
    circ(5.6, -3.4, 3.5); paint('#ffffff', INK, 1.2);
    circ(6.7, -3.2, 1.7); paint(INK);
    circ(7.2, -3.9, 0.6); paint('#ffffff');
    // beak
    ctx.beginPath();
    ctx.moveTo(9.6, -1.6); ctx.quadraticCurveTo(15, -2.4, 17.2, 0.4); ctx.lineTo(9.8, 1.1); ctx.closePath();
    paint('#ffab45', INK, 1.1);
    ctx.beginPath();
    ctx.moveTo(9.8, 1.1); ctx.lineTo(16.6, 0.9); ctx.quadraticCurveTo(14.5, 4.3, 10.2, 3.6); ctx.closePath();
    paint('#e8692a', INK, 1.1);
    if (withHat) drawHat(hat);
  }

  /* ---------- world ---------- */
  function hillLayer(color, base, a1, f1, a2, f2, off) {
    ctx.beginPath();
    ctx.moveTo(0, GY + 2);
    for (var x = 0; x <= W + 4; x += 3) {
      var y = base - (a1 * (0.5 + 0.5 * Math.sin((x + off) * f1)) + a2 * (0.5 + 0.5 * Math.sin((x + off) * f2 + 1.7)));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W + 4, GY + 2); ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
  }

  function drawCloud(c) {
    var x = c.x, y = c.y, s = c.s;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    circ(10, 12, 9); ctx.fill(); circ(22, 7, 11); ctx.fill(); circ(34, 12, 9); ctx.fill();
    rr(8, 12, 28, 9, 4.5); ctx.fill();
    ctx.fillStyle = 'rgba(190,225,240,0.55)';
    rr(10, 17, 24, 4, 2); ctx.fill();
    ctx.restore();
  }

  function drawBackground() {
    ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, W, GY + 2);

    // sun
    var sx = W * 0.76, sy = 78;
    var sg = ctx.createRadialGradient(sx, sy, 6, sx, sy, 58);
    sg.addColorStop(0, 'rgba(255,246,208,0.95)'); sg.addColorStop(1, 'rgba(255,246,208,0)');
    ctx.fillStyle = sg; ctx.fillRect(sx - 60, sy - 60, 120, 120);
    circ(sx, sy, 11); ctx.fillStyle = '#fff8d8'; ctx.fill();

    for (var i = 0; i < clouds.length; i++) drawCloud(clouds[i]);

    hillLayer('#a9ddd3', GY - 16, 34, 0.028, 14, 0.07, bgOff * 5);
    hillLayer('#86cfa6', GY - 8, 24, 0.045, 9, 0.11, bgOff * 12);

    // near bushes
    var off = bgOff * 26, step = 24;
    var first = Math.floor(off / step);
    for (var n = first - 1; n < first + Math.ceil(W / step) + 3; n++) {
      var bx = n * step - off + 6;
      var r = 11 + 4 * Math.sin(n * 1.7) + 2 * Math.sin(n * 0.6);
      circ(bx, GY - r * 0.55, r); ctx.fillStyle = '#4fb15a'; ctx.fill();
      circ(bx - r * 0.3, GY - r * 0.75, r * 0.45); ctx.fillStyle = 'rgba(190,255,150,0.28)'; ctx.fill();
    }
    ctx.fillStyle = '#4fb15a'; ctx.fillRect(0, GY - 3, W, 5);
  }

  function drawGround() {
    ctx.fillStyle = dirtGrad; ctx.fillRect(0, GY, W, GROUND);
    // pebbles
    var sx = gs % 34, x;
    ctx.fillStyle = 'rgba(120,80,30,0.22)';
    for (x = -34 - sx; x < W + 34; x += 34) { ell(x + 8, GY + 26, 3, 1.5, 0); ctx.fill(); ell(x + 25, GY + 38, 2.4, 1.3, 0); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,240,200,0.28)';
    for (x = -34 - sx; x < W + 34; x += 34) { ell(x + 21, GY + 20, 2, 1, 0); ctx.fill(); ell(x + 4, GY + 42, 2.2, 1, 0); ctx.fill(); }
    // grass band
    ctx.fillStyle = grassGrad; ctx.fillRect(0, GY, W, 11);
    ctx.save(); ctx.beginPath(); ctx.rect(0, GY, W, 11); ctx.clip();
    var gx = gs % 22;
    ctx.fillStyle = 'rgba(30,110,40,0.16)';
    for (x = -22 - gx; x < W + 22; x += 22) {
      ctx.beginPath(); ctx.moveTo(x, GY); ctx.lineTo(x + 9, GY); ctx.lineTo(x + 3, GY + 11); ctx.lineTo(x - 6, GY + 11); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, GY, W, 1.4);
    ctx.fillStyle = '#3e8c33'; ctx.fillRect(0, GY + 10, W, 1.6);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, GY + 11.6, W, 2);
  }

  function pipeBodyDraw(x, y, w, h) {
    ctx.fillStyle = pipeBody; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#1d4a2a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + 0.75, y); ctx.lineTo(x + 0.75, y + h);
    ctx.moveTo(x + w - 0.75, y); ctx.lineTo(x + w - 0.75, y + h); ctx.stroke();
  }
  function pipeCapDraw(x, y, w, h) {
    rr(x, y, w, h, 3.2); ctx.fillStyle = pipeCap; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#1d4a2a'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 3, y + 2, w - 6, 1.6);
  }
  function drawPipe(p) {
    var top = p.gapTop, bot = p.gapTop + GAP;
    ctx.save(); ctx.translate(p.x, 0);
    pipeBodyDraw(0, -10, PW, top - CH + 10);
    pipeCapDraw(-3, top - CH, PW + 6, CH);
    pipeBodyDraw(0, bot + CH, PW, GY - bot - CH + 4);
    pipeCapDraw(-3, bot, PW + 6, CH);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(1, top, PW - 2, 3); ctx.fillRect(1, bot - 3, PW - 2, 3);
    ctx.restore();
  }

  function spawn(x) {
    var top = lastTop + (Math.random() * 150 - 75);
    top = Math.max(50, Math.min(GY - GAP - 50, top));
    lastTop = top;
    pipes.push({ x: x, gapTop: top, scored: false });
  }

  function ov(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }
  function hitsPipe() {
    var bx = BX - 8.5, by = bird.y - 6.2, bw = 17, bh = 12.4;
    for (var i = 0; i < pipes.length; i++) {
      var p = pipes[i], top = p.gapTop, bot = top + GAP;
      if (ov(bx, by, bw, bh, p.x, -10, PW, top - CH + 10)) return true;
      if (ov(bx, by, bw, bh, p.x - 3, top - CH, PW + 6, CH)) return true;
      if (ov(bx, by, bw, bh, p.x - 3, bot, PW + 6, CH)) return true;
      if (ov(bx, by, bw, bh, p.x, bot + CH, PW, GY)) return true;
    }
    return false;
  }

    /* ---------- particles ---------- */
  function puff() {
    for (var i = 0; i < 3; i++) {
      parts.push({ x: BX - 9, y: bird.y + 4, vx: -22 - Math.random() * 22, vy: Math.random() * 22 - 6, g: 0, life: 0.38, max: 0.38, r: 2 + Math.random() * 1.6, c: '255,255,255', f: 0 });
    }
  }
  function feathers() {
    var cols = ['91,110,225', '255,243,217', '255,171,69'];
    for (var i = 0; i < 12; i++) {
      var a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 90;
      parts.push({ x: BX, y: bird.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 320, life: 0.9, max: 0.9, r: 2.4 + Math.random() * 1.8, c: cols[i % 3], f: 1, rot: Math.random() * 3 });
    }
  }

  /* ---------- page UI (points + matches left) ---------- */
  function setMsg(s) { var m = $("chMsg"); if (m) m.textContent = s || ""; }
  function ui() {
    var a = acct(); if (!a || !built) return;
    $("chPts").textContent = a.points;
    left = Math.max(0, DAILY_LIMIT - usedToday(a));
    $("chLeft").textContent = left;
    if (state === "menu" || state === "over") setMsg("");
    if (window.refreshPoints) refreshPoints();
  }

  /* ---------- server: match start + points save ---------- */
  async function beginMatch() {
    if (state !== "menu") return;
    if (left <= 0) { ui(); return; }
    state = "wait"; setMsg("Please wait...");
    // pichle match ke points save ho rahe ho to unka wait
    while (result && result.pending) await sleep(100);
    var res = await sb.rpc("chirp_start");
    if (res.error) {
      state = "menu";
      await syncAccount();            // account hata diya gaya ho to yahin logout ho jayega
      ui();
      setMsg(/no matches/i.test(res.error.message) ? "" : "Error: " + res.error.message);
      return;
    }
    var a = acct();
    if (a) a.chirp = { date: todayIST(), count: res.data.used };
    ui();
    if (!isActive()) { state = "menu"; return; }
    setMsg("");
    startGame();
  }

  async function submitScore(sc) {
    result = { pending: true };
    var res = null;
    for (var tries = 0; tries < 2; tries++) {
      res = await sb.rpc("chirp_finish", { p_score: sc });
      if (!res.error) break;
      await sleep(900);
    }
    if (res.error) {
      result = { error: true };
      setMsg("Points save nahi hue: " + res.error.message);
      return;
    }
    var a = acct();
    if (a) { a.points = res.data.points; }
    result = { awarded: res.data.awarded };
    ui();
  }

  /* ---------- game flow ---------- */
  function flap() {
    bird.vy = FLAP;
    flapT = 0.3;
    puff();
    tone(420, 640, 0.09, 'square', 0.05);
  }
  function startGame() {
    state = 'play';
    pipes = []; lastTop = 100; score = 0; parts = []; result = null;
    bird.y = START_Y; bird.vy = 0; bird.rot = 0;
    spawn(W + 40);
    flap();
  }
  function toMenu() {
    state = 'menu';
    pipes = []; score = 0; parts = []; result = null;
    bird.y = START_Y; bird.vy = 0; bird.rot = 0;
    ui();
  }
  function die() {
    if (state !== 'play') return;
    state = 'dead';
    flash = 0.7; shakeT = 0.25;
    feathers();
    tone(220, 50, 0.3, 'sawtooth', 0.09);
    submitScore(score);               // match khatam hote hi points server pe save
  }
  function toOver() {
    state = 'over';
    overT = 0;
    if (score > best) { best = score; save('best', best); }
    ui();
  }
  function changeHat(d) {
    hat = (hat + HATS + d) % HATS;
    save('hat', hat);
    tone(520, 520, 0.05, 'square', 0.04);
  }

  function input(x, y) {
    if (x >= W - 36 && y <= 36) {
      muted = !muted;
      save('mute', muted ? '1' : '0');
      tone(600, 800, 0.06, 'square', 0.04);
      return;
    }
    if (state === 'menu') {
      if (Math.abs(y - START_Y) <= 26) {
        if (x >= W / 2 - 70 && x <= W / 2 - 28) { changeHat(-1); return; }
        if (x >= W / 2 + 28 && x <= W / 2 + 70) { changeHat(1); return; }
      }
      beginMatch();
    } else if (state === 'play') {
      flap();
    } else if (state === 'over' && overT > 0.7) {
      toMenu();
    }
  }

  function toLogical(e) {
    var r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
  }

  /* ---------- update ---------- */
  function update(dt) {
    t += dt;
    flash = Math.max(0, flash - dt * 2.5);
    shakeT = Math.max(0, shakeT - dt);
    flapT = Math.max(0, flapT - dt);
    scoreT = Math.max(0, scoreT - dt * 4);

    if (state === 'menu' || state === 'wait' || state === 'play') {
      gs += SPEED * dt;
      bgOff += dt;
    }
    for (var c = 0; c < clouds.length; c++) {
      clouds[c].x -= 5 * dt;
      if (clouds[c].x < -50 * clouds[c].s) clouds[c].x = W + 10;
    }
    for (var q = parts.length - 1; q >= 0; q--) {
      var pt = parts[q];
      pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += pt.g * dt;
      if (pt.life <= 0) parts.splice(q, 1);
    }

    if (state === 'menu' || state === 'wait') {
      bird.y = START_Y + Math.sin(t * 4) * 3;
      bird.vy = 0; bird.rot = Math.sin(t * 4) * 0.06;
      bird.frame = Math.floor(t * 12) % 3;
      return;
    }

    if (state === 'over') { overT += dt; return; }

    bird.vy += GRAV * dt;
    bird.y += bird.vy * dt;
    var target = Math.max(-0.5, Math.min(1.3, bird.vy * 0.0045));
    bird.rot += (target - bird.rot) * Math.min(1, dt * 12);
    bird.frame = (state === 'play' && flapT > 0) ? Math.floor(t * 14) % 3 : 1;

    if (state === 'play') {
      if (bird.y < 8) { bird.y = 8; if (bird.vy < 0) bird.vy = 0; }
      for (var i = 0; i < pipes.length; i++) {
        var p = pipes[i];
        p.x -= SPEED * dt;
        if (!p.scored && p.x + PW < BX - 8) {
          p.scored = true; score++; scoreT = 1;      // 1 pipe paar = 1 score = 1 point
          tone(880, 1320, 0.1, 'square', 0.05);
        }
      }
      while (pipes.length && pipes[0].x < -PW - 8) pipes.shift();
      var lastP = pipes[pipes.length - 1];
      if (lastP && lastP.x <= W + 4 - SPACING) spawn(W + 4);
      if (hitsPipe()) die();
    }

    if (bird.y + 8 >= GY) {
      bird.y = GY - 8;
      if (state === 'play') die();
      if (state === 'dead') toOver();
    }
  }

  /* ---------- screens ---------- */
  function arrowBtn(cx, cy, dir) {
    circ(cx, cy, 13); paint('rgba(255,255,255,0.92)', INK, 1.5);
    ctx.beginPath();
    ctx.moveTo(cx - dir * 3, cy - 6); ctx.lineTo(cx + dir * 3, cy); ctx.lineTo(cx - dir * 3, cy + 6);
    ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.lineCap = 'butt';
  }

  function drawMenu() {
    var cx = W / 2;
    var bob = Math.sin(t * 2) * 2;
    txt('Chirp', cx, 46 + bob, 32, '#ffffff', 'center', true);
    txt('Hop', cx, 77 + bob, 36, '#ffd23f', 'center', true);

    rr(cx - 64, 106, 128, 90, 18); paint('rgba(255,255,255,0.34)', 'rgba(255,255,255,0.8)', 1.4);
    txt('HAT ' + (hat + 1) + ' / ' + HATS, cx, 120, 12, '#ffffff', 'center', true);
    arrowBtn(cx - 48, START_Y + 6, -1);
    arrowBtn(cx + 48, START_Y + 6, 1);

    ctx.save(); ctx.translate(cx, bird.y + 6); ctx.rotate(bird.rot); ctx.scale(1.5, 1.5);
    drawBird(bird.frame, true);
    ctx.restore();

    var pulse = (left > 0 && state === 'menu') ? 1 + Math.sin(t * 5) * 0.04 : 1;
    var label = state === 'wait' ? 'PLEASE WAIT...' : (left > 0 ? 'TAP TO START' : 'TODAY REFRESH');
    ctx.save(); ctx.translate(cx, 224); ctx.scale(pulse, pulse);
    rr(-62, -14, 124, 28, 14); paint(left > 0 ? '#ffffff' : '#ffd9d9', INK, 1.6);
    txt(label, 0, 1, 12, INK, 'center', false);
    ctx.restore();
    if (left > 0) txt(left + (left === 1 ? ' MATCH LEFT' : ' MATCHES LEFT'), cx, 252, 10.5, '#ffffff', 'center', true);
  }

  function medal(x, y, r, s) {
    var c1 = null, c2 = null;
    if (s >= 30) { c1 = '#ffe27a'; c2 = '#e0a51e'; }
    else if (s >= 20) { c1 = '#eef2f6'; c2 = '#aab3be'; }
    else if (s >= 10) { c1 = '#e9a566'; c2 = '#b7692a'; }
    if (!c1) {
      circ(x, y, r); ctx.setLineDash([4, 4]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(120,80,30,0.35)'; ctx.stroke(); ctx.setLineDash([]);
      txt('10+', x, y + 1, 12, 'rgba(120,80,30,0.45)', 'center', false);
      return;
    }
    var g = ctx.createLinearGradient(x, y - r, x, y + r);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    circ(x, y, r); paint(g, INK, 1.6);
    circ(x, y, r * 0.68); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(43,35,64,0.45)'; ctx.stroke();
    star(x, y, r * 0.42, 'rgba(255,255,255,0.85)');
  }

  function drawPanel() {
    var e = Math.min(1, overT / 0.35), k = 1 - (1 - e) * (1 - e);
    var dy = (1 - k) * 40;
    ctx.globalAlpha = k;
    txt('Game Over', W / 2, 50 + dy, 26, '#ffffff', 'center', true);
    var pw = Math.min(152, W - 24), px = (W - pw) / 2, py = 76 + dy, ph = 130;
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; rr(px + 2, py + 4, pw, ph, 16); ctx.fill();
    rr(px, py, pw, ph, 16); paint(CREAM, INK, 2.4);
    rr(px + 5, py + 5, pw - 10, ph - 10, 12); ctx.lineWidth = 1.2; ctx.strokeStyle = '#e8c88c'; ctx.stroke();
    var rx = px + pw - 16;
    medal(px + 38, py + 56, 22, score);
    txt('SCORE', rx, py + 24, 11, '#b9772c', 'right', false);
    txt(String(score), rx, py + 44, 28, INK, 'right', false);
    txt('BEST', rx, py + 78, 11, '#b9772c', 'right', false);
    txt(String(best), rx, py + 98, 28, INK, 'right', false);
    if (score > 0 && score >= best) {
      rr(px + 18, py + 90, 38, 18, 9); paint(RED, INK, 1.3);
      txt('NEW', px + 37, py + 99.5, 10.5, '#ffffff', 'center', false);
    }
    // is match ke points
    var line = !result || result.pending ? 'SAVING...' : (result.error ? 'SAVE FAILED' : '+' + result.awarded + (result.awarded === 1 ? ' POINT' : ' POINTS'));
    txt(line, W / 2, py + ph + 20, 14, '#ffd23f', 'center', true);
    ctx.globalAlpha = 1;
    if (overT > 0.7) {
      var pulse = 1 + Math.sin(t * 5) * 0.04;
      ctx.save(); ctx.translate(W / 2, py + ph + 52); ctx.scale(pulse, pulse);
      rr(-56, -14, 112, 28, 14); paint('#ffffff', INK, 1.6);
      txt(left > 0 ? 'TAP TO RETRY' : 'TODAY REFRESH', 0, 1, 12, INK, 'center', false);
      ctx.restore();
    }
  }

  function drawMute() {
    var x = W - 20, y = 20;
    circ(x, y, 12.5); paint('rgba(22,32,58,0.5)', 'rgba(255,255,255,0.55)', 1.2);
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 2.6); ctx.lineTo(x - 3.4, y - 2.6); ctx.lineTo(x + 0.4, y - 6); ctx.lineTo(x + 0.4, y + 6);
    ctx.lineTo(x - 3.4, y + 2.6); ctx.lineTo(x - 6, y + 2.6); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.lineCap = 'round';
    if (muted) {
      ctx.strokeStyle = '#ff6b70'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x + 8, y + 3); ctx.moveTo(x + 8, y - 3); ctx.lineTo(x + 3, y + 3); ctx.stroke();
    } else {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x + 0.8, y, 4, -0.9, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 0.8, y, 7.2, -0.9, 0.9); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  function drawParts() {
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], a = Math.max(0, p.life / p.max);
      ctx.fillStyle = 'rgba(' + p.c + ',' + (a * 0.9).toFixed(3) + ')';
      if (p.f) { ell(p.x, p.y, p.r * 1.5, p.r * 0.7, p.rot + t * 6); ctx.fill(); }
      else { circ(p.x, p.y, p.r * (0.6 + 0.6 * (1 - a))); ctx.fill(); }
    }
  }

  /* ---------- render ---------- */
  function render() {
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;
    ctx.save();
    if (shakeT > 0) ctx.translate(Math.random() * 4 - 2, Math.random() * 4 - 2);

    drawBackground();
    for (var i = 0; i < pipes.length; i++) drawPipe(pipes[i]);
    drawGround();
    drawParts();

    if (state !== 'menu' && state !== 'wait') {
      ctx.save();
      ctx.translate(BX, bird.y);
      ctx.rotate(bird.rot);
      drawBird(bird.frame, true);
      ctx.restore();
    }

    if (state === 'menu' || state === 'wait') drawMenu();
    if (state === 'play' || state === 'dead') {
      var sc = 1 + 0.3 * Math.max(0, scoreT) * Math.max(0, scoreT);
      ctx.save(); ctx.translate(W / 2, 40); ctx.scale(sc, sc);
      txt(String(score), 0, 0, 38, '#ffffff', 'center', true);
      ctx.restore();
    }
    if (state === 'over') drawPanel();

    txt('BEST ' + best, 10, 20, 12, '#ffffff', 'left', true);
    drawMute();

    ctx.restore();
    if (flash > 0) {
      ctx.globalAlpha = flash;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- sizing and loop ---------- */
  function fit() {
    var aw = stage.clientWidth, ah = stage.clientHeight;
    fitW = aw; fitH = ah;
    if (!(aw > 0 && ah > 0)) { aw = 360; ah = 640; }
    var asp = Math.max(0.5, Math.min(0.8, aw / ah));
    W = Math.round(H * asp);
    var cw = Math.min(aw, ah * W / H), ch = cw * H / W;
    var dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
  }

  var last = 0, acc = 0;
  function frame(now) {
    // screen band ho gayi (back / logout) to loop rok do
    if (!isActive()) { running = false; return; }
    if (stage.clientWidth !== fitW || stage.clientHeight !== fitH) fit();
    var dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    acc += dt;
    while (acc >= STEP) { update(STEP); acc -= STEP; }
    render();
    requestAnimationFrame(frame);
  }
  function startLoop() {
    if (running) return;
    running = true; last = performance.now(); acc = 0;
    requestAnimationFrame(frame);
  }

  /* ---------- build + public API ---------- */
  function build() {
    if (built) return;
    var css = document.createElement("style"); css.textContent = CSS; document.head.appendChild(css);
    var font = document.createElement("link");
    font.rel = "stylesheet"; font.href = "https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&display=swap";
    document.head.appendChild(font);

    $("chirpGame").innerHTML = HTML;
    cv = $("chCanvas"); ctx = cv.getContext("2d"); stage = $("chStage");
    makeGradients();

    cv.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      ensureAudio();
      var p = toLogical(e);
      input(p[0], p[1]);
    }, { passive: false });

    window.addEventListener("keydown", function (e) {
      if (!isActive()) return;
      var k = e.code;
      if (k === "Space" || k === "ArrowUp" || k === "KeyW" || k === "Enter") {
        e.preventDefault();
        if (e.repeat) return;
        ensureAudio();
        input(W / 2, 300);
      } else if (state === "menu" && (k === "ArrowLeft" || k === "ArrowRight")) {
        e.preventDefault();
        ensureAudio();
        changeHat(k === "ArrowLeft" ? -1 : 1);
      } else if (k === "KeyM") {
        muted = !muted; save("mute", muted ? "1" : "0");
      }
    });

    window.addEventListener("resize", function () { if (isActive()) fit(); });

    $("chBack").addEventListener("click", function () {
      if (state === "wait") return;
      if (state === "play") {           // beech mai chhodne par abhi tak ka score save ho jaye
        state = "over"; overT = 0;
        submitScore(score);
      }
      show("games");
    });

    if (document.fonts && document.fonts.load) {
      try { document.fonts.load("700 20px Fredoka"); document.fonts.load("600 20px Fredoka"); } catch (e) {}
    }
    built = true;
  }

  window.ChirpGame = {
    open: function () {
      build();
      best = parseInt(load("best"), 10) || 0;
      hat = Math.abs(parseInt(load("hat"), 10) || 0) % HATS;
      muted = load("mute") === "1";
      result = null;
      toMenu();
      fit();
      ui();
      startLoop();
    }
  };
})();
