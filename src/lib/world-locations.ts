export type CountryOption = {
  code: string;
  name: string;
};

// Standard ISO 3166-1 alpha-2 country/region codes
const ISO_REGION_CODES = [
  "AF", "AL", "DZ", "AD", "AO", "AG", "AR", "AM", "AU", "AT", "AZ",
  "BS", "BH", "BD", "BB", "BY", "BE", "BZ", "BJ", "BT", "BO", "BA", "BW", "BR", "BN", "BG", "BF", "BI",
  "CV", "KH", "CM", "CA", "CF", "TD", "CL", "CN", "CO", "KM", "CG", "CD", "CR", "CI", "HR", "CU", "CY", "CZ",
  "DK", "DJ", "DM", "DO",
  "EC", "EG", "SV", "GQ", "ER", "EE", "SZ", "ET",
  "FJ", "FI", "FR",
  "GA", "GM", "GE", "DE", "GH", "GR", "GD", "GT", "GN", "GW", "GY",
  "HT", "HN", "HK", "HU",
  "IS", "IN", "ID", "IR", "IQ", "IE", "IL", "IT",
  "JM", "JP", "JO",
  "KZ", "KE", "KI", "KP", "KR", "KW", "KG",
  "LA", "LV", "LB", "LS", "LR", "LY", "LI", "LT", "LU",
  "MO", "MG", "MW", "MY", "MV", "ML", "MT", "MH", "MR", "MU", "MX", "FM", "MD", "MC", "MN", "ME", "MA", "MZ", "MM",
  "NA", "NR", "NP", "NL", "NZ", "NI", "NE", "NG", "MK", "NO",
  "OM",
  "PK", "PW", "PS", "PA", "PG", "PY", "PE", "PH", "PL", "PT", "PR",
  "QA",
  "RO", "RU", "RW",
  "KN", "LC", "VC", "WS", "SM", "ST", "SA", "SN", "RS", "SC", "SL", "SG", "SK", "SI", "SB", "SO", "ZA", "SS", "ES", "LK", "SD", "SR", "SE", "CH", "SY",
  "TW", "TJ", "TZ", "TH", "TL", "TG", "TO", "TT", "TN", "TR", "TM", "TV",
  "UG", "UA", "AE", "GB", "US", "UY", "UZ",
  "VU", "VA", "VE", "VN",
  "YE",
  "ZM", "ZW",
] as const;

const FALLBACK_COUNTRY_NAMES: Record<string, string> = {
  US: "United States",
  IN: "India",
  GB: "United Kingdom",
  CA: "Canada",
  AU: "Australia",
  DE: "Germany",
  FR: "France",
  SG: "Singapore",
  JP: "Japan",
  KR: "South Korea",
  BR: "Brazil",
  NG: "Nigeria",
  AE: "United Arab Emirates",
  PK: "Pakistan",
  BD: "Bangladesh",
  ID: "Indonesia",
  PH: "Philippines",
  MX: "Mexico",
  ZA: "South Africa",
  KE: "Kenya",
  NL: "Netherlands",
  ES: "Spain",
  IT: "Italy",
  NZ: "New Zealand",
  IE: "Ireland",
  SA: "Saudi Arabia",
};

const POPULAR_COUNTRY_CODES = [
  "IN",
  "US",
  "GB",
  "CA",
  "AU",
  "DE",
  "SG",
  "AE",
  "FR",
  "JP",
  "KR",
  "BR",
  "NG",
  "PK",
  "BD",
  "ID",
  "PH",
  "MY",
];

