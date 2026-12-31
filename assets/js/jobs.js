/* Zeigt die Stellen aus stellen.js auf der Jobs-Seite und im Band auf der Startseite.
   Die Einstellungen-Seite nutzt dieselben Bausteine für den fest hinterlegten Text. */
window.JOBS = (function () {
  "use strict";
  var MAIL = "info@metzgerei-konrad-gue.de";

  function html(t) {
    return String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function kennung(t) {
    return "stelle-" + (t.toLowerCase().replace(/\(.*?\)/g, "").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "angebot");
  }
  function aktive(liste) { return (liste || []).filter(function (s) { return s.aktiv && s.titel; }); }
  function punkte(art, titel, liste) {
    return liste && liste.length ? "<" + art + ">" + titel + "</" + art + '><ul class="rauten">' + liste.map(function (p) { return "<li>" + html(p) + "</li>"; }).join("") + "</ul>" : "";
  }
  /* Aktive Stellen mit eindeutiger Adresse */
  function mitKennung(liste) {
    var schon = {};
    return aktive(liste).map(function (s) {
      var id = kennung(s.titel);
      schon[id] = (schon[id] || 0) + 1;
      return { id: schon[id] > 1 ? id + "-" + schon[id] : id, s: s };
    });
  }

  function kachel(x) {
    return '<a class="job" href="#' + x.id + '"><h3>' + html(x.s.titel) + "</h3>" + [x.s.umfang, x.s.beginn].filter(Boolean).map(function (t) { return "<span>" + html(t) + "</span>"; }).join("") + "</a>";
  }
  /* Ansicht einer Stelle, erscheint nach dem Klick auf die Kachel */
  function ansicht(x) {
    var s = x.s, kurz = [s.umfang, s.beginn && s.umfang ? s.beginn.charAt(0).toLowerCase() + s.beginn.slice(1) : s.beginn].filter(Boolean).join(", ");
    var rechts = punkte("h2", "Das bieten wir", s.angebot);
    return '<div class="job-seite" id="' + x.id + '"><section class="teil"><div class="innen"><p class="job-zurueck"><a href="#stellen">Alle Stellen</a></p><div class="zwei breit"><div class="text"><h2 tabindex="-1">' + html(s.titel) + "</h2>" +
      (kurz ? "<p><strong>" + html(kurz) + "</strong></p>" : "") + (s.einleitung ? "<p>" + html(s.einleitung) + "</p>" : "") +
      punkte("h3", "Ihre Aufgaben", s.aufgaben) + punkte("h3", "Ihr Profil", s.profil) +
      punkte("h3", "Arbeitszeiten", (s.arbeitszeit || "").split(/,\s+/).filter(Boolean)) + "</div>" + (rechts ? '<div class="text">' + rechts + "</div>" : "") + "</div></div></section>" +
      '<section class="stelle"><div class="innen"><div class="zettel dunkel"><h2>Ein kurzer Lebenslauf reicht</h2>' +
      '<p>Schreiben Sie uns eine E&#8209;Mail, wir melden uns zeitnah. Wie wir mit Ihren Unterlagen umgehen, steht in der <a class="hell" href="datenschutz.html#bewerbung">Datenschutzerklärung</a>.</p>' +
      '<div class="knoepfe"><a class="knopf" href="mailto:' + MAIL + "?subject=" + encodeURIComponent("Bewerbung: " + s.titel).replace(/'/g, "%27") + '">Per E-Mail bewerben</a>' +
      '<a class="knopf zweit" href="tel:+4993652069251">09365 / 2069251</a></div></div></div></section></div>';
  }
  /* Inhalt der Jobs-Seite: Kacheln und dahinter die Ansichten der einzelnen Stellen */
  function karten(liste) {
    var alle = mitKennung(liste);
    return '<section class="teil job-liste" id="stellen"><div class="innen"><h2 tabindex="-1">Offene Stellen</h2>' +
      (alle.length ? '<div class="jobs">' + alle.map(kachel).join("") + "</div>"
        : '<p class="abstand">Zurzeit ist keine Stelle ausgeschrieben. Bewerben Sie sich gern initiativ, wir freuen uns über Ihre Nachricht.</p>') +
      "</div></section>" + alle.map(ansicht).join("");
  }

  /* Band auf der Startseite */
  function band(liste) {
    var alle = aktive(liste);
    if (!alle.length) return "<h2>Arbeiten bei uns</h2><p>Zurzeit ist keine Stelle ausgeschrieben. Über eine Initiativbewerbung freuen wir uns trotzdem.</p>" +
      '<div class="knoepfe"><a class="knopf" href="karriere.html#initiativ">Initiativ bewerben</a></div>';
    return "<h2>Wir suchen Verstärkung</h2>" + alle.map(function (s) {
      return "<p><strong>" + html(s.titel) + "</strong>" + (s.umfang ? "<br>" + html(s.umfang) : "") + "</p>";
    }).join("") + '<div class="knoepfe"><a class="knopf" href="karriere.html' + (alle.length > 1 ? "" : "#" + kennung(alle[0].titel)) + '">' + (alle.length > 1 ? "Stellen" : "Stelle") + " ansehen</a></div>";
  }

  /* Zeigt je nach Adresse die Übersicht oder eine einzelne Stelle, auch über „Zurück“ im Browser */
  function zeigen(klick) {
    var ziel = /^#stelle-/.test(location.hash) ? document.getElementById(location.hash.slice(1)) : null, vorher = document.querySelector(".job-seite.offen");
    if (vorher) vorher.classList.remove("offen");
    if (ziel) ziel.classList.add("offen");
    document.body.classList.toggle("eine-stelle", !!ziel);
    if (ziel || (klick === true && vorher)) {
      var kopf = document.querySelector(".kopf"), el = ziel || document.getElementById("stellen");
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - (kopf ? kopf.offsetHeight : 0));
      if (klick === true) el.querySelector("h2").focus({ preventScroll: true });
    }
  }
  document.addEventListener("DOMContentLoaded", function () {
    if (!Array.isArray(window.STELLEN)) return;       // dann bleibt der fest hinterlegte Text stehen
    [["[data-stellen]", karten], ["[data-stellenband]", band]].forEach(function (x) {
      var el = document.querySelector(x[0]);
      if (el) el.innerHTML = x[1](window.STELLEN);
    });
    if (!document.querySelector("[data-stellen]")) return;
    zeigen();
    window.addEventListener("hashchange", function () { zeigen(true); });
  });
  return { karten: karten, band: band };
})();
