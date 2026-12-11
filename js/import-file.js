/* Reads a CSV, Excel, or text PDF into headers and rows. The screen decides what to save. */

if (typeof pdfjsLib !== "undefined") {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "js/vendor/pdf.worker.min.js";
}

const NAME_HEADERS = ["company name", "company", "club", "client", "cliente", "business", "name", "nombre"];

function extensionOf(file) {
  const parts = String(file.name || "").toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() : "";
}

function tableFromRows(matrix) {
  const filled = matrix
    .map((row) => Array.from(row || [], (cell) => String(cell ?? "").trim()))
    .filter((row) => row.some((cell) => cell !== ""));
  if (filled.length < 2) {
    throw new Error("The file needs a header row and at least one client.");
  }
  const width = filled.reduce((max, row) => Math.max(max, row.length), 0);
  const seen = {};
  const headers = [];
  for (let index = 0; index < width; index += 1) {
    let name = filled[0][index] || `Column ${index + 1}`;
    const key = name.toLowerCase();
    seen[key] = (seen[key] || 0) + 1;
    if (seen[key] > 1) name = `${name} ${seen[key]}`;
    headers.push(name);
  }
  const rows = filled.slice(1).map((row) => {
    const cells = [];
    for (let index = 0; index < width; index += 1) cells.push(row[index] || "");
    return cells;
  }).filter((row) => row.some((cell) => cell !== ""));
  if (!rows.length) throw new Error("The file needs a header row and at least one client.");
  return { headers, rows };
}

function detectDelimiter(text) {
  let commas = 0;
  let semis = 0;
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === "\"") {
      if (quoted && text[index + 1] === "\"") index += 1;
      else quoted = !quoted;
      continue;
    }
    if (quoted) continue;
    if (char === "\n" || char === "\r") break;
    if (char === ",") commas += 1;
    if (char === ";") semis += 1;
  }
  return semis > commas ? ";" : ",";
}

function parseCsv(text) {
  const source = String(text).replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(source);
  const matrix = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === "\"") {
        if (source[index + 1] === "\"") {
          cell += "\"";
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === "\"") {
      quoted = true;
      continue;
    }
    if (char === delimiter) {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell);
      cell = "";
      matrix.push(row);
      row = [];
      continue;
    }
    cell += char;
  }
  if (cell.length || row.length) {
    row.push(cell);
    matrix.push(row);
  }
  return tableFromRows(matrix);
}

function readCsv(file) {
  return file.text().then(parseCsv);
}

function readExcel(file) {
  return file.arrayBuffer().then((buffer) => {
    if (typeof XLSX === "undefined") throw new Error("The Excel reader did not load.");
    const workbook = XLSX.read(buffer, { type: "array" });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw new Error("This workbook has no sheets.");
    const matrix = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
      header: 1,
      defval: "",
      raw: false
    });
    return tableFromRows(matrix);
  });
}

function lineCells(items) {
  const words = items.slice().sort((a, b) => a.x - b.x);
  const cells = [];
  let current = "";
  let end = 0;
  words.forEach((word, index) => {
    const width = word.width || word.text.length * 6;
    if (index === 0) {
      current = word.text;
      end = word.x + width;
      return;
    }
    const gap = word.x - end;
    if (gap > 12) {
      cells.push(current.trim());
      current = word.text;
    } else {
      current += `${gap > 1 ? " " : ""}${word.text}`;
    }
    end = word.x + width;
  });
  if (current.trim()) cells.push(current.trim());
  return cells;
}

function readPdf(file) {
  return file.arrayBuffer().then((buffer) => {
    if (typeof pdfjsLib === "undefined") throw new Error("The PDF reader did not load.");
    return pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  }).then(async (pdf) => {
    const items = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      content.items.forEach((item) => {
        const text = String(item.str || "").trim();
        if (!text) return;
        items.push({
          text,
          x: item.transform[4],
          y: item.transform[5],
          width: item.width || 0,
          page: pageNumber
        });
      });
    }
    if (!items.length) throw new Error("This PDF has no text the browser can read.");
    const sorted = items.sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
    const lines = [];
    sorted.forEach((item) => {
      const last = lines[lines.length - 1];
      if (last && last.page === item.page && Math.abs(last.y - item.y) <= 3) last.items.push(item);
      else lines.push({ page: item.page, y: item.y, items: [item] });
    });
    const cellRows = [];
    lines.forEach((line) => {
      const cells = lineCells(line.items);
      if (!cells.length) return;
      const signature = cells.join("|").toLowerCase();
      if (cellRows.length && cellRows[0].join("|").toLowerCase() === signature) return;
      cellRows.push(cells);
    });
    return tableFromRows(cellRows);
  }).catch((error) => {
    if (error && error.message === "This PDF has no text the browser can read.") throw error;
    if (error && error.message === "The file needs a header row and at least one client.") throw error;
    if (error && error.message === "The PDF reader did not load.") throw error;
    console.error(error);
    throw new Error("This PDF could not be read.");
  });
}

CRM.guessNameColumn = function (headers) {
  const index = headers.findIndex((header) => NAME_HEADERS.includes(String(header).trim().toLowerCase()));
  return index >= 0 ? index : 0;
};

CRM.readImportFile = function (file) {
  const extension = extensionOf(file);
  if (extension === "csv") return readCsv(file);
  if (extension === "xlsx" || extension === "xls") return readExcel(file);
  if (extension === "pdf") return readPdf(file);
  return Promise.reject(new Error("Use a CSV, Excel, or PDF file."));
};
