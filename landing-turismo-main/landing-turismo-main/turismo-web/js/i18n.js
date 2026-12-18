const STRINGS = {
  es: {
    hero_title: "Descubrí experiencias inolvidables",
    hero_subtitle: "Elegí tu actividad, seleccioná fecha y horario, y consultanos por WhatsApp.",
    catalog_title: "Nuestras actividades",
    catalog_empty: "No hay actividades disponibles por el momento.",
    loading: "Cargando actividades...",
    error_load: "No se pudieron cargar las actividades. Verificá la configuración de la planilla.",
    error_config: "Configurá la URL de la planilla en config.js para ver tus actividades.",
    from: "Desde",
    per_person: "por persona",
    view_details: "Ver detalles",
    select_date: "Elegí una fecha (opcional)",
    select_schedule: "Elegí un horario",
    select_people: "Cantidad de personas",
    people: "personas",
    person: "persona",
    special_group: "Grupo especial (25+)",
    total: "Total estimado",
    to_confirm: "A coordinar",
    consult_whatsapp: "Consultar por WhatsApp",
    close: "Cerrar",
    schedule: "Horario",
    no_schedule: "Consultanos por horarios disponibles",
    price: "Precio",
    sample_notice: "Mostrando datos de ejemplo. Conectá tu Google Sheet en config.js.",
    footer: "Consultas y reservas por WhatsApp.",
    lang_label: "Idioma",
  },
  en: {
    hero_title: "Discover unforgettable experiences",
    hero_subtitle: "Pick your activity, choose a date and time, and contact us on WhatsApp.",
    catalog_title: "Our activities",
    catalog_empty: "No activities available at the moment.",
    loading: "Loading activities...",
    error_load: "Could not load activities. Check your spreadsheet configuration.",
    error_config: "Set the spreadsheet URL in config.js to see your activities.",
    from: "From",
    per_person: "per person",
    view_details: "View details",
    select_date: "Choose a date (optional)",
    select_schedule: "Choose a time",
    select_people: "Number of people",
    people: "people",
    person: "person",
    special_group: "Special group (25+)",
    total: "Estimated total",
    to_confirm: "To be confirmed",
    consult_whatsapp: "Inquire via WhatsApp",
    close: "Close",
    schedule: "Time",
    no_schedule: "Contact us for available times",
    price: "Price",
    sample_notice: "Showing sample data. Connect your Google Sheet in config.js.",
    footer: "Inquiries and bookings via WhatsApp.",
    lang_label: "Language",
  },
};

function t(lang, key) {
  return STRINGS[lang]?.[key] ?? STRINGS.es[key] ?? key;
}

function getLocalized(activity, field, lang) {
  if (lang === "en") {
    const en = activity[`${field}_en`];
    if (en && en.trim()) return en;
  }
  return activity[field] || "";
}
