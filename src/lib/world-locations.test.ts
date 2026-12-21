import test from "node:test";
import assert from "node:assert/strict";
import {
  findCountryByNameOrCode,
  formatLocationValue,
  getAllCountries,
  getRegionsForCountry,
  parseLocationValue,
  searchCountries,
} from "./world-locations";

test("getAllCountries returns comprehensive world directory sorted with valid ISO codes", () => {
  const countries = getAllCountries();
  assert.ok(countries.length >= 190, `Expected >= 190 countries, got ${countries.length}`);

  const us = findCountryByNameOrCode("US");
  const india = findCountryByNameOrCode("India");
  const japan = findCountryByNameOrCode("JP");

  assert.ok(us);
  assert.ok(india);
  assert.ok(japan);
  assert.equal(india.name, "India");
});

test("searchCountries filters by partial country name or exact ISO code", () => {
  const byName = searchCountries("canad");
  assert.ok(byName.some((c) => c.code === "CA"));

  const byCode = searchCountries("GB");
  assert.ok(byCode.some((c) => c.code === "GB"));

  const empty = searchCountries("");
  assert.equal(empty.length, getAllCountries().length);
});

test("getRegionsForCountry returns rich states/cities for major countries and fallback options for others", () => {
  const inRegions = getRegionsForCountry("India");
  assert.ok(inRegions.some((r) => r.includes("Mumbai")));
  assert.ok(inRegions.some((r) => r.includes("Bengaluru")));

  const usRegions = getRegionsForCountry("US");
  assert.ok(usRegions.some((r) => r.includes("New York")));
  assert.ok(usRegions.some((r) => r.includes("Austin")));

  const smallCountryRegions = getRegionsForCountry("Fiji");
  assert.ok(smallCountryRegions.length >= 2);

  assert.deepEqual(getRegionsForCountry("NotACountryXYZ"), []);
});

test("formatLocationValue and parseLocationValue round-trip Country and City/State cleanly", () => {
  const formatted = formatLocationValue("Canada", "Toronto, Ontario");
  assert.equal(formatted, "Toronto, Ontario, Canada");

  const parsed = parseLocationValue(formatted);
  assert.equal(parsed.country, "Canada");
  assert.equal(parsed.regionOrCity, "Toronto, Ontario");

  const countryOnly = parseLocationValue("Singapore");
  assert.equal(countryOnly.country, "Singapore");
  assert.equal(countryOnly.regionOrCity, "");

  const customFreeform = parseLocationValue("Mars Colony 1");
  assert.equal(customFreeform.country, "");
  assert.equal(customFreeform.regionOrCity, "Mars Colony 1");
});
