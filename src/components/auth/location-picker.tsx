"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Globe2, MapPin, Search, X } from "lucide-react";
import {
  formatLocationValue,
  getRegionsForCountry,
  parseLocationValue,
  searchCountries,
} from "@/lib/world-locations";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type LocationPickerProps = {
  value: string;
  onChange: (nextLocation: string) => void;
  error?: string;
  compact?: boolean;
  idPrefix?: string;
};

export function LocationPicker({
  value,
  onChange,
  error,
  compact = false,
  idPrefix = "location",
}: LocationPickerProps) {
  const initialParsed = useMemo(() => parseLocationValue(value), [value]);

  const [selectedCountry, setSelectedCountry] = useState(initialParsed.country);
  const [selectedRegion, setSelectedRegion] = useState(
    initialParsed.regionOrCity
  );
  const [customRegionMode, setCustomRegionMode] = useState(false);
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [countryQuery, setCountryQuery] = useState("");
  const [regionQuery, setRegionQuery] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const countrySearchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const parsed = parseLocationValue(value);
    setSelectedCountry(parsed.country);
    setSelectedRegion(parsed.regionOrCity);
  }, [value]);

  useEffect(() => {
    if (!countryDropdownOpen) return;
    const t = window.setTimeout(() => {
      countrySearchRef.current?.focus();
    }, 30);

    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setCountryDropdownOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setCountryDropdownOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [countryDropdownOpen]);

  const filteredCountries = useMemo(
    () => searchCountries(countryQuery),
    [countryQuery]
  );

  const regions = useMemo(() => {
    if (!selectedCountry) return [];
    const list = getRegionsForCountry(selectedCountry);
    const needle = regionQuery.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((r) => r.toLowerCase().includes(needle));
  }, [selectedCountry, regionQuery]);

  function handleSelectCountry(countryName: string) {
    setSelectedCountry(countryName);
    setSelectedRegion("");
    setCustomRegionMode(false);
    setCountryDropdownOpen(false);
    setCountryQuery("");
    setRegionQuery("");
    onChange(countryName);
  }

  function handleSelectRegion(region: string) {
    setCustomRegionMode(false);
    setSelectedRegion(region);
    onChange(formatLocationValue(selectedCountry, region));
  }

  function handleCustomRegionChange(nextRegion: string) {
    setSelectedRegion(nextRegion);
    onChange(formatLocationValue(selectedCountry, nextRegion));
  }

  return (
    <div ref={containerRef} className="space-y-3" data-testid={`${idPrefix}-picker`}>
      {/* Country Picker */}
      <div className="relative">
        <button
          id={`${idPrefix}-country-btn`}
          type="button"
          data-testid={`${idPrefix}-country-button`}
          aria-expanded={countryDropdownOpen}
          aria-haspopup="listbox"
          onClick={() => setCountryDropdownOpen((prev) => !prev)}
          className={cn(
            "flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 text-left text-sm transition",
            compact ? "min-h-10 py-2" : "min-h-11 py-2.5",
            countryDropdownOpen
              ? "border-[var(--primary)] bg-[var(--surface-solid)] ring-2 ring-[var(--primary)]/20"
              : "border-[var(--input-border)] bg-[var(--input-bg)] hover:border-[var(--section-border)]",
            !selectedCountry && "text-muted"
          )}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <Globe2 className="h-4 w-4 shrink-0 text-[var(--primary)]" />
            <span className="truncate font-medium text-foreground">
              {selectedCountry || "Select your country (worldwide)…"}
            </span>
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-muted transition-transform",
              countryDropdownOpen && "rotate-180"
            )}
          />
        </button>

        {countryDropdownOpen ? (
          <div
            role="listbox"
            aria-label="World countries"
            data-testid={`${idPrefix}-country-listbox`}
            className="dropdown-panel absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden p-2 shadow-2xl"
          >
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                ref={countrySearchRef}
                type="text"
                value={countryQuery}
                onChange={(e) => setCountryQuery(e.target.value)}
                placeholder="Search any country (e.g. India, US, Japan)…"
                data-testid={`${idPrefix}-country-search`}
                className="h-10 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] pl-8 pr-10 text-base text-foreground outline-none focus:border-[var(--primary)] sm:h-9 sm:text-xs"
              />
              {countryQuery ? (
                <button
                  type="button"
                  onClick={() => setCountryQuery("")}
                  aria-label="Clear country search"
                  className="absolute right-0.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <div className="scrollbar-thin max-h-56 overflow-y-auto pr-1">
              {filteredCountries.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-muted">
                  No matching country found.
                </p>
              ) : (
                filteredCountries.map((country) => {
                  const active =
                    selectedCountry.toLowerCase() ===
                    country.name.toLowerCase();
                  return (
                    <button
                      key={country.code}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => handleSelectCountry(country.name)}
                      className={cn(
                        "dropdown-item flex min-h-10 w-full items-center justify-between px-3 py-2 text-left text-xs font-medium",
                        active
                          ? "bg-[var(--section-tint)] font-semibold text-[var(--primary)]"
                          : "text-foreground"
                      )}
                    >
                      <span>{country.name}</span>
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-muted">
                          {country.code}
                        </span>
                        {active ? <Check className="h-3.5 w-3.5" /> : null}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* State / City Picker once country selected */}
      {selectedCountry ? (
        <div className="space-y-2.5 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-3 sm:p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
              <span>Select city or state in {selectedCountry}</span>
            </span>
            <button
              type="button"
              onClick={() => setCustomRegionMode((prev) => !prev)}
              className="inline-flex min-h-9 items-center text-[11px] font-semibold text-[var(--primary)] hover:underline"
            >
              {customRegionMode ? "Browse list instead" : "Enter custom city / state"}
            </button>
          </div>

          {!customRegionMode ? (
            <>
              {getRegionsForCountry(selectedCountry).length > 6 ? (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    value={regionQuery}
                    onChange={(e) => setRegionQuery(e.target.value)}
                    placeholder={`Filter cities or states in ${selectedCountry}…`}
                    data-testid={`${idPrefix}-region-search`}
                    className="h-10 w-full rounded-lg border border-[var(--input-border)] bg-[var(--surface-solid)] pl-8 pr-3 text-base text-foreground outline-none focus:border-[var(--primary)] sm:h-9 sm:text-xs"
                  />
                </div>
              ) : null}

              <div
                className={cn(
                  "scrollbar-thin grid max-h-48 gap-1.5 overflow-y-auto pr-1",
                  compact
                    ? "grid-cols-1 min-[360px]:grid-cols-2"
                    : "grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3"
                )}
              >
                {regions.map((region) => {
                  const active =
                    selectedRegion.trim().toLowerCase() ===
                    region.trim().toLowerCase();
                  return (
                    <button
                      key={region}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectRegion(region)}
                      className={cn(
                        "flex min-h-10 items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition",
                        active
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                          : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground hover:border-[var(--section-border)] hover:bg-[var(--panel-hover)]"
                      )}
                    >
                      <span className="truncate">{region}</span>
                      {active ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setCustomRegionMode(true)}
                  className="flex min-h-10 items-center justify-center rounded-xl border border-dashed border-[var(--panel-border)] bg-[var(--surface-solid)]/60 px-3 py-2 text-xs font-medium text-muted transition hover:border-[var(--primary)] hover:text-foreground"
                >
                  + Other city / state
                </button>
              </div>
            </>
          ) : (
            <div>
              <Input
                type="text"
                value={selectedRegion}
                onChange={(e) => handleCustomRegionChange(e.target.value)}
                placeholder={`Type your city or state in ${selectedCountry}`}
                data-testid={`${idPrefix}-custom-region-input`}
              />
            </div>
          )}

          {value ? (
            <p className="text-[11px] font-medium text-muted">
              Saved location:{" "}
              <span className="font-semibold text-foreground">{value}</span>
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
          <span>
            Choose a country above to browse states and major cities.
          </span>
          <button
            type="button"
            onClick={() => setCustomRegionMode((prev) => !prev)}
            className="inline-flex min-h-9 items-center font-semibold text-[var(--primary)] hover:underline"
          >
            {customRegionMode ? "Hide manual input" : "Or type location manually"}
          </button>
        </div>
      )}

      {!selectedCountry && customRegionMode ? (
        <Input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="City, State, Country"
          data-testid={`${idPrefix}-manual-input`}
        />
      ) : null}

      {error ? (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </div>
  );
}
