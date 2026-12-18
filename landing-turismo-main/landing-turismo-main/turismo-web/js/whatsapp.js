/**
 * Arma el link de WhatsApp con el mensaje de consulta.
 * @param {object} params
 * @param {string} params.actividad
 * @param {string} [params.fecha] - fecha en formato YYYY-MM-DD
 * @param {string} params.horario
 * @param {number|string} params.personas - número o "grupo"
 * @param {number} params.precio - precio por persona
 * @param {string} params.idioma - "es" | "en"
 */
function buildWhatsAppLink({ actividad, fecha, horario, personas, precio, idioma = "es" }) {
  const number = String(WHATSAPP_NUMBER || "").replace(/\D/g, "");
  const esGrupo = personas === "grupo";
  const total = esGrupo ? null : Number(precio) * Number(personas);
  const fechaFormateada = fecha
    ? new Intl.DateTimeFormat(idioma === "en" ? "en-US" : "es-AR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${fecha}T00:00:00Z`))
    : idioma === "en" ? "To be confirmed" : "A confirmar";

  const lineas =
    idioma === "en"
      ? [
          "Hi! I'd like to inquire about:",
          `Activity: ${actividad}`,
          `Date: ${fechaFormateada}`,
          `Time: ${horario}`,
          `People: ${esGrupo ? "Special group (25+)" : personas}`,
          `Price per person: $${formatPrice(precio)}`,
          `Estimated total: ${esGrupo ? "To be confirmed" : `$${formatPrice(total)}`}`,
        ]
      : [
          "Hola! Quiero consultar por:",
          `Actividad: ${actividad}`,
          `Fecha: ${fechaFormateada}`,
          `Horario: ${horario}`,
          `Personas: ${esGrupo ? "Grupo especial (25+)" : personas}`,
          `Precio por persona: $${formatPrice(precio)}`,
          `Total estimado: ${esGrupo ? "A coordinar" : `$${formatPrice(total)}`}`,
        ];

  const mensaje = lineas.join("\n");
  const phone = number && !number.includes("X") ? number : WHATSAPP_NUMBER;
  return `https://wa.me/${5492617202199}?text=${encodeURIComponent(mensaje)}`;
}

function isWhatsAppConfigured() {
  const n = String(WHATSAPP_NUMBER || "").trim();
  return Boolean(n) && !n.includes("X") && n.replace(/\D/g, "").length >= 8;
}

function formatPrice(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return value ?? "";
  return n.toLocaleString("es-AR");
}
