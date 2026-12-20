// Where a deal sits on the globe, read from the place it states. Deals carry no coordinates, so a town goes on the town and
// a country on its middle. Deals that only say "Global" or name no place are left off rather than guessed.
type Point = [number, number];

const TOWNS: Record<string, Point> = {
  "london": [51.507, -0.128], "birmingham": [52.48, -1.9], "manchester": [53.48, -2.24], "leeds": [53.8, -1.55], "liverpool": [53.41, -2.98],
  "bristol": [51.45, -2.59], "bath": [51.38, -2.36], "sheffield": [53.38, -1.47], "newcastle": [54.98, -1.61], "nottingham": [52.95, -1.15],
  "edinburgh": [55.95, -3.19], "glasgow": [55.86, -4.25], "cardiff": [51.48, -3.18], "belfast": [54.6, -5.93], "dublin": [53.35, -6.26],
  "paris": [48.86, 2.35], "berlin": [52.52, 13.4], "munich": [48.14, 11.58], "amsterdam": [52.37, 4.9], "zurich": [47.38, 8.54], "geneva": [46.2, 6.14],
  "madrid": [40.42, -3.7], "barcelona": [41.39, 2.17], "marbella": [36.51, -4.88], "marbesa": [36.49, -4.81], "valencia": [39.47, -0.38],
  "lisbon": [38.72, -9.14], "algarve": [37.1, -8.2], "porto": [41.15, -8.61], "rome": [41.9, 12.5], "milan": [45.46, 9.19], "tuscany": [43.46, 11.14],
  "athens": [37.98, 23.73], "crete": [35.24, 24.81], "patras": [38.25, 21.73], "oradea": [47.05, 21.92], "transylvania": [46.77, 24.6],
  "veliko tarnovo": [43.08, 25.63], "sarajevo": [43.86, 18.41], "tbilisi": [41.72, 44.83], "istanbul": [41.01, 28.98],
  "dubai": [25.2, 55.27], "abu dhabi": [24.45, 54.38], "cape town": [-33.92, 18.42], "johannesburg": [-26.2, 28.05], "lagos": [6.52, 3.38], "nairobi": [-1.29, 36.82],
  "dodoma": [-6.16, 35.75], "dar es salaam": [-6.79, 39.21], "kafue": [-15.77, 28.18],
  "bali": [-8.41, 115.19], "jepara": [-6.59, 110.67], "jakarta": [-6.21, 106.85], "bangkok": [13.76, 100.5], "tokyo": [35.68, 139.69], "sydney": [-33.87, 151.21], "melbourne": [-37.81, 144.96],
  "new york": [40.71, -74.01], "miami": [25.76, -80.19], "kissimmee": [28.29, -81.41], "orlando": [28.54, -81.38], "dallas": [32.78, -96.8], "houston": [29.76, -95.37], "austin": [30.27, -97.74],
  "phoenix": [33.45, -112.07], "los angeles": [34.05, -118.24], "san francisco": [37.77, -122.42], "chicago": [41.88, -87.63], "las vegas": [36.17, -115.14],
  "florida": [28.0, -81.7], "texas": [31.5, -99.3], "california": [36.8, -119.4], "arizona": [34.3, -111.7],
  "toronto": [43.65, -79.38], "vancouver": [49.28, -123.12], "florianopolis": [-27.6, -48.55], "santa catarina": [-27.24, -50.22], "sao paulo": [-23.55, -46.63],
};

const COUNTRIES: Record<string, Point> = {
  "united kingdom": [52.8, -1.6], "uk": [52.8, -1.6], "england": [52.5, -1.5], "scotland": [56.8, -4.2], "wales": [52.4, -3.8], "northern ireland": [54.6, -6.7], "ireland": [53.2, -8],
  "france": [46.6, 2.4], "germany": [51.1, 10.4], "spain": [40.2, -3.6], "italy": [42.8, 12.5], "portugal": [39.6, -8.0], "greece": [39.2, 22.2], "malta": [35.9, 14.4], "cyprus": [35.0, 33.1],
  "netherlands": [52.2, 5.5], "belgium": [50.6, 4.6], "switzerland": [46.8, 8.2], "austria": [47.6, 14.2], "sweden": [61, 15], "norway": [61.5, 9], "denmark": [56, 9.5], "finland": [62.5, 26],
  "poland": [52, 19.3], "romania": [45.9, 25], "bulgaria": [42.7, 25.3], "croatia": [45.2, 15.5], "hungary": [47.2, 19.4], "bosnia and herzegovina": [44.2, 17.8], "turkey": [39, 35.2],
  "uae": [23.9, 54.3], "united arab emirates": [23.9, 54.3], "saudi arabia": [24, 45], "qatar": [25.3, 51.2], "israel": [31.4, 35],
  "egypt": [26.8, 30.2], "morocco": [31.8, -7], "south africa": [-29, 24.5], "nigeria": [9.3, 8.1], "kenya": [0.3, 37.9], "ghana": [7.9, -1], "tanzania": [-6.3, 34.8], "zambia": [-13.5, 27.8], "rwanda": [-2, 29.9],
  "india": [22, 79], "china": [35.9, 104.2], "japan": [36.5, 138.3], "south korea": [36.3, 127.9], "singapore": [1.35, 103.8], "malaysia": [4, 102], "thailand": [15.5, 101], "vietnam": [15.9, 107.8],
  "indonesia": [-2.2, 114], "philippines": [12.5, 122.5], "hong kong": [22.35, 114.15], "taiwan": [23.7, 121], "australia": [-25.3, 134], "new zealand": [-41.5, 173],
  "usa": [39.5, -98.4], "united states": [39.5, -98.4], "us": [39.5, -98.4], "canada": [56.5, -106.3], "mexico": [23.6, -102.5], "brazil": [-10.5, -52.5], "argentina": [-36, -64.5], "chile": [-33.5, -71], "colombia": [4, -73], "peru": [-9.3, -75], "costa rica": [9.9, -84.1],
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The first name in the text, whole words only, so "Houston" isn't read as "US". */
const finder = (names: Record<string, Point>) => {
  const re = new RegExp(`\\b(${Object.keys(names).sort((a, b) => b.length - a.length).map(escape).join("|")})\\b`, "i");
  return (text: string) => { const m = re.exec(text); return m ? names[m[1].toLowerCase()] : null; };
};
const town = finder(TOWNS), country = finder(COUNTRIES);

export interface Place { point: Point; /** "country" means the deal names no town, so the point is the middle of the country. */ level: "town" | "country" }

export function placeOf(o: { location: string | null; country: string | null }): Place | null {
  const text = [o.location, o.country].filter(Boolean).join(", ").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const t = town(text);
  if (t) return { point: t, level: "town" };
  const c = country(text);
  return c ? { point: c, level: "country" } : null;
}
