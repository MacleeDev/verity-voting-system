const { ethers } = require("ethers");

// Keep these rules identical to frontend/src/utils/student.js.

/// Registration numbers are compared case-insensitively and without spaces:
/// " sct211-0001/2023 " and "SCT211-0001/2023" are the same student.
function normalizeRegNumber(value) {
  return String(value || "").toUpperCase().replace(/\s+/g, "");
}

/// Dedan Kimathi University of Technology format: course code, two digits,
/// four-digit student number, admission year. e.g. C026-01-0728/2023.
/// Spaces are ignored, so "c026-01 -0728 /2023" is accepted as the same number.
const REG_NUMBER_PATTERN = /^[A-Z]{1,3}\d{2,4}-\d{2}-\d{4}\/(\d{4})$/;
const REG_NUMBER_EXAMPLE = "C026-01-0728/2023";

function isValidRegNumber(value) {
  const match = REG_NUMBER_PATTERN.exec(normalizeRegNumber(value));
  if (!match) return false;
  const year = Number(match[1]);
  return year >= 1970 && year <= new Date().getFullYear() + 1;
}

/// keccak256 of the normalized registration number: the value stored on-chain.
function hashRegNumber(value) {
  return ethers.keccak256(ethers.toUtf8Bytes(normalizeRegNumber(value)));
}

/// Trims and collapses repeated spaces: "  ada   lovelace " -> "ada lovelace".
function normalizeName(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

const NAME_WORD = /^\p{L}[\p{L}'’.-]*$/u;
const MAX_NAME_LENGTH = 100;

/// At least a first and a last name, letters only (plus ' . -), ≤ 100 chars.
function isValidFullName(value) {
  const name = normalizeName(value);
  if (!name || name.length > MAX_NAME_LENGTH) return false;
  const words = name.split(" ");
  return words.length >= 2 && words.every((w) => NAME_WORD.test(w));
}

/// True when every name the student typed appears in the roster name and at
/// least two of them do, ignoring case and order. Students only have to give
/// their first and last name, so "Maclee Muturi" matches the roster entry
/// "Maclee Minor Muturi", and "Muturi Maclee" matches too.
function namesMatch(rosterName, registeredName) {
  if (!rosterName || !registeredName) return false;
  const words = (n) => normalizeName(n).toLowerCase().split(" ").filter(Boolean);
  const remaining = words(rosterName);
  const typed = words(registeredName);
  if (typed.length < 2) return false;
  return typed.every((word) => {
    const i = remaining.indexOf(word);
    if (i === -1) return false;
    remaining.splice(i, 1); // each roster name can be used once
    return true;
  });
}

module.exports = {
  normalizeRegNumber,
  isValidRegNumber,
  REG_NUMBER_EXAMPLE,
  hashRegNumber,
  normalizeName,
  isValidFullName,
  namesMatch,
  MAX_NAME_LENGTH,
};
