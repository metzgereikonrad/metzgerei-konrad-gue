/* Cookie-Hinweis und Kekssymbol.
   Die Website setzt nur ein einziges, technisch notwendiges Cookie: "cookie-hinweis".
   Es entsteht erst mit dem Klick auf "Verstanden" und merkt sich nur, dass der Hinweis gelesen wurde.
   Kommen später andere Cookies dazu (Statistik, Karten, Videos), reicht dieser Hinweis nicht mehr:
   Dann ist vorher eine echte Einwilligung nötig. */
(function () {
  "use strict";
  var NAME = "cookie-hinweis", TAGE = 180;

  function gelesen() { return document.cookie.split("; ").indexOf(NAME + "=gelesen") > -1; }
  function setze(sekunden) {
    document.cookie = NAME + "=gelesen; Max-Age=" + sekunden + "; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
  }

  function bereit() {
    var ds = document.querySelector('.fuss a[href*="datenschutz"]');
    var link = ds ? ds.getAttribute("href") : "datenschutz.html";

    var box = document.createElement("section");
    box.className = "cookies";
    box.id = "cookies";
    box.hidden = true;
    box.setAttribute("aria-labelledby", "cookies-titel");
    box.innerHTML =
      '<h2 id="cookies-titel" tabindex="-1">Cookies</h2>' +
      '<p>Wir verwenden nur technisch notwendige Cookies, keine für Werbung oder Statistik. Mehr dazu in der <a>Datenschutzerklärung</a>.</p>' +
      '<div id="cookies-mehr" hidden>' +
        '<h3>Technisch notwendig <span>keine Einwilligung nötig</span></h3>' +
        '<p>Das Cookie „cookie-hinweis“ merkt sich 6 Monate lang, dass Sie diesen Hinweis gelesen haben. <span data-stand></span></p>' +
        '<h3>360°-Rundgang <span>nur nach Klick</span></h3>' +
        '<p>Auf der Startseite können Sie einen Rundgang von Google starten. Erst dann kann Google eigene Cookies setzen.</p>' +
      '</div>' +
      '<div class="knoepfe"><button class="knopf" type="button" data-ok>Verstanden</button>' +
      '<button class="knopf zweit" type="button" data-mehr aria-controls="cookies-mehr" aria-expanded="false">Einstellungen</button>' +
      '<button class="knopf zweit" type="button" data-weg hidden>Cookie löschen</button></div>';
    box.querySelector("a").setAttribute("href", link);

    var keks = document.createElement("button");
    keks.type = "button";
    keks.className = "keks";
    keks.hidden = true;
    keks.setAttribute("aria-label", "Cookie-Einstellungen öffnen");
    keks.title = "Cookie-Einstellungen";
    keks.innerHTML = '<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">' +
      '<path fill="#c58f4e" stroke="#6b4522" stroke-width="1.8" stroke-linejoin="round" d="M16 3a13 13 0 1 0 13 13 4.6 4.6 0 0 1-5.6-3.6A4.8 4.8 0 0 1 18.4 7 4.6 4.6 0 0 1 16 3z"/>' +
      '<g fill="#5a3517"><circle cx="10.5" cy="12" r="2"/><circle cx="16.5" cy="16.5" r="2.1"/><circle cx="10" cy="20" r="1.8"/><circle cx="18" cy="23.5" r="1.9"/><circle cx="23.5" cy="19" r="1.5"/></g>' +
      '<g fill="#c58f4e" stroke="#6b4522" stroke-width="1"><circle cx="24.5" cy="5.5" r="1.5"/><circle cx="28" cy="9.5" r="1.1"/></g></svg>';

    /* Am Anfang der Seite einfügen, damit Tastatur und Vorleseprogramm den Hinweis früh erreichen */
    var sprung = document.querySelector(".sprung");
    document.body.insertBefore(box, sprung ? sprung.nextSibling : document.body.firstChild);
    document.body.appendChild(keks);

    var titel = box.querySelector("h2"), mehr = box.querySelector("#cookies-mehr"), mehrKnopf = box.querySelector("[data-mehr]");
    var ok = box.querySelector("[data-ok]"), weg = box.querySelector("[data-weg]"), stand = box.querySelector("[data-stand]");

    function zeige(einzelheiten) {
      var da = gelesen();
      box.hidden = false; keks.hidden = true;
      mehr.hidden = !einzelheiten;
      mehrKnopf.hidden = einzelheiten;
      mehrKnopf.setAttribute("aria-expanded", String(einzelheiten));
      weg.hidden = !(einzelheiten && da);
      stand.textContent = da ? "Es ist gerade gespeichert." : "Es ist gerade nicht gespeichert.";
      ok.textContent = da ? "Schließen" : "Verstanden";
    }
    function schliesse() { box.hidden = true; keks.hidden = false; keks.focus({ preventScroll: true }); }

    ok.addEventListener("click", function () { if (!gelesen()) setze(TAGE * 86400); schliesse(); });
    mehrKnopf.addEventListener("click", function () { zeige(true); titel.focus({ preventScroll: true }); });
    weg.addEventListener("click", function () { setze(0); zeige(true); titel.focus({ preventScroll: true }); });
    keks.addEventListener("click", function () { zeige(true); titel.focus({ preventScroll: true }); });
    box.addEventListener("keydown", function (e) { if (e.key === "Escape" && gelesen()) schliesse(); });

    if (gelesen()) keks.hidden = false; else zeige(false);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bereit); else bereit();
})();
