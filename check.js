// İSPARK abone formunda hedef otoparkın listeye girip girmediğini kontrol eder.
// Site, kontenjanı dolu otoparkları listeden çıkarıyor; hedef listede görünürse yer açılmış demektir.
const { chromium } = require('playwright');

// Resmi adı: "Esenler Adem Baştürk Kültür Merkezi Katlı". Sadece "Baştürk" aranıyor; listede başka Baştürk yok.
const TARGET = process.env.TARGET || 'Baştürk';           // aranacak otopark adı (harf/Türkçe karakter farkı önemsiz)
const ARAC_TIPI = process.env.ARAC_TIPI || '1';            // 1 = Otomobil, 10 = Motosiklet
const YAKIT_TIPI = process.env.YAKIT_TIPI || '1';          // 1 Benzin, 2 Dizel, 3 LPG-CNG, 4 Elektrik
const NTFY_TOPIC = process.env.NTFY_TOPIC;                 // ntfy.sh konu adı (telefon bildirimi)

// "BAŞTÜRK", "Basturk", "baştürk" hepsi "basturk" olur; fazla boşluklar teke iner.
const norm = (s) => s.toLocaleLowerCase('tr-TR')
  .replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/\s+/g, ' ').trim();

async function notify(title, message) {
  if (!NTFY_TOPIC) { console.log('NTFY_TOPIC yok, bildirim atlanıyor.'); return; }
  const res = await fetch(`https://ntfy.sh/${encodeURIComponent(NTFY_TOPIC)}`, {
    method: 'POST',
    body: message,
    headers: {
      Title: title,   // HTTP başlığı: sadece ASCII karakter kullan
      Priority: 'urgent',
      Tags: 'car,rotating_light',
      Click: 'https://ispark.istanbul/abone/',
    },
  });
  console.log('Bildirim gönderildi:', res.status);
}

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto('https://ispark.istanbul/abone/', { waitUntil: 'domcontentloaded', timeout: 60000 });

    await page.selectOption('#AracTipi', ARAC_TIPI);
    await page.waitForFunction(() => document.querySelectorAll('#YakitTipi option').length > 1, null, { timeout: 30000 });
    await page.selectOption('#YakitTipi', YAKIT_TIPI);
    await page.waitForFunction(() => document.querySelectorAll('#Otopark option').length > 1, null, { timeout: 30000 });

    const parks = await page.$$eval('#Otopark option', (os) => os.map((o) => o.textContent.trim()).filter(Boolean));
    console.log(`Listede ${parks.length - 1} otopark var.`);

    const hits = parks.filter((p) => norm(p).includes(norm(TARGET)));
    if (hits.length) {
      console.log('BULUNDU:', hits.join(', '));
      await notify('ISPARK: yer acildi!', `${hits.join(', ')} abonelik listesinde! Hemen basvur: https://ispark.istanbul/abone/`);
    } else {
      console.log(`"${TARGET}" listede yok (dolu).`);
    }
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