// Curated states, provinces, territories, and major study cities per country
export const COUNTRY_REGIONS: Record<string, readonly string[]> = {
  US: [
    "New York, NY",
    "Los Angeles, CA",
    "San Francisco, CA",
    "San Jose, CA",
    "Chicago, IL",
    "Boston, MA",
    "Austin, TX",
    "Houston, TX",
    "Dallas, TX",
    "Seattle, WA",
    "Atlanta, GA",
    "Miami, FL",
    "Philadelphia, PA",
    "Washington, D.C.",
    "California",
    "Texas",
    "New York State",
    "Florida",
    "Massachusetts",
    "Illinois",
    "Washington",
    "Pennsylvania",
    "North Carolina",
    "Virginia",
    "Michigan",
    "Ohio",
    "Georgia",
    "New Jersey",
    "Colorado",
    "Arizona",
  ],
  IN: [
    "Mumbai, Maharashtra",
    "Delhi / New Delhi",
    "Bengaluru, Karnataka",
    "Hyderabad, Telangana",
    "Chennai, Tamil Nadu",
    "Pune, Maharashtra",
    "Kolkata, West Bengal",
    "Ahmedabad, Gujarat",
    "Jaipur, Rajasthan",
    "Chandigarh",
    "Lucknow, Uttar Pradesh",
    "Kochi, Kerala",
    "Indore, Madhya Pradesh",
    "Bhopal, Madhya Pradesh",
    "Patna, Bihar",
    "Bhubaneswar, Odisha",
    "Guwahati, Assam",
    "Nagpur, Maharashtra",
    "Surat, Gujarat",
    "Noida / NCR",
    "Gurugram, Haryana",
    "Coimbatore, Tamil Nadu",
    "Maharashtra",
    "Karnataka",
    "Tamil Nadu",
    "Telangana",
    "Uttar Pradesh",
    "Gujarat",
    "West Bengal",
    "Rajasthan",
    "Kerala",
    "Punjab",
  ],
  GB: [
    "London, England",
    "Manchester, England",
    "Birmingham, England",
    "Oxford, England",
    "Cambridge, England",
    "Edinburgh, Scotland",
    "Glasgow, Scotland",
    "Bristol, England",
    "Leeds, England",
    "Liverpool, England",
    "Cardiff, Wales",
    "Belfast, Northern Ireland",
    "England",
    "Scotland",
    "Wales",
    "Northern Ireland",
  ],
  CA: [
    "Toronto, Ontario",
    "Vancouver, British Columbia",
    "Montreal, Quebec",
    "Ottawa, Ontario",
    "Calgary, Alberta",
    "Edmonton, Alberta",
    "Waterloo, Ontario",
    "Winnipeg, Manitoba",
    "Halifax, Nova Scotia",
    "Victoria, British Columbia",
    "Ontario",
    "Quebec",
    "British Columbia",
    "Alberta",
    "Manitoba",
    "Nova Scotia",
  ],
  AU: [
    "Sydney, NSW",
    "Melbourne, VIC",
    "Brisbane, QLD",
    "Perth, WA",
    "Adelaide, SA",
    "Canberra, ACT",
    "Gold Coast, QLD",
    "Hobart, TAS",
    "New South Wales",
    "Victoria",
    "Queensland",
    "Western Australia",
    "South Australia",
  ],
  DE: [
    "Berlin",
    "Munich, Bavaria",
    "Hamburg",
    "Frankfurt am Main, Hesse",
    "Cologne, North Rhine-Westphalia",
    "Stuttgart, Baden-Württemberg",
    "Heidelberg, Baden-Württemberg",
    "Aachen, North Rhine-Westphalia",
    "Bavaria",
    "North Rhine-Westphalia",
    "Baden-Württemberg",
    "Hesse",
  ],
  FR: [
    "Paris, Île-de-France",
    "Lyon, Auvergne-Rhône-Alpes",
    "Marseille, Provence-Alpes-Côte d'Azur",
    "Toulouse, Occitanie",
    "Bordeaux, Nouvelle-Aquitaine",
    "Lille, Hauts-de-France",
    "Nice, Provence-Alpes-Côte d'Azur",
    "Strasbourg, Grand Est",
    "Île-de-France",
  ],
  SG: [
    "Central Singapore",
    "Jurong East",
    "Tampines",
    "Woodlands",
    "Clementi",
    "Bishan",
    "Bukit Timah",
  ],
  AE: [
    "Dubai",
    "Abu Dhabi",
    "Sharjah",
    "Ajman",
    "Al Ain",
    "Ras Al Khaimah",
  ],
  SA: [
    "Riyadh",
    "Jeddah",
    "Dammam",
    "Dhahran",
    "Mecca",
    "Medina",
    "Khobar",
  ],
  QA: ["Doha", "Al Wakrah", "Al Khor", "Education City"],
  JP: [
    "Tokyo",
    "Osaka",
    "Kyoto",
    "Yokohama",
    "Nagoya",
    "Fukuoka",
    "Sapporo",
    "Sendai",
    "Tsukuba",
  ],
  KR: [
    "Seoul",
    "Busan",
    "Incheon",
    "Daegu",
    "Daejeon",
    "Gwangju",
    "Suwon",
  ],
  CN: [
    "Beijing",
    "Shanghai",
    "Shenzhen",
    "Guangzhou",
    "Hangzhou",
    "Chengdu",
    "Nanjing",
    "Wuhan",
    "Xi'an",
  ],
  HK: ["Hong Kong Island", "Kowloon", "New Territories", "Sha Tin"],
  TW: ["Taipei", "New Taipei", "Taichung", "Tainan", "Kaohsiung", "Hsinchu"],
  MY: [
    "Kuala Lumpur",
    "Penang",
    "Johor Bahru",
    "Selangor",
    "Petaling Jaya",
    "Subang Jaya",
    "Kota Kinabalu",
  ],
  ID: [
    "Jakarta",
    "Bandung, West Java",
    "Surabaya, East Java",
    "Yogyakarta",
    "Depok, West Java",
    "Medan, North Sumatra",
    "Bali",
  ],
  PH: [
    "Metro Manila",
    "Quezon City",
    "Cebu City",
    "Davao City",
    "Makati",
    "Baguio",
  ],
  VN: ["Ho Chi Minh City", "Hanoi", "Da Nang", "Can Tho", "Hue"],
  TH: ["Bangkok", "Chiang Mai", "Phuket", "Khon Kaen", "Hat Yai"],
  PK: [
    "Karachi, Sindh",
    "Lahore, Punjab",
    "Islamabad",
    "Rawalpindi, Punjab",
    "Faisalabad, Punjab",
    "Peshawar, KPK",
    "Multan, Punjab",
  ],
  BD: [
    "Dhaka",
    "Chattogram",
    "Sylhet",
    "Rajshahi",
    "Khulna",
    "Gazipur",
  ],
  LK: ["Colombo", "Kandy", "Galle", "Jaffna", "Moratuwa"],
  NP: ["Kathmandu", "Lalitpur", "Pokhara", "Biratnagar", "Chitwan"],
  BR: [
    "São Paulo",
    "Rio de Janeiro",
    "Belo Horizonte, MG",
    "Brasília, DF",
    "Curitiba, PR",
    "Porto Alegre, RS",
    "Campinas, SP",
    "Recife, PE",
  ],
  MX: [
    "Mexico City",
    "Monterrey, Nuevo León",
    "Guadalajara, Jalisco",
    "Puebla",
    "Querétaro",
    "Tijuana",
  ],
  AR: ["Buenos Aires", "Córdoba", "Rosario", "La Plata", "Mendoza"],
  CO: ["Bogotá", "Medellín", "Cali", "Barranquilla", "Cartagena"],
  CL: ["Santiago", "Valparaíso", "Concepción", "Viña del Mar"],
  PE: ["Lima", "Arequipa", "Cusco", "Trujillo"],
  ES: [
    "Madrid",
    "Barcelona, Catalonia",
    "Valencia",
    "Seville, Andalusia",
    "Bilbao, Basque Country",
    "Granada",
  ],
  IT: [
    "Milan, Lombardy",
    "Rome, Lazio",
    "Bologna, Emilia-Romagna",
    "Turin, Piedmont",
    "Florence, Tuscany",
    "Naples, Campania",
    "Padua, Veneto",
  ],
  NL: [
    "Amsterdam",
    "Rotterdam",
    "Utrecht",
    "Delft",
    "Eindhoven",
    "Leiden",
    "Groningen",
    "The Hague",
  ],
  CH: ["Zurich", "Geneva", "Lausanne", "Basel", "Bern"],
  SE: ["Stockholm", "Gothenburg", "Uppsala", "Lund", "Malmö"],
  NO: ["Oslo", "Bergen", "Trondheim", "Stavanger", "Tromsø"],
  DK: ["Copenhagen", "Aarhus", "Odense", "Aalborg"],
  FI: ["Helsinki", "Espoo", "Tampere", "Turku", "Oulu"],
  IE: ["Dublin", "Cork", "Galway", "Limerick", "Maynooth"],
  PT: ["Lisbon", "Porto", "Coimbra", "Braga"],
  PL: ["Warsaw", "Kraków", "Wrocław", "Gdańsk", "Poznań"],
  AT: ["Vienna", "Graz", "Innsbruck", "Linz", "Salzburg"],
  BE: ["Brussels", "Leuven", "Ghent", "Antwerp", "Liège"],
  GR: ["Athens", "Thessaloniki", "Patras", "Heraklion"],
  TR: ["Istanbul", "Ankara", "İzmir", "Bursa", "Antalya"],
  RU: ["Moscow", "Saint Petersburg", "Novosibirsk", "Kazan", "Yekaterinburg"],
  UA: ["Kyiv", "Lviv", "Kharkiv", "Odesa", "Dnipro"],
  IL: ["Tel Aviv", "Jerusalem", "Haifa", "Beer Sheva", "Rehovot"],
  EG: ["Cairo", "Alexandria", "Giza", "Mansoura", "New Cairo"],
  NG: [
    "Lagos",
    "Abuja, FCT",
    "Ibadan, Oyo",
    "Port Harcourt, Rivers",
    "Enugu",
    "Kano",
    "Ile-Ife, Osun",
  ],
  ZA: [
    "Cape Town, Western Cape",
    "Johannesburg, Gauteng",
    "Pretoria, Gauteng",
    "Durban, KwaZulu-Natal",
    "Stellenbosch, Western Cape",
  ],
  KE: ["Nairobi", "Mombasa", "Kisumu", "Eldoret", "Nakuru"],
  GH: ["Accra", "Kumasi", "Cape Coast", "Tamale"],
  MA: ["Casablanca", "Rabat", "Marrakesh", "Tangier", "Fez"],
  ET: ["Addis Ababa", "Hawassa", "Bahir Dar", "Mekelle"],
  NZ: ["Auckland", "Wellington", "Christchurch", "Dunedin", "Hamilton"],
};

