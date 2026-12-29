/* Aegis Health Physics: completion records and certificates.
   Called by each course after a passing test:
   AegisComplete({mount, course, courseId, version, score, total, detail, note, dot, materials, functions, onDone}) */
(function () {
  var C = window.AEGIS_CONFIG || {};
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var configured = function () { return C.accessKey && C.accessKey.indexOf("PASTE") === -1 && C.endpoint; };
  var trainerLine = function () { return [C.trainer, C.phone, C.email].filter(Boolean).join(" · "); };

  var css = document.createElement("style");
  css.textContent =
    ".ac-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(14em,1fr));gap:12px;margin-top:6px}" +
    ".ac-form label{display:block;font-weight:700;font-size:15px;margin:0 0 4px}" +
    ".ac-form input,.ac-form select{font:16px inherit;font-family:inherit;width:100%;padding:10px 12px;border:2px solid var(--line,#ccc);border-radius:8px;background:var(--bg,#fff);color:var(--ink,#111);min-height:44px}" +
    ".ac-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;align-items:center}" +
    ".ac-btn{font:700 15px inherit;font-family:inherit;min-height:44px;padding:10px 16px;border-radius:8px;border:2px solid var(--mag,#8a1f7a);background:var(--mag,#8a1f7a);color:var(--bg,#fff);cursor:pointer}" +
    ".ac-btn.alt{background:transparent;color:var(--mag,#8a1f7a)}" +
    ".ac-msg{font-size:14px;margin-top:10px}.ac-msg.bad{color:var(--bad,#b3261e)}" +
    ".ac-note{font-size:14px;color:var(--soft,#555);margin-top:10px;max-width:68ch}" +
    ".ac-wrap{overflow-x:auto;margin-top:16px}" +
    ".ac-sheet{position:relative;width:1000px;height:720px;box-sizing:border-box;background:#fff;color:#15111a;font-family:Archivo,Arial,sans-serif;overflow:hidden;border:1px solid #d8d2dc;margin:0 auto}" +
    
    ".ac-sheet .c2{position:absolute;left:0;top:0;width:420px;height:150px;background:#ffd400;clip-path:polygon(0 0,100% 0,0 26%)}" +
    ".ac-sheet .c3{position:absolute;right:0;bottom:0;width:300px;height:110px;background:#15111a;clip-path:polygon(100% 0,100% 100%,0 100%)}" +
    ".ac-sheet .c4{position:absolute;right:0;bottom:0;width:420px;height:70px;background:#8a1f7a;clip-path:polygon(100% 62%,100% 100%,0 100%)}" +
    ".ac-in{position:relative;padding:36px 70px 30px}.ac-bg{position:absolute;inset:0;width:100%;height:100%}" +
    ".ac-brand{position:absolute;right:56px;top:34px;display:flex;align-items:center;gap:10px;text-align:left}" +
    ".ac-brand svg{width:52px;height:52px}.ac-brand b{display:block;font-size:20px;font-weight:900;letter-spacing:.02em;line-height:1}.ac-brand span{font-size:11px;letter-spacing:.18em;color:#5a5361;font-weight:700}" +
    ".ac-title{font-family:Georgia,'Times New Roman',serif;font-size:46px;font-weight:400;text-align:center;margin:46px 0 4px;letter-spacing:.01em}" +
    ".ac-sheet p,.ac-sheet div{max-width:none}.ac-sub{text-align:center;font-family:Georgia,serif;font-size:21px;margin:0}" +
    ".ac-name{text-align:center;font-family:Georgia,serif;font-style:italic;font-weight:700;font-size:42px;color:#8a1f7a;margin:4px 0 0}" +
    ".ac-course{text-align:center;font-size:21px;font-weight:700;margin:8px auto 0;max-width:820px;line-height:1.25}" +
    ".ac-track{text-align:center;font-size:16px;color:#8a1f7a;font-weight:700;margin-top:4px}" +
    ".ac-date{text-align:center;font-family:Georgia,serif;font-size:17px;margin:8px 0 14px}" +
    ".ac-ce{text-align:center;font-size:13px;font-weight:700;color:#15111a;margin:-8px 0 10px}" +
    ".ac-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:34px;align-items:end;padding-right:30px}" +
    ".ac-mods h4{font-family:Georgia,serif;color:#8a1f7a;font-size:16px;margin:0 0 6px}.ac-mods ul{margin:0;padding-left:18px;font-size:12px;line-height:1.38}" +
    ".ac-stmt{font-size:12px;font-style:italic;line-height:1.4;margin:0 0 18px;color:#2c2531}" +
    ".ac-signame{font-family:'Brush Script MT','Segoe Script','Lucida Handwriting',cursive;font-size:30px;line-height:1;margin-bottom:2px}" +
    ".ac-sigimg{display:block;height:58px;width:auto;margin:0 0 -4px -6px}" +
    ".ac-sigline{border-top:1.5px solid #8a1f7a;padding-top:5px;font-family:Georgia,serif;font-size:13.5px;line-height:1.35}" +
    ".ac-meta{display:flex;gap:6px 28px;font-size:11px;color:#5a5361;margin-top:14px;max-width:640px;flex-wrap:wrap}.ac-meta span{white-space:nowrap}" +
    ".ac-emp{width:1000px;box-sizing:border-box;background:#fff;color:#15111a;font-family:Archivo,Arial,sans-serif;border:1px solid #d8d2dc;margin:14px auto 0;padding:30px 44px}" +
    ".ac-emp h4{margin:0 0 4px;font-size:20px}.ac-emp table{border-collapse:collapse;width:100%;font-size:13px;margin:10px 0}.ac-emp td{border-bottom:1px solid #e3dde6;padding:6px 8px;vertical-align:top}.ac-emp td:first-child{color:#5a5361;width:200px}" +
    ".ac-sig3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin-top:34px;font-size:12px;color:#5a5361}.ac-sig3 div{border-top:1px solid #15111a;padding-top:4px}" +
    ".ac-busy{opacity:.6;pointer-events:none}";
  document.head.appendChild(css);

  var SIG = "data:image/png;base64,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";

  var TREFOIL = (function () { var d = "", r = function (x) { return x * Math.PI / 180; };
    [90, 210, 330].forEach(function (a) { var a1 = r(a - 30), a2 = r(a + 30), i = 1.5, o = 5;
      d += "M" + i * Math.cos(a1) + " " + i * Math.sin(a1) + "L" + o * Math.cos(a1) + " " + o * Math.sin(a1) + "A5 5 0 0 1 " + o * Math.cos(a2) + " " + o * Math.sin(a2) + "L" + i * Math.cos(a2) + " " + i * Math.sin(a2) + "A1.5 1.5 0 0 0 " + i * Math.cos(a1) + " " + i * Math.sin(a1) + "Z"; });
    return '<svg viewBox="-5.6 -5.6 11.2 11.2" aria-hidden="true"><circle r="5.5" fill="#ffd400"/><circle r="1" fill="#8a1f7a"/><path d="' + d + '" fill="#8a1f7a"/></svg>'; })();

  function newId(courseId) {
    var d = new Date(), p = function (n) { return String(n).padStart(2, "0"); };
    var r = Math.random().toString(36).slice(2, 8).toUpperCase();
    return "AHP-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + r;
  }

  function certHtml(o, f, id, when) {
    var mods = (o.modules || []).map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("");
    var stmt = o.statement || ("Online training was successfully completed and tested" + (o.dot ? " in accordance with 49 CFR Part 172, Subpart H." : ", with a passing score on the final assessment."));
    var h = '<div id="acCert"><div class="ac-sheet"><svg class="ac-bg" viewBox="0 0 1000 720" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,0 330,0 0,190" fill="#15111a"/><polygon points="0,0 420,0 0,39" fill="#ffd400"/><polygon points="1000,610 1000,720 700,720" fill="#15111a"/><polygon points="1000,677 1000,720 580,720" fill="#8a1f7a"/></svg><div class="ac-in">' +
      '<div class="ac-brand">' + TREFOIL + '<div><b>AEGIS</b><span>HEALTH PHYSICS</span></div></div>' +
      '<div class="ac-title">Certificate of Completion</div>' +
      '<p class="ac-sub">This certifies that</p>' +
      '<div class="ac-name">' + esc(f.name) + '</div>' +
      '<p class="ac-sub">has completed</p>' +
      '<div class="ac-course">' + esc(o.course) + '</div>' +
      (o.detail ? '<div class="ac-track">' + esc(o.detail) + '</div>' : '') +
      '<div class="ac-date">' + esc(when) + ' &nbsp;·&nbsp; Final exam ' + esc(o.score) + ' of ' + esc(o.total) + ', passed</div>' +
      (o.ce && o.ce.ref ? '<div class="ac-ce">' + esc(o.ce.category || "Category A") + ' · ' + esc(o.ce.credits) + ' credits · Activity approved by ' + esc(o.ce.approver || "ASRT") + '. · Reference ' + esc(o.ce.ref) + ' · Expires ' + esc(o.ce.expires || "") + (f.asrt ? ' · ASRT ID ' + esc(f.asrt) : '') + '</div>' : '') +
      '<div class="ac-grid"><div class="ac-mods">' + (mods ? '<h4>Modules covered in this course</h4><ul>' + mods + '</ul>' : '') + '</div>' +
      '<div><p class="ac-stmt">' + esc(stmt) + '</p>' +
      '<img class="ac-sigimg" alt="Signature of Lael W. Gore" src="' + SIG + '">' +
      '<div class="ac-sigline">Authorized signature of the provider<br>' + esc(C.signerTitle || "Lael W. Gore, MBA, MS, CNMT, PET, RT(R)(MR)") + '<br>Aegis Health Physics</div></div></div>' +
      '<div class="ac-meta"><span>Certificate ID ' + esc(id) + '</span><span>Course ' + esc(o.courseId) + (o.version ? ', version ' + esc(o.version) : '') + '</span><span>Records: Aegis Health Physics, Knoxville, Tennessee · ' + esc(C.email || "") + '</span></div>' +
      '</div></div>';
    if (o.dot) {
      var rows = [["Employee", f.name], ["Employer", f.employer || ""], ["Hazmat function", f.role || ""], ["Most recent training completed", when],
        ["Training materials", o.materials || o.course], ["Trainer", trainerLine()], ["Tested", "Final exam " + o.score + " of " + o.total + ", passed"], ["Certificate ID", id]];
      h += '<div class="ac-emp"><h4>Hazmat employee training record, 49 CFR 172.704(d)</h4>' +
        '<table>' + rows.map(function (r) { return "<tr><td>" + esc(r[0]) + "</td><td>" + esc(r[1]) + "</td></tr>"; }).join("") + "</table>" +
        '<p style="font-size:13px;margin:14px 0 0">Employer certification: I certify that the hazmat employee named above has been trained and tested as required by 49 CFR 172.704.</p>' +
        '<div class="ac-sig3"><div>Name and title</div><div>Signature</div><div>Date</div></div>' +
        '<p style="font-size:12px;color:#5a5361;margin:16px 0 0">Keep this record for the preceding three years of training, and for 90 days after the employee leaves hazmat duties. Training must be repeated at least every three years; air functions under the ICAO Technical Instructions and IATA DGR within 24 months.</p></div>';
    }
    return h + "</div>";
  }

  window.AegisComplete = function (o) {
    var el = document.getElementById(o.mount);
    if (!el) return;
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem("aegisCert-" + o.courseId) || "null"); } catch (e) {}
    if (saved && saved.score === o.score) { show(saved.f, saved.id, saved.when, saved.sent); return; }

    var fn = o.functions ? '<div><label for="acRole">Hazmat function</label><select id="acRole">' + o.functions.map(function (x) { return "<option>" + esc(x) + "</option>"; }).join("") + "</select></div>" : "";
    el.innerHTML =
      '<div class="ac-form">' +
      '<div><label for="acName">Full name, as it should appear</label><input id="acName" type="text" autocomplete="name" required></div>' +
      '<div><label for="acEmail">Email</label><input id="acEmail" type="email" autocomplete="email" required></div>' +
      '<div><label for="acEmp">Employer' + (o.dot ? "" : " (optional)") + '</label><input id="acEmp" type="text" autocomplete="organization"' + (o.dot ? " required" : "") + "></div>" + fn +
      (o.ce && o.ce.ref ? '<div><label for="acAsrt">ASRT member ID (optional, for CE records)</label><input id="acAsrt" type="text" maxlength="20"></div>' : '') +
      "</div>" +
      '<p class="ac-note">Your name, email, employer and score are sent to Aegis Health Physics to keep your completion record. We do not sell this information or share it, except to confirm your training when you or your employer asks, and we use your email only about your course. To see or delete your record, email info@aegishealthphysics.com.' + (o.note ? " " + esc(o.note) : "") + "</p>" +
      '<div class="ac-row"><button class="ac-btn" id="acGo" type="button">Record completion and get certificate</button></div>' +
      '<div class="ac-msg" id="acMsg" aria-live="polite"></div>';

    document.getElementById("acGo").onclick = function () {
      var f = {
        name: document.getElementById("acName").value.trim(),
        email: document.getElementById("acEmail").value.trim(),
        employer: document.getElementById("acEmp").value.trim(),
        role: o.functions ? document.getElementById("acRole").value : "",
        asrt: (o.ce && o.ce.ref && document.getElementById("acAsrt")) ? document.getElementById("acAsrt").value.trim() : ""
      };
      var msg = document.getElementById("acMsg");
      if (!f.name || !/^\S+@\S+\.\S+$/.test(f.email) || (o.dot && !f.employer)) {
        msg.className = "ac-msg bad"; msg.textContent = "Please enter your full name, a valid email" + (o.dot ? " and your employer." : "."); return;
      }
      var id = newId(o.courseId), when = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
      var btn = this; btn.disabled = true; msg.className = "ac-msg"; msg.textContent = "Recording your completion…";
      var held = "";
      var done = function (sent) {
        if (held) { btn.disabled = false; msg.className = "ac-msg bad"; msg.textContent = held; return; }
        try { localStorage.setItem("aegisCert-" + o.courseId, JSON.stringify({ f: f, id: id, when: when, sent: sent, score: o.score })); } catch (e) {}
        show(f, id, when, sent);
      };
      var toAegis = (window.AEGIS_SB ? window.AEGIS_SB.auth.getSession() : Promise.resolve({ data: {} })).then(function (r) {
        var tok = r && r.data && r.data.session && r.data.session.access_token;
        if (!tok) return false;
        return fetch("/api/complete", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok },
          body: JSON.stringify({ course_id: o.courseId, version: o.version || "", certificate_id: id, full_name: f.name, email: f.email, employer: f.employer, hazmat_function: f.role, track: o.detail || "", score: o.score, total: o.total, materials: o.materials || "" })
        }).then(function (x) {
          if (x.status === 422) return x.json().then(function (j) { held = j.error || "This certificate can't be issued yet."; return false; });
          return x.ok;
        });
      }).catch(function () { return false; });
      if (!configured()) { toAegis.then(done); return; }
      var toForm = fetch(C.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: C.accessKey,
          subject: "Course completion: " + o.course + " - " + f.name,
          from_name: "Aegis training site",
          name: f.name, email: f.email, employer: f.employer || "-", hazmat_function: f.role || "-",
          course: o.course, course_id: o.courseId, version: o.version || "", module: o.detail || "-",
          score: o.score + " of " + o.total, certificate_id: id, completed: when
        })
      }).then(function (r) { return r.json(); }).then(function (j) { return !!(j && j.success); }).catch(function () { return false; });
      Promise.all([toAegis, toForm]).then(function (r) { done(r[0] || r[1]); });
    };

    function show(f, id, when, sent) {
      el.innerHTML = '<div class="ac-wrap">' + certHtml(o, f, id, when) + '</div>' +
        '<div class="ac-row"><button class="ac-btn" id="acDl" type="button">Download PDF</button><button class="ac-btn alt" id="acPrint" type="button">Print</button></div>' +
        '<p class="ac-msg' + (sent ? "" : " bad") + '">' + (sent ? "Your completion has been recorded with Aegis Health Physics." : "Your certificate is ready, but the completion could not be sent to Aegis. Email " + esc(C.email || "Aegis") + " with your certificate ID so it can be recorded.") + "</p>";
      var fname = (o.dot ? "DOT training record " : "Certificate ") + f.name.replace(/[^\w ]/g, "").trim();
      var docHtml = function () {
        return "<!doctype html><html><head><meta charset='utf-8'><title>" + esc(fname) + "</title><style>" + css.textContent +
          "@page{size:11in 8.5in;margin:0.25in}html,body{margin:0;background:#fff}#acCert{width:1000px;margin:0 auto}.ac-sheet{margin:0 auto;border:1px solid #d8d2dc}.ac-sheet,.ac-emp{break-inside:avoid}.ac-emp{break-before:page;page-break-before:always;margin-top:0}" +
          "*{-webkit-print-color-adjust:exact;print-color-adjust:exact}@media screen{body{background:#eee;padding:20px}.ac-emp{margin-top:20px}}</style></head><body>" + certHtml(o, f, id, when) + "</body></html>";
      };
      document.getElementById("acPrint").onclick = function () {
        var fr = document.createElement("iframe");
        fr.setAttribute("aria-hidden", "true");
        fr.style.cssText = "position:fixed;right:0;bottom:0;width:1100px;height:900px;border:0;opacity:0;pointer-events:none";
        document.body.appendChild(fr);
        var d = fr.contentWindow.document; d.open(); d.write(docHtml()); d.close();
        var go = function () { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { window.open(URL.createObjectURL(new Blob([docHtml()], { type: "text/html" }))); } setTimeout(function () { fr.remove(); }, 60000); };
        var imgs = d.images, left = imgs.length; if (!left) setTimeout(go, 150);
        for (var i = 0; i < imgs.length; i++) { if (imgs[i].complete) { if (--left === 0) setTimeout(go, 150); } else imgs[i].onload = imgs[i].onerror = function () { if (--left === 0) setTimeout(go, 150); }; }
      };
      var loadScript = function (src) { return new Promise(function (res, rej) { var sc = document.createElement("script"); sc.src = src; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); }); };
      document.getElementById("acDl").onclick = function () {
        var btn = this, label = btn.textContent; btn.textContent = "Preparing PDF…"; btn.classList.add("ac-busy");
        var need = [];
        if (!window.html2canvas) need.push(loadScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"));
        if (!(window.jspdf && window.jspdf.jsPDF)) need.push(loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"));
        Promise.all(need).then(function () {
          var host = document.createElement("div");
          host.style.cssText = "position:fixed;left:-12000px;top:0;width:1000px;background:#fff";
          host.innerHTML = certHtml(o, f, id, when); document.body.appendChild(host);
          var pages = host.querySelectorAll(".ac-sheet,.ac-emp");
          var pdf = new window.jspdf.jsPDF({ orientation: "landscape", unit: "in", format: "letter" });
          var chain = Promise.resolve();
          Array.prototype.forEach.call(pages, function (pg, n) {
            chain = chain.then(function () { return window.html2canvas(pg, { scale: 2, backgroundColor: "#ffffff", useCORS: true }); }).then(function (cv) {
              if (n) pdf.addPage("letter", "landscape");
              var maxW = 10.5, maxH = 8, r = cv.width / cv.height, w = maxW, h = w / r; if (h > maxH) { h = maxH; w = h * r; }
              pdf.addImage(cv.toDataURL("image/jpeg", 0.95), "JPEG", (11 - w) / 2, (8.5 - h) / 2, w, h);
            });
          });
          return chain.then(function () { host.remove(); pdf.save(fname + ".pdf"); });
        }).catch(function () {
          var a = document.createElement("a");
          a.href = URL.createObjectURL(new Blob([docHtml()], { type: "text/html" }));
          a.download = fname + ".html"; document.body.appendChild(a); a.click(); a.remove();
        }).then(function () { btn.textContent = label; btn.classList.remove("ac-busy"); });
      };
      var wrap = el.querySelector(".ac-wrap"), inner = wrap && wrap.firstElementChild;
      var fit = function () {
        if (!inner) return;
        inner.style.transform = ""; wrap.style.height = "";
        var k = Math.min(1, wrap.clientWidth / 1000);
        if (k < 1) { wrap.style.overflow = "hidden"; inner.style.transformOrigin = "top left"; inner.style.transform = "scale(" + k + ")"; wrap.style.height = Math.ceil(inner.offsetHeight * k) + "px"; }
      };
      fit(); window.addEventListener("resize", fit);
      if (o.onDone) o.onDone();
    }
  };
})();
