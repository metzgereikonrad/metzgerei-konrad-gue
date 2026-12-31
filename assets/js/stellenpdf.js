/* Erstellt aus einer Stelle die PDF „Stellenangebot“ mit eigenem QR-Code, direkt im Browser.
   Kopf, Foto und Kontaktblock kommen aus assets/vorlagen/stellenangebot.pdf, der Rest wird hier gezeichnet.
   Alle Maße in Punkt, y zählt von oben. */
window.STELLENPDF = (function () {
  "use strict";
  var VORLAGE = "assets/vorlagen/stellenangebot.pdf", SEITE = "https://metzgerei-konrad-gue.de/karriere.html#";
  var LINKS = 33, BREITE = 529.2, OBEN = 354, UNTEN = 690, QR = { x: 475.27, y: 715.31, a: 73.5 };
  var BORD = "0.455 0.082 0.204", BRAUN = "0.2 0.137 0.102", SAND = "0.918 0.851 0.741";
  var SONDER = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";
  var vorlage = null;

  /* Zeichen der Schriften (WinAnsi); Unbekanntes ohne Akzent oder als Fragezeichen */
  function codes(t) {
    var a = [];
    Array.from(String(t).normalize("NFC").replace(/[\u202f\u2009]/g, "\u00a0").replace(/[\u2010\u2011]/g, "-")).forEach(function (z) {
      var c = z.charCodeAt(0), s = SONDER.indexOf(z);
      if (z.length === 1 && ((c > 31 && c < 127) || (c > 159 && c < 256))) return a.push(c);
      if (s > -1) return a.push(128 + s);
      var ohne = z.normalize("NFD").charCodeAt(0);
      a.push(ohne > 31 && ohne < 127 ? ohne : 63);
    });
    return a;
  }

  function zeichner(breiten) {
    var o = [], n = function (x) { return (Math.round(x * 100) / 100).toString(); }, h = 841.92;
    function lang(t, f, g) { return codes(t).reduce(function (s, c) { return s + breiten[f][c - 32]; }, 0) * g / 1000; }
    return {
      lang: lang,
      umbruch: function (t, f, g, b) {
        var z = [""];
        t.split(" ").forEach(function (w) {
          var neu = z[z.length - 1] ? z[z.length - 1] + " " + w : w;
          if (lang(neu, f, g) <= b) { z[z.length - 1] = neu; return; }
          if (z[z.length - 1]) z.push("");
          /* Wörter, die allein zu lang sind, hart teilen */
          Array.from(w).forEach(function (c) {
            if (z[z.length - 1] && lang(z[z.length - 1] + c, f, g) > b) z.push("");
            z[z.length - 1] += c;
          });
        });
        return z;
      },
      text: function (t, f, g, farbe, x, y) {
        o.push("BT /" + f + " " + n(g) + " Tf " + farbe + " rg " + n(x) + " " + n(h - y) + " Td <" + codes(t).map(function (c) { return ("0" + c.toString(16)).slice(-2); }).join("") + "> Tj ET");
      },
      flaeche: function (farbe, x, y, b, hoch) { o.push(farbe + " rg " + n(x) + " " + n(h - y - hoch) + " " + n(b) + " " + n(hoch) + " re f"); },
      raute: function (x, y, r) {
        o.push(BORD + " rg " + [[x - r, y], [x, y - r], [x + r, y], [x, y + r]].map(function (p, i) { return n(p[0]) + " " + n(h - p[1]) + (i ? " l" : " m"); }).join(" ") + " h f");
      },
      inhalt: function () { return "q\n" + o.join("\n") + "\nQ\n"; }
    };
  }

  /* Setzt den Text mit Maßstab m und liefert die Unterkante */
  function setzen(z, s, m) {
    var y = OBEN, b = BREITE, g = 25 * Math.min(m, 1);
    while (g > 17 && z.lang(s.titel, "BB", g) > b) g -= 0.5;
    z.umbruch(s.titel, "BB", g, b).forEach(function (t) { y += g * 0.98; z.text(t, "BB", g, BORD, LINKS, y); y += g * 0.2; });
    var kurz = [s.umfang, s.beginn && s.umfang ? s.beginn.charAt(0).toLowerCase() + s.beginn.slice(1) : s.beginn].filter(Boolean).join(", ");
    function absatz(t, f, g, davor) {
      y += davor;
      z.umbruch(t, f, g, b).forEach(function (t) { y += g * 1.27; z.text(t, f, g, BRAUN, LINKS, y - g * 0.27); });
    }
    if (kurz) absatz(kurz, "SB", 14 * m, 5 * m);
    if (s.einleitung) absatz(s.einleitung, "SS", 12 * m, 5 * m);
    y += 16 * m;

    function block(titel, punkte) { return punkte && punkte.length ? { titel: titel, punkte: punkte } : null; }
    var links = [block("Ihre Aufgaben", s.aufgaben), block("Ihr Profil", s.profil)].filter(Boolean);
    var rechts = [block("Das bieten wir", s.angebot), block("Arbeitszeiten", (s.arbeitszeit || "").split(/,\s+/).filter(Boolean))].filter(Boolean);
    function spalte(liste, x, y, b) {
      liste.forEach(function (k, i) {
        if (i) y += 13 * m;
        y += 14.5 * m;
        z.text(k.titel, "BB", 14.5 * m, BORD, x, y);
        y += 6 * m;
        k.punkte.forEach(function (p) {
          var g = 12 * m;
          y += 2 * m;
          z.umbruch(p, "SS", g, b - 14 * m).forEach(function (t, j) {
            y += g * 1.25;
            if (!j) z.raute(x + 3.4 * m, y - g * 0.55, 3 * m);
            z.text(t, "SS", g, BRAUN, x + 14 * m, y - g * 0.25);
          });
        });
      });
      return y;
    }
    var R = 13 * m, halb = (BREITE - 20) / 2, unten = y;
    if (links.length) unten = spalte(links, LINKS, y + (rechts.length ? R - 3 * m : 0), rechts.length ? halb : BREITE);
    if (rechts.length) {
      var x = links.length ? LINKS + halb + 20 : LINKS, bb = links.length ? halb : BREITE;
      /* Höhe zuerst messen, dann Fläche und Text */
      var hoehe = Math.max(messen(function (probe) { var alt = z; z = probe; var e = spalte(rechts, x + R, y + R - 3 * m, bb - 2 * R); z = alt; return e; }) + R, links.length ? unten + 4 * m : 0) - y;
      z.flaeche(SAND, x, y, bb, hoehe);
      spalte(rechts, x + R, y + R - 3 * m, bb - 2 * R);
      unten = Math.max(unten, y + hoehe);
    }
    return unten;
    function messen(f) { return f({ lang: z.lang, umbruch: z.umbruch, text: function () {}, raute: function () {}, flaeche: function () {} }); }
  }

  function qr(z, adresse) {
    var q = window.qrcode(0, "M");
    q.addData(adresse);
    q.make();
    var n = q.getModuleCount(), a = QR.a / (n + 6);         // drei Module Rand
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      if (!q.isDark(i, j) || (j && q.isDark(i, j - 1))) continue;
      for (var k = j; k < n && q.isDark(i, k);) k++;
      z.flaeche("0.122 0.102 0.09", QR.x + (j + 3) * a, QR.y + (i + 3) * a, (k - j) * a, a + 0.06);
    }
  }

  function erstellen(stelle, kennung) {
    var L = window.PDFLib, N = L.PDFName;
    if (!vorlage) vorlage = fetch(VORLAGE).then(function (r) {
      if (!r.ok) throw new Error("Vorlage fehlt");
      return r.arrayBuffer();
    }).catch(function (f) { vorlage = null; throw f; });
    return vorlage.then(function (b) { return L.PDFDocument.load(b.slice(0), { updateMetadata: false }); }).then(function (doc) {
      var seite = doc.getPages()[0], fonts = seite.node.Resources().lookup(N.of("Font")), breiten = {}, z, m, passt = false;
      ["SS", "SB", "BB"].forEach(function (f) {
        breiten[f] = fonts.lookup(N.of(f)).lookup(N.of("Widths")).asArray().map(function (x) { return x.asNumber(); });
      });
      /* Größte Schrift, die noch auf die Seite passt */
      for (m = 1.12; m > 0.77 && !passt; m -= 0.02) { z = zeichner(breiten); passt = setzen(z, stelle, m) <= UNTEN; }
      if (!passt) { var f = new Error("zu lang"); f.zuLang = true; throw f; }
      qr(z, SEITE + kennung);
      seite.node.addContentStream(doc.context.register(doc.context.flateStream(z.inhalt())));
      /* Links: Betreff der E-Mail passend zur Stelle, QR-Code anklickbar */
      var an = seite.node.lookup(N.of("Annots"));
      an.asArray().forEach(function (r) {
        var a = doc.context.lookup(r).lookup(N.of("A")), u = a && a.lookup(N.of("URI"));
        if (u && /^mailto:/.test(u.decodeText())) a.set(N.of("URI"), L.PDFString.of("mailto:info@metzgerei-konrad-gue.de?subject=" + encodeURIComponent("Bewerbung: " + stelle.titel).replace(/[()]/g, escape)));
      });
      an.push(doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Link", F: 4, Border: [0, 0, 0], Rect: [QR.x, 841.92 - QR.y - QR.a, QR.x + QR.a, 841.92 - QR.y],
        A: { Type: "Action", S: "URI", URI: L.PDFString.of(SEITE + kennung) } })));
      doc.setTitle("Stellenangebot: " + stelle.titel);
      return doc.save({ updateFieldAppearances: false });
    });
  }
  return erstellen;
})();
