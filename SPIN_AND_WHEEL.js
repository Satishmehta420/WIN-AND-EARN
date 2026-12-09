/* SPIN AND WHEEL game — alag JS file.
   index.html ke saath use hota hai: SpinGame.open() / SpinGame.spin()
   Points index ke account (currentAccount.points) mai jaate hain. */
(function () {
  var DAILY_LIMIT = 5;
  var SEG = [
    { p: 10, c: "#f26a1b" }, { p: 20, c: "#f5cf12" }, { p: 30, c: "#10bf2a" },
    { p: 40, c: "#1f4fd8" }, { p: 50, c: "#6a12cf" }, { p: 0, c: "#b21fb8" },
    { p: 1, c: "#e0231f" }
  ];
  var N = SEG.length, A = 2 * Math.PI / N, S = 800, R = S / 2;
  var rot = 0, busy = false, built = false;
  var cv, ctx, modal;

  var CSS = "\
#spinGame .sw{max-width:640px;margin:0 auto;color:#fff;font-family:'Segoe UI',system-ui,Arial,sans-serif;border-radius:20px;padding:14px;background:radial-gradient(circle at 50% 30%,#0b2a6b 0%,#050f2e 55%,#020718 100%)}\
#spinGame .sw *{box-sizing:border-box}\
#spinGame .sw-title{margin:6px 0 14px;text-align:center;font-size:clamp(24px,7vw,34px);letter-spacing:3px;font-weight:900;background:linear-gradient(90deg,#4fd1ff,#fff,#ffd54a);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 10px rgba(79,209,255,.6))}\
#spinGame .sw-side{display:flex;justify-content:space-between;gap:10px;margin-bottom:20px}\
#spinGame .sw-card{min-width:110px;background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.04));border:1px solid rgba(120,200,255,.5);border-radius:16px;padding:12px 6px;text-align:center;box-shadow:0 0 18px rgba(0,150,255,.35)}\
#spinGame .sw-card small{display:block;font-size:11px;letter-spacing:1.5px;color:#9fd8ff;font-weight:700}\
#spinGame .sw-card b{display:block;font-size:28px;margin-top:4px;color:#ffd54a;text-shadow:0 0 12px rgba(255,200,0,.7)}\
#spinGame .sw-card b.s{color:#7dffb0;text-shadow:0 0 12px rgba(0,255,140,.6)}\
#spinGame .sw-wrap{width:100%;max-width:520px;margin:0 auto;position:relative}\
#spinGame .sw-ring{position:relative;border-radius:50%;padding:3.5%;background:conic-gradient(#00d4ff,#2a5bff,#00d4ff,#7a3cff,#00d4ff);box-shadow:0 0 30px #1aa3ff,0 0 70px rgba(26,163,255,.5),inset 0 0 20px #000}\
#spinGame .sw-canvas{display:block;width:100%;height:auto;border-radius:50%;background:#000}\
#spinGame .sw-pointer{position:absolute;top:-4%;left:50%;width:15%;transform:translateX(-50%);z-index:3;filter:drop-shadow(0 4px 6px rgba(0,0,0,.6))}\
#spinGame .sw-hub{position:absolute;left:50%;top:50%;width:24%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;border:0;z-index:2;cursor:pointer;color:#12203f;font-weight:900;font-size:clamp(13px,3.6vw,20px);letter-spacing:1px;background:radial-gradient(circle at 35% 30%,#fff,#cfd6e0 45%,#8c97a8);box-shadow:0 0 0 5px rgba(255,255,255,.35),0 6px 14px rgba(0,0,0,.6)}\
#spinGame .sw-hub:disabled{filter:grayscale(.8) brightness(.7);cursor:not-allowed}\
#spinGame .sw-hub:active:not(:disabled){transform:translate(-50%,-50%) scale(.95)}\
#spinGame .sw-msg{text-align:center;margin:16px auto 4px;max-width:420px;min-height:22px;color:#cfe8ff;font-size:14px}\
.sw-modal{position:fixed;inset:0;background:rgba(0,0,10,.75);display:none;align-items:center;justify-content:center;z-index:999;padding:20px;font-family:'Segoe UI',system-ui,Arial,sans-serif}\
.sw-modal.on{display:flex}\
.sw-box{background:linear-gradient(160deg,#10307a,#08153d);border:2px solid #4fd1ff;border-radius:22px;padding:28px 34px;text-align:center;color:#fff;box-shadow:0 0 40px #1aa3ff;animation:swpop .35s}\
.sw-box h2{margin:0 0 6px;font-size:18px;color:#9fd8ff;letter-spacing:2px}\
.sw-big{font-size:64px;font-weight:900;color:#ffd54a;text-shadow:0 0 20px rgba(255,200,0,.8)}\
.sw-box button{margin-top:16px;padding:10px 32px;border:0;border-radius:30px;font-weight:800;font-size:16px;background:linear-gradient(90deg,#00d4ff,#2a5bff);color:#fff;cursor:pointer}\
@keyframes swpop{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}";

  var HTML = '\
<button class="back" type="button" id="swBack">← &nbsp; BACK</button>\
<div class="sw">\
  <div class="sw-title">SPIN AND WHEEL</div>\
  <div class="sw-side">\
    <div class="sw-card"><small>POINTS</small><b id="swPts">0</b></div>\
    <div class="sw-card"><small>SPINS LEFT</small><b class="s" id="swLeft">5</b></div>\
  </div>\
  <div class="sw-wrap">\
    <svg class="sw-pointer" viewBox="0 0 60 80"><defs><linearGradient id="swg" x1="0" x2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#b9c2d0"/></linearGradient></defs><path d="M30 78C30 78 4 44 4 28a26 26 0 0 1 52 0C56 44 30 78 30 78z" fill="url(#swg)"/><circle cx="30" cy="27" r="11" fill="#0a1228"/></svg>\
    <div class="sw-ring"><canvas class="sw-canvas" id="swCanvas" width="800" height="800"></canvas></div>\
    <button class="sw-hub" id="swSpin" type="button">SPIN</button>\
  </div>\
  <div class="sw-msg" id="swMsg"></div>\
</div>';

  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function $(id) { return document.getElementById(id); }

  // Spin ka result server (Supabase) decide karta hai, taaki koi cheating na kare.
  function todayIST() { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); }
  function usedToday(acc) { return acc.spins && acc.spins.date === todayIST() ? acc.spins.count : 0; }
  function state() { return window.getCurrentAccount && getCurrentAccount(); }

  // ---- Sound (WebAudio, koi file nahi chahiye) ----
  var actx = null, muted = false;
  try { muted = window.localStorage.getItem("wae_spin_mute") === "1"; } catch (e) {}
  function ac() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
    if (actx && actx.state === "suspended") { try { actx.resume(); } catch (e) {} }
    return actx;
  }
  function tone(f, d, type, vol, when) {
    if (muted) return;
    var c = ac(); if (!c) return;
    var t = c.currentTime + (when || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.02);
  }
  function tick() { tone(1000 + Math.random() * 80, 0.05, "square", 0.09); }
  function startSound() { tone(260, 0.12, "sawtooth", 0.1); tone(390, 0.12, "sawtooth", 0.1, 0.08); }
  function winSound() { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.3, "triangle", 0.22, i * 0.12); }); }
  function loseSound() { tone(330, 0.25, "sine", 0.2); tone(247, 0.45, "sine", 0.2, 0.22); }

  function build() {
    if (built) return;
    var css = document.createElement("style"); css.textContent = CSS; document.head.appendChild(css);
    $("spinGame").innerHTML = HTML;
    modal = document.createElement("div");
    modal.className = "sw-modal";
    modal.innerHTML = '<div class="sw-box"><h2 id="swMt">YOU WON</h2><div class="sw-big" id="swMv">0</div><div style="color:#9fd8ff;letter-spacing:2px">POINTS</div><button type="button" id="swOk">OK</button></div>';
    document.body.appendChild(modal);
    var mb = document.createElement("button");
    mb.type = "button"; mb.id = "swMute"; mb.textContent = muted ? "🔇" : "🔊";
    mb.style.cssText = "position:absolute;right:12px;top:12px;width:40px;height:40px;border-radius:50%;border:1px solid rgba(120,200,255,.5);background:rgba(255,255,255,.1);font-size:18px;cursor:pointer;z-index:5";
    var swEl = $("spinGame").querySelector(".sw"); swEl.style.position = "relative"; swEl.appendChild(mb);
    mb.addEventListener("click", function () {
      muted = !muted;
      try { window.localStorage.setItem("wae_spin_mute", muted ? "1" : "0"); } catch (e) {}
      mb.textContent = muted ? "🔇" : "🔊";
      if (!muted) { ac(); tone(880, 0.1, "triangle", 0.2); }
    });
    cv = $("swCanvas"); ctx = cv.getContext("2d");
    $("swSpin").addEventListener("click", spin);
    $("swOk").addEventListener("click", function () { modal.classList.remove("on"); });
    $("swBack").addEventListener("click", function () { if (!busy) show("games"); });
    built = true;
  }

  function draw() {
    ctx.clearRect(0, 0, S, S); ctx.save(); ctx.translate(R, R); ctx.rotate(rot);
    for (var i = 0; i < N; i++) {
      var a0 = -Math.PI / 2 + i * A, a1 = a0 + A;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R - 4, a0, a1); ctx.closePath();
      ctx.fillStyle = SEG[i].c; ctx.fill();
      var sh = ctx.createRadialGradient(0, 0, R * .2, 0, 0, R);
      sh.addColorStop(0, "rgba(0,0,0,.28)"); sh.addColorStop(.7, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(255,255,255,.25)");
      ctx.fillStyle = sh; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 3; ctx.stroke();
      ctx.save(); ctx.rotate(a0 + A / 2); ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff";
      ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 6;
      ctx.font = "900 54px 'Segoe UI',Arial,sans-serif"; ctx.fillText(SEG[i].p, R - 120, -14);
      ctx.font = "800 26px 'Segoe UI',Arial,sans-serif"; ctx.fillText("POINT", R - 50, 30);
      ctx.restore();
    }
    ctx.restore();
  }

  function ui() {
    var acc = state(); if (!acc) return;
    $("swPts").textContent = acc.points;
    var left = Math.max(0, DAILY_LIMIT - usedToday(acc));
    $("swLeft").textContent = left;
    $("swSpin").disabled = busy || left <= 0;
    var m = $("swMsg");
    if (left <= 0) m.textContent = "TODAY REFRESH 👋";
    else if (!busy) m.textContent = "SPIN AND POINT EARN 🎉";
    if (window.refreshPoints) refreshPoints();
  }

  async function spin() {
    if (busy) return;
    ac(); // browser ko sound allow karne ke liye click ke time hi audio start
    if (!(await syncAccount())) return;
    var acc = state();
    if (!acc || usedToday(acc) >= DAILY_LIMIT) { ui(); return; }
    busy = true;
    $("swSpin").disabled = true;
    $("swMsg").textContent = "Spinning...";
    var res = await sb.rpc("spin_wheel");
    if (res.error) {
      busy = false;
      await syncAccount(); ui();
      $("swMsg").textContent = /no spins/i.test(res.error.message) ? "TODAY REFRESH 👋" : "Error: " + res.error.message;
      return;
    }
    var prize = res.data.prize, idx = 0, i;
    for (i = 0; i < N; i++) { if (SEG[i].p === prize) { idx = i; break; } }
    var jitter = (Math.random() - .5) * A * .7;
    var target = -(idx * A + A / 2 + jitter);
    var cur = ((rot % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    var tgt = ((target % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    var delta = (tgt - cur + 2 * Math.PI) % (2 * Math.PI) + 2 * Math.PI * 6;
    var start = rot, dur = 4800, t0 = null, lastSeg = -1;
    startSound();
    function step(ts) {
      if (!t0) t0 = ts;
      var t = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - t, 4);
      rot = start + delta * e; draw();
      var seg = Math.floor((((-rot) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / A);
      if (seg !== lastSeg) { if (lastSeg !== -1) tick(); lastSeg = seg; }
      if (t < 1) requestAnimationFrame(step); else done(acc, res.data);
    }
    requestAnimationFrame(step);
  }

  function done(acc, r) {
    acc.points = r.points;
    acc.spins = { date: todayIST(), count: r.used, won: 0 };
    busy = false;
    $("swMv").textContent = r.prize;
    $("swMt").textContent = r.prize > 0 ? "YOU WON" : "BETTER LUCK NEXT TIME";
    modal.classList.add("on");
    if (r.prize > 0) winSound(); else loseSound();
    ui();
  }

  window.SpinGame = {
    open: function () { build(); draw(); ui(); },
    spin: spin
  };
})();
