// Moderated community Q&A. Requires a D1 binding and an admin secret.
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Robots-Tag":"noindex","X-Content-Type-Options":"nosniff"}});
const categories=["Vize / Oturum","Hibe / Finans","Konaklama","Learning Agreement","Staj / Öğrenim","Diğer"];
const digest=async value=>new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)));
const equal=async(a,b)=>{const x=await digest(a),y=await digest(b);let d=0;for(let i=0;i<x.length;i++)d|=x[i]^y[i];return d===0};
const clean=(v,max)=>typeof v==="string"?v.trim().slice(0,max):"";
async function communityApi(request,env){
 const url=new URL(request.url),path=url.pathname;
 const ready=!!(env.COMMUNITY_DB && typeof env.COMMUNITY_ADMIN_TOKEN==="string" && env.COMMUNITY_ADMIN_TOKEN.length>=24);
 if(path==="/api/community/status"&&request.method==="GET")return json({ready});
 if(!ready)return json({error:"Topluluk veri kaydı henüz etkin değil."},503);
 const db=env.COMMUNITY_DB;
 const admin=path==="/api/community/admin";
 if(admin&&!(await equal(request.headers.get("Authorization")||"","Bearer "+env.COMMUNITY_ADMIN_TOKEN)))return json({error:"Yönetici parolası hatalı."},401);
 try{
  await db.prepare("CREATE TABLE IF NOT EXISTS community_questions (id TEXT PRIMARY KEY, country TEXT NOT NULL, category TEXT NOT NULL, question TEXT NOT NULL, answer TEXT, created_at TEXT NOT NULL, answered_at TEXT, status TEXT NOT NULL DEFAULT 'pending', fingerprint TEXT)").run();
  if(request.method==="GET"&&path==="/api/community"){
   const r=await db.prepare("SELECT id,country,category,question,answer,created_at,answered_at FROM community_questions WHERE status='published' ORDER BY answered_at DESC LIMIT 60").all();return json({questions:r.results});
  }
  if(request.method==="GET"&&admin){
   const r=await db.prepare("SELECT id,country,category,question,answer,created_at,status FROM community_questions WHERE status!='rejected' ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 100").all();return json({questions:r.results});
  }
  if(request.method!=="POST"||(!admin&&path!=="/api/community"))return json({error:"Geçersiz işlem."},405);
  if(request.headers.get("Origin")!==url.origin || !request.headers.get("Content-Type")?.includes("application/json"))return json({error:"Geçersiz istek."},403);
  const raw=await request.text();if(raw.length>12000)return json({error:"İstek çok uzun."},413);
  let data;try{data=JSON.parse(raw)}catch{return json({error:"Geçersiz veri."},400)}
  if(!data||typeof data!=="object")return json({error:"Geçersiz veri."},400);
  if(admin){
   const id=clean(data.id,80),answer=clean(data.answer,4000);
   if(!id)return json({error:"Soru bulunamadı."},400);
   if(data.action==="reject"){await db.prepare("UPDATE community_questions SET status='rejected',fingerprint=NULL WHERE id=?").bind(id).run();return json({ok:true})}
   if(answer.length<10)return json({error:"Yanıt en az 10 karakter olmalı."},400);
   const r=await db.prepare("UPDATE community_questions SET answer=?,answered_at=?,status='published',fingerprint=NULL WHERE id=?").bind(answer,new Date().toISOString(),id).run();return json({ok:r.meta.changes>0});
  }
  if(data.website)return json({error:"Gönderim reddedildi."},400);
  const question=clean(data.question,1600),country=clean(data.country,80),category=clean(data.category,50);
  if(question.length<15||!country||!categories.includes(category)||data.consent!==true)return json({error:"Ülke, konu ve en az 15 karakterlik soru gerekli."},400);
  // Block obvious contact details; never collect name, email, identity documents.
  if(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(question)||/\b\d{9,}\b/.test(question)||/https?:\/\//i.test(question))return json({error:"Kişisel bilgileri ve bağlantıları çıkarıp tekrar gönderin."},400);
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  const window=new Date().toISOString().slice(0,13);
  const fp=Array.from(await digest(env.COMMUNITY_ADMIN_TOKEN+"|"+ip+"|"+window),x=>x.toString(16).padStart(2,"0")).join("");
  const count=await db.prepare("SELECT COUNT(*) AS n FROM community_questions WHERE fingerprint=?").bind(fp).first();
  if(count.n>=3)return json({error:"Çok fazla soru gönderdiniz. Daha sonra tekrar deneyin."},429);
  await db.prepare("UPDATE community_questions SET fingerprint=NULL WHERE created_at < ? AND fingerprint IS NOT NULL").bind(new Date(Date.now()-7200000).toISOString()).run();
  await db.prepare("INSERT INTO community_questions(id,country,category,question,created_at,fingerprint) VALUES (?,?,?,?,?,?)").bind(crypto.randomUUID(),country,category,question,new Date().toISOString(),fp).run();
  return json({ok:true,message:"Sorunuz kaydedildi. Yönetici yanıtladığında toplulukta yayımlanacak."},201);
 }catch(e){return json({error:"Topluluk geçici olarak kullanılamıyor."},503)}
}

const SITE_HOST = "vizeerasmus.com";
const SITE_ORIGIN = `https://${SITE_HOST}`;

function cleanPath(pathname) {
  let path = pathname || "/";
  path = path.replace(/\/index\.html$/i, "/").replace(/\.html$/i, "");
  path = path.replace(/\/{2,}/g, "/");
  if (!path.startsWith("/")) path = `/${path}`;
  return path || "/";
}

function canonicalUrl(url) {
  const path = cleanPath(url.pathname);
  return `${SITE_ORIGIN}${path === "/" ? "/" : path}`;
}

function replaceSeoUrl(html, canonical) {
  let body = html;
  const canonicalTag = `<link rel="canonical" href="${canonical}">`;
  const ogUrlTag = `<meta property="og:url" content="${canonical}">`;

  if (/<link\s+[^>]*rel=["']canonical["'][^>]*>/i.test(body)) {
    body = body.replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>/i, canonicalTag);
  } else {
    body = body.replace(/<head([^>]*)>/i, `<head$1>${canonicalTag}`);
  }

  if (/<meta\s+[^>]*property=["']og:url["'][^>]*>/i.test(body)) {
    body = body.replace(/<meta\s+[^>]*property=["']og:url["'][^>]*>/i, ogUrlTag);
  } else {
    body = body.replace(/<head([^>]*)>/i, `<head$1>${ogUrlTag}`);
  }

  return body;
}


// Cloudflare's SPA asset fallback can return index.html with HTTP 200 for a
// nonexistent URL. Keep the original canonical long enough to detect that case;
// otherwise rewriting it would manufacture an indexable duplicate homepage.
function isHomepageFallback(html, pathname) {
  if (cleanPath(pathname) === "/") return false;
  const tag = html.match(/<link\b[^>]*\brel=["']canonical["'][^>]*>/i);
  const href = tag && tag[0].match(/\bhref=["']([^"']+)["']/i);
  if (!href) return false;
  try { return cleanPath(new URL(href[1], SITE_ORIGIN).pathname) === "/"; }
  catch { return false; }
}
function notFoundResponse(headers) {
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("X-Robots-Tag", "noindex, follow");
  headers.set("Cache-Control", "no-store");
  headers.set("X-SEO-Not-Found", "homepage-fallback");
  headers.delete("content-length");
  headers.delete("etag");
  headers.delete("Link");
  return new Response('<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>Sayfa Bulunamadı</title><main style="max-width:42rem;margin:12vh auto;padding:24px;font-family:system-ui"><h1>Sayfa bulunamadı</h1><p>Aradığınız sayfa taşınmış veya mevcut olmayabilir.</p><a href="/">Ana sayfaya dön</a></main></html>', {status:404,headers});
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isCustomDomain = url.hostname === SITE_HOST || url.hostname === `www.${SITE_HOST}`;
    const path = cleanPath(url.pathname);
    if (url.pathname.startsWith("/api/community") && (url.hostname===SITE_HOST || url.hostname.endsWith(".pages.dev"))) return communityApi(request,env);

    // Verification/search metadata are actual static files on either host.
    // Serve these without the normal www/apex redirect or an SPA HTML fallback.
    const staticMetaTypes = {
      "/BingSiteAuth.xml": "application/xml; charset=utf-8",
      "/sitemap.xml": "application/xml; charset=utf-8",
      "/robots.txt": "text/plain; charset=utf-8",
    };
    const metaType = staticMetaTypes[url.pathname] ||
      (/^\/[a-f0-9]{32}\.txt$/i.test(url.pathname) ? "text/plain; charset=utf-8" : null);
    if (isCustomDomain && url.protocol === "https:" && (url.hostname === SITE_HOST || url.pathname === "/BingSiteAuth.xml") && metaType &&
        (request.method === "GET" || request.method === "HEAD")) {
      const asset = await env.ASSETS.fetch(request);
      const assetHeaders = new Headers(asset.headers);
      if (asset.status === 404 || (assetHeaders.get("content-type") || "").includes("text/html")) {
        return new Response(request.method === "HEAD" ? null : "Not found", {
          status: 404, headers: {"Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex", "Cache-Control": "no-store"},
        });
      }
      if (asset.ok) {
        assetHeaders.set("Content-Type", metaType);
        return new Response(asset.body, {status: asset.status, statusText: asset.statusText, headers: assetHeaders});
      }
      return asset;
    }

    // One public URL form: HTTPS + apex host + extensionless HTML paths.
    if (
      isCustomDomain &&
      (url.protocol !== "https:" || url.hostname !== SITE_HOST || path !== url.pathname)
    ) {
      const target = new URL(`${SITE_ORIGIN}${path}`);
      target.search = url.search;
      return new Response(null, {
        status: 301,
        headers: {
          Location: target.toString(),
          "Cache-Control": "public, max-age=3600, s-maxage=3600",
          "X-VizeErasmus-Canonical-Redirect": "2026-09-17",
        },
      });
    }

    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);

    // Preview/project domains must never become competing Google URLs.
    if (url.hostname.endsWith(".pages.dev")) {
      headers.set("X-Robots-Tag", "noindex, nofollow");
    }

    if (response.status >= 400) {
      headers.set("X-Robots-Tag", "noindex, follow");
      return new Response(response.body, {status:response.status,statusText:response.statusText,headers});
    }

    const contentType = headers.get("content-type") || "";
    if (!contentType.includes("text/html")) {
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }

    const canonical = canonicalUrl(url);
    const html = await response.text();
    if (isHomepageFallback(html, url.pathname)) return notFoundResponse(headers);
    const body = replaceSeoUrl(html, canonical).replace(/<\/head>/i, '<link rel="stylesheet" href="/assets/brand/brand.css?v=1"><link rel="icon" type="image/png" sizes="48x48" href="/assets/brand/favicon.png"></head>').replace(/src=(["'])([^"']*country-data\.js)(?:\?[^"']*)?\1/g, 'src="$2?v=20261221-seo"');
    headers.delete("content-length");
    headers.set("Link", `<${canonical}>; rel="canonical"`);

    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};

