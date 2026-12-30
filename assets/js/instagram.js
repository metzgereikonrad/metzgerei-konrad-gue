/* Interne Seite „Einstellungen“: macht aus dem ganzen Wochenblatt ein Bild (1080 × 1440) und einen Text
   für Instagram. Alles entsteht im Browser, es wird nichts an Instagram oder andere gesendet. */
(function () {
  "use strict";
  var B = 1080, H = 1440, RAND = 72;
  var MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  var logo = null, stand = 0;

  function neu(art, text, klasse) {
    var x = document.createElement(art);
    if (text) x.textContent = text;
    if (klasse) x.className = klasse;
    return x;
  }
  function teile(iso) { return iso.split("-").map(Number); }
  function zeitraum(w) {
    var a = teile(w.von), b = teile(w.bis);
    var jahr = a[0] !== b[0], monat = jahr || a[1] !== b[1];
    if (w.von === w.bis) return "Am " + a[2] + ". " + MONATE[a[1] - 1] + " " + a[0];
    return "Vom " + a[2] + "." + (monat ? " " + MONATE[a[1] - 1] : "") + (jahr ? " " + a[0] : "") + " bis " + b[2] + ". " + MONATE[b[1] - 1] + " " + b[0];
  }

  function klein(t) { return t.charAt(0).toLowerCase() + t.slice(1); }

  /* ---------- Text ---------- */
  /* „a, b und c“ */
  function reihe(l) { return l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " und " + l[l.length - 1]; }
  /* Nennt Zeiträume und Inhalt, aber keine einzelnen Angebote: die stehen im Bild */
  function beitragstext(d) {
    var immer = d.immer || [], tage = ["Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"].filter(function (t) {
      return immer.some(function (g) { return g.wann.indexOf(t) >= 0; });
    });
    var satz = "Im Bild findest du unsere Angebote " + reihe(d.wochen.map(function (w) { return klein(zeitraum(w)); }));
    if (immer.length) satz += ", dazu die warmen Gerichte" + (tage.length ? " für " + reihe(tage) : "");
    var z = ["Unser neues Wochenblatt ist da! 🥩", "", satz + ".", ""];
    if (immer.length) z.push("Warme Gerichte bitte vorbestellen: 09365 / 2069251", "");
    z.push("Metzgerei Konrad, Rimparer Str. 4, Güntersleben", "Solange der Vorrat reicht.", "",
      "#metzgereikonrad #güntersleben #metzgerei #wochenangebote #handwerk");
    return z.join("\n");
  }

  /* ---------- Bild ---------- */
  function schreibe(c, text, x, y, breite, groesse, schrift, farbe, rechts) {
    do { c.font = schrift.replace("%", groesse); } while (c.measureText(text).width > breite && --groesse > 22);
    c.fillStyle = farbe;
    c.textAlign = rechts ? "right" : "left";
    c.fillText(text, x, y, breite);
  }
  function karo(c, y, h) {
    c.fillStyle = "#fdf9f1";
    c.fillRect(0, y, B, h);
    c.fillStyle = "rgba(186,150,102,.42)";
    for (var x = 0; x < B; x += 24) c.fillRect(x, y, 12, h);
    for (var r = 0; r < h; r += 24) c.fillRect(0, y + r, B, Math.min(12, h - r));
  }
  function zeichnen(d) {
    var k = neu("canvas"), c = k.getContext("2d"), KOPF = '800 %px "Bitter"', FETT = '700 %px "Source Sans 3"', NORMAL = '400 %px "Source Sans 3"';
    var immer = d.immer || [], hinweis = (d.hinweis || []).join(" "), breite = B - 2 * RAND;
    k.width = B;
    k.height = H;
    c.textBaseline = "alphabetic";
    c.fillStyle = "#f5ecdd";
    c.fillRect(0, 0, B, H);
    c.fillStyle = "#fdf9f1";
    c.fillRect(0, 0, B, 144);
    var lb = 460, lh = lb * logo.naturalHeight / logo.naturalWidth;
    c.drawImage(logo, RAND, (144 - lh) / 2, lb, lh);
    schreibe(c, "09365 / 2069251", B - RAND, 66, 380, 34, FETT, "#741534", true);
    schreibe(c, "Rimparer Str. 4, Güntersleben", B - RAND, 104, 400, 27, NORMAL, "#5b4536", true);
    karo(c, 144, 24);

    /* Von unten: Hinweis, warme Gerichte. Der Rest gehört den Angeboten. */
    var unten = H;
    if (hinweis) {
      unten -= 60;
      c.fillStyle = "#741534";
      c.fillRect(0, unten, B, 60);
      schreibe(c, hinweis, RAND, unten + 40, breite, 29, FETT, "#ffffff");
    }
    if (immer.length) {
      var hoehe = 92 + immer.length * 42;
      unten -= hoehe;
      c.fillStyle = "#e8d8bd";
      c.fillRect(0, unten, B, hoehe);
      schreibe(c, "Warme Gerichte", RAND, unten + 54, 400, 31, KOPF, "#741534");
      schreibe(c, "Bitte vorbestellen", B - RAND, unten + 54, 400, 27, NORMAL, "#4a2d1f", true);
      immer.forEach(function (g, i) {
        var y = unten + 101 + i * 42;
        schreibe(c, g.wann, RAND, y, 270, 27, FETT, "#4a2d1f");
        schreibe(c, g.name, RAND + 286, y, breite - 286, 28, NORMAL, "#33231a");
      });
    }

    var zahl = d.wochen.reduce(function (n, w) { return n + w.angebote.length; }, 0);
    var y = 184, titel = 72, luecke = 26, zeile = Math.min(100, (unten - y - 14 - d.wochen.length * titel - (d.wochen.length - 1) * luecke) / zahl), g = Math.min(44, Math.round(zeile * 0.56));
    var menge = Math.round(g * 3), preis = Math.round(g * 3.9);
    d.wochen.forEach(function (w) {
      schreibe(c, zeitraum(w), RAND, y + 50, breite, 40, KOPF, "#741534");
      y += titel;
      c.fillStyle = "#741534";
      c.fillRect(RAND, y - 3, breite, 3);
      w.angebote.forEach(function (a, i) {
        var grund = y + zeile / 2 + g * 0.33, platz = breite - preis - menge - 10;
        var zg = Math.round(g * 0.76), zb = 0;
        if (a.zusatz) { c.font = NORMAL.replace("%", zg); zb = c.measureText(a.zusatz).width + 14; }
        schreibe(c, a.name, RAND, grund, platz - zb, g, FETT, "#33231a");
        if (a.zusatz) { var nb = Math.min(c.measureText(a.name).width, platz - zb); schreibe(c, a.zusatz, RAND + nb + 14, grund, zb, zg, NORMAL, "#741534"); }
        schreibe(c, a.menge, B - RAND - preis, grund, menge, Math.round(g * 0.82), NORMAL, "#5b4536", true);
        schreibe(c, a.preis, B - RAND, grund, preis - 12, Math.round(g * 1.12), KOPF, "#741534", true);
        y += zeile;
        if (i < w.angebote.length - 1) { c.fillStyle = "#e2d2b8"; c.fillRect(RAND, y - 1, breite, 2); }
      });
      y += luecke;
    });
    k.setAttribute("role", "img");
    k.setAttribute("aria-label", "Vorschau: Wochenblatt mit allen Angeboten");
    return k;
  }

  /* ---------- Anzeige ---------- */
  function speichern(blob, name) {
    var a = neu("a"), u = URL.createObjectURL(blob);
    a.href = u;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  }
  function kopieren(feld) {
    function alt() { feld.focus(); feld.select(); return document.execCommand("copy") ? Promise.resolve() : Promise.reject(); }
    return navigator.clipboard ? navigator.clipboard.writeText(feld.value).catch(alt) : alt();
  }
  function knopf(text, klasse, tun) {
    var k = neu("button", text, klasse);
    k.type = "button";
    k.addEventListener("click", tun);
    return k;
  }
  function beitrag(d) {
    var box = neu("div", "", "insta-post"), bild = zeichnen(d), rechts = neu("div"), name = "Wochenblatt-" + d.wochen[0].von + ".jpg";
    var feld = neu("textarea"), l = neu("label", "Text zum Beitrag"), m = neu("p", "", "klein"), knoepfe = neu("div", "", "knoepfe");
    feld.id = "insta-text";
    feld.rows = 12;
    feld.value = beitragstext(d);
    l.htmlFor = feld.id;
    m.setAttribute("role", "status");
    function sage(t) { m.textContent = t; }
    box.appendChild(bild);
    box.appendChild(rechts);
    rechts.appendChild(l);
    rechts.appendChild(feld);
    rechts.appendChild(knoepfe);
    rechts.appendChild(m);
    knoepfe.appendChild(knopf("Text kopieren", "knopf", function () {
      kopieren(feld).then(function () { sage("Text kopiert. In Instagram lange ins Textfeld tippen und „Einsetzen“ wählen."); },
        function () { sage("Kopieren ging nicht. Bitte den Text markieren und von Hand kopieren."); });
    }));
    bild.toBlob(function (blob) {
      if (!blob) return sage("Das Bild ließ sich nicht erzeugen. Bitte laden Sie die Seite neu.");
      knoepfe.appendChild(knopf("Bild herunterladen", "knopf zweit", function () { speichern(blob, name); sage("Bild gespeichert: " + name); }));
      /* Am Handy: Bild direkt an Instagram weitergeben */
      var datei = null;
      try { datei = new File([blob], name, { type: "image/jpeg" }); } catch (e) { return; }
      if (navigator.canShare && navigator.canShare({ files: [datei] }) && matchMedia("(pointer:coarse)").matches) {
        knoepfe.appendChild(knopf("Bild teilen", "knopf zweit", function () {
          navigator.share({ files: [datei] }).catch(function (f) { if (f.name !== "AbortError") sage("Teilen ging nicht. Bitte das Bild herunterladen."); });
        }));
      }
    }, "image/jpeg", 0.93);
    return box;
  }
  function laden() {
    var bild = logo ? Promise.resolve() : new Promise(function (gut, schlecht) {
      var i = new Image();
      i.onload = function () { logo = i; gut(); };
      i.onerror = schlecht;
      i.src = "assets/images/logo-schriftzug.webp?v=2";
    });
    return Promise.all([bild, document.fonts.load('800 40px "Bitter"'), document.fonts.load('700 40px "Source Sans 3"'), document.fonts.load('400 40px "Source Sans 3"')]);
  }
  /* daten: wie window.WOCHENBLATT */
  window.INSTAGRAM = function (daten) {
    var ziel = document.getElementById("insta-liste"), nr = ++stand, wochen = (daten && daten.wochen) || [];
    ziel.textContent = "";
    if (!wochen.length) { ziel.appendChild(neu("p", "Wählen Sie oben die ausgefüllte Wochenblatt-PDF aus. Dann erscheinen hier Bild und Text.", "wichtig")); return; }
    laden().then(function () {
      if (nr !== stand) return;
      ziel.appendChild(beitrag(daten));
    }).catch(function () {
      if (nr === stand) ziel.appendChild(neu("p", "Das Bild ließ sich nicht erzeugen. Bitte laden Sie die Seite neu.", "wichtig"));
    });
  };
})();
