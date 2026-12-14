const $ = id => document.getElementById(id);

let site = null;
let galleryItems = [];
let galleryIndex = 0;
let galleryExpanded = false;

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}

function imageURL(url) {
  const value = String(url || "").trim();

  if (value.startsWith("/uploads/")) return value;

  try {
    const parsed = new URL(value);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {}

  return "";
}

function money(value) {
  return String(value || "Consulte");
}

function whatsapp(service = "") {
  const phone = String(site?.brand?.whatsapp || "").replace(/\D/g, "");
  if (!phone) return "#contato";

  const message = service
    ? `Olá! Gostaria de agendar ${service}.`
    : "Olá! Gostaria de agendar um horário.";

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

function linkWhatsApp(id, service = "") {
  const el = $(id);
  if (!el) return;

  el.href = whatsapp(service);

  if (el.href.startsWith("https://")) {
    el.target = "_blank";
    el.rel = "noopener noreferrer";
  } else {
    el.removeAttribute("target");
  }
}

function background(id, url) {
  const el = $(id);
  if (!el) return;

  const safe = imageURL(url);
  if (safe) {
    el.style.backgroundImage = `url("${safe}")`;
  } else {
    el.style.backgroundImage = "none";
  }
}

function renderServices() {
  const services = (site.services || []).filter(s => s.active !== false);

  $("servicesGrid").innerHTML = services.map((s, i) => `
    <article class="service-card">
      <div class="service-photo" data-service-image="${i}">
        <span class="service-number">${String(i + 1).padStart(2, "0")}</span>
      </div>
      <div class="service-info">
        <h3>${escapeHTML(s.name)}</h3>
        <p>${escapeHTML(s.description)}</p>
        <div class="service-meta">
          <strong class="service-price">${String(money(s.price)).toLowerCase().includes("combinar") ? "" : `R$ ${escapeHTML(money(s.price))}`}</strong>
          <span class="service-duration">${escapeHTML(s.duration || "")}</span>
        </div>
        <a href="#agendamento" data-book-service="${escapeHTML(s.id)}">
          AGENDAR ESTE SERVIÇO →
        </a>
      </div>
    </article>
  `).join("");

  document.querySelectorAll("[data-service-image]").forEach(el => {
    const service = services[Number(el.dataset.serviceImage)];
    const safe = imageURL(service?.image);

    if (safe) el.style.backgroundImage = `url("${safe}")`;
  });
}

function renderPricing() {
  $("pricingList").innerHTML = (site.services || [])
    .filter(s => s.active !== false)
    .map(s => `
      <div class="price-row">
        <div>
          <h3>${escapeHTML(s.name)}</h3>
          <p>${escapeHTML(s.description)}</p>
        </div>
        <strong>R$ ${escapeHTML(money(s.price))}</strong>
      </div>
    `).join("");
}

function renderGallery() {
  galleryItems = site.gallery || [];

  const visible = galleryExpanded
    ? galleryItems
    : galleryItems.slice(0, 6);

  $("galleryGrid").innerHTML = visible.map(item => `
    <button class="gallery-item"
      data-gallery="${escapeHTML(item.id)}"
      aria-label="Ampliar ${escapeHTML(item.title)}">
      <img src="${escapeHTML(imageURL(item.image))}"
        alt="${escapeHTML(item.title)}" loading="lazy">
      <span>${escapeHTML(item.title)}</span>
    </button>
  `).join("");

  $("moreGallery").hidden = galleryItems.length <= 6;
  $("moreGallery").textContent = galleryExpanded
    ? "MOSTRAR MENOS ↑"
    : "VER GALERIA COMPLETA →";

  document.querySelectorAll("[data-gallery]").forEach(button => {
    button.addEventListener("click", () => {
      galleryIndex = galleryItems.findIndex(
        item => item.id === button.dataset.gallery
      );

      if (galleryIndex >= 0) showLightbox();
    });
  });
}

function renderReviews() {
  const reviewsGrid = $("reviewsGrid");
  if (!reviewsGrid) return;

  reviewsGrid.innerHTML = (site.reviews || []).map(review => `
    <article class="review-card">
      <div class="review-quote">“</div>
      <div class="review-stars">
        ${"★".repeat(Math.min(5, Math.max(0, Number(review.rating) || 5)))}
      </div>
      <p>${escapeHTML(review.text)}</p>
      <div class="review-author">
        <strong>${escapeHTML(review.name)}</strong>
        <small>${escapeHTML(review.city || "")}</small>
      </div>
    </article>
  `).join("");
}

function renderSite() {
  const b = site.brand || {};
  const h = site.hero || {};
  const a = site.about || {};
  const p = site.promo || {};
  const c = site.contact || {};
  const f = site.footer || {};

  document.title = `${b.name || "Estúdio de Unhas"} | Estúdio de Unhas`;

  const root = document.documentElement;
  const primary = b.primaryColor || "#d35d83";
  const pale = b.backgroundColor || "#fff4f6";

  root.style.setProperty("--pink", primary);
  root.style.setProperty("--pink-dark", primary);
  root.style.setProperty("--pale", pale);

  $("brandName").textContent = b.name || "";
  $("brandSubtitle").textContent = b.subtitle || "";
  $("footerBrand").textContent = b.name || "";



  $("heroEyebrow").textContent = h.eyebrow || "";
  $("heroTitle").textContent = h.title || "";
  $("heroHighlight").textContent = h.highlight || "";
  $("heroDescription").textContent = h.description || "";

  const heroButton = $("heroBook");
  if (heroButton && h.button) {
    heroButton.childNodes[0].textContent = h.button + " ";
  }

  background("heroPhoto", h.image);
  background("aboutPhoto", a.image);
  background("promoSection", p.image);

  $("aboutEyebrow").textContent = a.eyebrow || "";
  $("aboutTitle").textContent = a.title || "";
  $("aboutHighlight").textContent = a.highlight || "";
  $("aboutDescription").textContent = a.description || "";

  $("promoSection").hidden = p.active === false;
  $("promoEyebrow").textContent = p.eyebrow || "";
  $("promoTitle").textContent = p.title || "";
  $("promoHighlight").textContent = p.highlight || "";
  $("promoDescription").textContent = p.description || "";

  $("contactTitle").textContent = c.title || "";
  $("contactDescription").textContent = c.description || "";
  $("contactPhone").textContent = b.phone || "";

  $("contactBook").textContent = "AGENDAR PELO SITE →";
  $("contactBook").href = "#agendamento";
  $("contactBook").removeAttribute("target");
  $("contactBook").removeAttribute("rel");

  $("footerPhone").textContent = b.phone || "";
  $("footerAddress").textContent = b.address || "";
  $("footerHours").textContent = b.hours || "";

  $("footerDescription").textContent = f.description || "";
  $("copyright").textContent = f.copyright || "";

  linkWhatsApp("floatingWhatsApp");

  const social = [
    b.instagram
      ? `<a href="${escapeHTML(b.instagram)}" target="_blank" rel="noopener noreferrer">Instagram</a>`
      : "",
    b.facebook
      ? `<a href="${escapeHTML(b.facebook)}" target="_blank" rel="noopener noreferrer">Facebook</a>`
      : ""
  ].filter(Boolean).join("");


  $("footerSocial").innerHTML = social;

  const instagramButton = $("floatingInstagram");
  if (instagramButton) {
    const instagram = String(b.instagram || "").trim();
    instagramButton.href = instagram || "#";
    instagramButton.hidden = !instagram;
  }

  renderServices();
  renderPricing();
  renderGallery();
  renderReviews();
}

function showLightbox() {
  if (!galleryItems.length || !galleryItems[galleryIndex]) return;

  const item = galleryItems[galleryIndex];
  const safe = imageURL(item.image);

  if (!safe) return;

  $("lightboxImage").src = safe;
  $("lightboxImage").alt = item.title || "";
  $("lightboxCaption").textContent = item.title || "";

  $("lightbox").classList.add("open");
  $("lightbox").setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeLightbox() {
  $("lightbox").classList.remove("open");
  $("lightbox").setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function moveGallery(direction) {
  if (!galleryItems.length) return;

  galleryIndex = (galleryIndex + direction + galleryItems.length)
    % galleryItems.length;

  showLightbox();
}

$("lightboxClose").addEventListener("click", closeLightbox);
$("lightboxPrev").addEventListener("click", () => moveGallery(-1));
$("lightboxNext").addEventListener("click", () => moveGallery(1));

$("lightbox").addEventListener("click", event => {
  if (event.target.id === "lightbox") closeLightbox();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeLightbox();
  if (event.key === "ArrowRight") moveGallery(1);
  if (event.key === "ArrowLeft") moveGallery(-1);
});

$("moreGallery").addEventListener("click", () => {
  galleryExpanded = !galleryExpanded;
  renderGallery();
});

const menuToggle = $("menuToggle");
const navigation = $("navigation");

menuToggle.addEventListener("click", () => {
  const opened = navigation.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(opened));
});

navigation.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    navigation.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

async function init() {
  try {
    const response = await fetch("/api/site");

    if (!response.ok) {
      throw new Error("Não foi possível carregar o conteúdo.");
    }

    site = await response.json();
    renderSite();
  } catch (error) {
    console.error(error);
    $("servicesGrid").innerHTML =
      "<p>Não foi possível carregar os serviços.</p>";
  }
}

init();
