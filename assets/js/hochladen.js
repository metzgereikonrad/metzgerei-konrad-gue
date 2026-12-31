/* Interne Seite „Einstellungen“: Wochenblatt, gelber Hinweis, Öffnungszeiten und Jobs,
   alles über die GitHub-Schnittstelle. Der Zugangsschlüssel geht nur an GitHub und wird hier nicht gespeichert. */
(function () {
  "use strict";
  var API = "https://api.github.com/repos/", PDF_ZIEL = "assets/wochenblatt/wochenblatt.pdf", HINWEIS_ZIEL = "assets/js/hinweis.js";
  var ZEITEN_ZIEL = "assets/js/einstellungen.js", ZEITEN_SEITEN = ["index.html", "kontakt.html"];
  var WOCHE = ["montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag", "sonntag"];
  var MAX_MB = 20, PAUSE = 5000, VERSUCHE = 60;
  var datei = null, laeuft = false;

  function $(id) { return document.getElementById(id); }
  function neu(art, text, klasse) {
    var x = document.createElement(art);
    if (text) x.textContent = text;
    if (klasse) x.className = klasse;
    return x;
  }
  function melde(text, art, bereich) {
    var m = $(bereich || "meldung");
    m.textContent = text;
    m.className = "meldung " + (art || "");
    m.hidden = !text;
  }
  function warte(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ---------- PDF prüfen ---------- */
  function datum(t) {
    var m = /^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4}|\d{2})$/.exec(t);
    if (!m) return null;
    var j = +m[3] < 100 ? +m[3] + 2000 : +m[3], d = new Date(j, m[2] - 1, +m[1]);
    return d.getMonth() === m[2] - 1 && d.getDate() === +m[1] ? d : null;
  }
  function preis(t) {
    var m = /^(\d{1,3})[.,](\d{2})$/.exec(t.toLowerCase().replace(/€|euro?|\s/g, ""));
    return m ? m[1] + "," + m[2] + " €" : null;
  }
  function lesen(bytes) {
    return PDFLib.PDFDocument.load(bytes, { updateMetadata: false }).then(function (pdf) {
      var werte = {};
      pdf.getForm().getFields().forEach(function (f) {
        var v = f.acroField.dict.lookup(PDFLib.PDFName.of("V"));
        werte[f.getName()] = v && v.decodeText ? v.decodeText().replace(/\s+/g, " ").trim() : "";
      });
      return werte;
    });
  }
  function pruefen(w) {
    var feld = function (n) { return w[n] || ""; }, probleme = [], box = $("inhalt-pdf"), heute = new Date(), wochen = [], immer = [];
    heute.setHours(0, 0, 0, 0);
    box.textContent = "";
    if (!("w1_name1" in w)) {
      probleme.push("Diese PDF hat keine ausfüllbaren Felder. Auf der Website erscheint nur das Bild, ohne Preisliste. Für einen Feiertagsgruß ist das richtig. Ein normales Wochenblatt bitte speichern, nicht drucken.");
    } else {
      var raster = box.appendChild(neu("div", "", "zwei")), enden = [];
      [1, 2].forEach(function (n) {
        var von = datum(feld("von" + n)), bis = datum(feld("bis" + n)), zahl = 0, angebote = [];
        var tab = neu("table", "", "preise");
        tab.appendChild(neu("caption", "Vom " + (feld("von" + n) || "?") + " bis " + (feld("bis" + n) || "?")));
        var tb = tab.appendChild(neu("tbody"));
        for (var i = 1; i < 9; i++) {
          var name = feld("w" + n + "_name" + i), roh = feld("w" + n + "_preis" + i), menge = feld("w" + n + "_menge" + i);
          if (!name && !roh) continue;
          var ok = name && menge && preis(roh);
          if (!ok) probleme.push(n + ". Woche, Angebot " + i + " (" + (name || "ohne Namen") + "): Name, Menge oder Preis fehlt oder ist unklar. Das Angebot fehlt dann auf der Startseite.");
          else angebote.push({ name: name, menge: menge, preis: preis(roh), zusatz: feld("w" + n + "_zusatz" + i) });
          var tr = tb.appendChild(neu("tr")), th = tr.appendChild(neu("th", name || "ohne Namen"));
          th.scope = "row";
          if (feld("w" + n + "_zusatz" + i)) th.appendChild(neu("small", feld("w" + n + "_zusatz" + i)));
          tr.appendChild(neu("td", menge || "?"));
          tr.appendChild(neu("td", preis(roh) || roh || "?"));
          zahl++;
        }
        if (!zahl) return;
        raster.appendChild(tab);
        var tage = von && bis ? Math.round((bis - von) / 864e5) : -1;
        if (tage < 0 || tage > 14) probleme.push(n + ". Woche: Der Zeitraum fehlt oder ist unklar. Schreibweise: 12.01.2027. Die Woche fehlt sonst auf der Startseite.");
        else {
          if (tage > 6) probleme.push(n + ". Woche: Der Zeitraum ist länger als eine Woche. Ist das gewollt?");
          if (bis < heute) probleme.push(n + ". Woche: Der Zeitraum ist schon vorbei.");
          enden.push([von, bis]);
          if (angebote.length) wochen.push({ von: iso(von), bis: iso(bis), angebote: angebote });
        }
      });
      if (enden.length === 2 && enden[0][1] >= enden[1][0]) probleme.push("Die beiden Wochen überschneiden sich.");
      [1, 2, 3].forEach(function (i) {
        if (feld("warm" + i + "_wann") && feld("warm" + i + "_name")) immer.push({ wann: feld("warm" + i + "_wann"), name: feld("warm" + i + "_name") });
      });
      if (feld("hinweis")) box.appendChild(neu("p", feld("hinweis"), "wichtig"));
    }
    var liste = $("probleme");
    liste.textContent = "";
    probleme.forEach(function (t) { liste.appendChild(neu("li", t)); });
    $("probleme-box").hidden = !probleme.length;
    window.INSTAGRAM({ wochen: wochen, immer: immer, hinweis: feld("hinweis") ? [feld("hinweis")] : [] });
    $("pruefung").hidden = false;
  }

  function gewaehlt(f) {
    datei = null;
    $("pruefung").hidden = true;
    $("senden").disabled = true;
    melde("");
    window.INSTAGRAM(f ? null : window.WOCHENBLATT);
    if (!f) return;
    if (f.size > MAX_MB * 1048576) return melde("Die Datei ist größer als " + MAX_MB + " MB.", "fehler");
    f.arrayBuffer().then(function (puffer) {
      var b = new Uint8Array(puffer);
      if (String.fromCharCode.apply(null, b.subarray(0, 5)) !== "%PDF-") return melde("Das ist keine PDF-Datei. Bitte wählen Sie das Wochenblatt als PDF.", "fehler");
      return lesen(b).then(function (w) { pruefen(w); }, function () { pruefen({}); }).then(function () {
        datei = b;
        $("senden").disabled = false;
      });
    }).catch(function () { melde("Die Datei ließ sich nicht öffnen. Bitte wählen Sie sie noch einmal aus.", "fehler"); });
  }

  /* ---------- GitHub ---------- */
  function Fehler(text) { this.text = text; }
  function anfrage(repo, schluessel, pfad, optionen) {
    var o = optionen || {};
    o.headers = { Accept: "application/vnd.github+json", Authorization: "Bearer " + schluessel, "X-GitHub-Api-Version": "2022-11-28" };
    o.cache = "no-store";
    o.credentials = "omit";
    return fetch(API + repo + pfad, o).catch(function () {
      throw new Fehler("GitHub ist gerade nicht erreichbar. Prüfen Sie die Internetverbindung und versuchen Sie es noch einmal.");
    });
  }
  function base64(b) {
    var s = "";
    for (var i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
    return btoa(s);
  }
  function gitSha(b) {
    var kopf = new TextEncoder().encode("blob " + b.length + "\0"), alles = new Uint8Array(kopf.length + b.length);
    alles.set(kopf);
    alles.set(b, kopf.length);
    return crypto.subtle.digest("SHA-1", alles).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    });
  }
  function ablauf(status) {
    if (status === 401) return new Fehler("GitHub kennt diesen Zugangsschlüssel nicht. Er ist falsch eingegeben oder abgelaufen.");
    if (status === 403) return new Fehler("Dem Zugangsschlüssel fehlt die Berechtigung „Contents: Read and write“, oder es gab zu viele Versuche.");
    if (status === 404) return new Fehler("Repository nicht gefunden, oder der Zugangsschlüssel gilt nicht dafür. Schreibweise: name/repository");
    if (status === 409) return new Fehler("Auf GitHub wurde gerade etwas geändert. Bitte versuchen Sie es noch einmal.");
    return new Fehler("GitHub hat das Hochladen abgelehnt (Fehler " + status + "). Bitte versuchen Sie es später noch einmal.");
  }
  /* Legt eine Datei an oder ersetzt sie, liefert die Kennung der Änderung */
  function schreiben(repo, schluessel, ziel, b, nachricht, gleich) {
    var ordner = ziel.indexOf("/") < 0 ? "" : "/" + ziel.slice(0, ziel.lastIndexOf("/"));
    return anfrage(repo, schluessel, "").then(function (r) {
      if (!r.ok) throw ablauf(r.status);
      return anfrage(repo, schluessel, "/contents" + ordner);
    }).then(function (r) {
      if (r.status === 404) return [];
      if (!r.ok) throw ablauf(r.status);
      return r.json();
    }).then(function (liste) {
      var alt = (Array.isArray(liste) ? liste : []).filter(function (x) { return x.path === ziel; })[0];
      return gitSha(b).then(function (sha) {
        if (alt && alt.sha === sha) {
          var f = new Fehler(gleich);
          f.unveraendert = true;
          throw f;
        }
        var daten = { message: nachricht, content: base64(b) };
        if (alt) daten.sha = alt.sha;
        return anfrage(repo, schluessel, "/contents/" + ziel, { method: "PUT", body: JSON.stringify(daten) });
      });
    }).then(function (r) {
      /* 404 beim Schreiben: Repository sichtbar, aber kein Schreibrecht */
      if (!r.ok) throw ablauf(r.status === 404 ? 403 : r.status);
      return r.json();
    }).then(function (j) { return j.commit.sha; });
  }
  function verfolgen(repo, schluessel, commit, n) {
    if (n >= VERSUCHE) return Promise.resolve({ stand: "offen" });
    return warte(PAUSE).then(function () {
      return anfrage(repo, schluessel, "/actions/workflows/wochenblatt.yml/runs?head_sha=" + commit);
    }).then(function (r) {
      return r.ok ? r.json() : null;
    }, function () { return { workflow_runs: [] }; }).then(function (j) {
      if (!j) return { stand: "offen" };
      var lauf = j.workflow_runs[0];
      if (lauf && lauf.status === "completed") return { stand: lauf.conclusion === "success" ? "fertig" : "fehler", link: lauf.html_url };
      return verfolgen(repo, schluessel, commit, n + 1);
    });
  }

  function text(b) { return new TextEncoder().encode(b); }
  /* Liest eine Textdatei aus dem Repository */
  function holen(repo, schluessel, pfad) {
    return anfrage(repo, schluessel, "/contents/" + pfad).then(function (r) {
      if (!r.ok) throw ablauf(r.status);
      return r.json();
    }).then(function (j) {
      var roh = atob(j.content.replace(/\s/g, "")), b = new Uint8Array(roh.length);
      for (var i = 0; i < roh.length; i++) b[i] = roh.charCodeAt(i);
      return new TextDecoder().decode(b);
    });
  }

  /* ---------- Zugang ---------- */
  function zugang(bereich) {
    var repo = $("repo").value.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/(\.git)?\/*$/, "");
    var schluessel = $("schluessel").value.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { $("repo").focus(); melde("Bitte geben Sie oben das Repository so ein: name/repository", "fehler", bereich); return null; }
    if (!/^[\x21-\x7e]+$/.test(schluessel)) { $("schluessel").focus(); melde("Bitte geben Sie oben den Zugangsschlüssel ein.", "fehler", bereich); return null; }
    return { repo: repo, schluessel: schluessel };
  }
  function sperren(an) {
    laeuft = an;
    $("senden").disabled = an || !datei;
    $("hinweis-senden").disabled = an;
    $("zeiten-senden").disabled = an;
    $("jobs-senden").disabled = an;
    $("pdf").disabled = an;
  }
  function fehlertext(f) {
    return f instanceof Fehler ? f.text : "Das hat nicht geklappt. Laden Sie die Seite neu und versuchen Sie es noch einmal.";
  }

  /* ---------- Wochenblatt veröffentlichen ---------- */
  function wochenblattSenden() {
    if (!datei) return melde("Bitte wählen Sie zuerst die PDF aus.", "fehler");
    var z = zugang("meldung");
    if (!z) return;
    sperren(true);
    melde("Die PDF wird hochgeladen …");
    schreiben(z.repo, z.schluessel, PDF_ZIEL, datei, "Neues Wochenblatt über die Website hochgeladen",
      "Genau diese PDF ist schon hochgeladen. Es wurde nichts geändert.").then(function (commit) {
      melde("Hochgeladen. Bild und Preisliste werden jetzt erzeugt, das dauert etwa ein bis zwei Minuten …");
      return verfolgen(z.repo, z.schluessel, commit, 0).then(function (s) {
        if (s.stand === "fertig") melde("Fertig. Das neue Wochenblatt ist in wenigen Minuten auf der Website zu sehen. Bitte prüfen Sie dort noch einmal die Preise.", "gut");
        else if (s.stand === "fehler") melde("Die PDF ist hochgeladen, aber das Umwandeln hat nicht geklappt. Auf der Website steht noch das alte Wochenblatt.", "fehler");
        else melde("Die PDF ist hochgeladen. Ob das Umwandeln geklappt hat, ließ sich nicht abfragen. Bitte sehen Sie in ein paar Minuten auf der Website nach.");
        if (s.stand === "fehler" && /^https:\/\/github\.com\//.test(s.link || "")) {
          var a = neu("a", "Fehlermeldung auf GitHub ansehen");
          a.href = s.link; a.target = "_blank"; a.rel = "noopener noreferrer";
          $("meldung").appendChild(document.createElement("br"));
          $("meldung").appendChild(a);
        }
      });
    }).catch(function (f) { melde(fehlertext(f), "fehler"); }).then(function () { sperren(false); });
  }

  /* ---------- Hinweisbalken ---------- */
  function hinweisLesen() {
    return {
      aktiv: $("hinweis-aktiv").checked,
      text: $("hinweis-text").value.replace(/\s+/g, " ").trim(),
      von: $("hinweis-von").value,
      bis: $("hinweis-bis").value
    };
  }
  function heuteIso() { return iso(new Date()); }
  function iso(d) {
    var z = function (n) { return ("0" + n).slice(-2); };
    return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate());
  }
  function hinweisVorschau() {
    var h = hinweisLesen(), vorbei = h.bis && h.bis < heuteIso();
    $("hinweis-vorschau").hidden = !(h.aktiv && h.text && !vorbei);
    $("hinweis-vorschau").firstElementChild.textContent = h.text;
    $("hinweis-aus").hidden = !$("hinweis-vorschau").hidden;
    $("hinweis-aus").textContent = !h.aktiv ? "Der Hinweis ist ausgeschaltet und wird nicht angezeigt."
      : !h.text ? "Ohne Text wird kein Hinweis angezeigt." : "Der letzte geschlossene Tag ist vorbei. Der Hinweis wird nicht mehr angezeigt.";
  }
  function hinweisSenden() {
    var b = "hinweis-meldung", h = hinweisLesen();
    if (h.aktiv && !h.text) { $("hinweis-text").focus(); return melde("Bitte geben Sie einen Text ein oder schalten Sie den Hinweis aus.", "fehler", b); }
    if (!h.von !== !h.bis) return melde("Bitte füllen Sie beide Tage aus oder lassen Sie beide leer.", "fehler", b);
    if (h.von > h.bis) return melde("Der letzte Tag liegt vor dem ersten.", "fehler", b);
    if (h.aktiv && h.bis && h.bis < heuteIso()) return melde("Der letzte geschlossene Tag ist schon vorbei. Bitte ändern oder leeren Sie die beiden Tage.", "fehler", b);
    var z = zugang(b);
    if (!z) return;
    var inhalt = "/* Gelber Hinweisbalken. Wird über die Seite „Einstellungen“ geändert. */\nwindow.HINWEIS = " + JSON.stringify(h, null, 2) + ";\n";
    sperren(true);
    melde("Der Hinweis wird gespeichert …", "", b);
    schreiben(z.repo, z.schluessel, HINWEIS_ZIEL, text(inhalt), h.aktiv ? "Hinweis geändert" : "Hinweis ausgeschaltet",
      "Der Hinweis ist schon genau so gespeichert. Es wurde nichts geändert.").then(function () {
      melde(h.aktiv ? "Gespeichert. Der Hinweis ist in wenigen Minuten auf der Website zu sehen." : "Gespeichert. Der Hinweis verschwindet in wenigen Minuten von der Website.", "gut", b);
    }).catch(function (f) { melde(fehlertext(f), "fehler", b); }).then(function () { sperren(false); });
  }

  /* ---------- Öffnungszeiten ---------- */
  function gross(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function zeitenAufbauen() {
    var alt = (window.METZGEREI || {}).oeffnungszeiten || {}, box = $("zeiten-tage");
    WOCHE.forEach(function (tag) {
      var z = alt[tag], reihe = box.appendChild(neu("div", "", "zeiten-reihe"));
      reihe.setAttribute("role", "group");
      reihe.setAttribute("aria-label", gross(tag));
      var haken = document.createElement("input"), l = reihe.appendChild(neu("label", "", "haken"));
      haken.type = "checkbox";
      haken.id = "offen-" + tag;
      haken.checked = !!z;
      l.appendChild(haken);
      l.appendChild(document.createTextNode(gross(tag)));
      var uhr = reihe.appendChild(neu("div", "", "zeiten-uhr"));
      ["von", "bis"].forEach(function (n, i) {
        var f = document.createElement("input");
        f.type = "time";
        f.id = n + "-" + tag;
        f.setAttribute("aria-label", gross(tag) + (i ? " bis" : " von"));
        f.value = z ? z[i] : i ? "17:00" : "08:00";
        uhr.appendChild(neu("span", n));
        uhr.appendChild(f);
      });
      var zu = reihe.appendChild(neu("span", tag === "sonntag" ? "geschlossen" : "Ruhetag", "zeiten-zu"));
      function zeigen() { uhr.hidden = !haken.checked; zu.hidden = haken.checked; }
      reihe.addEventListener("input", function () { zeigen(); melde("", "", "zeiten-meldung"); });
      zeigen();
    });
  }
  function zeitenSenden() {
    var b = "zeiten-meldung", neuZ = {}, fehler = "", ids = "", offen = 0;
    WOCHE.forEach(function (tag) {
      neuZ[tag] = null;
      if (!$("offen-" + tag).checked) return;
      var von = $("von-" + tag).value.slice(0, 5), bis = $("bis-" + tag).value.slice(0, 5);
      offen++;
      neuZ[tag] = [von, bis];
      if (fehler) return;
      if (!von || !bis) fehler = gross(tag) + ": Bitte beide Uhrzeiten eintragen oder den Haken entfernen.";
      else if (von >= bis) fehler = gross(tag) + ": Die Schließzeit muss nach der Öffnungszeit liegen.";
      if (fehler) ids = (von ? "bis-" : "von-") + tag;
    });
    if (!offen) fehler = "Es ist kein Tag geöffnet. Für Urlaub nutzen Sie bitte den gelben Hinweis.";
    if (fehler) { if (ids) $(ids).focus(); return melde(fehler, "fehler", b); }
    var z = zugang(b);
    if (!z) return;
    var js = "/* Öffnungszeiten. Werden über die Seite „Einstellungen“ geändert.\n   Geschlossene Tage: null */\nwindow.METZGEREI = {\n  oeffnungszeiten: {\n" +
      WOCHE.map(function (t) { return "    " + t + ": " + (neuZ[t] ? '["' + neuZ[t].join('", "') + '"]' : "null"); }).join(",\n") + "\n  }\n};\n";
    var nachricht = "Öffnungszeiten geändert", geaendert = false, offenGeblieben = [];
    /* true: gespeichert, false: war schon so */
    function ablegen(ziel, inhalt) {
      return schreiben(z.repo, z.schluessel, ziel, text(inhalt), nachricht, "").then(function () { geaendert = true; }, function (f) {
        if (!f.unveraendert) throw f;
      });
    }
    sperren(true);
    melde("Die Öffnungszeiten werden gespeichert …", "", b);
    var kette = ablegen(ZEITEN_ZIEL, js);
    /* Feste Tabellen in den Seiten, für Suchmaschinen und Browser ohne JavaScript */
    ZEITEN_SEITEN.forEach(function (seite) {
      kette = kette.then(function () {
        return holen(z.repo, z.schluessel, seite).then(function (html) {
          var treffer = 0;
          WOCHE.forEach(function (t) {
            html = html.replace(new RegExp('(<tr data-tag="' + t + '">[\\s\\S]*?<td>)[^<]*(</td>)'), function (_, a, e) {
              treffer++;
              return a + (neuZ[t] ? neuZ[t][0] + " – " + neuZ[t][1] + " Uhr" : t === "sonntag" ? "geschlossen" : "Ruhetag") + e;
            });
          });
          if (treffer !== 7) throw new Fehler("");
          return ablegen(seite, html);
        }).catch(function () { offenGeblieben.push(seite); });
      });
    });
    kette.then(function () {
      if (offenGeblieben.length) melde("Gespeichert. Balken und Tabellen zeigen in wenigen Minuten die neuen Zeiten. Nur der fest hinterlegte Text für Suchmaschinen ließ sich nicht ändern (" + offenGeblieben.join(", ") + "). Speichern Sie bitte noch einmal.", "", b);
      else if (!geaendert) melde("Die Öffnungszeiten sind schon genau so gespeichert. Es wurde nichts geändert.", "", b);
      else melde("Gespeichert. In wenigen Minuten zeigt die ganze Website die neuen Öffnungszeiten.", "gut", b);
    }).catch(function (f) { melde(fehlertext(f), "fehler", b); }).then(function () { sperren(false); });
  }

  /* ---------- Jobs ---------- */
  var JOBS_ZIEL = "assets/js/stellen.js", JOBS_PDF = "assets/jobs/", JOBS_SEITEN = [["karriere.html", "karten"], ["index.html", "band"]];
  var JOB_FELDER = [
    ["titel", "Bezeichnung", "Am besten mit (m/w/d), zum Beispiel Metzger*in (m/w/d)", 1],
    ["umfang", "Umfang", "Zum Beispiel Vollzeit oder Teilzeit", 1],
    ["beginn", "Beginn", "Zum Beispiel Ab sofort", 1],
    ["arbeitszeit", "Arbeitszeit", "Zum Beispiel Dienstag bis Freitag", 1],
    ["einleitung", "Einleitung", "", 3],
    ["aufgaben", "Aufgaben", "Ein Punkt je Zeile", 4],
    ["profil", "Profil", "Ein Punkt je Zeile", 4],
    ["angebot", "Das bieten wir", "Ein Punkt je Zeile", 6]
  ];
  var JOB_LISTEN = ["aufgaben", "profil", "angebot"], jobs = [], jobNr = 0, jobsStand = "";

  function jobHinzu(s, offen) {
    var nr = ++jobNr, box = $("jobs-liste").appendChild(neu("details", "", "job-form")), kopf = box.appendChild(neu("summary"));
    var name = kopf.appendChild(neu("b")), stand = kopf.appendChild(neu("span")), innen = box.appendChild(neu("div")), job = { box: box, weg: false, felder: {} };
    var l = innen.appendChild(neu("label", "", "haken"));
    job.aktiv = document.createElement("input");
    job.aktiv.type = "checkbox";
    job.aktiv.checked = !!s.aktiv;
    l.appendChild(job.aktiv);
    l.appendChild(document.createTextNode("Auf der Website anzeigen"));
    JOB_FELDER.forEach(function (d) {
      var id = "job" + nr + "-" + d[0], beschriftung = innen.appendChild(neu("label", d[1])), f = document.createElement(d[3] > 1 ? "textarea" : "input");
      beschriftung.htmlFor = f.id = id;
      if (d[3] > 1) f.rows = d[3]; else { f.type = "text"; f.maxLength = 120; f.autocomplete = "off"; }
      f.value = Array.isArray(s[d[0]]) ? s[d[0]].join("\n") : s[d[0]] || "";
      innen.appendChild(f);
      if (d[2]) { var hilfe = innen.appendChild(neu("p", d[2], "klein")); hilfe.id = id + "-hilfe"; f.setAttribute("aria-describedby", hilfe.id); }
      job.felder[d[0]] = f;
    });
    var reihe = innen.appendChild(neu("div", "", "knoepfe")), laden = reihe.appendChild(neu("button", "PDF herunterladen", "knopf zweit"));
    var loeschen = reihe.appendChild(neu("button", "Stelle löschen", "knopf zweit"));
    loeschen.type = laden.type = "button";
    laden.addEventListener("click", function () { jobPdfLaden(job, laden); });
    var zurueck = box.parentNode.insertBefore(neu("p", "", "job-weg"), box.nextSibling), zText = zurueck.appendChild(neu("span")), zKnopf = zurueck.appendChild(neu("button", "Rückgängig", "knopf zweit"));
    zKnopf.type = "button";
    zurueck.hidden = true;
    function zeigen() {
      name.textContent = job.felder.titel.value.trim() || "Neue Stelle";
      stand.textContent = job.aktiv.checked ? "sichtbar" : "ausgeblendet";
      box.hidden = job.weg;
      zurueck.hidden = !job.weg;
      zText.textContent = "„" + name.textContent + "“ wird beim Speichern gelöscht.";
    }
    innen.addEventListener("input", function () { zeigen(); melde("", "", "jobs-meldung"); });
    loeschen.addEventListener("click", function () { job.weg = true; zeigen(); melde("", "", "jobs-meldung"); zKnopf.focus(); });
    zKnopf.addEventListener("click", function () { job.weg = false; zeigen(); kopf.focus(); });
    job.zurueck = zurueck;
    box.open = !!offen;
    zeigen();
    jobs.push(job);
    return job;
  }
  function jobsAufbauen() {
    var alt = Array.isArray(window.STELLEN) ? window.STELLEN : [];
    jobsStand = JSON.stringify(alt);
    alt.forEach(function (s) { jobHinzu(s); });
    $("jobs-neu").addEventListener("click", function () {
      /* Leistungen der ersten Stelle übernehmen, sie sind meist gleich */
      var erste = jobs.filter(function (j) { return !j.weg; })[0];
      jobHinzu({ aktiv: true, beginn: "Ab sofort", angebot: erste ? erste.felder.angebot.value.split("\n") : [] }, true).felder.titel.focus();
      melde("", "", "jobs-meldung");
    });
  }
  function jobLesen(j) {
    var s = { aktiv: j.aktiv.checked };
    JOB_FELDER.forEach(function (d) {
      var v = j.felder[d[0]].value;
      s[d[0]] = JOB_LISTEN.indexOf(d[0]) > -1
        ? v.split("\n").map(function (z) { return z.replace(/^\s*[•*–-]\s+/, "").replace(/\s+/g, " ").trim(); }).filter(Boolean)
        : v.replace(/\s+/g, " ").trim();
    });
    return s;
  }
  function jobPdf(x) {
    return window.STELLENPDF(x.s, x.id).catch(function (f) {
      throw new Fehler(f && f.zuLang ? "„" + x.s.titel + "“: Der Text passt nicht auf eine Seite. Bitte kürzen Sie ihn, sonst lässt sich die PDF nicht erstellen."
        : "Die PDF zu „" + x.s.titel + "“ ließ sich nicht erstellen. Laden Sie die Seite neu und versuchen Sie es noch einmal.");
    });
  }
  /* PDF aus den aktuellen Eingaben, ohne etwas zu veröffentlichen */
  function jobPdfLaden(job, knopf) {
    var b = "jobs-meldung", ziel = null, liste = jobs.filter(function (j) { return !j.weg; }).map(function (j) {
      var s = jobLesen(j);
      if (j === job) { s.aktiv = true; ziel = s; }
      return s;
    });
    if (!ziel.titel) { job.felder.titel.focus(); return melde("Bitte geben Sie zuerst eine Bezeichnung ein.", "fehler", b); }
    var x = window.JOBS.mitKennung(liste).filter(function (x) { return x.s === ziel; })[0];
    knopf.disabled = true;
    melde("", "", b);
    jobPdf(x).then(function (bytes) {
      var a = document.createElement("a"), url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      a.href = url;
      a.download = "Stellenangebot-" + x.id.replace("stelle-", "") + ".pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    }).catch(function (f) { melde(fehlertext(f), "fehler", b); }).then(function () { knopf.disabled = false; });
  }
  /* Entfernt PDFs von Stellen, die es nicht mehr gibt oder die ausgeblendet sind */
  function jobPdfsAufraeumen(z, behalten) {
    return anfrage(z.repo, z.schluessel, "/contents/" + JOBS_PDF.slice(0, -1)).then(function (r) {
      if (r.status === 404) return [];
      if (!r.ok) throw ablauf(r.status);
      return r.json();
    }).then(function (liste) {
      return (Array.isArray(liste) ? liste : []).filter(function (d) {
        return /^assets\/jobs\/stelle-[a-z0-9-]+\.pdf$/.test(d.path) && behalten.indexOf(d.path) < 0;
      }).reduce(function (kette, d) {
        return kette.then(function () {
          return anfrage(z.repo, z.schluessel, "/contents/" + d.path, { method: "DELETE", body: JSON.stringify({ message: "Alte PDF zu einer Stelle entfernt", sha: d.sha }) });
        }).then(function (r) { if (!r.ok) throw ablauf(r.status); });
      }, Promise.resolve());
    });
  }
  function jobsSenden() {
    var b = "jobs-meldung", leer = jobs.filter(function (j) { return !j.weg && !j.felder.titel.value.trim(); })[0];
    if (leer) { leer.box.open = true; leer.felder.titel.focus(); return melde("Bitte geben Sie eine Bezeichnung ein oder löschen Sie die Stelle.", "fehler", b); }
    var z = zugang(b), liste = jobs.filter(function (j) { return !j.weg; }).map(jobLesen), daten = "", geaendert = false, offenGeblieben = [], pdfs = [], rest = false;
    if (!z) return;
    function ablegen(ziel, bytes) {
      return schreiben(z.repo, z.schluessel, ziel, bytes, "Jobs geändert", "").then(function () { geaendert = true; }, function (f) {
        if (!f.unveraendert) throw f;
      });
    }
    sperren(true);
    melde("Die PDFs werden erstellt …", "", b);
    var kette = window.JOBS.mitKennung(liste).reduce(function (k, x) {
      return k.then(function () { return jobPdf(x); }).then(function (bytes) {
        return gitSha(bytes).then(function (sha) {
          x.s.pdf = JOBS_PDF + x.id + ".pdf?v=" + sha.slice(0, 10);
          pdfs.push({ ziel: JOBS_PDF + x.id + ".pdf", bytes: bytes });
        });
      });
    }, Promise.resolve()).then(function () {
      daten = JSON.stringify(liste);
      melde("Die Jobs werden gespeichert …", "", b);
      /* Zuerst prüfen, ob diese Seite noch den aktuellen Stand zeigt. Sonst gingen neuere Änderungen verloren. */
      return holen(z.repo, z.schluessel, JOBS_ZIEL);
    }).then(function (alt) {
      var stand = null;
      try { stand = JSON.stringify(JSON.parse(alt.slice(alt.indexOf("window.STELLEN = ") + 17).replace(/;\s*$/, ""))); } catch (e) { /* unlesbar: neu schreiben */ }
      if (stand !== null && stand !== jobsStand && stand !== daten) throw new Fehler("Die Jobs wurden inzwischen geändert, und diese Seite zeigt noch den alten Stand. Es wurde nichts gespeichert. Laden Sie die Seite in etwa zehn Minuten neu.");
      /* PDFs vor der Liste, damit kein Link ins Leere führt */
      return pdfs.reduce(function (k, p) { return k.then(function () { return ablegen(p.ziel, p.bytes); }); }, Promise.resolve());
    }).then(function () {
      return ablegen(JOBS_ZIEL, text("/* Stellenangebote. Werden über die Seite „Einstellungen“ geändert. */\nwindow.STELLEN = " + JSON.stringify(liste, null, 2) + ";\n"));
    }).then(function () { jobsStand = daten; });
    /* Fest hinterlegter Text in den Seiten, für Suchmaschinen und Browser ohne JavaScript */
    JOBS_SEITEN.forEach(function (x) {
      kette = kette.then(function () {
        return holen(z.repo, z.schluessel, x[0]).then(function (html) {
          var treffer = 0, neuHtml = html.replace(/(<!-- Stellen Anfang -->)[\s\S]*?(<!-- Stellen Ende -->)/, function (_, a, e) {
            treffer++;
            return a + window.JOBS[x[1]](liste) + e;
          });
          if (!treffer) throw new Fehler("");
          return ablegen(x[0], text(neuHtml));
        }).catch(function () { offenGeblieben.push(x[0]); });
      });
    });
    kette.then(function () {
      return jobPdfsAufraeumen(z, pdfs.map(function (p) { return p.ziel; })).catch(function () { rest = true; });
    }).then(function () {
      jobs = jobs.filter(function (j) { if (j.weg) { j.box.remove(); j.zurueck.remove(); } return !j.weg; });
      if (offenGeblieben.length) melde("Gespeichert. Die Website zeigt in wenigen Minuten die neuen Jobs. Nur der fest hinterlegte Text für Suchmaschinen ließ sich nicht ändern (" + offenGeblieben.join(", ") + "). Speichern Sie bitte noch einmal.", "", b);
      else if (rest) melde("Gespeichert. Nur die PDF einer gelöschten oder ausgeblendeten Stelle ließ sich nicht entfernen. Speichern Sie bitte noch einmal.", "", b);
      else if (!geaendert) melde("Die Jobs sind schon genau so gespeichert. Es wurde nichts geändert.", "", b);
      else melde("Gespeichert. In wenigen Minuten sind die Änderungen und die PDFs auf der Website zu sehen.", "gut", b);
    }).catch(function (f) { melde(fehlertext(f), "fehler", b); }).then(function () { sperren(false); });
  }

  document.addEventListener("DOMContentLoaded", function () {
    zeitenAufbauen();
    jobsAufbauen();
    var h = window.HINWEIS || {};
    $("hinweis-aktiv").checked = !!h.aktiv;
    $("hinweis-text").value = h.text || "";
    $("hinweis-von").value = h.von || "";
    $("hinweis-bis").value = h.bis || "";
    ["hinweis-aktiv", "hinweis-text", "hinweis-von", "hinweis-bis"].forEach(function (id) {
      $(id).addEventListener("input", function () { hinweisVorschau(); melde("", "", "hinweis-meldung"); });
    });
    hinweisVorschau();
    $("pdf").addEventListener("change", function () { gewaehlt(this.files[0]); });
    $("formular").addEventListener("submit", function (e) {
      e.preventDefault();
      if (laeuft) return;
      if (e.submitter === $("hinweis-senden")) hinweisSenden();
      else if (e.submitter === $("zeiten-senden")) zeitenSenden();
      else if (e.submitter === $("jobs-senden")) jobsSenden();
      else if (e.submitter === $("senden")) wochenblattSenden();
    });
    /* Eingabetaste soll nichts versehentlich veröffentlichen */
    $("formular").addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.tagName === "INPUT") e.preventDefault();
    });
    window.addEventListener("beforeunload", function (e) { if (laeuft) e.preventDefault(); });
    if ($("pdf").files[0]) gewaehlt($("pdf").files[0]);
    else window.INSTAGRAM(window.WOCHENBLATT);
  });
})();