let cachedCountries: CountryOption[] | null = null;

function resolveRegionName(code: string): string {
  try {
    if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
      const display = new Intl.DisplayNames(["en"], { type: "region" });
      const label = display.of(code);
      if (label && label !== code) return label;
    }
  } catch {
    // Fallback below
  }
  return FALLBACK_COUNTRY_NAMES[code] || code;
}

export function getAllCountries(): CountryOption[] {
  if (cachedCountries) return cachedCountries;

  const list: CountryOption[] = ISO_REGION_CODES.map((code) => ({
    code,
    name: resolveRegionName(code),
  }));

  const popularRank = new Map<string, number>(
    POPULAR_COUNTRY_CODES.map((code, index) => [code, index])
  );

  list.sort((a, b) => {
    const rankA = popularRank.get(a.code);
    const rankB = popularRank.get(b.code);
    if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
    if (rankA !== undefined) return -1;
    if (rankB !== undefined) return 1;
    return a.name.localeCompare(b.name);
  });

  cachedCountries = list;
  return list;
}

export function findCountryByNameOrCode(input: string): CountryOption | undefined {
  const needle = input.trim().toLowerCase();
  if (!needle) return undefined;
  return getAllCountries().find(
    (c) => c.code.toLowerCase() === needle || c.name.toLowerCase() === needle
  );
}

