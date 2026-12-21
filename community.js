(()=>{
const q=id=>document.getElementById(id), root=q("ve-community");
if(!root)return;
const make=(tag,value,cls)=>{let e=document.createElement(tag);if(value!=null)e.textContent=value;if(cls)e.className=cls;return e};
const call=async(path,method="GET",data,token)=>{const r=await fetch(path,{method,cache:"no-store",headers:{...(data?{"Content-Type":"application/json"}:{}),...(token?{Authorization:"Bearer "+token}:{})},...(data?{body:JSON.stringify(data)}:{})});const j=await r.json();if(!r.ok)throw new Error(j.error||"İşlem başarısız.");return j};
const msg=(id,t)=>q(id).textContent=t;
let token="";
const render=async()=>{const j=await call("/api/community");const l=q("ve-thread-list");l.replaceChildren();if(!j.questions.length){l.append(make("p","Henüz yayımlanmış gerçek soru yok. İlk soruyu sen gönderebilirsin."));return}
 for(const t of j.questions){const a=make("article",null,"ve-thread");a.append(make("h3",t.question),make("small",t.country+" · "+t.category),make("b","VizeErasmus ekibi"),make("p",t.answer));l.append(a)}};
const adminRender=async()=>{const j=await call("/api/community/admin","GET",null,token);const l=q("ve-admin-list");l.replaceChildren();if(!j.questions.length)l.append(make("p","Henüz kayıtlı soru yok."));
 for(const t of j.questions){const a=make("article",null,"ve-thread");a.append(make("h3",t.question),make("small",t.country+" · "+t.category+" · "+(t.status==="pending"?"Yanıt bekliyor":"Yayımlandı")));const ta=make("textarea");ta.value=t.answer||"";ta.rows=4;ta.maxLength=4000;ta.setAttribute("aria-label","Yanıt");
 const btn=make("button","Yanıtla ve yayımla","button");btn.type="button";btn.onclick=async()=>{btn.disabled=true;try{await call("/api/community/admin","POST",{id:t.id,answer:ta.value},token);msg("ve-admin-status","Yanıt yayımlandı.");await adminRender();await render()}catch(e){msg("ve-admin-status",e.message);btn.disabled=false}};
 const reject=make("button","Yayından kaldır / reddet","ve-secondary");reject.type="button";reject.onclick=async()=>{reject.disabled=true;try{await call("/api/community/admin","POST",{id:t.id,action:"reject"},token);await adminRender();await render()}catch(e){msg("ve-admin-status",e.message);reject.disabled=false}};
 a.append(ta,btn,reject);l.append(a)}};
(async()=>{try{const s=await call("/api/community/status");if(!s.ready){msg("ve-community-status","Çevrimiçi soru kaydı henüz etkin değil. Sorunu WhatsApp üzerinden gönderebilirsin.");return}
q("ve-question-form").hidden=false;q("ve-admin").hidden=false;msg("ve-community-status","Sorular, kişisel bilgiler içermemeli. Yönetici yanıtı ile birlikte yayımlanır.");await render()}catch(e){msg("ve-community-status","Topluluk kaydı geçici olarak erişilemiyor. WhatsApp üzerinden bize ulaşabilirsin.")}})();
q("ve-question-form").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,button=f.querySelector("button[type=submit]");button.disabled=true;const d=Object.fromEntries(new FormData(f));d.consent=f.elements.consent.checked;try{const r=await call("/api/community","POST",d);msg("ve-question-status",r.message);f.reset()}catch(e){msg("ve-question-status",e.message)}finally{button.disabled=false}});
q("ve-admin-login").addEventListener("submit",async e=>{e.preventDefault();token=q("ve-admin-token").value;q("ve-admin-token").value="";try{await adminRender();msg("ve-admin-status","Yönetici girişi başarılı.")}catch(e){token="";msg("ve-admin-status",e.message)}});
})();