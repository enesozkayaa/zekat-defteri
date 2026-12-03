// node test/zekat-test.js
const Z = require('../zekat-hesap.js');
let hata = 0;
const esit = (ad, a, b) => { const ok = typeof b === 'number' ? Math.abs(a - b) < 0.01 : a === b; if (!ok) { hata++; console.log('✖', ad, '→', a, '(beklenen', b + ')'); } else console.log('✔', ad); };

// Sayı okuma
esit('1.250,50', Z.sayiOku('1.250,50'), 1250.5);
esit('1250.5', Z.sayiOku('1250.5'), 1250.5);
esit('1.500', Z.sayiOku('1.500'), 1500);
esit('1.000.000', Z.sayiOku('1.000.000'), 1000000);
esit('boş', Z.sayiOku(''), 0);
esit('eksi', Z.sayiOku('-5'), 0);

// Hicrî takvim (Ümmü'l-Kurâ): 1 Mart 2025 = 1 Ramazan 1446
const h = Z.hicri('2025-03-01');
esit('hicrî yıl', h.y, 1446); esit('hicrî ay', h.m, 9); esit('hicrî gün', h.d, 1);
esit('hicrî yazı', Z.hicriYazi('2025-03-01'), '1 Ramazan 1446');
// Bir hicrî yıl sonra: 1 Ramazan 1447 = 18 Şubat 2026
esit('zekât günü', Z.zekatGunu('2025-03-01'), '2026-02-18');
const g = Z.zekatGunu('2025-03-01');
esit('zekât günü hicrî', Z.hicriYazi(g), '1 Ramazan 1447');
esit('yıl ~354 gün', Z.gunFarki('2025-03-01', g) >= 353 && Z.gunFarki('2025-03-01', g) <= 356, true);
// Ayın 30'u: ertesi yıl o ay 29 çekerse gün kaymaz, ilerisi seçilir
for (const t of ['2024-07-06', '2025-06-25', '2023-12-12', '2026-01-19']) {
  const z = Z.zekatGunu(t), f = Z.gunFarki(t, z);
  esit('yıl uzunluğu ' + t + ' (' + f + ' gün)', f >= 353 && f <= 356, true);
}

// Hesap
const fiyat = k => ({ HAS: 6000, GUMUS: 75, USD: 50, CEYREKALTIN: 10000, YIA: 5600 })[k] ?? null;
let r = Z.hesapla([
  { grup: 'nakit', tur: 'nakit', miktar: 300000 },
  { grup: 'doviz', tur: 'USD', miktar: 1000 },       // 50.000
  { grup: 'altin', tur: 'CEYREKALTIN', miktar: 5 },  // 50.000
  { grup: 'altin', tur: 'YIA', miktar: 10 },          // 56.000
  { grup: 'gumus', tur: 'GUMUS', miktar: 100 },       // 7.500
  { grup: 'alacak', tur: 'kira', miktar: 20000 },
  { grup: 'borc', tur: 'borc', miktar: 33500 },
], fiyat, 'altin');
esit('varlık', r.varlik, 483500); esit('borç', r.borc, 33500); esit('net', r.net, 450000);
esit('nisap altın', r.nisapTL, 481080); esit('nisap yok (altın)', r.nisapVar, false); esit('zekât 0', r.zekat, 0);
r = Z.hesapla([{ grup: 'nakit', tur: 'nakit', miktar: 450000 }], fiyat, 'gumus');
esit('nisap gümüş', r.nisapTL, 44625); esit('nisap var (gümüş)', r.nisapVar, true); esit('zekât 1/40', r.zekat, 11250);
r = Z.hesapla([{ grup: 'doviz', tur: 'XYZ', miktar: 5 }], fiyat, 'altin');
esit('eksik fiyat', r.eksikFiyat.join(), 'XYZ');
r = Z.hesapla([{ grup: 'nakit', miktar: 10 }, { grup: 'borc', miktar: 50 }], fiyat, 'altin');
esit('borç fazlaysa net 0', r.net, 0);

console.log(hata ? '\n' + hata + ' hata ✖' : '\nHepsi tamam ✔');
process.exit(hata ? 1 : 0);
