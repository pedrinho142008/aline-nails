const $=id=>document.getElementById(id);

let site={};
let token=localStorage.getItem("nail_admin_token")||sessionStorage.getItem("nail_admin_token")||"";
if(token){
 localStorage.setItem("nail_admin_token",token);
 sessionStorage.removeItem("nail_admin_token");
}
let toastTimer;
let financeMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1);
let selectedFinanceDate=localDateString(new Date());
let clearedAppointmentViews=new Set();
let appointmentCalendarMonth=new Date(
 new Date().getFullYear(),
 new Date().getMonth(),
 1
);
let selectedAppointmentDate=localDateString(new Date());
let financeViewCleared=false;


function escapeHTML(value){
 return String(value??"").replace(/[&<>"']/g,c=>({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
 })[c]);
}

function notify(message,error=false){
 const node=$("toast");

 if(!node){
  console.warn("Elemento #toast não encontrado:",message);
  return;
 }

 node.textContent=message;
 node.style.background=error?"#a93650":"#21191c";
 node.classList.add("show");
 clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>node.classList.remove("show"),3000);
}

function apiHeaders(){
 return {"Content-Type":"application/json","Authorization":"Bearer "+token};
}

async function api(path,options={}){
 const response=await fetch(path,{
  ...options,
  headers:{...apiHeaders(),...(options.headers||{})}
 });

 let data={};
 try{data=await response.json()}catch{}

 if(response.status===401){
  logout();
  throw new Error("Sessão expirada.");
 }

 if(!response.ok) throw new Error(data.error||"Erro na operação.");
 return data;
}

async function login(password){
 const response=await fetch("/api/login",{
  method:"POST",
  headers:{"Content-Type":"application/json"},
  body:JSON.stringify({password})
 });

 const data=await response.json();

 if(!response.ok) throw new Error(data.error||"Falha no login.");

 token=data.token;
 localStorage.setItem("nail_admin_token",token);
 await startApp();
}

function logout(){
 localStorage.removeItem("nail_admin_token");
 sessionStorage.removeItem("nail_admin_token");
 token="";
 $("app").hidden=true;
 $("loginScreen").hidden=false;
}

async function loadSite(){
 site=await api("/api/site");
 syncAdminBrand();
}

function syncAdminBrand(){
 const name=site?.brand?.name || "Estúdio de Unhas";
 const subtitle=site?.brand?.subtitle || "ADMINISTRAÇÃO";

 document.title="Painel administrativo | "+name;

 if($("adminBrandName"))$("adminBrandName").textContent=name;
 if($("adminBrandSubtitle"))$("adminBrandSubtitle").textContent=subtitle;
 if($("adminLoginBrand"))$("adminLoginBrand").textContent=name.toUpperCase();
}

function value(id,v){
 $(id).value=v??"";
}

function fillHome(){
 value("brandName",site.brand.name);
 value("brandSubtitle",site.brand.subtitle);
 value("heroEyebrow",site.hero.eyebrow);
 value("heroButton",site.hero.button);
 value("heroTitle",site.hero.title);
 value("heroHighlight",site.hero.highlight);
 value("heroDescription",site.hero.description);
 value("heroImage",site.hero.image);
 preview("heroPreview",site.hero.image);
}

function fillAbout(){
 const a=site.about;
 value("aboutEyebrow",a.eyebrow);
 value("aboutTitle",a.title);
 value("aboutHighlight",a.highlight);
 value("aboutDescription",a.description);
 value("aboutImage",a.image);
 preview("aboutPreview",a.image);
}

function fillPromo(){
 const p=site.promo;
 $("promoActive").checked=p.active!==false;
 value("promoEyebrow",p.eyebrow);
 value("promoTitle",p.title);
 value("promoHighlight",p.highlight);
 value("promoDescription",p.description);
 value("promoImage",p.image);
}

function fillContact(){
 const b=site.brand;
 const c=site.contact;
 const f=site.footer;
 value("brandWhatsapp",b.whatsapp);
 value("brandPhone",b.phone);
 value("brandAddress",b.address);
 value("brandHours",b.hours);
 value("brandInstagram",b.instagram);
 value("brandFacebook",b.facebook);
 value("contactTitle",c.title);
 value("contactDescription",c.description);
 value("footerDescription",f.description);
 value("footerCopyright",f.copyright);
}

function fillDesign(){
 value("brandPrimary",site.brand.primaryColor||"#d35d83");
 value("brandBackground",site.brand.backgroundColor||"#fff4f6");
 updateDesignPreview();
}

function preview(id,url){
 $(id).src=url||"";
 $(id).hidden=!url;
}

function collectHome(){
 site.brand.name=$("brandName").value;
 site.brand.subtitle=$("brandSubtitle").value;
 site.hero.eyebrow=$("heroEyebrow").value;
 site.hero.button=$("heroButton").value;
 site.hero.title=$("heroTitle").value;
 site.hero.highlight=$("heroHighlight").value;
 site.hero.description=$("heroDescription").value;
 site.hero.image=$("heroImage").value;
}

function collectAbout(){
 site.about.eyebrow=$("aboutEyebrow").value;
 site.about.title=$("aboutTitle").value;
 site.about.highlight=$("aboutHighlight").value;
 site.about.description=$("aboutDescription").value;
 site.about.image=$("aboutImage").value;
}

function collectPromo(){
 site.promo.active=$("promoActive").checked;
 site.promo.eyebrow=$("promoEyebrow").value;
 site.promo.title=$("promoTitle").value;
 site.promo.highlight=$("promoHighlight").value;
 site.promo.description=$("promoDescription").value;
 site.promo.image=$("promoImage").value;
}

function collectContact(){
 Object.assign(site.brand,{
  whatsapp:$("brandWhatsapp").value,
  phone:$("brandPhone").value,
  address:$("brandAddress").value,
  hours:$("brandHours").value,
  instagram:$("brandInstagram").value,
  facebook:$("brandFacebook").value
 });

 Object.assign(site.contact,{
  title:$("contactTitle").value,
  description:$("contactDescription").value
 });

 Object.assign(site.footer,{
  description:$("footerDescription").value,
  copyright:$("footerCopyright").value
 });
}

function collectDesign(){
 site.brand.primaryColor=$("brandPrimary").value;
 site.brand.backgroundColor=$("brandBackground").value;
}

async function saveAll(){
 collectHome();
 collectAbout();
 collectPromo();
 collectContact();
 collectDesign();

 try{
  await api("/api/content",{
   method:"PUT",
   body:JSON.stringify(site)
  });

  notify("Alterações salvas e publicadas!");
 }catch(error){
  notify(error.message,true);
 }
}

$("saveAll").addEventListener("click",saveAll);

function renderStats(){
 $("statServices").textContent=site.services.length;
 $("statGallery").textContent=site.gallery.length;
 $("statReviews").textContent=site.reviews.length;
}

function renderServices(){
 $("servicesList").innerHTML=site.services.map(s=>`
  <article class="service-admin-card">
   <div class="service-admin-image">
    ${s.image ? `<img src="${escapeHTML(s.image)}" alt="${escapeHTML(s.name)}">` : '<span>✿</span>'}
    <span class="service-admin-status ${s.active===false?"is-hidden":"is-active"}">
     ${s.active===false?"Oculto":"Publicado"}
    </span>
   </div>
   <div class="service-admin-content">
    <div class="service-admin-heading">
     <div>
      <span class="service-admin-label">SERVIÇO</span>
      <strong>${escapeHTML(s.name)}</strong>
     </div>
     <b>R$ ${escapeHTML(s.price||"0,00")}</b>
    </div>
    <p>${escapeHTML(s.description||"Sem descrição cadastrada.")}</p>
    <div class="service-admin-footer">
     <small>◷ ${escapeHTML(s.duration||"A combinar")}</small>
     <div class="item-actions">
      <button type="button" data-edit-service="${escapeHTML(s.id)}">EDITAR</button>
      <button type="button" data-delete-service="${escapeHTML(s.id)}">EXCLUIR</button>
     </div>
    </div>
   </div>
  </article>
 `).join("");

 document.querySelectorAll("[data-edit-service]").forEach(btn=>{
  btn.addEventListener("click",()=>editService(btn.dataset.editService));
 });

 document.querySelectorAll("[data-delete-service]").forEach(btn=>{
  btn.addEventListener("click",()=>deleteService(btn.dataset.deleteService));
 });
}

function editService(id){
 const s=site.services.find(x=>x.id===id);
 if(!s)return;

 value("serviceId",s.id);
 value("serviceName",s.name);
 value("servicePrice",s.price);
 value("serviceDuration",s.duration);
 value("serviceDescription",s.description);
 value("serviceImage",s.image);
 value("serviceActive",String(s.active!==false));

 $("serviceEditorTitle").textContent="Editar serviço";
 $("serviceEditor").hidden=false;
 $("serviceEditor").scrollIntoView({behavior:"smooth"});
}

