
function renderCatalog(container, activities, lang, onSelect) {
  if (!activities.length) {
    container.innerHTML = `<p class="empty-state">${escapeHtml(t(lang, "catalog_empty"))}</p>`;
    return;
  }

  container.innerHTML = activities
    .map((a, index) => {
      const name = getLocalized(a, "actividad", lang);
      const desc = getLocalized(a, "descripcion", lang);
      const img = getActivityImages(a)[0] || placeholderImage(name);
      return `
      <article class="card" data-index="${index}">
        <div class="card-media">
          <img src="${escapeAttr(img)}" alt="${escapeAttr(name)}" loading="lazy" onerror="this.src='${escapeAttr(placeholderImage(name))}';this.onerror=null;">
          <span class="card-price-tag">${t(lang, "from")} $${formatPrice(a.precio)}</span>
        </div>
        <div class="card-body">
          <h3 class="card-title">${escapeHtml(name)}</h3>
          <p class="card-desc">${escapeHtml(desc)}</p>
          <div class="card-meta">
            <span class="meta-pill">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v5l3 2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
              ${a.horarios.length ? `${a.horarios.length} ${lang === "en" ? "time slots" : "horarios"}` : t(lang, "no_schedule")}
            </span>
          </div>
          <button class="btn-secondary" data-action="select" data-index="${index}">
            ${t(lang, "view_details")}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-5 5 5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          </button>
        </div>
      </article>`;
    })
    .join("");

  container.querySelectorAll("[data-action='select']").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.index);
      onSelect(activities[idx]);
    });
  });
}

function openModal(activity, lang) {
  const modal = document.getElementById("modal");
  const dateInput = modal.querySelector("#booking-date");
  const today = new Date();
  dateInput.min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  dateInput.value = "";
  modal.querySelector('label[for="booking-date"]').textContent = t(lang, "select_date");
  const name = getLocalized(activity, "actividad", lang);
  const desc = getLocalized(activity, "descripcion", lang);
  const images = getActivityImages(activity);
  const img = images[0] || placeholderImage(name);
  const modalImage = modal.querySelector("#modal-img");
  const gallery = modal.querySelector("#modal-gallery");

  modalImage.src = img;
  modalImage.alt = name;
  modalImage.onerror = function () {
    this.src = placeholderImage(name);
    this.onerror = null;
  };
  gallery.innerHTML = images.length > 1
    ? images.map((url, index) => `
        <button class="modal-gallery-thumb${index === 0 ? " is-active" : ""}" type="button"
          data-image-index="${index}" aria-label="${escapeAttr(lang === "en" ? `Show image ${index + 1}` : `Ver imagen ${index + 1}`)}"
          aria-pressed="${index === 0}">
          <img src="${escapeAttr(url)}" alt="" loading="lazy">
        </button>
      `).join("")
    : "";
  gallery.setAttribute("aria-label", lang === "en" ? "Image gallery" : "Galería de imágenes");
  gallery.hidden = images.length < 2;
  gallery.querySelectorAll("[data-image-index]").forEach((button) => {
    button.addEventListener("click", () => {
      const selectedIndex = Number(button.dataset.imageIndex);
      modalImage.src = images[selectedIndex];
      modalImage.alt = `${name} (${selectedIndex + 1})`;
      gallery.querySelectorAll(".modal-gallery-thumb").forEach((thumb) => {
        const selected = thumb === button;
        thumb.classList.toggle("is-active", selected);
        thumb.setAttribute("aria-pressed", String(selected));
      });
    });
  });
  modal.querySelector("#modal-title").textContent = name;
  modal.querySelector("#modal-desc").textContent = desc;
  modal.querySelector("#modal-price").textContent = `$${formatPrice(activity.precio)}`;
  modal.querySelector("#modal-price-label").textContent = t(lang, "per_person");

  // Horarios
  const scheduleWrap = modal.querySelector("#schedule-wrap");
  const scheduleSelect = modal.querySelector("#schedule-select");
  const scheduleLabel = modal.querySelector('label[for="schedule-select"]');
  scheduleLabel.textContent = t(lang, "select_schedule");

  if (activity.horarios.length) {
    scheduleWrap.style.display = "";
    scheduleSelect.innerHTML =
      `<option value="">${escapeHtml(t(lang, "select_schedule"))}</option>` +
      activity.horarios.map((h) => `<option value="${escapeAttr(h)}">${escapeHtml(h)}</option>`).join("");
  } else {
    scheduleWrap.style.display = "";
    scheduleSelect.innerHTML = `<option value="${escapeAttr(t(lang, "no_schedule"))}">${escapeHtml(t(lang, "no_schedule"))}</option>`;
  }

  // Personas
  const peopleSelect = modal.querySelector("#people-select");
  const peopleLabel = modal.querySelector('label[for="people-select"]');
  peopleLabel.textContent = t(lang, "select_people");
  peopleSelect.innerHTML = buildPeopleOptions(lang);

  // Total
  modal.querySelector("#total-label").textContent = t(lang, "total");
  modal.querySelector("#total-value").textContent = `$${formatPrice(activity.precio)}`;

  // WhatsApp button
  const waBtn = modal.querySelector("#btn-whatsapp");
  waBtn.innerHTML = whatsappIcon() + `<span>${escapeHtml(t(lang, "consult_whatsapp"))}</span>`;
  waBtn.classList.add("is-disabled");
  waBtn.href = "#";

  // Store current activity on modal
  modal._activity = activity;
  modal._lang = lang;

  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  // Trigger initial update
  updateBooking(modal);
}

