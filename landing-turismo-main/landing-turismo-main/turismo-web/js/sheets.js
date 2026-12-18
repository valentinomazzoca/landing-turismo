/**
 * Carga y parsea una Google Sheet publicada como CSV.
 * Devuelve un array de objetos usando la primera fila como encabezados.
 */
async function fetchActivities(csvUrl) {
  const res = await fetch(csvUrl, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`No se pudo cargar la planilla (HTTP ${res.status})`);
  }
  const text = await res.text();
  return parseCSV(text)
    .map(normalizeRow)
    .filter((row) => row.actividad && row.activa === "si");
}

function normalizeRow(row) {
  const get = (key) => (row[key] ?? "").toString().trim();
  const imagenUrl = get("imagen_url");
  const imagenesRaw = get("imagenes");
  let imagenes = [];
  if (imagenesRaw) {
    try {
      const parsedImages = JSON.parse(imagenesRaw);
      if (Array.isArray(parsedImages)) {
        imagenes = parsedImages
          .filter((url) => typeof url === "string")
          .map((url) => url.trim())
          .filter(Boolean);
      }
    } catch (error) {
      console.warn("No se pudo interpretar imagenes; se usara imagen_url.", error);
    }
  }
  if (!imagenes.length && imagenUrl) imagenes = [imagenUrl];
  return {
    actividad: get("actividad"),
    descripcion: get("descripcion"),
    actividad_en: get("actividad_en"),
    descripcion_en: get("descripcion_en"),
    horarios: get("horarios_disponibles")
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean),
    precio: parsePrice(get("precio")),
    imagen_url: imagenes[0] || imagenUrl,
    imagenes,
    activa: get("activa").toLowerCase(),
  };
}

function parsePrice(value) {
  if (!value) return 0;
  // Acepta "15000", "15.000", "$15.000", "15,000.00"
  const cleaned = value.replace(/[^0-9.,]/g, "");
  if (!cleaned) return 0;
  // Si tiene coma y punto, asumimos formato es-AR (15.000,00) o en-US (15,000.00)
  if (cleaned.includes(",") && cleaned.includes(".")) {
    if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
      return Number(cleaned.replace(/\./g, "").replace(",", "."));
    }
    return Number(cleaned.replace(/,/g, ""));
  }
  // Solo coma: puede ser decimal o miles; si tiene 3 dígitos después, es miles
  if (cleaned.includes(",")) {
    const parts = cleaned.split(",");
    if (parts.length === 2 && parts[1].length === 3) return Number(cleaned.replace(/,/g, ""));
    return Number(cleaned.replace(",", "."));
  }
  // Solo puntos: si hay más de uno o 3 dígitos al final, es separador de miles
  if (cleaned.includes(".")) {
    const parts = cleaned.split(".");
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      return Number(cleaned.replace(/\./g, ""));
    }
    return Number(cleaned);
  }
  return Number(cleaned);
}

/**
 * Parser CSV simple con soporte de comillas.
 */
function parseCSV(text) {
  const rows = [];
  let current = "";
  let row = [];
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        current += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ",") {
        row.push(current);
        current = "";
      } else if (char === "\n") {
        row.push(current);
        rows.push(row);
        row = [];
        current = "";
      } else if (char === "\r") {
        // ignorar, se maneja en \n
      } else {
        current += char;
      }
    }
  }
  // última celda
  if (current.length > 0 || row.length > 0) {
    row.push(current);
    rows.push(row);
  }

  if (rows.length === 0) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return rows.slice(1).filter((r) => r.some((c) => c.trim() !== "")).map((r) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = (r[idx] ?? "").trim();
    });
    return obj;
  });
}
