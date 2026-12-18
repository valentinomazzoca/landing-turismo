/**
 * Google Apps Script (Web App) para actualizar la planilla de actividades.
 *
 * COMO USAR:
 * 1. Abri tu Google Sheet.
 * 2. Extensiones > Apps Script.
 * 3. Pega este codigo (reemplaza el contenido).
 * 4. Ajusta SHEET_NAME si tu pestana no se llama "Hoja 1".
 * 5. Implementar > Nueva implementacion > Tipo: Aplicacion web.
 *    - Ejecutar como: Yo
 *    - Quien tiene acceso: Cualquier persona
 * 6. Copia la URL del Web App y ponela en APPS_SCRIPT_URL (variable de entorno del servidor Flask).
 *
 * El servidor Flask envia un POST JSON con:
 * {
 *   "action": "create" | "update" | "delete" | "set_logo" | "set_hero_background",
 *   "row_index": <numero de fila en la hoja, para update o delete>,
 *   "logo_url": <URL de Cloudinary, para set_logo>,
 *   "hero_background_url": <URL de Cloudinary, para set_hero_background>,
 *   "actividad": { actividad, descripcion, actividad_en, descripcion_en, duracion, horarios_disponibles, precio, imagen_url, imagenes, activa }
 * }
 * GET devuelve la configuracion visual guardada en la hoja Configuracion.
 */

const SHEET_NAME = "Hoja 1"; // Cambiar si tu pestana tiene otro nombre
const CONFIG_SHEET_NAME = "Configuracion";

// Orden de columnas en la planilla (debe coincidir con el encabezado)
const COLUMNS = [
  "actividad",
  "descripcion",
  "actividad_en",
  "descripcion_en",
  "horarios_disponibles",
  "precio",
  "imagen_url",
  "imagenes",
  "activa",
  "duracion"
];

function doGet() {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG_SHEET_NAME);
    if (!sheet || sheet.getLastRow() < 2) {
      return jsonResponse({ ok: true, logo_url: "", hero_background_url: "" });
    }

    var lastColumn = sheet.getLastColumn();
    var headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0]
      .map(function (value) { return String(value).trim().toLowerCase(); });
    var keyColumn = headers.indexOf("key") + 1;
    var valueColumn = headers.indexOf("value") + 1;
    if (!keyColumn || !valueColumn) {
      return jsonResponse({ ok: false, error: "La hoja Configuracion debe tener encabezados key y value" });
    }

    var config = { logo_url: "", hero_background_url: "" };
    for (var row = 2; row <= sheet.getLastRow(); row++) {
      var key = String(sheet.getRange(row, keyColumn).getValue()).trim().toLowerCase();
      if (Object.prototype.hasOwnProperty.call(config, key)) {
        config[key] = String(sheet.getRange(row, valueColumn).getValue() || "").trim();
      }
    }
    config.ok = true;
    return jsonResponse(config);
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var action = body.action;
    var rowIndex = body.row_index;
    var act = body.actividad || {};

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (action === "set_logo") {
      var logoUrl = String(body.logo_url || "").trim();
      if (logoUrl && !/^https?:\/\//i.test(logoUrl)) {
        return jsonResponse({ ok: false, error: "logo_url invalida" });
      }
      return saveSiteSetting(ss, "logo_url", logoUrl, "set_logo");
    }

    if (action === "set_hero_background") {
      var backgroundUrl = String(body.hero_background_url || "").trim();
      if (backgroundUrl && !/^https?:\/\//i.test(backgroundUrl)) {
        return jsonResponse({ ok: false, error: "hero_background_url invalida" });
      }
      return saveSiteSetting(ss, "hero_background_url", backgroundUrl, "set_hero_background");
    }

    var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];

    // Asegurar encabezados
    ensureHeaders(sheet);

    var headers = getHeaders(sheet);
    if (action === "delete") {
      var deleteRow = Number(rowIndex);
      if (!isFinite(deleteRow) || deleteRow % 1 !== 0 || deleteRow < 2 || deleteRow > sheet.getLastRow()) {
        return jsonResponse({ ok: false, error: "row_index invalido" });
      }
      sheet.deleteRow(deleteRow);
      return jsonResponse({ ok: true, action: "delete", row_index: deleteRow });
    }

    // Mapear objeto a fila segun encabezados reales de la hoja
    var rowValues = headers.map(function (h) {
      var key = String(h).trim().toLowerCase();
      if (key === "precio") return act.precio !== "" && act.precio != null ? Number(act.precio) : "";
      return act[key] != null ? String(act[key]) : "";
    });

    if (action === "create") {
      sheet.appendRow(rowValues);
      return jsonResponse({ ok: true, action: "create" });
    }

    if (action === "update") {
      if (!rowIndex || rowIndex < 2) {
        return jsonResponse({ ok: false, error: "row_index invalido" });
      }
      // Escribir solo dentro del rango de columnas conocidas
      sheet.getRange(Number(rowIndex), 1, 1, headers.length).setValues([rowValues]);
      return jsonResponse({ ok: true, action: "update", row_index: rowIndex });
    }

    return jsonResponse({ ok: false, error: "Accion no soportada: " + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function saveSiteSetting(ss, key, value, action) {
  var sheet = ss.getSheetByName(CONFIG_SHEET_NAME) || ss.insertSheet(CONFIG_SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["key", "value"]);
  }

  var lastColumn = sheet.getLastColumn();
  var headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0]
    .map(function (value) { return String(value).trim().toLowerCase(); });
  var keyColumn = headers.indexOf("key") + 1;
  var valueColumn = headers.indexOf("value") + 1;
  if (!keyColumn || !valueColumn) {
    return jsonResponse({ ok: false, error: "La hoja Configuracion debe tener encabezados key y value" });
  }

  var lastRow = sheet.getLastRow();
  for (var row = 2; row <= lastRow; row++) {
    if (String(sheet.getRange(row, keyColumn).getValue()).trim().toLowerCase() === key) {
      sheet.getRange(row, valueColumn).setValue(value);
      return jsonResponse({ ok: true, action: action });
    }
  }

  var newRow = [];
  for (var column = 0; column < lastColumn; column++) newRow.push("");
  newRow[keyColumn - 1] = key;
  newRow[valueColumn - 1] = value;
  sheet.appendRow(newRow);
  return jsonResponse({ ok: true, action: action });
}

function ensureHeaders(sheet) {
  var lastCol = sheet.getLastColumn();
  if (lastCol === 0) {
    sheet.appendRow(COLUMNS);
    return;
  }
  var headers = getHeaders(sheet);
  // Agregar columnas faltantes al final (por ejemplo "duracion")
  COLUMNS.forEach(function (col) {
    if (headers.indexOf(col) === -1) {
      sheet.getRange(1, headers.length + 1).setValue(col);
      headers.push(col);
    }
  });
}

function getHeaders(sheet) {
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var values = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  return values.map(function (h) { return String(h).trim().toLowerCase(); }).filter(function (h) { return h; });
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
