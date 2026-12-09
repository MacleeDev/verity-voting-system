import { keccak256, toUtf8Bytes } from "ethers";

// Keep these rules identical to backend/src/utils/student.js.

export function normalizeRegNumber(value) {
  return String(value || "").toUpperCase().replace(/\s+/g, "");
}

/// Dedan Kimathi University of Technology format: course code, two digits,
/// four-digit student number, admission year. e.g. C026-01-0728/2023.
const REG_NUMBER_PATTERN = /^[A-Z]{1,3}\d{2,4}-\d{2}-\d{4}\/(\d{4})$/;
export const REG_NUMBER_EXAMPLE = "C026-01-0728/2023";

function admissionYear(value) {
  const match = REG_NUMBER_PATTERN.exec(normalizeRegNumber(value));
  return match ? Number(match[1]) : null;
}

export function isValidRegNumber(value) {
  const year = admissionYear(value);
  return year !== null && year >= 1970 && year <= new Date().getFullYear() + 1;
}

/// keccak256 of the normalized registration number: the value stored on-chain.
export function hashRegNumber(value) {
  return keccak256(toUtf8Bytes(normalizeRegNumber(value)));
}

export function normalizeName(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

const NAME_WORD = /^\p{L}[\p{L}'’.-]*$/u;
export const MAX_NAME_LENGTH = 100;

/// Returns an error message, or "" when the name is a valid full name.
export function fullNameProblem(value) {
  const name = normalizeName(value);
  if (!name) return "Enter your full name.";
  if (name.length > MAX_NAME_LENGTH) return `Keep it under ${MAX_NAME_LENGTH} characters.`;
  const words = name.split(" ");
  if (words.length < 2) return "Enter at least your first and last name.";
  if (!words.every((w) => NAME_WORD.test(w))) return "Use letters only (apostrophes and hyphens are fine).";
  return "";
}

export function regNumberProblem(value) {
  const reg = normalizeRegNumber(value);
  if (!reg) return "Enter your registration number.";
  if (admissionYear(reg) === null) return `Use the format ${REG_NUMBER_EXAMPLE} (course code, two digits, student number, year).`;
  if (!isValidRegNumber(reg)) return "The admission year at the end doesn't look right.";
  return "";
}

/// "Ada Lovelace" -> "AL", used for candidate avatars.
export function initials(name) {
  return normalizeName(name)
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

// The registration number is kept in this browser until the backend has
// accepted it, so a backend outage right after registering doesn't lose it.
const pendingKey = (address) => `verity:pending-reg:${address.toLowerCase()}`;

export function savePendingRegNumber(address, regNumber) {
  localStorage.setItem(pendingKey(address), regNumber);
}

export function loadPendingRegNumber(address) {
  return localStorage.getItem(pendingKey(address));
}

export function clearPendingRegNumber(address) {
  localStorage.removeItem(pendingKey(address));
}
