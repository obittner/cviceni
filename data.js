// Slova pro cvičení. Nové slovo přidáš jako další řádek:
// [obrázek, slovo, věta, kterou slovo dokončí, skupina]
const WORDS = [
  ["🍎", "jablko", "Na stromě zraje červené", "jidlo"],
  ["🍌", "banán", "Žluté ovoce, které se loupe, je", "jidlo"],
  ["🍞", "chléb", "V pekárně voní čerstvý", "jidlo"],
  ["🧀", "sýr", "Z mléka se vyrábí", "jidlo"],
  ["🥕", "mrkev", "Králík chroupá oranžovou", "jidlo"],
  ["☕", "káva", "Ráno voní čerstvá", "jidlo"],

  ["🔑", "klíč", "Dveře odemkne", "domov"],
  ["🛏️", "postel", "Na spaní mám měkkou", "domov"],
  ["📖", "kniha", "Na čtení je zajímavá", "domov"],
  ["🥄", "lžíce", "Na polévku je potřeba", "domov"],
  ["✂️", "nůžky", "Papír stříhají", "domov"],
  ["🏠", "dům", "Střechu a okna má", "domov"],

  ["🐕", "pes", "U boudy štěká", "zvire"],
  ["🐈", "kočka", "Mňouká a přede", "zvire"],
  ["🐎", "kůň", "V sedle mě nese", "zvire"],
  ["🐟", "ryba", "Ve vodě plave", "zvire"],
  ["🐄", "kráva", "Mléko nám dává", "zvire"],

  ["🚗", "auto", "Po silnici jede", "doprava"],
  ["🚲", "kolo", "Šlapu do pedálů a jede", "doprava"],
  ["🚌", "autobus", "Na zastávku přijel", "doprava"],
  ["🚂", "vlak", "Po kolejích jede", "doprava"],
  ["✈️", "letadlo", "Vysoko na obloze letí", "doprava"],

  ["🌳", "strom", "V lese roste vysoký", "priroda"],
  ["☀️", "slunce", "Ve dne na obloze svítí", "priroda"],
  ["🌙", "měsíc", "V noci na obloze svítí", "priroda"],
  ["🌹", "růže", "Trny má voňavá", "priroda"],

  ["👟", "bota", "Na nohu patří", "obleceni"],
  ["🧢", "čepice", "Na hlavu patří", "obleceni"],
  ["👓", "brýle", "Na čtení si nasadím", "obleceni"],
  ["⌚", "hodinky", "Na ruce nosím", "obleceni"],
  ["☂️", "deštník", "Když prší, vezmu si", "obleceni"]
].map(([pic, word, cue, group]) => ({ pic, word, cue, group }));