function newService(){
 ["serviceId","serviceName","servicePrice","serviceDuration","serviceDescription","serviceImage"].forEach(id=>value(id,""));
 value("serviceActive","true");
 $("serviceEditorTitle").textContent="Novo serviço";
 $("serviceEditor").hidden=false;
 $("serviceEditor").scrollIntoView({behavior:"smooth"});
}

async function saveService(){
 const id=$("serviceId").value||crypto.randomUUID();
 const item={
  id,
  name:$("serviceName").value.trim(),
  price:$("servicePrice").value.trim(),
  duration:$("serviceDuration").value.trim()||"A combinar",
  description:$("serviceDescription").value.trim(),
  image:$("serviceImage").value.trim(),
  active:$("serviceActive").value==="true"
 };

 if(!item.name){
  notify("Informe o nome do serviço.",true);
  return;
 }

 const previous=JSON.parse(JSON.stringify(site.services||[]));
 const index=site.services.findIndex(s=>s.id===id);

 if(index>=0)site.services[index]=item;
 else site.services.push(item);

 try{
  await api("/api/content",{
   method:"PUT",
   body:JSON.stringify(site)
  });

  renderServices();
  renderStats();
  $("serviceEditor").hidden=true;
  notify("Serviço salvo e publicado na página inicial!");
 }catch(error){
  site.services=previous;
  renderServices();
  renderStats();
  notify("Não foi possível publicar: "+error.message,true);
 }
}

async function deleteService(id){
 if(!confirm("Deseja excluir este serviço?"))return;

 const previous=JSON.parse(JSON.stringify(site.services||[]));
 site.services=site.services.filter(s=>s.id!==id);

 try{
  await api("/api/content",{
   method:"PUT",
   body:JSON.stringify(site)
  });

  renderServices();
  renderStats();
  notify("Serviço excluído e alterações publicadas.");
 }catch(error){
  site.services=previous;
  renderServices();
  renderStats();
  notify("Não foi possível excluir: "+error.message,true);
 }
}

function renderGallery(){
 $("galleryAdmin").innerHTML=site.gallery.map(item=>`
  <div class="gallery-admin-item">
   <img src="${escapeHTML(item.image)}" alt="">
   <strong>${escapeHTML(item.title)}</strong>
   <button data-delete-photo="${escapeHTML(item.id)}">EXCLUIR FOTO</button>
  </div>
 `).join("");

 document.querySelectorAll("[data-delete-photo]").forEach(btn=>{
  btn.addEventListener("click",()=>{
   if(!confirm("Excluir esta fotografia da galeria?"))return;
   site.gallery=site.gallery.filter(x=>x.id!==btn.dataset.deletePhoto);
   renderGallery();
   renderStats();
   notify("Fotografia removida. Salve para publicar.");
  });
 });
}

function newPhoto(){
 value("photoId","");
 value("photoTitle","");
 $("photoFile").value="";
 $("photoEditor").hidden=false;
 $("photoEditor").scrollIntoView({behavior:"smooth"});
}

async function savePhoto(){
 const title=$("photoTitle").value.trim();
 const file=$("photoFile").files[0];

 if(!title){
  notify("Informe o nome do trabalho.",true);
  return;
 }

 if(!file){
  notify("Escolha uma fotografia do celular.",true);
  return;
 }

 const button=$("savePhoto");
 button.disabled=true;
 button.textContent="ENVIANDO E PUBLICANDO...";

 try{
  const image=await uploadImage(file);

  const item={
   id:crypto.randomUUID(),
   title,
   image
  };

  site.gallery.push(item);

  await api("/api/content",{
   method:"PUT",
   body:JSON.stringify(site)
  });

  renderGallery();
  renderStats();
  $("photoEditor").hidden=true;
  $("photoFile").value="";
  notify("Fotografia publicada na página inicial!");
 }catch(error){
  notify(error.message || "Não foi possível publicar a fotografia.",true);
 }finally{
  button.disabled=false;
  button.textContent="SALVAR FOTO";
 }
}

function renderReviews(){
 $("reviewsList").innerHTML=site.reviews.map(r=>`
  <div class="managed-item">
   <div class="managed-item-info">
    <strong>${escapeHTML(r.name)} · ${"★".repeat(r.rating)}</strong>
    <small>${escapeHTML(r.text)}</small>
   </div>
   <div class="item-actions">
    <button data-edit-review="${escapeHTML(r.id)}">EDITAR</button>
    <button data-delete-review="${escapeHTML(r.id)}">EXCLUIR</button>
   </div>
  </div>
 `).join("");

 document.querySelectorAll("[data-edit-review]").forEach(btn=>{
  btn.addEventListener("click",()=>editReview(btn.dataset.editReview));
 });

 document.querySelectorAll("[data-delete-review]").forEach(btn=>{
  btn.addEventListener("click",()=>{
   if(!confirm("Excluir avaliação?"))return;
   site.reviews=site.reviews.filter(r=>r.id!==btn.dataset.deleteReview);
   renderReviews();
   renderStats();
   notify("Avaliação removida. Salve para publicar.");
  });
 });
}

function editReview(id){
 const r=site.reviews.find(x=>x.id===id);
 if(!r)return;

 value("reviewId",r.id);
 value("reviewName",r.name);
 value("reviewCity",r.city);
 value("reviewRating",r.rating);
 value("reviewText",r.text);
 $("reviewEditor").hidden=false;
 $("reviewEditor").scrollIntoView({behavior:"smooth"});
}

function saveReview(){
 const id=$("reviewId").value||crypto.randomUUID();
 const item={
  id,
  name:$("reviewName").value.trim(),
  city:$("reviewCity").value.trim(),
  rating:Number($("reviewRating").value),
  text:$("reviewText").value.trim()
 };

 if(!item.name||!item.text){
  notify("Preencha nome e depoimento.",true);
  return;
 }

 const index=site.reviews.findIndex(r=>r.id===id);
 if(index>=0)site.reviews[index]=item;
 else site.reviews.push(item);

 renderReviews();
 renderStats();
 $("reviewEditor").hidden=true;
 notify("Avaliação atualizada. Salve para publicar.");
}

async function uploadImage(file){
 if(!file)throw new Error("Selecione uma imagem.");
 if(!["image/jpeg","image/png","image/webp"].includes(file.type))
  throw new Error("Use JPG, PNG ou WEBP.");
 if(file.size>6*1024*1024)
  throw new Error("A imagem deve ter até 6 MB.");

 const dataURL=await new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(new Error("Não foi possível ler a imagem."));
  reader.readAsDataURL(file);
 });

 const result=await api("/api/upload",{
  method:"POST",
  body:JSON.stringify({
   name:file.name.replace(/\.[^.]+$/,""),
   data:dataURL
  })
 });

 return result.url;
}

document.querySelectorAll("[data-upload]").forEach(button=>{
 button.addEventListener("click",async()=>{
  const file= $(button.dataset.upload).files[0];
  if(!file){
   notify("Selecione uma imagem primeiro.",true);
   return;
  }

  button.disabled=true;
  button.textContent="ENVIANDO...";

  try{
   const url=await uploadImage(file);
   $(button.dataset.target).value=url;
   const previewId=button.dataset.target==="heroImage"?"heroPreview":
    button.dataset.target==="aboutImage"?"aboutPreview":null;
   if(previewId)preview(previewId,url);
   notify("Imagem enviada com sucesso!");
  }catch(error){
   notify(error.message,true);
  }

  button.disabled=false;
  button.textContent="ENVIAR FOTO";
 });
});

function updateDesignPreview(){
 $("designPreview").querySelector("strong").style.background=$("brandPrimary").value;
 $("designPreview").style.background=$("brandBackground").value;
}

$("brandPrimary").addEventListener("input",updateDesignPreview);
$("brandBackground").addEventListener("input",updateDesignPreview);

$("heroImage").addEventListener("input",()=>preview("heroPreview",$("heroImage").value));
$("aboutImage").addEventListener("input",()=>preview("aboutPreview",$("aboutImage").value));


// ===== AGENDA E AGENDAMENTOS =====
let adminAppointments = [];
let adminSchedule = {dates:{}};
let appointmentFilter = "all";
let calendarMonth = new Date();
calendarMonth.setDate(1);
let selectedScheduleDate = "";

function localDateString(date){
 const y=date.getFullYear();
 const m=String(date.getMonth()+1).padStart(2,"0");
 const d=String(date.getDate()).padStart(2,"0");
 return `${y}-${m}-${d}`;
}

