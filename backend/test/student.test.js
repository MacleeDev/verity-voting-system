const test = require("node:test");
const assert = require("node:assert/strict");
const { ethers } = require("ethers");
const s = require("../src/utils/student");
const { parseRosterCsv } = require("../src/controllers/studentController");

test("registration numbers are normalized before hashing", () => {
  // The way a student might type it, with stray spaces and lowercase.
  assert.equal(s.normalizeRegNumber("c026-01 -0728 /2023"), "C026-01-0728/2023");
  assert.equal(s.hashRegNumber("c026-01 -0728 /2023"), s.hashRegNumber("C026-01-0728/2023"));
  assert.equal(s.hashRegNumber("C026-01-0728/2023"), ethers.keccak256(ethers.toUtf8Bytes("C026-01-0728/2023")));
});

test("Dedan Kimathi registration number format", () => {
  for (const ok of ["C026-01-0728/2023", "c026-01 -0728 /2023", "E022-01-1234/2020", "BS12-03-0001/2024"])
    assert.ok(s.isValidRegNumber(ok), ok);
  for (const bad of ["", "C026-01-0728", "C026-1-0728/2023", "C026-01-728/2023", "026-01-0728/2023",
    "C026/01/0728/2023", "C026-01-0728/23", "C026-01-0728/1890", "C026-01-0728/2999", "C026-01-0728/2023X"])
    assert.ok(!s.isValidRegNumber(bad), bad);
});

test("full name needs at least first and last name", () => {
  for (const ok of ["Ada Lovelace", "  ada   king  lovelace ", "Ng'ang'a Wanjiru", "Jean-Luc Picard", "Zoë Ångström"])
    assert.ok(s.isValidFullName(ok), ok);
  for (const bad of ["", "Ada", "   ", "Ada L0velace", "Ada <script>", "A ".repeat(60)])
    assert.ok(!s.isValidFullName(bad), bad);
});

test("names match ignoring case, spacing and order", () => {
  assert.ok(s.namesMatch("Ada Lovelace", "lovelace  ADA"));
  assert.ok(!s.namesMatch("Ada Lovelace", "Ada Byron"));
  assert.ok(!s.namesMatch("", "Ada Lovelace"));
  // Roster has a middle name; the student only typed first and last.
  assert.ok(s.namesMatch("Maclee Minor Muturi", "Maclee Muturi"));
  assert.ok(s.namesMatch("Maclee Minor Muturi", "muturi maclee"));
  assert.ok(s.namesMatch("Maclee Minor Muturi", "Maclee Minor Muturi"));
  // A name that isn't on the roster entry, or too few names, still fails.
  assert.ok(!s.namesMatch("Maclee Minor Muturi", "Maclee Kamau"));
  assert.ok(!s.namesMatch("Maclee Minor Muturi", "Maclee"));
  assert.ok(!s.namesMatch("Maclee Muturi", "Maclee Minor Muturi"));
  assert.ok(!s.namesMatch("Maclee Muturi", "Maclee Maclee"));
});

test("roster CSV parsing", () => {
  const csv = [
    "Registration Number,Full Name",
    "c026-01-0729/2023, Ada Lovelace",
    '"C026-01-0730/2023","Grace Brewster Hopper"',
    "C026-01-0729/2023,Duplicate Person",
    "BAD@NUM,Some One",
    "C026-01-0731/2023,Mononym",
    "",
    "C026-01-0732/2023;Alan Turing",
  ].join("\n");
  const { rows, errors } = parseRosterCsv(csv);
  assert.deepEqual(rows.map((r) => r.regNumber), ["C026-01-0729/2023", "C026-01-0730/2023", "C026-01-0732/2023"]);
  assert.equal(rows[1].fullName, "Grace Brewster Hopper");
  assert.equal(rows[0].regNumberHash, s.hashRegNumber("C026-01-0729/2023"));
  assert.equal(errors.length, 3);
  assert.match(errors[0], /duplicate/);
});
