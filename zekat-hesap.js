// =============================================================
// Zekât Defteri - hesap (ekransız; tarayıcıda window.Zekat, Node'da module.exports)
// Hanefî: nisap 80,18 g altın (Diyanet) ya da 595 g gümüş; oran 1/40;
// süre: nisaba ulaşılan günden bir HİCRÎ yıl (Ümmü'l-Kurâ takvimi).
// =============================================================

(function (kok) {
  const NISAP_GRAM = { altin: 80.18, gumus: 595 };
  const ORAN = 1 / 40;

  // Altın türleri: kod = fiyat kaynağındaki ad, birim = adet ya da gram
  const ALTINLAR = [
    { kod: 'GRA', ad: 'Gram altın (24 ayar)', birim: 'gram' },
    { kod: 'CEYREKALTIN', ad: 'Çeyrek altın', birim: 'adet' },
    { kod: 'YARIMALTIN', ad: 'Yarım altın', birim: 'adet' },
    { kod: 'TAMALTIN', ad: 'Tam altın', birim: 'adet' },
    { kod: 'CUMHURIYETALTINI', ad: 'Cumhuriyet / Ata altını', birim: 'adet' },
    { kod: 'RESATALTIN', ad: 'Reşat altını', birim: 'adet' },
    { kod: 'IKIBUCUKALTIN', ad: 'İkibuçuk altın', birim: 'adet' },
    { kod: 'BESLIALTIN', ad: 'Beşli altın', birim: 'adet' },
    { kod: 'GREMSEALTIN', ad: 'Gremse altın', birim: 'adet' },
    { kod: 'YIA', ad: '22 ayar bilezik / takı', birim: 'gram' },
    { kod: '18AYARALTIN', ad: '18 ayar takı', birim: 'gram' },
    { kod: '14AYARALTIN', ad: '14 ayar takı', birim: 'gram' },
  ];
  const DOVIZLER = [
    ['USD', 'Amerikan doları'], ['EUR', 'Euro'], ['GBP', 'İngiliz sterlini'], ['CHF', 'İsviçre frangı'],
    ['SAR', 'Suudi riyali'], ['AED', 'BAE dirhemi'], ['KWD', 'Kuveyt dinarı'], ['QAR', 'Katar riyali'],
    ['AUD', 'Avustralya doları'], ['CAD', 'Kanada doları'], ['SEK', 'İsveç kronu'], ['NOK', 'Norveç kronu'],
    ['DKK', 'Danimarka kronu'], ['JPY', 'Japon yeni'], ['RUB', 'Rus rublesi'], ['AZN', 'Azerbaycan manatı'],
  ];

  // Bir kalemin TL değeri. fiyat(kod) -> sayı ya da null
  // Döner: sayı, ya da fiyat yoksa null
  function kalemDegeri(k, fiyat) {
    const m = Number(k.miktar) || 0;
    if (!m) return 0;
    if (k.grup === 'doviz' || k.grup === 'altin') { const f = fiyat(k.tur); return f == null ? null : m * f; }
    if (k.grup === 'gumus') { const f = fiyat('GUMUS'); return f == null ? null : m * f; }
    return m; // TL olarak girilenler: nakit, ticaret, alacak, borç
  }

  // kalemler: [{ grup, tur, miktar }], olcu: 'altin' | 'gumus'
  function hesapla(kalemler, fiyat, olcu) {
    let varlik = 0, borc = 0;
    const eksikFiyat = new Set();
    kalemler.forEach(k => {
      const d = kalemDegeri(k, fiyat);
      if (d == null) { eksikFiyat.add(k.grup === 'gumus' ? 'GUMUS' : k.tur); return; }
      if (k.grup === 'borc') borc += d; else varlik += d;
    });
    const gramFiyat = fiyat(olcu === 'gumus' ? 'GUMUS' : 'HAS');
    const nisapTL = gramFiyat == null ? null : NISAP_GRAM[olcu] * gramFiyat;
    if (nisapTL == null) eksikFiyat.add(olcu === 'gumus' ? 'GUMUS' : 'HAS');
    const net = Math.max(0, varlik - borc);
    const nisapVar = nisapTL != null && net >= nisapTL;
    return { varlik, borc, net, nisapTL, nisapVar, zekat: nisapVar ? net * ORAN : 0, eksikFiyat: [...eksikFiyat] };
  }

  // Türkçe sayı okuma: "1.250,50" -> 1250.5 ; "1250.5" -> 1250.5 ; "1.500" -> 1500
  function sayiOku(s) {
    if (typeof s === 'number') return s;
    s = String(s || '').replace(/[\s₺]/g, '');
    if (!s) return 0;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if ((s.match(/\./g) || []).length > 1 || /^\d{1,3}\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
    const n = parseFloat(s);
    return isFinite(n) && n > 0 ? n : 0;
  }

  // ---------- Hicrî takvim ----------
  const HICRI_AYLAR = ['Muharrem', 'Safer', 'Rebiülevvel', 'Rebiülahir', 'Cemaziyelevvel', 'Cemaziyelahir',
    'Recep', 'Şaban', 'Ramazan', 'Şevval', 'Zilkade', 'Zilhicce'];
  const bicim = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
  // "YYYY-AA-GG" <-> Date (UTC öğlen; saat dilimi kaymasın)
  const tarih = t => new Date(t + 'T12:00:00Z');
  const metin = d => d.toISOString().slice(0, 10);
  const gunEkle = (t, n) => metin(new Date(tarih(t).getTime() + n * 86400000));

  function hicri(t) {
    const p = {};
    bicim.formatToParts(tarih(t)).forEach(x => { if (x.type !== 'literal') p[x.type] = parseInt(x.value, 10); });
    return { y: p.year, m: p.month, d: p.day };
  }
  const hicriYazi = t => { const h = hicri(t); return h.d + ' ' + HICRI_AYLAR[h.m - 1] + ' ' + h.y; };

  // Nisaba ulaşılan günden bir hicrî yıl sonrası (aynı hicrî gün; o ay 29 çekerse ertesi ayın ilk günü)
  function zekatGunu(bas) {
    const h = hicri(bas);
    const once = (a, b) => a.y !== b.y ? a.y < b.y : a.m !== b.m ? a.m < b.m : a.d < b.d;
    const hedef = { y: h.y + 1, m: h.m, d: h.d };
    let t = gunEkle(bas, 340);
    for (let i = 0; i < 40; i++, t = gunEkle(t, 1)) if (!once(hicri(t), hedef)) return t;
    return gunEkle(bas, 354);
  }
  const gunFarki = (a, b) => Math.round((tarih(b) - tarih(a)) / 86400000);
  function bugun() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  const api = { NISAP_GRAM, ORAN, ALTINLAR, DOVIZLER, HICRI_AYLAR, kalemDegeri, hesapla, sayiOku, hicri, hicriYazi, zekatGunu, gunFarki, gunEkle, bugun };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else kok.Zekat = api;
})(this);