export function searchCountries(query: string): CountryOption[] {
  const needle = query.trim().toLowerCase();
  const all = getAllCountries();
  if (!needle) return all;
  return all.filter(
    (c) =>
      c.name.toLowerCase().includes(needle) ||
      c.code.toLowerCase() === needle
  );
}

export function getRegionsForCountry(countryNameOrCode: string): string[] {
  const match = findCountryByNameOrCode(countryNameOrCode);
  if (!match) return [];
  const regions = COUNTRY_REGIONS[match.code];
  if (regions && regions.length > 0) return [...regions];
  return [
    "Capital city",
    "Major metro area",
    "Regional town / district",
  ];
}

export function formatLocationValue(
  country: string,
  regionOrCity: string
): string {
  const cleanCountry = country.replace(/\s+/g, " ").trim();
  const cleanRegion = regionOrCity.replace(/\s+/g, " ").trim();
  if (!cleanCountry && !cleanRegion) return "";
  if (!cleanRegion) return cleanCountry;
  if (!cleanCountry) return cleanRegion;
  if (cleanRegion.toLowerCase().endsWith(cleanCountry.toLowerCase())) {
    return cleanRegion;
  }
  return `${cleanRegion}, ${cleanCountry}`;
}

export function parseLocationValue(location: string): {
  country: string;
  regionOrCity: string;
} {
  const trimmed = location.trim();
  if (!trimmed) return { country: "", regionOrCity: "" };

  const parts = trimmed
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 1) {
    const exactCountry = findCountryByNameOrCode(parts[0]);
    if (exactCountry) {
      return { country: exactCountry.name, regionOrCity: "" };
    }
    return { country: "", regionOrCity: parts[0] };
  }

  const lastSegment = parts[parts.length - 1];
  const matchedCountry = findCountryByNameOrCode(lastSegment);
  if (matchedCountry) {
    return {
      country: matchedCountry.name,
      regionOrCity: parts.slice(0, -1).join(", "),
    };
  }

  return {
    country: "",
    regionOrCity: trimmed,
  };
}
