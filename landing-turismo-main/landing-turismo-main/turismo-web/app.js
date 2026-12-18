const state = {
  lang: (typeof DEFAULT_LANG !== "undefined" && DEFAULT_LANG) || "es",
  activities: [],
  usingSample: false,
};

// Datos de ejemplo (se muestran si no hay SHEET_CSV_URL configurada)
const SAMPLE_ACTIVITIES = [
  {
    actividad: "Kayak en el lago",
    descripcion: "Recorrido guiado por aguas calmas con equipo incluido. Ideal para principiantes.",
    actividad_en: "Kayak on the lake",
    descripcion_en: "Guided tour on calm waters with gear included. Perfect for beginners.",
    horarios: ["10:00", "12:30", "14:00", "15:30"],
    precio: 50000,
    imagen_url: "https://images.unsplash.com/photo-1544550581-5f7ceaf7f992?auto=format&fit=crop&w=1200&q=80",
    imagenes: ["https://images.unsplash.com/photo-1544550581-5f7ceaf7f992?auto=format&fit=crop&w=1200&q=80"],
    activa: "si",
  },
  {
    actividad: "Cabalgata al atardecer",
    descripcion: "Paseo por senderos naturales con vistas panorámicas. Duración 2 horas.",
    actividad_en: "Sunset horseback ride",
    descripcion_en: "Ride through nature trails with panoramic views. 2-hour duration.",
    horarios: ["09:00", "16:30"],
    precio: 170000,
    imagen_url: "https://images.unsplash.com/photo-1553284965-83fd3e82fa5a?auto=format&fit=crop&w=1200&q=80",
    imagenes: ["https://images.unsplash.com/photo-1553284965-83fd3e82fa5a?auto=format&fit=crop&w=1200&q=80"],
    activa: "si",
  },
  {
    actividad: "Trekking Calavera",
    descripcion: "Caminata con guía local hasta una cascada escondida. Incluye snack.",
    actividad_en: "Trek to the waterfall",
    descripcion_en: "Hike with a local guide to a hidden waterfall. Snack included.",
    horarios: ["08:30", "10:00"],
    precio: 140000,
    imagen_url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80",
    imagenes: ["https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80"],
    activa: "si",
  },
];

document.addEventListener("DOMContentLoaded", init);

async function init() {
  const brandName =
    document.querySelector("[data-brand]")?.textContent.trim() || BUSINESS_NAME;
  document.querySelectorAll("[data-brand]").forEach((el) => (el.textContent = brandName));
  document.title = `${brandName} | Actividades turísticas`;
  loadSiteLogo(brandName);

  setupLanguageToggle();
  setupModal();
  applyStaticTexts();
  await loadActivities();
}

async function loadSiteLogo(brandName) {
  try {
    const res = await fetch("/api/logo", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "No se pudo cargar la configuración del sitio.");
    const logoUrl = (data.logo_url || "").trim();
    const backgroundUrl = (data.hero_background_url || "").trim();
    if (backgroundUrl) {
      try {
        const parsedBackgroundUrl = new URL(backgroundUrl);
        if (!["http:", "https:"].includes(parsedBackgroundUrl.protocol)) {
          throw new Error("La URL del fondo principal debe comenzar con http:// o https://");
        }
        document.querySelector(".hero-bg").style.setProperty(
          "--hero-background-image",
          `url("${parsedBackgroundUrl.href}")`
        );
      } catch (error) {
        console.error("No se pudo cargar el fondo principal:", error);
      }
    }
    if (!logoUrl) return;

    const logo = document.getElementById("site-logo");
    const mark = document.querySelector(".brand-mark");
    const name = document.querySelector(".brand-name");
    if (!/^https?:\/\//i.test(logoUrl)) throw new Error("La URL del logo debe comenzar con http:// o https://");

    logo.src = logoUrl;
    logo.alt = brandName;
    logo.hidden = false;
    mark.hidden = true;
    name.hidden = true;
    logo.onerror = () => {
      console.error("No se pudo mostrar el logo del sitio.");
      logo.hidden = true;
      mark.hidden = false;
      name.hidden = false;
    };
  } catch (error) {
    console.error("Error cargando la configuración visual del sitio:", error);
  }
}

function setupLanguageToggle() {
  const buttons = document.querySelectorAll("[data-lang]");
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.lang = btn.dataset.lang;
      buttons.forEach((b) => b.classList.toggle("is-active", b.dataset.lang === state.lang));
      applyStaticTexts();
      render();
      // Si el modal está abierto, reabrirlo con el idioma nuevo
      const modal = document.getElementById("modal");
      if (modal.classList.contains("is-open") && modal._activity) {
        openModal(modal._activity, state.lang);
        const waBtn = modal.querySelector("#btn-whatsapp");
        waBtn.href = waBtn._booking ? buildWhatsAppLink(waBtn._booking) : "#";
      }
    });
  });
  // Marcar activo inicial
  buttons.forEach((b) => b.classList.toggle("is-active", b.dataset.lang === state.lang));
}

