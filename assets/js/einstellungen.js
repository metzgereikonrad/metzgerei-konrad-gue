/* Hier pflegen Sie alles, was sich regelmäßig ändert.
   Die Angaben erscheinen automatisch auf allen Seiten. */
window.METZGEREI = {

  /* Uhrzeiten als "HH:MM". Geschlossene Tage: null */
  oeffnungszeiten: {
    montag:     null,
    dienstag:   ["08:00", "17:00"],
    mittwoch:   ["08:00", "17:00"],
    donnerstag: ["08:00", "17:00"],
    freitag:    ["08:00", "18:00"],
    samstag:    ["07:00", "12:30"],
    sonntag:    null
  },

  /* Betriebsurlaub. Datum immer als JJJJ-MM-TT.
     Der Hinweis erscheint ab "anzeigenAb" und verschwindet nach "bis" von selbst.
     Ohne Urlaub: urlaub: null */
  urlaub: {
    anzeigenAb: "2026-12-28",
    von: "2027-01-02",
    bis: "2027-01-06"
  }
};
