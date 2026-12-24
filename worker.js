const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS services(id INTEGER PRIMARY KEY, name_ar TEXT NOT NULL, name_en TEXT, desc_ar TEXT, desc_en TEXT, price TEXT, minutes INTEGER DEFAULT 30, active INTEGER DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS offers(id INTEGER PRIMARY KEY, title_ar TEXT NOT NULL, title_en TEXT, body_ar TEXT, body_en TEXT, ends_on TEXT, active INTEGER DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS media(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, file_key TEXT NOT NULL, caption TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY, title TEXT NOT NULL, body TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS customers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, notes TEXT)`,
  `CREATE TABLE IF NOT EXISTS bookings(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), service_id INTEGER REFERENCES services(id), day TEXT NOT NULL, time TEXT NOT NULL, status TEXT DEFAULT 'new', created_at TEXT DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS one_per_slot ON bookings(day,time) WHERE status!='cancelled'`,
];

const TEXT = {
  ar: { dir: "rtl", name: "عيادة ايڤون الجابر", line: "عنايةٌ هادئة بجمالكِ، بمواعيد تناسب يومكِ.", cta: "تعرّفي على خدماتنا", services: "الخدمات والأسعار", empty: "ستُضاف الخدمات قريباً.", offers: "العروض", other: "English", code: "en" },
  en: { dir: "ltr", name: "Evon Al Jaber Clinic", line: "Calm, careful beauty treatments, booked around your day.", cta: "See our services", services: "Services and prices", empty: "Services will be added soon.", offers: "Offers", other: "العربية", code: "ar" },
};

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function page(lang, services, offers) {
  const t = TEXT[lang];
  const pick = (row, key) => esc((lang === "en" && row[key + "_en"]) || row[key + "_ar"]);
  const list = services.length
    ? services.map((s) => `<li><div><h3>${pick(s, "name")}</h3><p>${pick(s, "desc")}</p></div><b>${esc(s.price)}</b></li>`).join("")
    : `<li><p>${t.empty}</p></li>`;
  const deals = offers.length
    ? `<section><h2>${t.offers}</h2><ul>${offers.map((o) => `<li><div><h3>${pick(o, "title")}</h3><p>${pick(o, "body")}</p></div></li>`).join("")}</ul></section>`
    : "";

  return `<!doctype html><html lang="${lang}" dir="${t.dir}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${t.name}</title>
<link href="https://fonts.googleapis.com/css2?family=El+Messiri:wght@500;700&family=Tajawal:wght@400;700&display=swap" rel="stylesheet">
<style>
:root{--blush:#fbe4ea;--rose:#b4496a;--gold:#b8934a;--ink:#452b35;--white:#fff}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{font-family:Tajawal,Tahoma,sans-serif;background:var(--white);color:var(--ink);line-height:1.8}
h1,h2,h3{font-family:"El Messiri",Tahoma,serif;line-height:1.35}
header{background:var(--blush);padding:16px 20px 56px;text-align:center}
nav{text-align:end}
nav a{color:var(--ink)}
.arch{max-width:420px;margin:24px auto 0;padding:88px 24px 40px;background:var(--white);border:1px solid var(--gold);outline:1px solid var(--gold);outline-offset:8px;border-radius:999px 999px 6px 6px}
h1{font-size:clamp(2rem,9vw,2.8rem)}
.arch p{margin:16px 0 28px}
.btn{display:inline-block;background:var(--rose);color:var(--white);padding:12px 28px;border-radius:40px;text-decoration:none;font-weight:700}
a:focus-visible{outline:3px solid var(--gold);outline-offset:3px}
section{max-width:640px;margin:0 auto;padding:48px 20px}
h2{font-size:1.8rem;border-bottom:1px solid var(--gold);padding-bottom:8px}
ul{list-style:none}
li{display:flex;justify-content:space-between;gap:16px;padding:18px 0;border-bottom:1px solid var(--blush)}
li b{color:var(--rose);white-space:nowrap}
footer{background:var(--blush);text-align:center;padding:24px}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
</style></head><body>
<header><nav><a href="?lang=${t.code}">${t.other}</a></nav>
<div class="arch"><h1>${t.name}</h1><p>${t.line}</p><a class="btn" href="#services">${t.cta}</a></div></header>
<main><section id="services"><h2>${t.services}</h2><ul>${list}</ul></section>${deals}</main>
<footer>${t.name}</footer></body></html>`;
}

let ready = false;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/") return new Response("Not found", { status: 404 });
    try {
      if (!ready) {
        await env.DB.batch(SCHEMA.map((sql) => env.DB.prepare(sql)));
        ready = true;
      }
      const [services, offers] = await env.DB.batch([
        env.DB.prepare("SELECT * FROM services WHERE active=1 ORDER BY id"),
        env.DB.prepare("SELECT * FROM offers WHERE active=1 AND (ends_on IS NULL OR ends_on='' OR ends_on>=date('now')) ORDER BY id DESC"),
      ]);
      const lang = url.searchParams.get("lang") === "en" ? "en" : "ar";
      return new Response(page(lang, services.results, offers.results), {
        headers: { "content-type": "text/html; charset=utf-8", "x-content-type-options": "nosniff" },
      });
    } catch (error) {
      console.error(error);
      return new Response("تعذّر تحميل الموقع. تحقّق من ربط قاعدة البيانات.", { status: 500, headers: { "content-type": "text/plain; charset=utf-8" } });
    }
  },
};