function applyStaticTexts() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    el.textContent = t(state.lang, key);
  });
}

async function loadActivities() {
  const status = document.getElementById("status");
  const notice = document.getElementById("notice");

  status.textContent = t(state.lang, "loading");
  status.className = "status";

  try {
    if (typeof SHEET_CSV_URL !== "undefined" && SHEET_CSV_URL && SHEET_CSV_URL.trim()) {
      state.activities = await fetchActivities(SHEET_CSV_URL.trim());
      state.usingSample = false;
      notice.hidden = true;
    } else {
      state.activities = SAMPLE_ACTIVITIES;
      state.usingSample = true;
      notice.hidden = false;
      notice.textContent = t(state.lang, "sample_notice");
    }

    status.textContent = "";
    status.className = "status";
    render();
  } catch (err) {
    console.error("Error cargando actividades:", err);
    state.activities = [];
    status.textContent = t(state.lang, "error_load");
    status.className = "status status-error";
    render();
  }
}

function render() {
  const catalog = document.getElementById("catalog");
  renderCatalog(catalog, state.activities, state.lang, (activity) => {
    openModal(activity, state.lang);
    const modal = document.getElementById("modal");
    const waBtn = modal.querySelector("#btn-whatsapp");
    waBtn.href = waBtn._booking ? buildWhatsAppLink(waBtn._booking) : "#";
  });

  const notice = document.getElementById("notice");
  if (state.usingSample) {
    notice.hidden = false;
    notice.textContent = t(state.lang, "sample_notice");
  }
}

function setupModal() {
  const modal = document.getElementById("modal");

  // Cerrar
  modal.querySelectorAll("[data-close]").forEach((el) => el.addEventListener("click", closeModal));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("is-open")) closeModal();
  });

  const syncWhatsAppLink = () => {
    updateBooking(modal);
    const waBtn = modal.querySelector("#btn-whatsapp");
    const booking = waBtn._booking;
    waBtn.href = booking ? buildWhatsAppLink(booking) : "#";
  };

  // Cambios de selección
  modal.querySelector("#booking-date").addEventListener("change", syncWhatsAppLink);
  modal.querySelector("#schedule-select").addEventListener("change", syncWhatsAppLink);
  modal.querySelector("#people-select").addEventListener("change", syncWhatsAppLink);

  // WhatsApp click (respaldo por si el estado cambió)
  const waBtn = modal.querySelector("#btn-whatsapp");
  waBtn.addEventListener("click", (e) => {
    const booking = waBtn._booking;
    if (!booking || waBtn.classList.contains("is-disabled")) {
      e.preventDefault();
      return;
    }
    if (!isWhatsAppConfigured()) {
      e.preventDefault();
      alert(
        state.lang === "en"
          ? "Set your WhatsApp number in config.js (WHATSAPP_NUMBER)."
          : "Configurá tu número de WhatsApp en config.js (WHATSAPP_NUMBER)."
      );
      return;
    }
    waBtn.href = buildWhatsAppLink(booking);
  });
}
