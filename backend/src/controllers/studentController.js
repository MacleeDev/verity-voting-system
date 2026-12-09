const Student = require("../models/Student");
const {
  normalizeRegNumber,
  isValidRegNumber,
  hashRegNumber,
  normalizeName,
  isValidFullName,
} = require("../utils/student");

const MAX_ROWS = 20000;

/// Parses "regNumber,fullName" lines. A header row is skipped, quotes are
/// stripped, and names may contain commas (everything after the first comma).
function parseRosterCsv(csv) {
  const rows = [];
  const errors = [];
  const seen = new Set();
  const lines = String(csv || "").split(/\r?\n/);

  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line) return;
    const comma = line.search(/[,;\t]/);
    const unquote = (v) => v.trim().replace(/^"(.*)"$/, "$1").trim();
    const regCell = unquote(comma === -1 ? line : line.slice(0, comma));
    const nameCell = unquote(comma === -1 ? "" : line.slice(comma + 1));

    // Header row, e.g. "Registration Number,Full Name".
    if (rows.length === 0 && errors.length === 0 && /reg|adm|number/i.test(regCell) && /name/i.test(nameCell)) return;

    const lineNo = index + 1;
    const regNumber = normalizeRegNumber(regCell);
    const fullName = normalizeName(nameCell);
    if (!isValidRegNumber(regNumber)) {
      errors.push(`Line ${lineNo}: invalid registration number "${regCell}"`);
    } else if (!fullName) {
      errors.push(`Line ${lineNo}: missing full name for ${regNumber}`);
    } else if (!isValidFullName(fullName)) {
      errors.push(`Line ${lineNo}: "${nameCell}" needs a first and last name`);
    } else if (seen.has(regNumber)) {
      errors.push(`Line ${lineNo}: duplicate registration number ${regNumber}`);
    } else {
      seen.add(regNumber);
      rows.push({ regNumber, fullName, regNumberHash: hashRegNumber(regNumber) });
    }
  });

  return { rows, errors };
}

/// POST /api/students/import   { csv, replace? }   (admin)
async function importRoster(req, res) {
  try {
    const { rows, errors } = parseRosterCsv(req.body?.csv);
    if (rows.length > MAX_ROWS) {
      return res.status(413).json({ error: `Roster is limited to ${MAX_ROWS} students.` });
    }
    if (rows.length === 0) {
      return res.status(400).json({ error: "No valid students found in the file.", errors });
    }

    if (req.body?.replace) await Student.deleteMany({});
    await Student.bulkWrite(
      rows.map((row) => ({
        updateOne: { filter: { regNumber: row.regNumber }, update: { $set: row }, upsert: true },
      }))
    );

    const total = await Student.estimatedDocumentCount();
    res.json({ imported: rows.length, total, errors: errors.slice(0, 50), errorCount: errors.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

/// GET /api/students/summary   (admin)
async function rosterSummary(req, res) {
  try {
    res.json({ total: await Student.estimatedDocumentCount() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

/// DELETE /api/students   (admin)
async function clearRoster(req, res) {
  try {
    const { deletedCount } = await Student.deleteMany({});
    res.json({ deleted: deletedCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { importRoster, rosterSummary, clearRoster, parseRosterCsv };
