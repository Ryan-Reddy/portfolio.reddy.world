// ALL CAPS titles in normal case (Ryan, 2026-12-03). The data carries the new title
// (edited_title) and keeps WordPress's own in `title`. The desk saves the title it shows, so a copy of Ryan's
// desk can still hold the old CAPS one: a title still exactly the old one becomes the new one, when the desk
// loads (fixStateTitles) and when its changes come in (scripts/import-image-keywords.mjs, fixedTitle). Any title
// Ryan typed himself stays as it is.
// `from`: the title as it was; `to`: the title now. Plain JS (no JSON import), so the importer runs on plain node.
export const TITLE_FIXES = {
  "rmaekers/lightsurface-mk1-set": {from: "LIGHTSURFACE MK1 SET", to: "Lightsurface MK1 set"},
  "rmaekers/merchandising": {from: "MERCHANDISE", to: "Merchandise"},
  "rmaekers/marktkantine-zomerkantine": {from: "MARKTKANTINE: ZOMERKANTINE 2018", to: "Marktkantine: Zomerkantine 2018"},
  "rmaekers/by-the-creek-festival": {from: "BY THE CREEK FESTIVAL", to: "By the Creek Festival"},
  "rmaekers/hal-n8-voor-de-n8": {from: "N8VDN8 @ DE MARKTKANTINE", to: "N8VDN8 @ De Marktkantine"},
  "rmaekers/vbx-bret": {from: "VBX @ BRET", to: "VBX @ Bret"},
  "rmaekers/vbx-shelter-kings-night": {from: "VBX @ SHELTER - KINGSNIGHT 2018", to: "VBX @ Shelter – Kingsnight 2018"},
  "rmaekers/cantina-2-35": {from: "CANTINA: VOORJAAR 2018", to: "Cantina: voorjaar 2018"},
  "rmaekers/alter-ego-radion": {from: "ALTER EGO @ RADION", to: "Alter Ego @ Radion"},
  "rmaekers/oranje-bloesem-techno-stage": {from: "ORANJE BLOESEM: TECHNO STAGE", to: "Oranje Bloesem: techno stage"},
  "rmaekers/peak-mystique-18-11": {from: "PEAK MYSTIQUE 18-11", to: "Peak Mystique 18-11"},
  "rmaekers/cantina-charlotte-de-witte": {from: "CANTINA: CHARLOTTE DE WITTE", to: "Cantina: Charlotte de Witte"},
  "rmaekers/cantina-halloween-thriller": {from: "CANTINA: HALLOWEEN SPECIAL", to: "Cantina: Halloween special"},
  "rmaekers/damsko-halloween-thriller": {from: "DAMSKO HALLOWEEN THRILLER", to: "Damsko Halloween Thriller"},
  "rmaekers/cantina-aeroplane": {from: "CANTINA: AEROPLANE", to: "Cantina: Aeroplane"},
  "rmaekers/merktroubadour-adnight": {from: "ADNIGHT @ MERKTROUBADOUR", to: "Adnight @ Merktroubadour"},
  "rmaekers/lightbox-peak-mystique": {from: "LIGHTBOX: PEAK MYSTIQUE", to: "Lightbox: Peak Mystique"},
  "rmaekers/cantina-yung-internet-special": {from: "SIGNING: YUNG INTERNET", to: "Signing: Yung Internet"},
  "rmaekers/studio-daan-roosegaarde": {from: "KATTEGATTEMUSEUM W/ DAAN ROOSEGAARDE", to: "Kattegattemuseum with Daan Roosegaarde"},
  "rmaekers/the-return-of-the-church": {from: "RED LIGHT RADIO CHURCH @ DEKMANTEL", to: "Red Light Radio Church @ Dekmantel"},
  "rmaekers/1278": {from: "SIGNING: DEKMANTEL", to: "Signing: Dekmantel"},
  "rmaekers/photoshoot-flats": {from: "PHOTOSHOOT HUTSPOT", to: "Photoshoot Hutspot"},
  "rmaekers/heist-at-the-drake-concert": {from: "GIERIGE GASTEN: HEIST AT THE DRAKE CONCERT", to: "Gierige Gasten: heist at the Drake concert"},
  "rmaekers/volunar-kitchen": {from: "VOLUNAR'S KITCHEN", to: "Volunar's Kitchen"},
  "rmaekers/platenkast-in-de-radion": {from: "RECORD BACKDROP: RADION", to: "Record backdrop: Radion"},
  "rmaekers/groove-village-deep-sea-creatures": {from: "DEEP SEA CREATURES: GROOVE VILLAGE", to: "Deep Sea Creatures: Groove Village"},
  "rmaekers/str-f_werk-festival": {from: "STR△F_WERK FESTIVAL", to: "STR△F_WERK Festival"},
  "rmaekers/riekerhaven": {from: "VERKNIPT FESTIVAL", to: "Verknipt Festival"},
  "rmaekers/lentekabinet-2016": {from: "LENTEKABINET 2016", to: "Lentekabinet 2016"},
  "rmaekers/wicked-jazz-sounds-festival": {from: "WICKED JAZZ SOUNDS FESTIVAL", to: "Wicked Jazz Sounds Festival"},
  "rmaekers/ballenbak": {from: "GEORGIES WUNDERGARTEN 2016", to: "Georgies Wundergarten 2016"},
  "rmaekers/11-11": {from: "11:11 FESTIVAL", to: "11:11 Festival"},
  "rmaekers/solstice-2014": {from: "SOLSTICE 2014", to: "Solstice 2014"},
  "rmaekers/nepco": {from: "STUDIO NEPCO", to: "Studio Nepco"},
  "rmaekers/doorgedraaid-2": {from: "DOORGEDRAAID", to: "Doorgedraaid"},
  "rmaekers/georgies-wundergarten-2014": {from: "GEORGIES WUNDERGARTEN 2014", to: "Georgies Wundergarten 2014"},
  "rmaekers/pally-dynamic-upcycled-bench": {from: "PALLY", to: "Pally"},
  "rrproductions/79-2": {from: "SELECTED WORK", to: "Selected work"},
};
const same = (a, b) => String(a ?? '').trim() === b;
/** The title to keep for a project: the fixed one when this is still the old CAPS title. */
export function fixedTitle(projectId, title) {
  const fix = TITLE_FIXES[projectId];
  return fix && same(title, fix.from) ? fix.to : title;
}
/** The desk's saved projects with every old CAPS title replaced; changes the state in place and returns it. */
export function fixStateTitles(state) {
  for (const [id, fix] of Object.entries(TITLE_FIXES)) {
    const record = state?.projects?.[id];
    if (record && same(record.title, fix.from)) record.title = fix.to;
  }
  return state;
}
