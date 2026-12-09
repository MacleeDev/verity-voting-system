import { fullNameProblem, hashRegNumber, initials, normalizeRegNumber, regNumberProblem } from "./student";

test("registration numbers normalize and hash consistently", () => {
  expect(normalizeRegNumber(" c026-01 -0728 /2023 ")).toBe("C026-01-0728/2023");
  expect(hashRegNumber("c026-01 -0728 /2023")).toBe(hashRegNumber("C026-01-0728/2023"));
  expect(regNumberProblem("C026-01-0728/2023")).toBe("");
  expect(regNumberProblem("C026-01-0728")).toMatch(/format/);
  expect(regNumberProblem("C026-01-0728/2999")).toMatch(/year/);
  expect(regNumberProblem("")).toMatch(/Enter/);
});

test("full names need two words of letters", () => {
  expect(fullNameProblem("Ada Lovelace")).toBe("");
  expect(fullNameProblem("Ng'ang'a Wanjiru-Kamau")).toBe("");
  expect(fullNameProblem("Ada")).toMatch(/first and last/);
  expect(fullNameProblem("Ada L0velace")).toMatch(/letters/);
  expect(fullNameProblem("")).toMatch(/Enter/);
});

test("initials", () => {
  expect(initials("ada king lovelace")).toBe("AK");
});
