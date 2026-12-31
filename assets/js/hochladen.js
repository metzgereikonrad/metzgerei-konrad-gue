/* Interne Seite „Einstellungen“: Wochenblatt, gelber Hinweis, Öffnungszeiten, Artikel und Jobs,
   alles über die GitHub-Schnittstelle. Der Zugangsschlüssel geht nur an GitHub und wird hier nicht gespeichert. */
(function () {
  "use strict";
  var API = "https://api.github.com/repos/", PDF_ZIEL = "assets/wochenblatt/wochenblatt.pdf", HINWEIS_ZIEL = "assets/js/hinweis.js";
  var ZEITEN_ZIEL = "assets/js/einstellungen.js", ZEITEN_SEITEN = ["index.html", "kontakt.html"];
  var WOCHE = ["montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag", "sonntag"];
  var MAX_MB = 20, PAUSE = 5000, VERSUCHE = 60;
  var datei = null, laeuft = false, ungespeichert = {};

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
    var teil = m.closest(".bereich");
    if (teil && (art === "gut" || /Es wurde nichts geändert\.$/.test(text) && art !== "fehler")) delete ungespeichert[teil.dataset.bereich];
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
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !/^[\x21-\x7e]+$/.test(schluessel)) $("zugang").open = true;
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
    if ($("waren-senden")) $("waren-senden").disabled = an;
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

  /* ---------- Artikel und Preise ---------- */
  var WAREN_ZIEL = "assets/js/waren.js", warenStand = "", warenNr = 0;
  var WAREN_KOPF = "/* Ware für die Seite „Click & Collect“. Wird über die Seite „Einstellungen“ geändert.\n   Auch der Bestellserver liest diese Datei. */\nwindow.WAREN = ";
  /* Liest window.NAME = { ... } auch dann, wenn die Datei von Hand geschrieben ist */
  function jsLesen(js, name) {
    var zeichen = '"(?:\\\\.|[^"\\\\])*"';
    js = js.replace(new RegExp(zeichen + "|/\\*[\\s\\S]*?\\*/|//[^\\n]*", "g"), function (m) { return m[0] === '"' ? m : " "; });
    var t = new RegExp("window\\." + name + "\\s*=\\s*(\\{[\\s\\S]*\\})\\s*;?\\s*$").exec(js);
    if (!t) throw new Error("unlesbar");
    return JSON.parse(t[1].replace(new RegExp(zeichen + "|[A-Za-z_$][\\w$]*(?=\\s*:)|,(?=\\s*[}\\]])", "g"), function (m) { return m[0] === '"' ? m : m === "," ? "" : '"' + m + '"'; }));
  }
  function zahlText(n) { return n.toFixed(2).replace(".", ","); }
  function feld(eltern, beschriftung, art, wert, hilfe) {
    var id = "ware-" + ++warenNr, l = neu("label", beschriftung), f = document.createElement(art === "textarea" || art === "select" ? art : "input");
    l.htmlFor = f.id = id;
    if (art === "textarea") f.rows = 3; else if (art !== "select") { f.type = art; f.autocomplete = "off"; }
    if (art === "number") { f.min = 1; f.step = 1; f.inputMode = "numeric"; }
    var kasten = eltern.appendChild(neu("div"));
    kasten.appendChild(l);
    kasten.appendChild(f);
    if (hilfe) { var p = kasten.appendChild(neu("p", hilfe, "klein")); p.id = id + "-hilfe"; f.setAttribute("aria-describedby", p.id); }
    f.value = wert === undefined || wert === null ? "" : wert;
    f.kasten = kasten;
    return f;
  }
  function kleinerKnopf(eltern, text, was) {
    var k = eltern.appendChild(neu("button", text, "knopf zweit"));
    k.type = "button";
    k.addEventListener("click", was);
    return k;
  }
  /* Verschiebt einen Artikel oder eine Gruppe an der nächsten nicht gelöschten Stelle vorbei */
  function verschieben(x, hoch, knopf) {
    var n = x;
    do { n = hoch ? n.previousElementSibling : n.nextElementSibling; } while (n && (!n.daten || n.daten.weg));
    if (!n) return;
    x.parentNode.insertBefore(x, hoch ? n : n.nextElementSibling);
    knopf.focus();
    melde("", "", "waren-meldung");
  }
  function artikelHinzu(liste, a, offen) {
    var box = liste.appendChild(neu("div", "", "w-artikel")), d = box.daten = { weg: false, box: box };
    var zeile = box.appendChild(neu("div", "", "w-zeile")), l = zeile.appendChild(neu("label", "", "haken"));
    d.aktiv = l.appendChild(document.createElement("input"));
    d.aktiv.type = "checkbox";
    d.aktiv.checked = a.aktiv !== false;
    var titel = zeile.appendChild(neu("span", "", "w-name")), einheit;
    d.preis = zeile.appendChild(document.createElement("input"));
    d.preis.type = "text";
    d.preis.inputMode = "decimal";
    d.preis.autocomplete = "off";
    d.preis.maxLength = 9;
    d.preis.value = a.preis ? zahlText(a.preis) : "";
    einheit = zeile.appendChild(neu("span"));
    d.details = box.appendChild(document.createElement("details"));
    d.details.appendChild(neu("summary", "Bearbeiten"));
    var innen = d.details.appendChild(neu("div"));
    d.name = feld(innen, "Name", "text", a.name);
    d.info = feld(innen, "Zusatz", "text", a.info, "Steht klein unter dem Namen, zum Beispiel Rind und Schwein. Kann leer bleiben.");
    d.name.maxLength = d.info.maxLength = 80;
    var zwei = innen.appendChild(neu("div", "", "w-felder"));
    d.je = feld(zwei, "Preis gilt je", "select");
    ["kg", "100 g", "Stück"].forEach(function (x) { d.je.appendChild(neu("option", x)).value = x; });
    d.je.value = a.je || "kg";
    d.inhalt = feld(zwei, "Füllmenge in Gramm", "number", a.inhalt, "Nur bei Dosen und Gläsern. Daraus entsteht der Preis je Kilo.");
    d.start = feld(zwei, "", "number", a.start, "So viel liegt nach dem ersten Klick im Warenkorb.");
    d.schritt = feld(zwei, "", "number", a.schritt, "So viel kommt mit jedem Klick auf Plus dazu.");
    d.zutaten = feld(innen, "Zutaten und Allergene", "textarea", a.zutaten, "Erscheint auf der Website zum Aufklappen. Kann leer bleiben.");
    d.zutaten.maxLength = 1500;
    var reihe = innen.appendChild(neu("div", "", "w-knoepfe"));
    kleinerKnopf(reihe, "Nach oben", function () { verschieben(box, true, this); });
    kleinerKnopf(reihe, "Nach unten", function () { verschieben(box, false, this); });
    kleinerKnopf(reihe, "Artikel löschen", function () { d.weg = true; zeigen(); melde("", "", "waren-meldung"); zKnopf.focus(); });
    var zurueck = box.appendChild(neu("p", "", "job-weg w-weg")), zText = zurueck.appendChild(neu("span")), zKnopf = kleinerKnopf(zurueck, "Rückgängig", function () { d.weg = false; zeigen(); d.preis.focus(); });
    function zeigen() {
      var name = d.name.value.trim() || "Neuer Artikel", stueck = d.je.value === "Stück", g = stueck ? "Stück" : "Gramm";
      titel.textContent = name;
      if (d.info.value.trim()) titel.appendChild(neu("small", d.info.value.trim()));
      if (!d.aktiv.checked) titel.appendChild(neu("small", "ausgeblendet"));
      einheit.textContent = "€ je " + d.je.value;
      d.aktiv.setAttribute("aria-label", name + " auf der Website anzeigen");
      d.preis.setAttribute("aria-label", name + ", Preis in Euro je " + d.je.value);
      d.start.previousSibling.textContent = "Anfangsmenge in " + g;
      d.schritt.previousSibling.textContent = "Schritt in " + g;
      d.inhalt.kasten.hidden = !stueck;
      box.classList.toggle("w-aus", !d.aktiv.checked);
      zeile.hidden = d.details.hidden = d.weg;
      zurueck.hidden = !d.weg;
      zText.textContent = "„" + name + "“ wird beim Speichern gelöscht.";
    }
    /* Übliche Mengen vorschlagen, wenn sich die Einheit ändert */
    d.je.addEventListener("change", function () {
      var m = { kg: [500, 250], "100 g": [200, 50], "Stück": [1, 1] }[d.je.value];
      d.start.value = m[0];
      d.schritt.value = m[1];
    });
    box.addEventListener("input", function () { zeigen(); melde("", "", "waren-meldung"); });
    box.addEventListener("change", zeigen);
    d.details.open = !!offen;
    zeigen();
    return d;
  }
  function gruppeHinzu(g) {
    var box = $("waren-liste").appendChild(neu("div", "", "w-gruppe")), d = box.daten = { weg: false, box: box };
    d.name = feld(box, "Warengruppe", "text", g.name);
    d.name.maxLength = 60;
    var liste = d.liste = box.appendChild(neu("div")), reihe = box.appendChild(neu("div", "", "w-knoepfe"));
    g.ware.forEach(function (a) { artikelHinzu(liste, a); });
    kleinerKnopf(reihe, "Neuer Artikel", function () { artikelHinzu(liste, { je: "kg", start: 500, schritt: 250 }, true).name.focus(); melde("", "", "waren-meldung"); });
    kleinerKnopf(reihe, "Gruppe nach oben", function () { verschieben(box, true, this); });
    kleinerKnopf(reihe, "Gruppe nach unten", function () { verschieben(box, false, this); });
    kleinerKnopf(reihe, "Gruppe löschen", function () { d.weg = true; zeigen(); melde("", "", "waren-meldung"); zKnopf.focus(); });
    var zurueck = box.appendChild(neu("p", "", "job-weg w-weg")), zText = zurueck.appendChild(neu("span")), zKnopf = kleinerKnopf(zurueck, "Rückgängig", function () { d.weg = false; zeigen(); d.name.focus(); });
    function zeigen() {
      d.name.kasten.hidden = liste.hidden = reihe.hidden = d.weg;
      zurueck.hidden = !d.weg;
      zText.textContent = "„" + (d.name.value.trim() || "Neue Gruppe") + "“ wird beim Speichern mit allen Artikeln gelöscht.";
    }
    d.name.addEventListener("input", function () { melde("", "", "waren-meldung"); });
    zeigen();
    return d;
  }
  function kinder(x) { return [].map.call(x.children, function (k) { return k.daten; }).filter(function (d) { return d && !d.weg; }); }
  function warenAufbauen() {
    var W = window.WAREN;
    if (!$("waren-schritt")) return;
    if (!W) { $("waren-schritt").hidden = true; return; }
    warenStand = JSON.stringify(W);
    W.gruppen.forEach(gruppeHinzu);
    $("waren-tage").value = W.tageImVoraus;
    $("waren-vorlauf").value = W.vorlaufStunden;
    $("waren-telefon").value = W.telefonAb > 0 ? zahlText(W.telefonAb).replace(",00", "") : "";
    ["waren-tage", "waren-vorlauf", "waren-telefon"].forEach(function (id) { $(id).addEventListener("input", function () { melde("", "", "waren-meldung"); }); });
    $("gruppe-neu").addEventListener("click", function () { gruppeHinzu({ name: "", ware: [] }).name.focus(); melde("", "", "waren-meldung"); });
  }
  /* Liest die Eingaben. Beim ersten Fehler: Meldung, Artikel aufklappen, Feld anspringen */
  function warenLesen() {
    var gesehen = {}, gruppen = {}, W = {};
    function halt(d, f, t) { if (d.details && f !== d.preis) d.details.open = true; f.focus(); throw new Fehler(t); }
    function knapp(f) { return f.value.replace(/\s+/g, " ").trim(); }
    function ganz(d, f, von, bis, t) { var v = f.value.trim(); if (!/^\d+$/.test(v) || +v < von || +v > bis) halt(d, f, t + ": Bitte eine ganze Zahl von " + von + " bis " + bis + " eintragen."); return +v; }
    W.vorlaufStunden = ganz({}, $("waren-vorlauf"), 0, 168, "Vorlauf in Stunden");
    W.tageImVoraus = ganz({}, $("waren-tage"), 1, 30, "Öffnungstage im Voraus");
    var tel = $("waren-telefon").value.replace(/€|\s/g, "");
    if (tel && !/^\d{1,5}([.,]\d{1,2})?$/.test(tel)) halt({}, $("waren-telefon"), "Telefonnummer Pflicht ab: Bitte einen Betrag wie 50 eintragen oder das Feld leer lassen.");
    W.telefonAb = tel ? +tel.replace(",", ".") : 0;
    W.gruppen = kinder($("waren-liste")).map(function (g) {
      var gn = knapp(g.name);
      if (!gn) halt(g, g.name, "Bitte geben Sie der Warengruppe einen Namen oder löschen Sie die Gruppe.");
      if (gruppen[gn]) halt(g, g.name, "Die Warengruppe „" + gn + "“ gibt es zweimal.");
      gruppen[gn] = true;
      return { name: gn, ware: kinder(g.liste).map(function (d) {
        var n = knapp(d.name), info = knapp(d.info), t = "„" + n + "“", p = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(d.preis.value.replace(/€|\s/g, "")), stueck = d.je.value === "Stück", a = {};
        if (!n) halt(d, d.name, "Bitte geben Sie einen Namen ein oder löschen Sie den Artikel.");
        if (gesehen[n + "|" + info]) halt(d, d.name, t + " gibt es zweimal. Bitte ändern Sie Namen oder Zusatz.");
        gesehen[n + "|" + info] = true;
        var preis = p ? +(p[1] + "." + (p[2] || "0")) : 0;
        if (!(preis > 0)) halt(d, d.preis, t + ": Bitte den Preis so eintragen: 11,90");
        if (!d.aktiv.checked) a.aktiv = false;
        a.name = n;
        if (info) a.info = info;
        a.preis = preis;
        a.je = d.je.value;
        if (stueck && d.inhalt.value.trim()) a.inhalt = ganz(d, d.inhalt, 1, 20000, t + ", Füllmenge");
        a.start = ganz(d, d.start, stueck ? 1 : 50, stueck ? 99 : 20000, t + ", Anfangsmenge");
        a.schritt = ganz(d, d.schritt, stueck ? 1 : 10, stueck ? 99 : 20000, t + ", Schritt");
        if (d.zutaten.value.trim()) a.zutaten = knapp(d.zutaten);
        return a;
      }) };
    });
    if (!W.gruppen.some(function (g) { return g.ware.some(function (a) { return a.aktiv !== false; }); })) throw new Fehler("Es ist kein Artikel sichtbar. Bitte setzen Sie mindestens einen Haken.");
    return W;
  }
  function warenSenden() {
    var b = "waren-meldung", W, z, daten = "";
    try { W = warenLesen(); } catch (f) { return melde(fehlertext(f), "fehler", b); }
    if (!(z = zugang(b))) return;
    sperren(true);
    melde("Die Artikel werden gespeichert …", "", b);
    holen(z.repo, z.schluessel, WAREN_ZIEL).then(function (alt) {
      try { alt = jsLesen(alt, "WAREN"); } catch (e) { throw new Fehler("Die gespeicherte Artikelliste ließ sich nicht lesen. Es wurde nichts geändert."); }
      /* Testbetrieb und Serveradresse bleiben, wie sie sind */
      var ganz = { test: !!alt.test, server: alt.server || "", vorlaufStunden: W.vorlaufStunden, tageImVoraus: W.tageImVoraus, telefonAb: W.telefonAb, gruppen: W.gruppen };
      daten = JSON.stringify(ganz);
      if (JSON.stringify(alt) !== warenStand && JSON.stringify(alt) !== daten) throw new Fehler("Die Artikel wurden inzwischen geändert, und diese Seite zeigt noch den alten Stand. Es wurde nichts gespeichert. Laden Sie die Seite in etwa zehn Minuten neu.");
      return schreiben(z.repo, z.schluessel, WAREN_ZIEL, text(WAREN_KOPF + JSON.stringify(ganz, null, 2) + ";\n"), "Artikel und Preise geändert", "Die Artikel sind schon genau so gespeichert. Es wurde nichts geändert.");
    }).then(function () {
      warenStand = daten;
      [].slice.call(document.querySelectorAll(".w-gruppe, .w-artikel")).forEach(function (x) { if (x.daten.weg) x.remove(); });
      melde("Gespeichert. In etwa zehn Minuten sind die Änderungen überall auf der Website zu sehen.", "gut", b);
    }).catch(function (f) { melde(fehlertext(f), f && f.unveraendert ? "" : "fehler", b); }).then(function () { sperren(false); });
  }

  /* ---------- Übersicht mit Kacheln ---------- */
  function mehrzahl(n, eins, viele) { return n + " " + (n === 1 ? eins : viele); }
  function kurzDatum(t) { return t.slice(8) + "." + t.slice(5, 7) + "."; }
  /* Kurzer Stand auf jeder Kachel, aus dem, was gerade eingetragen ist */
  function kachelStand(b) {
    if (b === "hinweis") {
      var h = hinweisLesen();
      if (!h.aktiv || !h.text || h.bis && h.bis < heuteIso()) return "Wird nicht angezeigt";
      return h.bis ? "Sichtbar bis " + kurzDatum(h.bis) : "Sichtbar";
    }
    if (b === "oeffnungszeiten") return mehrzahl(WOCHE.filter(function (t) { return $("offen-" + t).checked; }).length, "Tag geöffnet", "Tage geöffnet");
    if (b === "artikel") {
      var alle = [];
      kinder($("waren-liste")).forEach(function (g) { alle = alle.concat(kinder(g.liste)); });
      var aus = alle.filter(function (d) { return !d.aktiv.checked; }).length;
      return alle.length + " Artikel" + (aus ? ", " + aus + " ausgeblendet" : "");
    }
    if (b === "jobs") {
      var da = jobs.filter(function (j) { return !j.weg; }), sichtbar = da.filter(function (j) { return j.aktiv.checked; }).length;
      return sichtbar ? mehrzahl(sichtbar, "Stelle sichtbar", "Stellen sichtbar") : "Keine Stelle sichtbar";
    }
    return b === "wochenblatt" ? "Neue PDF hochladen" : "Bild und Text zum Posten";
  }
  function bereichZeigen(start) {
    var ziel = location.hash.slice(1), teile = [].slice.call(document.querySelectorAll(".bereich")), vorher = document.documentElement.dataset.bereich || "";
    var offen = teile.filter(function (t) { return t.dataset.bereich === ziel && !t.dataset.fehlt; })[0], voll = $("repo").value.trim() && $("schluessel").value.trim();
    teile.forEach(function (t) { t.hidden = t !== offen; });
    document.documentElement.classList.toggle("ein-bereich", !!offen);
    document.documentElement.dataset.bereich = offen ? ziel : "";
    $("kacheln").hidden = $("anleitung").hidden = !!offen;
    $("zurueck").hidden = !offen;
    $("zugang").open = !offen;
    $("zugang-stand").textContent = !offen ? "" : voll ? $("repo").value.trim() : "noch nicht eingetragen, wird zum Speichern gebraucht";
    [].forEach.call(document.querySelectorAll(".kachel span"), function (s) {
      var b = s.dataset.stand;
      s.textContent = ungespeichert[b] ? "Noch nicht gespeichert" : kachelStand(b);
      s.className = ungespeichert[b] ? "offen" : "";
    });
    if (start && !offen) return;
    if (offen) { window.scrollTo(0, 0); offen.querySelector("h2").focus({ preventScroll: true }); }
    else { var k = document.querySelector('.kachel[href="#' + vorher + '"]'); window.scrollTo(0, 0); if (k) k.focus(); }
  }
  function kachelnAufbauen() {
    /* Ohne Artikelliste gibt es diesen Bereich nicht */
    if (!window.WAREN && $("waren-schritt")) { $("waren-schritt").dataset.fehlt = "1"; document.querySelector('.kachel[href="#artikel"]').remove(); }
    document.documentElement.classList.add("gekachelt");
    [].forEach.call(document.querySelectorAll(".bereich"), function (t) {
      var b = t.dataset.bereich;
      if (b === "instagram") return;
      t.addEventListener("input", function () { ungespeichert[b] = true; });
      /* Hinzufügen, Löschen und Verschieben sind auch Änderungen */
      t.addEventListener("click", function (e) {
        var k = e.target.closest("button.zweit");
        if (k && k.textContent !== "PDF herunterladen") ungespeichert[b] = true;
      });
    });
    window.addEventListener("hashchange", function () { bereichZeigen(false); });
    bereichZeigen(true);
  }

  document.addEventListener("DOMContentLoaded", function () {
    zeitenAufbauen();
    jobsAufbauen();
    warenAufbauen();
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
      else if (e.submitter === $("waren-senden")) warenSenden();
      else if (e.submitter === $("senden")) wochenblattSenden();
    });
    /* Eingabetaste soll nichts versehentlich veröffentlichen */
    $("formular").addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.tagName === "INPUT") e.preventDefault();
    });
    window.addEventListener("beforeunload", function (e) { if (laeuft || Object.keys(ungespeichert).length) e.preventDefault(); });
    kachelnAufbauen();
    if ($("pdf").files[0]) gewaehlt($("pdf").files[0]);
    else window.INSTAGRAM(window.WOCHENBLATT);
  });
})();