function getActivityImages(activity) {
  const images = Array.isArray(activity.imagenes)
    ? activity.imagenes.filter((url) => typeof url === "string" && url.trim())
    : [];
  return images.length ? images : activity.imagen_url ? [activity.imagen_url] : [];
}

function closeModal() {
  const modal = document.getElementById("modal");
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  modal._activity = null;
}

function updateBooking(modal) {
  const activity = modal._activity;
  if (!activity) return;
  const lang = modal._lang || "es";
  const fecha = modal.querySelector("#booking-date").value;
  const horario = modal.querySelector("#schedule-select").value;
  const peopleRaw = modal.querySelector("#people-select").value;
  const esGrupo = peopleRaw === "grupo";
  const personas = esGrupo ? "grupo" : Number(peopleRaw);

  const totalEl = modal.querySelector("#total-value");
  if (esGrupo) {
    totalEl.textContent = t(lang, "to_confirm");
  } else {
    totalEl.textContent = `$${formatPrice(activity.precio * (personas || 1))}`;
  }

  const waBtn = modal.querySelector("#btn-whatsapp");
  const ready = (!fecha || fecha >= modal.querySelector("#booking-date").min) &&
    Boolean(horario) && (esGrupo || personas >= 1);

  if (ready) {
    const name = getLocalized(activity, "actividad", lang);
    // lazy import workaround not needed; we pass data back via event/callback in app
    waBtn.classList.remove("is-disabled");
    waBtn.dataset.ready = "true";
    waBtn._booking = { actividad: name, fecha, horario, personas, precio: activity.precio, idioma: lang };
  } else {
    waBtn.classList.add("is-disabled");
    waBtn.dataset.ready = "false";
    waBtn._booking = null;
    waBtn.href = "#";
  }
}

function buildPeopleOptions(lang) {
  let opts = "";
  for (let i = 1; i <= 24; i++) {
    const label = i === 1 ? `1 ${t(lang, "person")}` : `${i} ${t(lang, "people")}`;
    opts += `<option value="${i}">${label}</option>`;
  }
  opts += `<option value="grupo">${t(lang, "special_group")}</option>`;
  return opts;
}

function placeholderImage(name) {
  const safeName = (name || "Actividad").slice(0, 40);
  // SVG placeholder como data URI (sin dependencia externa)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f766e"/>
      <stop offset="100%" stop-color="#134e4a"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <circle cx="650" cy="100" r="180" fill="#ffffff" fill-opacity="0.05"/>
  <circle cx="120" cy="420" r="140" fill="#ffffff" fill-opacity="0.05"/>
  <text x="50%" y="52%" dominant-baseline="middle" text-anchor="middle"
    font-family="Arial, sans-serif" font-size="36" fill="#ecfeff">${escapeXml(safeName)}</text>
</svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function whatsappIcon() {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="flex-shrink:0">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
  </svg>`;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/`/g, "&#96;");
}


