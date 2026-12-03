// =============================================================
// Zekât Defteri - ekran
// Bilgiler sadece bu tarayıcıda (localStorage) saklanır.
// Fiyatlar: finans.truncgil.com (sadece okunur, hiçbir bilgi gönderilmez).
// =============================================================

(function () {
  const Z = window.Zekat;
  const $ = id => document.getElementById(id);
  const tl = x => x.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺';
  const sayiYaz = (x, b) => x.toLocaleString('tr-TR', { maximumFractionDigits: b == null ? 2 : b });
  const miladi = t => new Date(t + 'T12:00:00Z').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const el = (etiket, sinif, yazi) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (yazi != null) e.textContent = yazi; return e; };

  // ---------- Kayıt ----------
  const ANAHTAR = 'zekatDefteri';
  let durum = {
    kalemler: [{ id: 1, grup: 'nakit', tur: 'nakit', miktar: 0, yazi: '' }],
    olcu: 'altin', baslangic: null, gecmis: [],
    fiyat: { oto: {}, elle: {}, zaman: null },
  };
  try { const k = JSON.parse(localStorage.getItem(ANAHTAR)); if (k && k.kalemler) durum = Object.assign(durum, k); } catch (x) { /* bozuk kayıt: baştan */ }
  durum.fiyat = Object.assign({ oto: {}, elle: {}, zaman: null }, durum.fiyat);
  const kaydet = () => { try { localStorage.setItem(ANAHTAR, JSON.stringify(durum)); } catch (x) { /* yer yok */ } };
  let sonId = durum.kalemler.reduce((m, k) => Math.max(m, k.id), 0);

  // ---------- Gruplar ----------
  const GRUPLAR = [
    { grup: 'nakit', ad: '💵 Nakit ve banka', ekle: 'Para ekle', birim: () => '₺',
      turler: [['nakit', 'Elimdeki nakit'], ['banka', 'Banka hesabı'], ['kira', 'Biriken kira gelirleri'], ['diger', 'Diğer para']] },
    { grup: 'doviz', ad: '💶 Döviz', ekle: 'Döviz ekle', birim: t => t, turler: Z.DOVIZLER.map(([k, a]) => [k, a + ' (' + k + ')']) },
    { grup: 'altin', ad: '🟡 Altın', ekle: 'Altın ekle', birim: t => (Z.ALTINLAR.find(a => a.kod === t) || {}).birim || '',
      turler: Z.ALTINLAR.map(a => [a.kod, a.ad]), not: 'Takı ve bilezikler de dahil.' },
    { grup: 'gumus', ad: '⚪ Gümüş', ekle: 'Gümüş ekle', birim: () => 'gram', turler: [['GUMUS', 'Gümüş']] },
    { grup: 'ticaret', ad: '🏪 Ticaret malı', ekle: 'Ticaret malı ekle', birim: () => '₺',
      turler: [['mal', 'Satmak için aldığım mallar'], ['diger', 'Diğer ticaret malı']], not: 'Bugün satsan edeceği değeri yaz.' },
    { grup: 'alacak', ad: '🤝 Alacaklarım', ekle: 'Alacak ekle', birim: () => '₺',
      turler: [['borc', 'Borç verdiğim para'], ['kira', 'Ödenmemiş kira'], ['diger', 'Diğer alacak']], not: 'Geri alacağından emin olduğun alacaklar.' },
    { grup: 'borc', ad: '🔻 Borçlarım', ekle: 'Borç ekle', birim: () => '₺',
      turler: [['borc', 'Ödemem gereken borç'], ['kredi', 'Kredi (bu yılın taksitleri)'], ['kart', 'Kredi kartı borcu'], ['diger', 'Diğer borç']], not: 'Toplamdan düşülür.' },
  ];

  // ---------- Fiyatlar ----------
  const fiyat = k => durum.fiyat.elle[k] != null ? durum.fiyat.elle[k] : durum.fiyat.oto[k] != null ? durum.fiyat.oto[k] : null;
  const FIYAT_ADI = { HAS: 'Has altın (gram) · nisap için', GUMUS: 'Gümüş (gram)' };
  Z.ALTINLAR.forEach(a => { FIYAT_ADI[a.kod] = a.ad + (a.birim === 'gram' ? ' (gram)' : ' (adet)'); });
  Z.DOVIZLER.forEach(([k, a]) => { FIYAT_ADI[k] = a + ' (' + k + ')'; });

  let fiyatHata = false;
  async function fiyatGetir() {
    $('fiyatDurum').textContent = 'Fiyatlar alınıyor…';
    try {
      const c = await fetch('https://finans.truncgil.com/v4/today.json', { cache: 'no-cache' }).catch(async () => {
        await new Promise(r => setTimeout(r, 2000)); // bir kez daha dene
        return fetch('https://finans.truncgil.com/v4/today.json', { cache: 'no-cache' });
      });
      if (!c.ok) throw new Error(c.status);
      const j = await c.json();
      const oto = {};
      Object.entries(j).forEach(([k, v]) => {
        if (!v || typeof v !== 'object') return;
        const f = v.Buying || v.Selling;
        if (f > 0) oto[k] = f;
      });
      if (!oto.HAS || !oto.USD) throw new Error('eksik');
      durum.fiyat.oto = oto;
      durum.fiyat.zaman = j.Update_Date || new Date().toISOString();
      fiyatHata = false;
      kaydet();
    } catch (x) {
      fiyatHata = true;
    }
    hepsiniGuncelle();
  }

  function fiyatlariYaz() {
    const f = durum.fiyat;
    let d;
    if (fiyatHata && !f.zaman) d = '⚠️ Fiyatlar alınamadı. İnterneti kontrol et ya da fiyatları aşağıya kendin yaz.';
    else if (fiyatHata) d = '⚠️ Yeni fiyat alınamadı; en son ' + zamanYaz(f.zaman) + ' fiyatları kullanılıyor.';
    else if (f.zaman) d = 'Kuyumcu / banka alış fiyatları · ' + zamanYaz(f.zaman) + '. Değiştirmek istediğin fiyatın üstüne yaz.';
    else d = 'Fiyatlar alınıyor…';
    $('fiyatDurum').textContent = d;
    // Gösterilecekler: nisap ölçüsü + kullanılanlar
    const kodlar = [durum.olcu === 'gumus' ? 'GUMUS' : 'HAS'];
    durum.kalemler.forEach(k => {
      const kod = k.grup === 'gumus' ? 'GUMUS' : (k.grup === 'doviz' || k.grup === 'altin') ? k.tur : null;
      if (kod && !kodlar.includes(kod)) kodlar.push(kod);
    });
    const kutu = $('fiyatListe');
    const odak = document.activeElement && document.activeElement.dataset.kod;
    if (odak && kutu.contains(document.activeElement)) return; // yazarken bozma
    kutu.replaceChildren();
    kodlar.forEach(kod => {
      const satir = el('div', 'fiyat-satir' + (f.elle[kod] != null ? ' elle' : ''));
      satir.append(el('span', 'fiyat-ad', FIYAT_ADI[kod] || kod));
      const g = el('input');
      g.type = 'text'; g.inputMode = 'decimal'; g.dataset.kod = kod;
      g.value = fiyat(kod) != null ? sayiYaz(fiyat(kod), 4) : '';
      g.placeholder = 'fiyat yaz';
      g.addEventListener('change', () => {
        const n = Z.sayiOku(g.value);
        if (n > 0) f.elle[kod] = n; else delete f.elle[kod];
        kaydet(); g.blur(); hepsiniGuncelle();
      });
      g.addEventListener('keydown', e => { if (e.key === 'Enter') g.blur(); });
      satir.append(g, el('span', 'fiyat-birim', '₺'));
      if (f.elle[kod] != null) {
        const s = el('button', 'kucuk-dugme', '↺');
        s.title = 'Otomatik fiyata dön'; s.setAttribute('aria-label', 'Otomatik fiyata dön');
        s.onclick = () => { delete f.elle[kod]; kaydet(); hepsiniGuncelle(); };
        satir.append(s);
      }
      kutu.append(satir);
    });
  }
  function zamanYaz(z) {
    const d = new Date(String(z).replace(' ', 'T'));
    if (isNaN(d)) return z;
    return d.toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  }

  // ---------- Mallar ----------
  function mallariYaz() {
    const kutu = $('gruplar');
    kutu.replaceChildren();
    GRUPLAR.forEach(G => {
      const bolum = el('div', 'grup');
      bolum.dataset.grup = G.grup;
      const bas = el('div', 'grup-bas');
      bas.append(el('h3', '', G.ad), el('span', 'grup-toplam'));
      bolum.append(bas);
      if (G.not) bolum.append(el('p', 'not', G.not));
      durum.kalemler.filter(k => k.grup === G.grup).forEach(k => bolum.append(kalemSatiri(G, k)));
      const ekle = el('button', 'ekle', '➕ ' + G.ekle);
      ekle.onclick = () => {
        const k = { id: ++sonId, grup: G.grup, tur: G.turler[0][0], miktar: 0, yazi: '' };
        durum.kalemler.push(k); kaydet(); mallariYaz(); hepsiniGuncelle();
        const g = document.querySelector('[data-id="' + k.id + '"] input');
        if (g) g.focus();
      };
      bolum.append(ekle);
      kutu.append(bolum);
    });
  }

  function kalemSatiri(G, k) {
    const satir = el('div', 'kalem');
    satir.dataset.id = k.id;
    const sec = el('select');
    sec.setAttribute('aria-label', 'Tür');
    G.turler.forEach(([v, a]) => { const o = el('option', '', a); o.value = v; sec.append(o); });
    sec.value = k.tur;
    sec.onchange = () => { k.tur = sec.value; kaydet(); mallariYaz(); hepsiniGuncelle(); };
    const alt = el('div', 'kalem-alt');
    const g = el('input');
    g.type = 'text'; g.inputMode = 'decimal'; g.placeholder = '0'; g.value = k.yazi || '';
    g.setAttribute('aria-label', 'Miktar');
    g.addEventListener('input', () => { k.yazi = g.value; k.miktar = Z.sayiOku(g.value); kaydet(); hepsiniGuncelle(); });
    const birim = el('span', 'birim', G.birim(k.tur));
    const deger = el('span', 'kalem-deger');
    const sil = el('button', 'kucuk-dugme sil', '✕');
    sil.setAttribute('aria-label', 'Sil');
    sil.onclick = () => { durum.kalemler = durum.kalemler.filter(x => x !== k); kaydet(); mallariYaz(); hepsiniGuncelle(); };
    alt.append(g, birim, sil);
    satir.append(sec, alt, deger);
    return satir;
  }

  // ---------- Hesap ----------
  function hesapYaz() {
    const r = Z.hesapla(durum.kalemler, fiyat, durum.olcu);
    // Kalem ve grup değerleri
    document.querySelectorAll('.kalem').forEach(s => {
      const k = durum.kalemler.find(x => x.id === +s.dataset.id); if (!k) return;
      const d = Z.kalemDegeri(k, fiyat);
      const yer = s.querySelector('.kalem-deger');
      if (k.grup === 'doviz' || k.grup === 'altin' || k.grup === 'gumus') yer.textContent = d == null ? 'fiyat yok' : k.miktar ? '≈ ' + tl(d) : '';
      else yer.textContent = '';
    });
    document.querySelectorAll('.grup').forEach(b => {
      let t = 0;
      durum.kalemler.filter(k => k.grup === b.dataset.grup).forEach(k => { t += Z.kalemDegeri(k, fiyat) || 0; });
      b.querySelector('.grup-toplam').textContent = t ? (b.dataset.grup === 'borc' ? '−' : '') + tl(t) : '';
    });

    const olcuYazi = durum.olcu === 'gumus' ? '595 g gümüş' : '80,18 g altın';
    const satirlar = [];
    const s = (a, b, sinif) => satirlar.push('<div class="hesap-satir ' + (sinif || '') + '"><span>' + a + '</span><b>' + b + '</b></div>');
    s('Mallarımın toplamı', tl(r.varlik));
    if (r.borc) s('Borçlarım', '− ' + tl(r.borc));
    s('Zekâta tabi net mal', tl(r.net), 'cizgi');
    s('Nisap (' + olcuYazi + ')', r.nisapTL == null ? 'fiyat gerekli' : tl(r.nisapTL));
    let html = satirlar.join('');
    if (r.eksikFiyat.length) html += '<p class="uyari">⚠️ Şu fiyatlar eksik, aşağıdaki Fiyatlar bölümüne yaz: ' + r.eksikFiyat.map(k => FIYAT_ADI[k] || k).join(', ') + '</p>';
    if (r.nisapTL != null) {
      if (r.nisapVar) {
        html += '<div class="karar evet"><div>Zekâtın (kırkta bir)</div><b>' + tl(r.zekat) + '</b>';
        const has = fiyat('HAS');
        if (has) html += '<small>Altın olarak vermek istersen ≈ ' + sayiYaz(r.zekat / has, 2) + ' gram has altın</small>';
        html += '</div>';
      } else if (r.net > 0) {
        html += '<div class="karar hayir"><div>Nisaba ulaşmıyorsun, zekât gerekmez</div><small>Nisaba ' + tl(r.nisapTL - r.net) + ' eksik</small></div>';
      } else {
        html += '<div class="karar"><div>Mallarını yukarıya yaz</div></div>';
      }
    }
    if (durum.baslangic && r.nisapVar) {
      const zg = Z.zekatGunu(durum.baslangic), kalan = Z.gunFarki(Z.bugun(), zg);
      if (kalan > 0 && !verildi(zg)) html += '<p class="not">Zekât gününe ' + kalan + ' gün var. O gün elindeki mallara göre yeniden bak; istersen şimdiden de verebilirsin.</p>';
    }
    $('sonucDetay').innerHTML = html;
    $('altTutar').textContent = r.nisapTL == null ? '–' : r.nisapVar ? tl(r.zekat) : 'Gerekmez';
    $('altYazi').textContent = r.nisapVar ? 'Zekâtın' : 'Zekât';
    $('altCubuk').classList.toggle('evet', r.nisapVar);
    return r;
  }

  // ---------- Gün ----------
  // Bu zekât yılının zekâtı verildi mi?
  const verildi = zg => durum.gecmis.some(g => g.zekatGunu === zg);
  // Zekâtı verilmiş ve günü gelmiş yılı geride bırak: yeni yıl zekât gününden başlar
  function yilIlerlet() {
    let degisti = false;
    while (durum.baslangic) {
      const zg = Z.zekatGunu(durum.baslangic);
      if (!verildi(zg) || zg > Z.bugun()) break;
      durum.baslangic = zg; degisti = true;
    }
    if (degisti) kaydet();
  }
  let tarihDuzenle = false;
  function gunYaz() {
    yilIlerlet();
    const b = durum.baslangic;
    const sec = !b || tarihDuzenle;
    $('gunYok').hidden = !sec; $('gunVar').hidden = sec;
    if (sec) return;
    const zg = Z.zekatGunu(b), kalan = Z.gunFarki(Z.bugun(), zg), odendi = verildi(zg);
    const sayac = $('sayac');
    sayac.className = odendi ? 'verildi' : kalan > 30 ? '' : kalan > 0 ? 'yakin' : 'geldi';
    if (odendi) { $('sayacSayi').textContent = '✔ Verildi'; $('sayacYazi').textContent = 'bu yılın zekâtı'; }
    else if (kalan > 0) { $('sayacSayi').textContent = kalan; $('sayacYazi').textContent = 'gün kaldı'; }
    else if (kalan === 0) { $('sayacSayi').textContent = 'Bugün'; $('sayacYazi').textContent = 'zekât günün!'; }
    else { $('sayacSayi').textContent = 'Vakti geldi'; $('sayacYazi').textContent = (-kalan) + ' gün önce'; }
    $('gunTarih').innerHTML = odendi
      ? 'Bu yılın zekâtını önceden verdin. Yeni zekât yılı <b>' + miladi(zg) + '</b> · ' + Z.hicriYazi(zg) + ' günü başlar.'
      : 'Zekât günün: <b>' + miladi(zg) + '</b> · ' + Z.hicriYazi(zg);
    $('gunBas').textContent = (durum.gecmis.length ? 'Bu zekât yılı başladı: ' : 'Nisaba ulaştığın gün: ') + miladi(b) + ' · ' + Z.hicriYazi(b);
    $('btnVerdim').hidden = odendi;
  }
  $('girBaslangic').max = Z.bugun();
  // Tarih yazarken her rakamda kaydetme: sadece "Tamam"a basınca al
  $('girBaslangic').min = '1990-01-01';
  $('girBaslangic').addEventListener('input', () => { $('tarihUyari').hidden = true; });
  $('btnTarihTamam').onclick = () => {
    const t = $('girBaslangic').value, uyari = $('tarihUyari');
    const hata = !t ? 'Önce bir tarih seç.' : t < '1990-01-01' ? 'Yıl çok eski görünüyor, tarihi kontrol et.' : t > Z.bugun() ? 'İleri bir tarih seçilemez.' : null;
    if (hata) { uyari.textContent = '⚠️ ' + hata; uyari.hidden = false; return; }
    uyari.hidden = true;
    durum.baslangic = t; tarihDuzenle = false;
    kaydet(); hepsiniGuncelle();
  };
  $('btnBugun').onclick = () => { durum.baslangic = Z.bugun(); tarihDuzenle = false; kaydet(); hepsiniGuncelle(); };
  $('btnTarihDegis').onclick = () => { $('girBaslangic').value = durum.baslangic; tarihDuzenle = true; gunYaz(); };
  $('btnSifirlandi').onclick = () => {
    if (!confirm('Malın tamamen bittiyse (sıfıra indiyse) zekât yılı yeniden başlar. Malın yeniden nisaba ulaştığı günü seçeceksin. Devam edilsin mi?')) return;
    durum.baslangic = null; tarihDuzenle = false; $('girBaslangic').value = ''; kaydet(); hepsiniGuncelle();
  };
  $('btnVerdim').onclick = () => {
    const r = Z.hesapla(durum.kalemler, fiyat, durum.olcu);
    $('girVerilen').value = r.zekat ? sayiYaz(r.zekat, 2) : '';
    $('girVerilenTarih').value = Z.bugun();
    $('girVerilenTarih').max = Z.bugun();
    $('verdimPerde').hidden = false;
  };
  $('btnVerdimKaydet').onclick = () => {
    const tutar = Z.sayiOku($('girVerilen').value);
    if (!tutar) { $('girVerilen').focus(); return; }
    const zg = Z.zekatGunu(durum.baslangic);
    durum.gecmis.unshift({ tarih: $('girVerilenTarih').value || Z.bugun(), tutar, zekatGunu: zg });
    // Zekât günü geldiyse yeni yıl hemen, gelmediyse o gün başlar (yilIlerlet)
    kaydet();
    $('verdimPerde').hidden = true;
    hepsiniGuncelle();
  };

  function gecmisYaz() {
    $('gecmisKart').hidden = !durum.gecmis.length;
    const ul = $('gecmisListe');
    ul.replaceChildren();
    durum.gecmis.forEach((g, i) => {
      const li = el('li');
      const sol = el('div');
      sol.append(el('b', '', tl(g.tutar)), el('small', '', miladi(g.tarih) + ' · ' + Z.hicriYazi(g.tarih)));
      const sil = el('button', 'kucuk-dugme sil', '✕');
      sil.setAttribute('aria-label', 'Kaydı sil');
      sil.onclick = () => { if (confirm('Bu kayıt silinsin mi?')) { durum.gecmis.splice(i, 1); kaydet(); gecmisYaz(); } };
      li.append(sol, sil);
      ul.append(li);
    });
  }

  function hepsiniGuncelle() { gunYaz(); hesapYaz(); fiyatlariYaz(); gecmisYaz(); }

  // ---------- Ayarlar, pencereler ----------
  document.querySelectorAll('input[name="olcu"]').forEach(r => {
    r.checked = r.value === durum.olcu;
    r.onchange = () => { durum.olcu = r.value; kaydet(); hepsiniGuncelle(); };
  });
  $('btnHepsiniSil').onclick = () => {
    if (!confirm('Bütün mallar, zekât günü ve geçmiş kayıtlar bu telefondan silinecek. Geri alınamaz. Silinsin mi?')) return;
    try { localStorage.removeItem(ANAHTAR); } catch (x) { /* önemli değil */ }
    location.reload();
  };
  $('btnAyarlar').onclick = () => { $('ayarPerde').hidden = false; };
  $('btnKurallar').onclick = () => { $('kurallarPerde').hidden = false; };
  $('btnFiyatYenile').onclick = () => fiyatGetir();
  $('btnBasla').onclick = () => { $('acilis').hidden = true; try { localStorage.setItem('zekatAcilisGoruldu', '1'); } catch (x) { /* önemli değil */ } };
  try { if (localStorage.getItem('zekatAcilisGoruldu') === '1') $('acilis').hidden = true; } catch (x) { /* önemli değil */ }
  document.querySelectorAll('.perde .kapat').forEach(b => { b.onclick = () => { b.closest('.perde').hidden = true; }; });
  document.querySelectorAll('.perde').forEach(p => p.addEventListener('click', e => { if (e.target === p && p.id !== 'acilis') p.hidden = true; }));

  mallariYaz();
  hepsiniGuncelle();
  fiyatGetir();
})();
