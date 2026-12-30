/* Menü, Öffnungsstatus, Urlaubshinweis und 360°-Rundgang.
   Diese Datei speichert nichts im Browser und lädt nichts von fremden Servern,
   solange der Rundgang nicht ausdrücklich gestartet wird. */
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  var D = window.METZGEREI || {}, B = window.HINWEIS || {};
  /* Geschlossene Tage gelten nur, solange der Hinweis aktiv ist */
  D.urlaub = B.aktiv && B.von && B.bis ? { von: B.von, bis: B.bis } : null;
  var TAGE = ["sonntag", "montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag"];
  var MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

  function gross(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function tag(s) { return new Date(s + "T00:00:00Z"); }
  function plus(d, n) { return new Date(d.getTime() + n * 864e5); }
  function datum(d) { return d.getUTCDate() + ". " + MONATE[d.getUTCMonth()]; }
  function name(d) { return gross(TAGE[d.getUTCDay()]); }
  function uhr(s) { var t = s.split(":"); return +t[0] + (t[1] === "00" ? "" : ":" + t[1]) + " Uhr"; }

  /* Aktuelle Zeit in Deutschland, egal wo das Gerät steht */
  function jetzt() {
    var p = {};
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return { tag: tag(p.year + "-" + p.month + "-" + p.day), zeit: p.hour + ":" + p.minute };
  }

  /* Gesetzliche Feiertage in Bayern einschließlich Mariä Himmelfahrt */
  function feiertag(d) {
    var j = d.getUTCFullYear(), a = j % 19, b = Math.floor(j / 100), c = j % 100;
    var h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    var l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    var ostern = new Date(Date.UTC(j, Math.floor(n / 31) - 1, n % 31 + 1));
    var fest = ["01-01", "01-06", "05-01", "08-15", "10-03", "11-01", "12-25", "12-26"];
    var beweglich = [-2, 1, 39, 50, 60].map(function (x) { return iso(plus(ostern, x)); });
    return fest.indexOf(iso(d).slice(5)) > -1 || beweglich.indexOf(iso(d)) > -1;
  }
  function imUrlaub(d) { return !!D.urlaub && iso(d) >= D.urlaub.von && iso(d) <= D.urlaub.bis; }
  function zeiten(d) {
    if (feiertag(d) || imUrlaub(d)) return null;
    return (D.oeffnungszeiten || {})[TAGE[d.getUTCDay()]] || null;
  }
  /* Heiligabend und Silvester: keine feste Aussage */
  function sondertag(d) { return ["12-24", "12-31"].indexOf(iso(d).slice(5)) > -1 && !!zeiten(d); }

  function naechste(d) {
    for (var i = 1; i < 60; i++) { var x = plus(d, i); if (zeiten(x)) return { tag: x, in: i }; }
    return null;
  }

  function minuten(z) { return z.slice(0, 2) * 60 + +z.slice(3); }

  /* Öffnungsstatus: art ist "offen", "bald" (letzte Stunde) oder "zu".
     "kurz" ist der Text für das Handy, damit er in eine Zeile passt. */
  function status() {
    var n = jetzt(), h = zeiten(n.tag);
    if (sondertag(n.tag) && n.zeit < h[1]) return { art: "bald", text: "Heute können unsere Zeiten abweichen. Rufen Sie bitte kurz an.", kurz: "Heute evtl. andere Zeiten, bitte anrufen" };
    if (h && n.zeit >= h[0] && n.zeit < h[1]) return minuten(h[1]) - minuten(n.zeit) <= 60
      ? { art: "bald", text: "Schließt demnächst. Heute noch bis " + uhr(h[1]) + " geöffnet", kurz: "Schließt demnächst, offen bis " + uhr(h[1]) }
      : { art: "offen", text: "Geöffnet. Heute bis " + uhr(h[1]), kurz: "Geöffnet bis " + uhr(h[1]) };
    if (h && n.zeit < h[0]) return { art: "zu", text: "Gerade geschlossen. Heute ab " + uhr(h[0]) + " geöffnet", kurz: "Geschlossen, öffnet heute ab " + uhr(h[0]) };
    var w = naechste(n.tag);
    if (!w) return null;
    if (sondertag(w.tag)) return { art: "zu", text: "Gerade geschlossen. Am " + name(w.tag) + ", " + datum(w.tag) + ", können die Zeiten abweichen.",
      kurz: "Geschlossen, " + (w.in === 1 ? "morgen" : "am " + w.tag.getUTCDate() + "." + (w.tag.getUTCMonth() + 1) + ".") + " evtl. andere Zeiten" };
    var wann = w.in === 1 ? "morgen" : "am " + name(w.tag) + (w.in > 3 ? ", " + datum(w.tag) + "," : "");
    return { art: "zu", text: "Gerade geschlossen. Wieder geöffnet " + wann + " ab " + uhr(zeiten(w.tag)[0]),
      kurz: "Geschlossen, öffnet " + (w.in === 1 ? "morgen" : w.in > 3 ? "am " + w.tag.getUTCDate() + "." + (w.tag.getUTCMonth() + 1) + "." : name(w.tag)) + " ab " + uhr(zeiten(w.tag)[0]) };
  }

  function bereit() {
    var alle = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

    /* Menü */
    var knopf = document.querySelector(".menue-knopf"), menue = document.getElementById("menue");
    function schalte(auf) {
      menue.classList.toggle("offen", auf);
      knopf.setAttribute("aria-expanded", String(auf));
    }
    if (knopf && menue) {
      knopf.addEventListener("click", function () { schalte(!menue.classList.contains("offen")); });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && menue.classList.contains("offen")) { schalte(false); knopf.focus(); }
      });
    }

    /* Pfeil nach oben, erscheint nach etwas Scrollen */
    var pfeil = document.createElement("button");
    pfeil.type = "button";
    pfeil.className = "nach-oben";
    pfeil.setAttribute("aria-label", "Nach oben");
    pfeil.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7"/></svg>';
    document.body.appendChild(pfeil);
    pfeil.addEventListener("click", function () {
      var ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: ruhig ? "auto" : "smooth" });
      var marke = document.querySelector(".marke");
      if (marke) marke.focus({ preventScroll: true });
    });
    function pfeilZeigen() { pfeil.classList.toggle("sichtbar", window.scrollY > 400); }
    window.addEventListener("scroll", pfeilZeigen, { passive: true });
    pfeilZeigen();

    /* Öffnungszeiten */
    if (D.oeffnungszeiten) {
      var heute = TAGE[jetzt().tag.getUTCDay()];
      alle("[data-tag]").forEach(function (tr) {
        var z = D.oeffnungszeiten[tr.dataset.tag];
        tr.querySelector("td").textContent = z ? z[0] + " – " + z[1] + " Uhr" : (tr.dataset.tag === "sonntag" ? "geschlossen" : "Ruhetag");
        if (tr.dataset.tag === heute) { tr.classList.add("heute"); tr.setAttribute("aria-current", "date"); }
      });
    }

    /* Balken unter dem Menü: der gelbe Hinweis, sonst der Öffnungsstatus.
       Der Hinweis verschwindet nach dem letzten geschlossenen Tag. */
    var leiste = document.querySelector(".zustand"), kopf = document.querySelector(".kopf");
    if (!leiste && kopf) {                      // ältere HTML-Dateien ohne eigenen Balken
      leiste = neu("aside", "", "zustand");
      leiste.setAttribute("aria-label", "Öffnungsstatus");
      leiste.hidden = true;
      leiste.appendChild(neu("div", "", "innen")).appendChild(neu("p"));
      kopf.appendChild(leiste);
    }
    alle("[data-status]").forEach(function (el) { if (el !== leiste) el.hidden = true; });
    /* Beide Balken in die feste Kopfzeile setzen, damit sie beim Scrollen stehen bleiben */
    if (kopf) alle("body > [data-urlaub], body > .zustand").forEach(function (el) { kopf.appendChild(el); });
    function balken() {
      var hinweis = !!(B.aktiv && B.text && (!B.bis || iso(jetzt().tag) <= B.bis));
      var st = !hinweis && D.oeffnungszeiten ? status() : null;
      alle("[data-urlaub]").forEach(function (el) {
        if (hinweis) el.querySelector("p").textContent = B.text;
        el.hidden = !hinweis;
      });
      if (!leiste) return;
      if (st) {
        var p = leiste.querySelector("p");
        if (p.dataset.text !== st.text) {
          p.dataset.text = st.text;
          p.textContent = "";
          p.appendChild(neu("span", st.text, "lang"));
          p.appendChild(neu("span", st.kurz, "kurz"));
        }
        leiste.dataset.status = st.art;
      }
      leiste.hidden = !st;
    }
    /* Sprungziele nicht hinter der Kopfzeile verstecken */
    function abstand() {
      if (kopf && !(menue && menue.classList.contains("offen"))) document.documentElement.style.scrollPaddingTop = kopf.offsetHeight + 16 + "px";
    }
    balken();
    abstand();
    window.addEventListener("resize", abstand);
    setInterval(function () { balken(); abstand(); }, 30000);

    /* Wochenblatt: zeigt nur Wochen, die noch gelten. Ohne passende Daten
       bleibt der neutrale Satz aus dem HTML stehen. */
    function neu(art, text, klasse) {
      var x = document.createElement(art);
      if (text) x.textContent = text;
      if (klasse) x.className = klasse;
      return x;
    }
    function preistafel(woche) {
      var tab = neu("table", "", "preise");
      tab.appendChild(neu("caption", "Vom " + datum(tag(woche.von)) + " bis " + datum(tag(woche.bis))));
      var koerper = tab.appendChild(neu("tbody"));
      woche.angebote.forEach(function (a) {
        var tr = koerper.appendChild(neu("tr")), th = tr.appendChild(neu("th", gross(a.name)));
        th.scope = "row";
        if (a.zusatz) th.appendChild(neu("small", a.zusatz));
        tr.appendChild(neu("td", a.menge));
        tr.appendChild(neu("td", a.preis));
      });
      return tab;
    }
    var W = window.WOCHENBLATT || {}, h0 = iso(jetzt().tag);
    var gueltig = (W.wochen || []).filter(function (w) { return w.bis >= h0; });
    var hinweise = (W.wochen ? gueltig.length : !W.hinweisBis || W.hinweisBis >= h0) ? W.hinweis || [] : [];
    if (gueltig.length || hinweise.length) alle("[data-wochenblatt]").forEach(function (el) {
      el.textContent = "";
      if (gueltig.length) el.appendChild(preistafel(gueltig[0]));
      hinweise.forEach(function (t) { el.appendChild(neu("p", t, gueltig.length ? "wichtig" : "")); });
    });
    else if (W.wochen || W.hinweisBis) alle("[data-wochenblatt]").forEach(function (el) {
      el.textContent = "";
      el.appendChild(neu("p", "Das neue Wochenblatt erscheint in Kürze."));
    });
    /* Bild auf der Angebotsseite: Inhalt für Vorleseprogramme */
    if (gueltig.length) alle("[data-wochenbild]").forEach(function (el) {
      el.alt = "Aktuelles Wochenblatt. " + gueltig.map(function (w) {
        return "Vom " + datum(tag(w.von)) + " bis " + datum(tag(w.bis)) + ": " + w.angebote.map(function (a) {
          return a.name + (a.zusatz ? " (" + a.zusatz + ")" : "") + ", " + a.menge + " " + a.preis;
        }).join("; ") + ".";
      }).concat((W.immer || []).map(function (m) {
        return m.wann + ": " + m.name + (m.vorbestellen ? ", bitte vorbestellen." : ".");
      }), hinweise).join(" ");
    });
    if (gueltig.length && gueltig[0].von > h0) alle("[data-wochentitel]").forEach(function (el) {
      el.textContent = "Demnächst bei uns";
    });

    /* 360°-Rundgang: Verbindung zu Google erst nach Klick, jederzeit beendbar */
    alle("[data-rundgang]").forEach(function (box) {
      var hinweis = box.querySelector(".rundgang-hinweis"), start = box.querySelector("[data-start]");
      var ende = box.querySelector("[data-ende]"), platz = box.querySelector(".rundgang-bild");
      start.addEventListener("click", function () {
        var f = document.createElement("iframe");
        f.src = box.dataset.rundgang;
        f.title = "360°-Rundgang durch die Metzgerei Konrad (Google Street View)";
        f.allowFullscreen = true;
        f.referrerPolicy = "strict-origin-when-cross-origin";
        platz.appendChild(f);
        hinweis.hidden = true; platz.hidden = false; ende.hidden = false; ende.focus();
      });
      ende.addEventListener("click", function () {
        platz.textContent = "";
        platz.hidden = true; ende.hidden = true; hinweis.hidden = false; start.focus();
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bereit); else bereit();
})();
