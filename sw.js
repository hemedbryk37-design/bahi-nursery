/* إدارة الحضانات ورياض الأطفال — Service Worker (Cache-First كامل، يعمل بدون إنترنت) */
const V='smart-nursery-v38',C=V,SDKC='bahi-sdk';
const SHELL=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png'];
const abs=u=>new URL(u,self.registration.scope).href;
const OFFLINE_HTML='<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>إدارة الحضانات</title><body style="font-family:Tahoma,sans-serif;text-align:center;padding:40px 20px;background:#f5f3eb;color:#075c3a"><h2>التطبيق لم يُخزَّن على الجهاز بعد</h2><p>افتحه مرة واحدة والإنترنت متصل ليُحفَظ كاملًا، وبعدها يعمل دائمًا بدون اتصال.</p><button onclick="location.reload()" style="padding:10px 22px;border:0;border-radius:10px;background:#075c3a;color:#fff;font-size:16px">إعادة المحاولة</button></body></html>';

/* التثبيت: تنزيل كل ملفات الإصدار الجديد؛ إن فشل أي ملف يفشل التثبيت ويبقى الإصدار السابق وكاشه كما هما */
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(C);
 try{
  await Promise.all(SHELL.map(async u=>{
   const r=await fetch(new Request(abs(u),{cache:'reload'}));
   if(!r||!r.ok)throw new Error('تعذّر تنزيل '+u);
   await c.put(abs(u),r);
  }));
 }catch(err){await caches.delete(C);throw err}
})()));

/* لا skipWaiting تلقائي: ينتظر الإصدار الجديد حتى يضغط المستخدم «تحديث الآن» (رسالة SKIP_WAITING) أو يُغلق التطبيق */
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting()});

/* التفعيل: لا يصل إليه إلا إصدار اكتمل تخزينه؛ عندها فقط تُحذف كاشات الإصدارات القديمة */
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const ks=await caches.keys();
 await Promise.all(ks.filter(k=>k!==C&&k!==SDKC&&/^(smart|bahi)-nursery-/.test(k)).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));

self.addEventListener('fetch',e=>{
 const req=e.request;if(req.method!=='GET')return;
 const u=new URL(req.url);
 if(u.hostname==='www.gstatic.com'){e.respondWith(sdk(req));return}
 if(u.origin!==self.location.origin)return;
 e.respondWith(appFetch(req));
});

async function appFetch(req){
 const c=await caches.open(C);
 /* أي تنقّل داخل النطاق (حتى مع ?utm أو start_url مختلف) يُجاب فورًا من الكاش */
 if(req.mode==='navigate'||(req.headers.get('accept')||'').includes('text/html')){
  const shell=await c.match(abs('./index.html'))||await c.match(abs('./'));
  if(shell)return shell;
  try{return await fetch(req)}catch(err){return new Response(OFFLINE_HTML,{status:200,headers:{'Content-Type':'text/html; charset=utf-8'}})}
 }
 const hit=await c.match(req,{ignoreSearch:true});
 if(hit)return hit;
 try{
  const r=await fetch(req);
  if(r&&r.ok&&r.type==='basic')c.put(req,r.clone()).catch(()=>{});
  return r;
 }catch(err){return new Response('',{status:504,statusText:'offline'})}
}

/* مكتبة Firebase: من الكاش أولًا مع تحديث صامت في الخلفية */
async function sdk(req){
 const c=await caches.open(SDKC),m=await c.match(req);
 if(m){fetch(req).then(r=>{if(r&&(r.ok||r.type==='opaque'))c.put(req,r.clone())}).catch(()=>{});return m}
 try{const r=await fetch(req);if(r&&(r.ok||r.type==='opaque'))c.put(req,r.clone());return r}
 catch(err){return new Response('',{status:504,statusText:'offline'})}
}