function formatAdminDate(date){
 if(!date)return "";
 const parts=date.split("-");
 if(parts.length!==3)return date;
 return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function statusLabel(status){
 return ({
  pending:"Pendente",
  confirmed:"Confirmado",
  declined:"Recusado",
  cancelled:"Cancelado",
  completed:"Concluído"
 })[status]||status;
}

function statusClass(status){
 return ({
  pending:"pending",
  confirmed:"confirmed",
  declined:"declined",
  cancelled:"cancelled",
  completed:"completed"
 })[status]||"";
}

async function loadAdminAppointments(){
 const data=await api("/api/admin/appointments");
 adminAppointments=Array.isArray(data.appointments)?data.appointments:[];
 renderAdminAppointments();
 renderAppointmentStats();
 renderFinance();
}

async function loadAdminSchedule(){
 adminSchedule=await api("/api/admin/availability");
 if(!adminSchedule || typeof adminSchedule.dates!=="object"){
  adminSchedule={dates:{}};
 }
 if(!selectedScheduleDate){
  selectedScheduleDate=localDateString(new Date());
 }
 renderAdminCalendar();
 renderSelectedTimes();
}

function renderAppointmentStats(){
 const pending=adminAppointments.filter(a=>a.status==="pending").length;
 const confirmed=adminAppointments.filter(a=>a.status==="confirmed").length;
 const closed=adminAppointments.filter(a=>["declined","cancelled"].includes(a.status)).length;

 const pendingNode=$("statPendingAppointments");
 const confirmedNode=$("statConfirmedAppointments");
 const closedNode=$("statClosedAppointments");

 if(pendingNode)pendingNode.textContent=pending;
 if(confirmedNode)confirmedNode.textContent=confirmed;
 if(closedNode)closedNode.textContent=closed;
}


function normalizeWhatsAppPhone(value){
 let phone=String(value||"").replace(/\D/g,"");

 if(phone.startsWith("00")) phone=phone.slice(2);

 // Remove zero de operadora antes do DDD.
 if(phone.startsWith("0") && (phone.length===11 || phone.length===12)){
  phone=phone.slice(1);
 }

 // Número brasileiro já com código do país.
 if(phone.startsWith("55") && (phone.length===12 || phone.length===13)){
  return phone;
 }

 // Número nacional com DDD.
 if(phone.length===10 || phone.length===11){
  return "55"+phone;
 }

 return "";
}

function appointmentWhatsAppMessage(item){
 const date=item.date
  ?new Date(item.date+"T12:00:00").toLocaleDateString("pt-BR")
  :"Data não informada";

 return `Olá, ${item.name}! 💗

Seu agendamento está confirmado!

💅 Serviço: ${item.serviceName||"Serviço"}
📅 Data: ${date}
🕒 Horário: ${item.time}

Aguardamos você! 🥰
Aline Rodrigues | Nail Design`;
}

function appointmentWhatsAppUrl(item){
 const phone=normalizeWhatsAppPhone(item.whatsapp);
 if(!phone)return "";

 return `https://wa.me/${phone}?text=${encodeURIComponent(appointmentWhatsAppMessage(item))}`;
}


function appointmentsMatchingCurrentFilter(){
 let items=[...adminAppointments];

 const normalizedStatus=item=>
  String(item.status||"").trim().toLowerCase();

 if(appointmentFilter==="pending" || appointmentFilter==="confirmed"){
  items=items.filter(a=>normalizedStatus(a)===appointmentFilter);
 }else if(appointmentFilter==="finished"){
  items=items.filter(a=>["declined","cancelled","completed"].includes(normalizedStatus(a)));
 }else if(appointmentFilter==="all"){
  items=items.filter(a=>normalizedStatus(a)!=="completed");
 }

 return items.filter(a=>!a.archived);
}

function renderAppointmentCalendar(){
 const container=$("appointmentCalendarDays");
 const monthLabel=$("appointmentCalendarMonth");
 if(!container || !monthLabel)return;

 const year=appointmentCalendarMonth.getFullYear();
 const month=appointmentCalendarMonth.getMonth();

 monthLabel.textContent=appointmentCalendarMonth.toLocaleDateString(
  "pt-BR",{month:"long",year:"numeric"}
 );

 const counts={};
 appointmentsMatchingCurrentFilter().forEach(item=>{
  if(item.date)counts[item.date]=(counts[item.date]||0)+1;
 });

 const firstDay=new Date(year,month,1).getDay();
 const totalDays=new Date(year,month+1,0).getDate();
 const today=localDateString(new Date());
 const days=[];

 for(let i=0;i<firstDay;i++){
  days.push('<span class="appointment-calendar-empty"></span>');
 }

 for(let day=1;day<=totalDays;day++){
  const date=localDateString(new Date(year,month,day));
  const count=counts[date]||0;
  const selected=date===selectedAppointmentDate;

  days.push(`
   <button type="button"
    class="appointment-calendar-day ${count?"has-appointments":""} ${selected?"selected":""} ${date===today?"today":""}"
    data-appointment-date="${date}"
    aria-pressed="${selected}">
    <span>${day}</span>
    ${count?`<i>${count>99?"99+":count}</i>`:""}
   </button>
  `);
 }

 while(days.length%7!==0){
  days.push('<span class="appointment-calendar-empty"></span>');
 }

 container.innerHTML=days.join("");

 const label=$("appointmentSelectedDate");
 const counter=$("appointmentSelectedCount");
 const selectedItems=appointmentsMatchingCurrentFilter().filter(
  item=>item.date===selectedAppointmentDate
 );

 if(label){
  label.textContent=new Date(selectedAppointmentDate+"T12:00:00")
   .toLocaleDateString("pt-BR",{
    weekday:"long",day:"numeric",month:"long",year:"numeric"
   });
 }

 if(counter){
  counter.textContent=selectedItems.length===1
   ?"1 agendamento"
   :`${selectedItems.length} agendamentos`;
 }
}

function selectAppointmentCalendarDate(date){
 if(!date)return;
 selectedAppointmentDate=date;

 const [year,month]=date.split("-").map(Number);
 appointmentCalendarMonth=new Date(year,month-1,1);

 renderAdminAppointments();
}

function renderAdminAppointments(){
 const container=$("appointmentsList");
 if(!container)return;
 renderAppointmentCalendar();

 let items=[...adminAppointments];

 if(clearedAppointmentViews.has(appointmentFilter)){
  container.innerHTML='<div class="empty-state">Visualização limpa. Use ATUALIZAR para mostrar os agendamentos novamente.</div>';
  return;
 }

 const normalizedStatus=item=>String(item.status||"").trim().toLowerCase();

 if(appointmentFilter==="pending" || appointmentFilter==="confirmed"){
  items=items.filter(a=>normalizedStatus(a)===appointmentFilter);
 }else if(appointmentFilter==="finished"){
  items=items.filter(a=>["declined","cancelled","completed"].includes(normalizedStatus(a)));
 }else if(appointmentFilter==="all"){
  items=items.filter(a=>normalizedStatus(a)!=="completed");
 }
 items=items.filter(a=>!a.archived);
 items=items.filter(a=>a.date===selectedAppointmentDate);

 if(!items.length){
  container.innerHTML='<div class="empty-state">Nenhum agendamento encontrado neste dia e nesta categoria.</div>';
  return;
 }

 container.innerHTML=items.map(item=>{
  const actions=[];
  if(item.status==="pending"){
   actions.push(`<button type="button" class="admin-action confirm" data-appt-action="confirmed" data-appt-id="${escapeHTML(item.id)}">CONFIRMAR</button>`);
   actions.push(`<button type="button" class="admin-action decline" data-appt-action="declined" data-appt-id="${escapeHTML(item.id)}">RECUSAR</button>`);
  }else if(item.status==="confirmed"){
   actions.push(`<button type="button" class="admin-action decline" data-appt-action="cancelled" data-appt-id="${escapeHTML(item.id)}">CANCELAR</button>`);
   actions.push(`<button type="button" class="admin-action confirm" data-appt-action="completed" data-appt-id="${escapeHTML(item.id)}">FINALIZAR SERVIÇO</button>`);
  }

  actions.push(`<button type="button" class="admin-action delete" data-appt-delete="${escapeHTML(item.id)}">EXCLUIR</button>`);

  const whatsappUrl=appointmentWhatsAppUrl(item);
  return `
   <article class="appointment-card">
    <div class="appointment-card-top">
     <div>
      <strong>${escapeHTML(item.name)}</strong>
      <span class="appointment-service">${escapeHTML(item.serviceName||"Serviço")}</span>
     </div>
     <span class="appointment-status ${statusClass(item.status)}">${statusLabel(item.status)}</span>
    </div>
    <div class="appointment-details">
     <span>▦ ${formatAdminDate(item.date)}</span>
     <span>◷ ${escapeHTML(item.time)}</span>
     <span>☏ ${escapeHTML(item.whatsapp)}</span>
    </div>
    <div class="appointment-card-bottom">
     <small>Solicitado em ${item.createdAt?new Date(item.createdAt).toLocaleString("pt-BR"):"-"}</small>
     <div class="appointment-actions">
      ${whatsappUrl?`<a class="admin-action whatsapp" href="${escapeHTML(whatsappUrl)}" target="_blank" rel="noopener">WHATSAPP</a>`:""}
      ${actions.join("")}
     </div>
    </div>
   </article>
  `;
 }).join("");
}


function financeMoney(value){
 return Number(value||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
}

function completionEvent(item){
 const history=Array.isArray(item.history)?item.history:[];
 for(let i=history.length-1;i>=0;i--){
  const event=history[i];

  if(event.action==="debt_paid" && Number.isFinite(Number(event.amount))){
   return {
    ...event,
    receivedAmount:Number(event.amount),
    completedDate:event.paidDate||event.at,
    paymentLabel:"Fiado recebido"
   };
  }

  if(event.status==="completed" && event.paymentType!=="fiado" &&
     Number.isFinite(Number(event.receivedAmount))){
   return {...event,paymentLabel:"Recebido"};
  }
 }
 return null;
}

function financeRecords(){
 return adminAppointments.map(item=>{
  const event=completionEvent(item);
  return event?{...item,financeEvent:event,financeDate:String(event.completedDate||event.at||"").slice(0,10)}:null;
 }).filter(item=>item && /^\d{4}-\d{2}-\d{2}$/.test(item.financeDate));
}

function financeDebts(){
 return adminAppointments.map(item=>{
  const history=Array.isArray(item.history)?item.history:[];
  const debts=history.filter(event=>
   event.status==="completed" && event.paymentType==="fiado"
  );
  const debt=debts[debts.length-1];
  if(!debt)return null;

  const paid=history.some(event=>
   event.action==="debt_paid" && event.debtCompletionAt===debt.at
  );

  return paid?null:{...item,debtEvent:debt};
 }).filter(Boolean);
}

function financeTotal(items){
 return items.reduce((sum,item)=>sum+Number(item.financeEvent.receivedAmount||0),0);
}

function financePrice(value){
 const raw=String(value??"").replace(/[^0-9,.-]/g,"").trim();
 if(!raw)return 0;
 let normalized=raw;
 if(raw.includes(",")){
  normalized=raw.replace(/\./g,"").replace(",",".");
 }else if((raw.match(/\./g)||[]).length>1){
  normalized=raw.replace(/\./g,"");
 }
 const amount=Number(normalized);
 return Number.isFinite(amount)&&amount>=0?amount:0;
}

function forecastRecords(){
 return adminAppointments.filter(item=>
  item.status==="confirmed" && /^\d{4}-\d{2}-\d{2}$/.test(String(item.date||""))
 );
}

function forecastTotal(items){
 return items.reduce((sum,item)=>sum+financePrice(item.servicePrice),0);
}

function renderFinance(){
 if(financeViewCleared){
  const ids=[
   "financeDayTotal","financeWeekTotal","financeMonthTotal",
   "financeDayCount","financeWeekCount","financeMonthCount",
   "forecastDayTotal","forecastWeekTotal","forecastMonthTotal",
   "forecastDayCount","forecastWeekCount","forecastMonthCount",
   "financeDebtTotal","financeSelectedTotal"
  ];

  ids.forEach(id=>{
   const node=$(id);
   if(node)node.textContent=id.toLowerCase().includes("total")?"R$ 0,00":"0 atendimentos";
  });

  const empty='<div class="empty-state">Visualização limpa. Use ATUALIZAR para restaurar os dados.</div>';
  ["financeDayAppointments","financeDebts","financeHistory","financeCalendarDays"].forEach(id=>{
   const node=$(id);
   if(node)node.innerHTML=empty;
  });

  const title=$("financeSelectedTitle");
  if(title)title.textContent="Visualização financeira limpa";
  return;
 }

 const records=financeRecords();
 const selected=records.filter(item=>item.financeDate===selectedFinanceDate);
 const dayTotal=financeTotal(selected);

 const dateObj=new Date(selectedFinanceDate+"T12:00:00");
 const monday=new Date(dateObj);
 const weekday=(monday.getDay()+6)%7;
 monday.setDate(monday.getDate()-weekday);
 const sunday=new Date(monday);
 sunday.setDate(sunday.getDate()+6);
 const iso=date=>localDateString(date);

 const week=records.filter(item=>item.financeDate>=iso(monday)&&item.financeDate<=iso(sunday));
 const monthKey=selectedFinanceDate.slice(0,7);
 const month=records.filter(item=>item.financeDate.startsWith(monthKey));

 const forecasts=forecastRecords();
 const forecastDay=forecasts.filter(item=>item.date===selectedFinanceDate);
 const forecastWeek=forecasts.filter(item=>item.date>=iso(monday)&&item.date<=iso(sunday));
 const forecastMonth=forecasts.filter(item=>item.date.startsWith(monthKey));

 const set=(id,value)=>{
  const node=$(id);
  if(node)node.textContent=value;
 };

 set("financeDayTotal",financeMoney(dayTotal));
 set("financeDayCount",`${selected.length} atendimento(s)`);
 set("financeWeekTotal",financeMoney(financeTotal(week)));
 set("financeWeekCount",`${week.length} atendimento(s)`);
 set("financeMonthTotal",financeMoney(financeTotal(month)));
 set("financeMonthCount",`${month.length} atendimento(s)`);

 set("forecastDayTotal",financeMoney(forecastTotal(forecastDay)));
 set("forecastDayCount",`${forecastDay.length} agendamento(s) confirmado(s)`);
 set("forecastWeekTotal",financeMoney(forecastTotal(forecastWeek)));
 set("forecastWeekCount",`${forecastWeek.length} agendamento(s) confirmado(s)`);
 set("forecastMonthTotal",financeMoney(forecastTotal(forecastMonth)));
 set("forecastMonthCount",`${forecastMonth.length} agendamento(s) confirmado(s)`);

 renderFinanceCalendar(records);

 set("financeSelectedTitle",`Atendimentos de ${formatAdminDate(selectedFinanceDate)}`);
 set("financeSelectedTotal",`Total recebido: ${financeMoney(dayTotal)}`);

 const dayContainer=$("financeDayAppointments");
 if(dayContainer){
  dayContainer.innerHTML=selected.length?selected.map(item=>`
   <article class="appointment-card">
    <div class="appointment-card-top">
     <div><strong>${escapeHTML(item.name)}</strong><span class="appointment-service">${escapeHTML(item.serviceName||"Serviço")}</span></div>
     <span class="appointment-status completed">Concluído</span>
    </div>
    <div class="appointment-details">
     <span>◷ ${escapeHTML(item.time||"-")}</span>
     <span>☏ ${escapeHTML(item.whatsapp||"-")}</span>
     <strong>${financeMoney(item.financeEvent.receivedAmount)}</strong>
    </div>
   </article>
  `).join(""):'<div class="empty-state">Nenhum atendimento concluído nesta data.</div>';
 }

 const history=$("financeHistory");
 if(history){
  const recent=[...records].sort((a,b)=>b.financeDate.localeCompare(a.financeDate)||String(b.financeEvent.at).localeCompare(String(a.financeEvent.at)));
  history.innerHTML=recent.length?recent.map(item=>`
   <article class="appointment-card">
    <div class="appointment-card-top">
     <div><strong>${escapeHTML(item.name)}</strong><span class="appointment-service">${escapeHTML(item.serviceName||"Serviço")} · ${formatAdminDate(item.financeDate)}</span></div>
     <strong>${financeMoney(item.financeEvent.receivedAmount)}</strong>
    </div>
    <div class="appointment-card-bottom">
     <small>${escapeHTML(item.financeEvent.paymentLabel||"Recebido")} · ${item.archived?"Arquivado":"Registrado no financeiro"}</small>
     <div class="appointment-actions">
      <button type="button" class="admin-action ${item.archived?"confirm":"decline"}" data-finance-archive="${escapeHTML(item.id)}" data-archived="${item.archived?"true":"false"}">${item.archived?"DESARQUIVAR":"ARQUIVAR"}</button>
     </div>
    </div>
   </article>
  `).join(""):'<div class="empty-state">Os atendimentos concluídos aparecerão aqui.</div>';
 }

 const debts=financeDebts();
 set("financeDebtTotal",financeMoney(debts.reduce((sum,item)=>sum+Number(item.debtEvent.debtAmount||0),0)));

 const debtContainer=$("financeDebts");
 if(debtContainer){
  debtContainer.innerHTML=debts.length?debts.map(item=>`
   <article class="appointment-card debt-card">
    <div class="appointment-card-top">
     <div>
      <strong>${escapeHTML(item.name)}</strong>
      <span class="appointment-service">${escapeHTML(item.serviceName||"Serviço")} · ${formatAdminDate(String(item.debtEvent.completedDate||item.debtEvent.at||"").slice(0,10))}</span>
     </div>
     <strong>${financeMoney(item.debtEvent.debtAmount)}</strong>
    </div>
    <div class="appointment-card-bottom">
     <small>Pagamento pendente</small>
     <div class="appointment-actions">
      <button type="button" class="admin-action confirm" data-debt-paid="${escapeHTML(item.id)}">MARCAR COMO PAGO</button>
     </div>
    </div>
   </article>
  `).join(""):'<div class="empty-state">Nenhum fiado pendente. Tudo em dia! 💗</div>';
 }
}

function renderFinanceCalendar(records=financeRecords()){
 const grid=$("financeCalendarDays");
 if(!grid)return;

 const year=financeMonth.getFullYear();
 const month=financeMonth.getMonth();
 const monthName=financeMonth.toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
 $("financeCalendarMonth").textContent=monthName.charAt(0).toUpperCase()+monthName.slice(1);

 const firstDay=new Date(year,month,1).getDay();
 const totalDays=new Date(year,month+1,0).getDate();
 const totals={};
 records.forEach(item=>{
  totals[item.financeDate]=(totals[item.financeDate]||0)+Number(item.financeEvent.receivedAmount||0);
 });

 let output="";
 for(let i=0;i<firstDay;i++)output+='<span class="calendar-empty"></span>';

 for(let day=1;day<=totalDays;day++){
  const date=localDateString(new Date(year,month,day));
  const hasMoney=Boolean(totals[date]);
  const classes=["calendar-day",date===selectedFinanceDate?"selected":"",hasMoney?"has-times":""].filter(Boolean).join(" ");
  output+=`<button type="button" class="${classes}" data-finance-date="${date}" title="${hasMoney?financeMoney(totals[date]):"Sem faturamento"}"><span>${day}</span>${hasMoney?'<i></i>':""}</button>`;
 }
 grid.innerHTML=output;
}

async function archiveFinanceAppointment(id,archived){
 const action=archived?"desarquivar":"arquivar";
 if(!confirm(`Deseja ${action} este atendimento? O registro financeiro será preservado.`))return;
 try{
  await api(`/api/admin/appointments/${encodeURIComponent(id)}`,{
   method:"PATCH",
   body:JSON.stringify({action:"archive",archived:!archived})
  });
  await loadAdminAppointments();
  notify(archived?"Atendimento desarquivado.":"Atendimento arquivado. O faturamento foi preservado.");
 }catch(error){notify(error.message,true);}
}

document.addEventListener("click",async event=>{
 const button=event.target.closest("[data-debt-paid]");
 if(!button)return;

 const id=button.dataset.debtPaid;
 if(!id)return;
 if(!confirm("Confirmar que este fiado foi pago? O valor será lançado no faturamento de hoje."))return;

 button.disabled=true;
 try{
  await api(`/api/admin/appointments/${encodeURIComponent(id)}`,{
   method:"PATCH",
   body:JSON.stringify({action:"pay_debt"})
  });
  await loadAdminAppointments();
  notify("Fiado recebido e lançado no faturamento! 💗");
 }catch(error){
  button.disabled=false;
  notify(error.message,true);
 }
});

function renderAdminCalendar(){
 const grid=$("adminCalendarDays");
 if(!grid)return;

 const year=calendarMonth.getFullYear();
 const month=calendarMonth.getMonth();
 const monthName=calendarMonth.toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
 $("calendarMonth").textContent=monthName.charAt(0).toUpperCase()+monthName.slice(1);

 const firstDay=new Date(year,month,1).getDay();
 const totalDays=new Date(year,month+1,0).getDate();
 const today=localDateString(new Date());
 let output="";

 for(let i=0;i<firstDay;i++){
  output+='<span class="calendar-empty"></span>';
 }

 for(let day=1;day<=totalDays;day++){
  const date=localDateString(new Date(year,month,day));
  const times=adminSchedule.dates?.[date]||[];
  const classes=[
   "calendar-day",
   date===today?"today":"",
   date===selectedScheduleDate?"selected":"",
   times.length?"has-times":"",
   date<today?"past":""
  ].filter(Boolean).join(" ");

  output+=`
   <button class="${classes}" data-calendar-date="${date}">
    <span>${day}</span>
    ${times.length?'<i></i>':""}
   </button>
  `;
 }
 grid.innerHTML=output;
}

function renderSelectedTimes(){
 const title=$("selectedDateTitle");
 const container=$("selectedDateTimes");
 if(!title||!container)return;

 title.textContent=`Horários de ${formatAdminDate(selectedScheduleDate)}`;
 const times=adminSchedule.dates?.[selectedScheduleDate]||[];

 if(!times.length){
  container.innerHTML='<div class="empty-state">Nenhum horário cadastrado para este dia.</div>';
  return;
 }

 container.innerHTML=[...times].sort().map(time=>`
  <div class="time-slot-admin">
   <strong>${escapeHTML(time)}</strong>
   <button data-remove-time="${escapeHTML(time)}" aria-label="Remover horário ${escapeHTML(time)}">×</button>
  </div>
 `).join("");
}

async function saveAdminSchedule(){
 try{
  const dates={};
  const today=localDateString(new Date());

  for(const [date,times] of Object.entries(adminSchedule.dates||{})){
   if(date>=today && Array.isArray(times) && times.length){
    dates[date]=[...new Set(times)].sort();
   }
  }

  const total=Object.values(dates).reduce((sum,times)=>sum+times.length,0);

  if(!total){
   notify("Nenhum horário encontrado para salvar.",true);
   return;
  }

  notify(`Enviando ${total} horário(s) em ${Object.keys(dates).length} dia(s)...`);

  await api("/api/admin/availability",{
   method:"PUT",
   body:JSON.stringify({dates})
  });

  const saved=await api("/api/admin/availability");
  const savedDates=saved.dates||{};
  const savedTotal=Object.values(savedDates).reduce(
   (sum,times)=>sum+(Array.isArray(times)?times.length:0),0
  );

  adminSchedule=saved;
  renderAdminCalendar();
  renderSelectedTimes();

  if(savedTotal!==total){
   notify(`ATENÇÃO: enviados ${total}, mas encontrados ${savedTotal} após salvar.`,true);
   return;
  }

  notify(`${savedTotal} horário(s) salvos e confirmados no banco!`);
 }catch(error){
  notify(error.message,true);
 }
}

function showCompletionModal(item){
 return new Promise(resolve=>{
  const services=typeof site!=="undefined" && Array.isArray(site.services)
   ?site.services:[];
  const service=services.find(s=>item.serviceId && s.id===item.serviceId)
   ||services.find(s=>
    String(s.name||"").trim().toLocaleLowerCase("pt-BR")===
    String(item.serviceName||"").trim().toLocaleLowerCase("pt-BR")
   );

  let amount=financePrice(item.servicePrice);
  if(amount<=0 && service){
   amount=financePrice(service.price);
  }

  if(amount<=0){
   notify("Não foi possível encontrar o preço cadastrado deste serviço. Confira o cadastro antes de finalizar.",true);
   resolve(null);
   return;
  }

  const formattedAmount=amount.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
  const overlay=document.createElement("div");
  overlay.className="payment-modal-overlay";
  overlay.innerHTML=`
   <section class="payment-modal" role="dialog" aria-modal="true" aria-labelledby="paymentModalTitle">
    <button type="button" class="payment-modal-close" aria-label="Fechar">×</button>
    <div class="payment-modal-icon">💅</div>
    <span class="payment-modal-kicker">FINALIZAR ATENDIMENTO</span>
    <h2 id="paymentModalTitle">Como foi o pagamento?</h2>
    <p class="payment-modal-subtitle">${escapeHTML(item.name)} · ${escapeHTML(item.serviceName||"Serviço")}</p>
    <div class="payment-choice-list">
     <button type="button" class="payment-choice selected" data-payment-choice="paid" aria-pressed="true">
      <span class="payment-choice-icon">💰</span>
      <span><strong>Valor recebido</strong><small>O pagamento foi realizado.</small></span>
      <span class="payment-choice-check">✓</span>
     </button>
     <button type="button" class="payment-choice" data-payment-choice="fiado" aria-pressed="false">
      <span class="payment-choice-icon">📝</span>
      <span><strong>Fiado</strong><small>O cliente pagará depois.</small></span>
      <span class="payment-choice-check">✓</span>
     </button>
    </div>
    <label class="payment-amount-label">Valor do atendimento</label>
    <div class="payment-amount-wrap">
     <span>R$</span>
     <strong>${formattedAmount}</strong>
    </div>
    <p class="payment-modal-hint">Valor definido automaticamente pelo preço do serviço.</p>
    <div class="payment-modal-actions">
     <button type="button" class="payment-modal-cancel">CANCELAR</button>
     <button type="button" class="payment-modal-confirm">CONFIRMAR RECEBIMENTO</button>
    </div>
   </section>
  `;

  document.body.appendChild(overlay);
  let choice="paid";
  const confirmButton=overlay.querySelector(".payment-modal-confirm");

  function close(result=null){
   overlay.remove();
   resolve(result);
  }

  function selectChoice(value){
   choice=value;
   overlay.querySelectorAll("[data-payment-choice]").forEach(button=>{
    const active=button.dataset.paymentChoice===value;
    button.classList.toggle("selected",active);
    button.setAttribute("aria-pressed",String(active));
   });
   confirmButton.textContent=value==="fiado"?"REGISTRAR FIADO":"CONFIRMAR RECEBIMENTO";
  }

  overlay.querySelectorAll("[data-payment-choice]").forEach(button=>{
   button.addEventListener("click",()=>selectChoice(button.dataset.paymentChoice));
  });
  overlay.querySelector(".payment-modal-close").addEventListener("click",()=>close());
  overlay.querySelector(".payment-modal-cancel").addEventListener("click",()=>close());
  overlay.addEventListener("click",event=>{
   if(event.target===overlay)close();
  });
  confirmButton.addEventListener("click",()=>{
   close({paymentType:choice,amount});
  });
 });
}

async function deleteAppointment(id){
 const item=adminAppointments.find(
  a=>String(a.id)===String(id)
 );

 if(!item){
  notify("Agendamento não encontrado. Atualize a lista.",true);
  return;
 }

 const message=item.status==="completed"
  ?`Deseja excluir definitivamente o atendimento de ${item.name}?\n\nO registro também será removido do histórico financeiro.`
  :`Deseja excluir definitivamente o agendamento de ${item.name}?`;

 if(!confirm(message))return;

 try{
  await api(`/api/admin/appointments/${encodeURIComponent(id)}`,{
   method:"DELETE"
  });

  adminAppointments=adminAppointments.filter(
   a=>String(a.id)!==String(id)
  );

  renderAdminAppointments();
  renderAppointmentStats();
  renderFinance();

  try{
   await loadAdminSchedule();
 await loadRaffle();
  }catch(error){
   console.warn("Não foi possível atualizar a agenda:",error);
  }

  notify("Agendamento excluído com sucesso.");
 }catch(error){
  notify(error.message||"Não foi possível excluir o agendamento.",true);
 }
}

async function changeAppointmentStatus(id,status){
 const labels={
  confirmed:"confirmar",
  declined:"recusar",
  cancelled:"cancelar",
  completed:"finalizar o atendimento de"
 };

 const item=adminAppointments.find(
  a=>String(a.id)===String(id)
 );
 if(!item){
  notify("Não foi possível localizar este agendamento. Atualize a lista.",true);
  return;
 }

 let body={status};

 if(status==="completed"){
  const payment=await showCompletionModal(item);
  if(!payment)return;

  body.paymentType=payment.paymentType;
  if(payment.paymentType==="fiado"){
   body.debtAmount=payment.amount;
  }else{
   body.receivedAmount=payment.amount;
  }
 }else if(!confirm(`Deseja ${labels[status]} o agendamento de ${item.name}?`)){
  return;
 }

 // Abre a aba durante o clique para evitar bloqueio do navegador.
 const whatsappWindow=status==="confirmed"
  ? window.open("about:blank","_blank")
  : null;

 try{
  const result=await api(`/api/admin/appointments/${encodeURIComponent(id)}`,{
   method:"PATCH",
   body:JSON.stringify(body)
  });

  // Atualiza a lista com a resposta da própria finalização.
  if(result && result.appointment){
   const updated=result.appointment;
   const index=adminAppointments.findIndex(
    a=>String(a.id)===String(updated.id)
   );

   if(index>=0){
    adminAppointments[index]={
     ...adminAppointments[index],
     ...updated,
     status:status
    };
   }else{
    adminAppointments.unshift({...updated,status:status});
   }
   renderAdminAppointments();
   renderAppointmentStats();
   renderFinance();
  }else{
   await loadAdminAppointments();
  }

  if(status==="completed"){
   notify(body.paymentType==="fiado"
    ?"Serviço finalizado! O valor ficou registrado em Fiados pendentes."
    :"Serviço finalizado! Recebimento registrado no financeiro.");
  }

  await loadAdminSchedule();

  if(status==="confirmed"){
   let phone=normalizeWhatsAppPhone(item.whatsapp);

   if(phone.length===10||phone.length===11){
    phone="55"+phone;
   }

   if(phone.length>=12&&phone.length<=13){
    const date=item.date
     ? new Date(item.date+"T12:00:00").toLocaleDateString("pt-BR")
     : "Data não informada";

    const message=
`Olá, ${item.name}! 💗

Seu agendamento está confirmado!

💅 Serviço: ${item.serviceName}
📅 Data: ${date}
🕒 Horário: ${item.time}

Aguardamos você! 🥰
Aline Rodrigues | Nail Design`;

    if(whatsappWindow){
     whatsappWindow.location.href=
      `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    }else{
     notify("Agendamento confirmado! O navegador bloqueou a abertura do WhatsApp.",true);
     return;
    }
   }else{
    if(whatsappWindow)whatsappWindow.close();
    notify("Agendamento confirmado, mas o número de WhatsApp da cliente está inválido.",true);
    return;
   }
  }

  if(status!=="completed"){
   notify("Agendamento atualizado!");
  }

 }catch(error){
  if(whatsappWindow)whatsappWindow.close();
  notify(error.message,true);
 }
}


function renderManualAppointmentTimes(){
 const date=$("manualDate").value;
 const select=$("manualTime");
 const available=adminSchedule.dates?.[date]||[];

 const busy=adminAppointments
  .filter(item=>item.date===date && ["pending","confirmed"].includes(String(item.status||"").toLowerCase()))
  .map(item=>item.time);

 const free=available.filter(time=>!busy.includes(time)).sort();

 select.innerHTML=free.length
  ? '<option value="">Escolha um horário</option>'+free.map(time=>`<option value="${escapeHTML(time)}">${escapeHTML(time)}</option>`).join("")
  : '<option value="">Nenhum horário livre nesta data</option>';

 $("manualAppointmentHint").textContent=free.length
  ? `${free.length} horário(s) disponível(is). O agendamento será confirmado.`
  : "Não há horários livres cadastrados para esta data.";
}

function openManualAppointment(){
 const panel=$("manualAppointmentPanel");
 const today=localDateString(new Date());

 $("manualDate").min=today;
 $("manualDate").value=today;

 const services=site.services.filter(service=>service.active!==false);
 $("manualService").innerHTML=
  '<option value="">Escolha um serviço</option>'+
  services.map(service=>`<option value="${escapeHTML(service.id)}">${escapeHTML(service.name)} · R$ ${escapeHTML(service.price||"0")}</option>`).join("");

 renderManualAppointmentTimes();
 panel.hidden=false;
 panel.scrollIntoView({behavior:"smooth",block:"start"});
}

$("openManualAppointment").addEventListener("click",openManualAppointment);
$("closeManualAppointment").addEventListener("click",()=>{
 $("manualAppointmentPanel").hidden=true;
});

$("manualDate").addEventListener("change",renderManualAppointmentTimes);

$("manualAppointmentForm").addEventListener("submit",async event=>{
 event.preventDefault();

 const button=$("saveManualAppointment");
 const payload={
  name:$("manualName").value.trim(),
  whatsapp:$("manualWhatsapp").value.trim(),
  serviceId:$("manualService").value,
  date:$("manualDate").value,
  time:$("manualTime").value
 };

 if(!payload.serviceId || !payload.date || !payload.time){
  notify("Preencha todos os campos e escolha um horário livre.",true);
  return;
 }

 button.disabled=true;
 button.textContent="CADASTRANDO...";

 try{
  await api("/api/admin/appointments/manual",{
   method:"POST",
   body:JSON.stringify(payload)
  });

  $("manualAppointmentForm").reset();
  $("manualAppointmentPanel").hidden=true;
  clearedAppointmentViews.clear();
  appointmentFilter="all";
  document.querySelectorAll("[data-status-filter]").forEach(item=>{
   item.classList.toggle("active",item.dataset.statusFilter==="all");
  });

  await loadAdminAppointments();
  notify("Agendamento cadastrado e confirmado!");
 }catch(error){
  notify(error.message,true);
  await loadAdminAppointments().catch(()=>{});
  renderManualAppointmentTimes();
 }finally{
  button.disabled=false;
  button.textContent="CADASTRAR AGENDAMENTO";
 }
});

// Eventos das telas novas
$("clearAppointmentsView").addEventListener("click",()=>{
 if(!confirm("Limpar apenas a visualização da categoria selecionada? Os agendamentos continuarão salvos."))return;
 clearedAppointmentViews.add(appointmentFilter);
 renderAdminAppointments();
 notify("Visualização da categoria limpa. Os dados continuam salvos.");
});

$("clearFinanceView").addEventListener("click",()=>{
 if(!confirm("Limpar os dados exibidos no financeiro? Nenhum registro será apagado do banco."))return;
 financeViewCleared=true;
 renderFinance();
 notify("Visualização financeira limpa. Os dados continuam salvos.");
});

$("refreshAppointments").addEventListener("click",async()=>{
 try{
  clearedAppointmentViews.clear();
  await loadAdminAppointments();
  notify("Lista atualizada.");
 }catch(error){notify(error.message,true);}
});

document.querySelectorAll("[data-status-filter]").forEach(button=>{
 button.addEventListener("click",()=>{
  appointmentFilter=button.dataset.statusFilter;
  document.querySelectorAll("[data-status-filter]").forEach(b=>{
   b.classList.toggle("active",b===button);
  });
  renderAdminAppointments();
 });
});

document.addEventListener("click",event=>{
 const target=event.target;
 if(!target || typeof target.closest!=="function")return;

 const button=target.closest("#appointmentsList [data-appt-action], #appointmentsList [data-appt-delete]");
 if(!button)return;

 event.preventDefault();

 if(button.dataset.apptDelete){
  deleteAppointment(button.dataset.apptDelete);
  return;
 }

 const id=button.dataset.apptId;
 const status=button.dataset.apptAction;

 if(!id || !status){
  notify("Dados do botão inválidos.",true);
  return;
 }

 changeAppointmentStatus(id,status);
},true);


$("appointmentCalendarDays").addEventListener("click",event=>{
 const button=event.target.closest("[data-appointment-date]");
 if(button)selectAppointmentCalendarDate(button.dataset.appointmentDate);
});

$("appointmentCalendarPrevious").addEventListener("click",()=>{
 appointmentCalendarMonth=new Date(
  appointmentCalendarMonth.getFullYear(),
  appointmentCalendarMonth.getMonth()-1,
  1
 );
 selectedAppointmentDate=localDateString(appointmentCalendarMonth);
 renderAdminAppointments();
});

$("appointmentCalendarNext").addEventListener("click",()=>{
 appointmentCalendarMonth=new Date(
  appointmentCalendarMonth.getFullYear(),
  appointmentCalendarMonth.getMonth()+1,
  1
 );
 selectedAppointmentDate=localDateString(appointmentCalendarMonth);
 renderAdminAppointments();
});

$("financeCalendarDays").addEventListener("click",event=>{
 const button=event.target.closest("[data-finance-date]");
 if(!button)return;
 selectedFinanceDate=button.dataset.financeDate;
 renderFinance();
});

$("financePreviousMonth").addEventListener("click",()=>{
 financeMonth=new Date(financeMonth.getFullYear(),financeMonth.getMonth()-1,1);
 renderFinance();
});

$("financeNextMonth").addEventListener("click",()=>{
 financeMonth=new Date(financeMonth.getFullYear(),financeMonth.getMonth()+1,1);
 renderFinance();
});

$("refreshFinance").addEventListener("click",async()=>{
 try{
  financeViewCleared=false;
  await loadAdminAppointments();
  notify("Financeiro atualizado.");
 }catch(error){notify(error.message,true);}
});

document.addEventListener("click",event=>{
 const button=event.target.closest("[data-finance-archive]");
 if(!button)return;
 archiveFinanceAppointment(button.dataset.financeArchive,button.dataset.archived==="true");
});

$("adminCalendarDays").addEventListener("click",event=>{
 const button=event.target.closest("[data-calendar-date]");
 if(!button)return;
 selectedScheduleDate=button.dataset.calendarDate;
 renderAdminCalendar();
 renderSelectedTimes();
});

$("previousMonth").addEventListener("click",()=>{
 calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()-1,1);
 renderAdminCalendar();
});

$("nextMonth").addEventListener("click",()=>{
 calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1);
 renderAdminCalendar();
});

$("addAvailableTime").addEventListener("click",()=>{
 const input=$("newAvailableTime");
 const time=input.value;

 if(!time){
  notify("Escolha um horário primeiro.",true);
  return;
 }

 const today=localDateString(new Date());
 if(selectedScheduleDate<today){
  notify("Não é possível cadastrar horários em datas passadas.",true);
  return;
 }

 if(!adminSchedule.dates[selectedScheduleDate]){
  adminSchedule.dates[selectedScheduleDate]=[];
 }

 if(adminSchedule.dates[selectedScheduleDate].includes(time)){
  notify("Esse horário já está cadastrado.",true);
  return;
 }

 adminSchedule.dates[selectedScheduleDate].push(time);
 adminSchedule.dates[selectedScheduleDate].sort();
 renderAdminCalendar();
 renderSelectedTimes();
});

$("addFullDay").addEventListener("click",()=>{
 const today=localDateString(new Date());

 if(!selectedScheduleDate){
  notify("Selecione um dia no calendário primeiro.",true);
  return;
 }

 if(selectedScheduleDate<today){
  notify("Não é possível cadastrar horários em datas passadas.",true);
  return;
 }

 if(!adminSchedule.dates[selectedScheduleDate]){
  adminSchedule.dates[selectedScheduleDate]=[];
 }

 const times=adminSchedule.dates[selectedScheduleDate];
 let added=0;

 for(let hour=8;hour<=20;hour++){
  const time=String(hour).padStart(2,"0")+":00";

  if(!times.includes(time)){
   times.push(time);
   added++;
  }
 }

 times.sort();
 renderAdminCalendar();
 renderSelectedTimes();

 if(added){
  notify(`${added} horário(s) adicionados. Clique em SALVAR AGENDA.`);
 }else{
  notify("Este dia já possui todos os horários das 08h às 20h.");
 }
});

$("selectedDateTimes").addEventListener("click",event=>{
 const button=event.target.closest("[data-remove-time]");
 if(!button)return;

 const time=button.dataset.removeTime;
 adminSchedule.dates[selectedScheduleDate]=(
  adminSchedule.dates[selectedScheduleDate]||[]
 ).filter(item=>item!==time);

 if(!adminSchedule.dates[selectedScheduleDate].length){
  delete adminSchedule.dates[selectedScheduleDate];
 }

 renderAdminCalendar();
 renderSelectedTimes();
});

$("saveSchedule").addEventListener("click",saveAdminSchedule);


function closeAdminMenu(){
 $("sidebar").classList.remove("open");
 $("sidebarBackdrop").classList.remove("show");
}

function openAdminMenu(){
 $("sidebar").classList.add("open");
 $("sidebarBackdrop").classList.add("show");
}

function showPage(name){
 document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
 $("page-"+name).classList.add("active");

 document.querySelectorAll("[data-page]").forEach(b=>{
  b.classList.toggle("active",b.dataset.page===name);
 });

 const titles={
  dashboard:"Visão geral",
  home:"Página inicial",
  services:"Serviços e preços",
  gallery:"Galeria de fotos",
  about:"Sobre nós",
  promo:"Promoções",
  reviews:"Avaliações",
  contact:"Contatos",
  design:"Aparência",
  appointments:"Agendamentos",
  availability:"Disponibilidade",
  finance:"Financeiro",
  raffle:"Sorteio"
 };

 $("pageTitle").textContent=titles[name];
 closeAdminMenu();
 window.scrollTo({top:0,behavior:"smooth"});
}

document.querySelectorAll("[data-page]").forEach(button=>{
 button.addEventListener("click",()=>showPage(button.dataset.page));
});

document.querySelectorAll("[data-go]").forEach(button=>{
 button.addEventListener("click",()=>showPage(button.dataset.go));
});

$("mobileMenu").addEventListener("click",()=>{
 if($("sidebar").classList.contains("open")){
  closeAdminMenu();
 }else{
  openAdminMenu();
 }
});

$("sidebarBackdrop").addEventListener("click",closeAdminMenu);

document.addEventListener("keydown",event=>{
 if(event.key==="Escape")closeAdminMenu();
});

$("newService").addEventListener("click",newService);
$("saveService").addEventListener("click",saveService);
$("cancelService").addEventListener("click",()=> $("serviceEditor").hidden=true);

$("newPhoto").addEventListener("click",newPhoto);
$("savePhoto").addEventListener("click",savePhoto);
$("cancelPhoto").addEventListener("click",()=> $("photoEditor").hidden=true);

$("newReview").addEventListener("click",()=>{
 ["reviewId","reviewName","reviewCity","reviewText"].forEach(id=>value(id,""));
 value("reviewRating","5");
 $("reviewEditor").hidden=false;
});

$("saveReview").addEventListener("click",saveReview);
$("cancelReview").addEventListener("click",()=> $("reviewEditor").hidden=true);

$("logout").addEventListener("click",async()=>{
 try{
  await api("/api/logout",{method:"POST",body:"{}"});
 }catch{}
 logout();
});


let adminRaffle = {
 prize: "",
 participants: [],
 winner: null
};

let selectedRaffleNumber = null;

function raffleParticipant(number) {
 return (adminRaffle.participants || []).find(
  item => Number(item.number) === Number(number)
 );
}

function renderRaffle() {
 const grid = $("raffleNumbers");
 if (!grid) return;

 const participants = adminRaffle.participants || [];
 $("rafflePrize").value = adminRaffle.prize || "";
 $("raffleCounter").textContent = `${participants.length}/100 ocupados`;

 grid.innerHTML = Array.from({length:100}, (_, index) => {
  const number = index + 1;
  const participant = raffleParticipant(number);
  const isWinner = Number(adminRaffle.winner?.number) === number;

  const classes = [
   "raffle-number",
   participant ? "taken" : "free",
   isWinner ? "winner" : "",
   selectedRaffleNumber === number ? "selected" : ""
  ].filter(Boolean).join(" ");

  const title = participant
   ? `${participant.name} | ${participant.whatsapp}`
   : `Número ${String(number).padStart(2,"0")} disponível`;

  return `<button type="button"
   class="${classes}"
   data-raffle-number="${number}"
   title="${escapeHTML(title)}"
   ${adminRaffle.winner ? "disabled" : ""}>${String(number).padStart(2,"0")}</button>`;
 }).join("");

 const winner = adminRaffle.winner;

 $("raffleWinner").className = winner
  ? "raffle-winner"
  : "raffle-winner empty-state";

 $("raffleWinner").innerHTML = winner
  ? `<span>🏆 NÚMERO ${String(winner.number).padStart(2,"0")}</span>
     <strong>${escapeHTML(winner.name)}</strong>
     <small>${escapeHTML(winner.whatsapp)}</small>
     <b>Prêmio: ${escapeHTML(adminRaffle.prize)}</b>`
  : "O resultado aparecerá aqui após o sorteio.";

 $("drawRaffleWinner").disabled =
  Boolean(winner) || !participants.length || !adminRaffle.prize;

 $("saveRafflePrize").disabled = Boolean(winner);
 $("raffleParticipantName").disabled = Boolean(winner);
 $("raffleParticipantPhone").disabled = Boolean(winner);

 $("saveRaffleParticipant").disabled =
  Boolean(winner) || selectedRaffleNumber === null;

 $("removeRaffleParticipant").disabled =
  Boolean(winner) || selectedRaffleNumber === null ||
  !raffleParticipant(selectedRaffleNumber);
}

function selectRaffleNumber(number) {
 selectedRaffleNumber = Number(number);
 const participant = raffleParticipant(number);

 $("raffleSelectedTitle").textContent =
  `Número ${String(number).padStart(2,"0")}`;

 $("raffleParticipantName").value = participant?.name || "";
 $("raffleParticipantPhone").value = participant?.whatsapp || "";

 $("raffleParticipantHint").textContent = participant
  ? `O número está ocupado por ${participant.name}. Você pode atualizar os dados ou liberar o número.`
  : "Número disponível. Preencha os dados para reservá-lo.";

 $("saveRaffleParticipant").textContent = participant
  ? "ATUALIZAR PARTICIPANTE"
  : "CADASTRAR NÚMERO";

 renderRaffle();
}

async function loadRaffle() {
 adminRaffle = await api("/api/admin/raffle");
 renderRaffle();
}

async function saveRaffleState() {
 const result = await api("/api/admin/raffle", {
  method: "PUT",
  body: JSON.stringify({
   prize: $("rafflePrize").value.trim(),
   participants: adminRaffle.participants || []
  })
 });

 adminRaffle = result.raffle;
 renderRaffle();
}

function initRaffleEvents() {
 $("raffleNumbers").addEventListener("click", event => {
  const button = event.target.closest("[data-raffle-number]");
  if (!button || adminRaffle.winner) return;
  selectRaffleNumber(Number(button.dataset.raffleNumber));
 });

 $("saveRafflePrize").addEventListener("click", async () => {
  try {
   await saveRaffleState();
   notify("Prêmio salvo com sucesso.");
  } catch (error) {
   notify(error.message, true);
  }
 });

 $("saveRaffleParticipant").addEventListener("click", async () => {
  const name = $("raffleParticipantName").value.trim();
  const whatsapp = $("raffleParticipantPhone").value.replace(/\D/g, "");

  if (selectedRaffleNumber === null) {
   return notify("Selecione um número.", true);
  }

  if (name.length < 2) {
   return notify("Informe o nome da participante.", true);
  }

  if (whatsapp.length < 10) {
   return notify("Informe um WhatsApp válido com DDD.", true);
  }

  const next = (adminRaffle.participants || []).filter(
   item => Number(item.number) !== selectedRaffleNumber
  );

  next.push({
   number: selectedRaffleNumber,
   name,
   whatsapp
  });

  adminRaffle.participants = next;

  try {
   await saveRaffleState();
   selectRaffleNumber(selectedRaffleNumber);
   notify("Participante cadastrada.");
  } catch (error) {
   notify(error.message, true);
  }
 });

 $("removeRaffleParticipant").addEventListener("click", async () => {
  if (
   selectedRaffleNumber === null ||
   !raffleParticipant(selectedRaffleNumber)
  ) return;

  adminRaffle.participants = adminRaffle.participants.filter(
   item => Number(item.number) !== selectedRaffleNumber
  );

  try {
   await saveRaffleState();
   selectedRaffleNumber = null;
   $("raffleParticipantName").value = "";
   $("raffleParticipantPhone").value = "";
   $("raffleSelectedTitle").textContent = "Cadastrar participante";
   $("raffleParticipantHint").textContent = "Número liberado.";
   renderRaffle();
   notify("Número liberado.");
  } catch (error) {
   notify(error.message, true);
  }
 });

 $("clearRaffleSelection").addEventListener("click", () => {
  selectedRaffleNumber = null;
  $("raffleParticipantName").value = "";
  $("raffleParticipantPhone").value = "";
  $("raffleSelectedTitle").textContent = "Cadastrar participante";
  $("raffleParticipantHint").textContent = "Nenhum número selecionado.";
  renderRaffle();
 });

 $("drawRaffleWinner").addEventListener("click", async () => {
  if (!confirm("Realizar o sorteio agora? O resultado ficará registrado e não poderá ser alterado.")) return;

  try {
   const result = await api("/api/admin/raffle/draw", {
    method: "POST",
    body: "{}"
   });

   adminRaffle = result.raffle;
   renderRaffle();
   notify("Sorteio realizado!");
  } catch (error) {
   notify(error.message, true);
  }
 });

 $("resetRaffle").addEventListener("click", async () => {
  if (!confirm("Iniciar um novo sorteio? Isso apagará os participantes e o resultado anterior.")) return;

  try {
   const result = await api("/api/admin/raffle", {
    method: "PUT",
    body: JSON.stringify({ reset: true })
   });

   adminRaffle = result.raffle;
   selectedRaffleNumber = null;
   $("raffleParticipantName").value = "";
   $("raffleParticipantPhone").value = "";
   $("raffleSelectedTitle").textContent = "Cadastrar participante";
   $("raffleParticipantHint").textContent = "Nenhum número selecionado.";
   renderRaffle();
   notify("Novo sorteio iniciado.");
  } catch (error) {
   notify(error.message, true);
  }
 });
}

initRaffleEvents();

async function ensureFiberMaintenanceService(){
 const exists=site.services.some(s=>
  s.id==="manutencao-fibra" ||
  String(s.name||"").trim().toLocaleLowerCase("pt-BR")==="manutenção de fibra"
 );

 if(exists)return;

 const reference=site.services.find(s=>s.id==="s5")||site.services[0]||{};
 const item={
  id:"manutencao-fibra",
  name:"Manutenção de fibra",
  description:"Manutenção e cuidado para suas unhas de fibra.",
  price:"60,00",
  duration:"A combinar",
  image:reference.image||"",
  active:true
 };

 site.services.push(item);

 try{
  await api("/api/content",{
   method:"PUT",
   body:JSON.stringify(site)
  });
 }catch(error){
  site.services=site.services.filter(s=>s.id!=="manutencao-fibra");
  throw error;
 }
}

async function startApp(){
 await loadSite();
 try{
  await ensureFiberMaintenanceService();
 }catch(error){
  notify("Não foi possível publicar a manutenção de fibra: "+error.message,true);
 }
 await loadAdminAppointments();
 await loadAdminSchedule();

 fillHome();
 fillAbout();
 fillPromo();
 fillContact();
 fillDesign();

 renderServices();
 renderGallery();
 renderReviews();

 $("loginScreen").hidden=true;
 $("app").hidden=false;
}

$("loginForm").addEventListener("submit",async event=>{
 event.preventDefault();
 $("loginError").textContent="Verificando...";

 try{
  await login($("password").value);
 }catch(error){
  $("loginError").textContent=error.message;
 }
});

async function init(){
 if(!token)return;

 try{
  await startApp();
 }catch(error){
  localStorage.removeItem("nail_admin_token");
  sessionStorage.removeItem("nail_admin_token");
  token="";
  $("loginError").textContent="Entre novamente para continuar.";
 }
}

init();
