/**
 * ============================================================
 * F1 Predictions — Driver & Team Configuration (2027 grid)
 * ============================================================
 *
 * This file is the ONE-TIME SEED for the driver/team grid.
 *
 * ⚠️  The live source of truth is now the DATABASE, edited from the admin panel
 *     ("Lineups" tab): the roster, the season-default lineup, and per-weekend
 *     one-off overrides all live there. Day-to-day driver swaps should be made
 *     in the app, NOT here.
 *
 * This file is only used by the admin "Seed grid from config" button, which
 * loads the teams/drivers/season-default below into the database the first time
 * (and can be re-run to top it up — it never deletes anything). Edit it only if
 * you want to change that initial seed payload.
 * ============================================================
 *
 * NOTE — grid accuracy (updated for 2027: same 22 drivers as the end of 2026,
 * Câmara replaced Ocon at Haas, Norris back to #4 after Antonelli's 2026 title):
 * This file was compiled from information available at project setup.
 * Mid-season driver changes are common in F1 — update this file and
 * swap the relevant asset in public/teams/ as needed.
 * ============================================================
 */

export interface Driver {
  /** Full name, e.g. "Max Verstappen" */
  name: string;
  /** Official 3-letter FIA code, e.g. "VER" — stored in the database for predictions */
  code: string;
  /** Driver's nationality, e.g. "Dutch" */
  nationality: string;
  /** Permanent car number */
  number: number;
  /** Path to driver portrait photo relative to /public */
  photoPath: string;
}

export interface Team {
  /** Full constructor name shown in the UI */
  name: string;
  /** Short name for compact displays (e.g. timing tower column) */
  shortName: string;
  /** Path to the team logo SVG relative to /public — e.g. "/teams/red-bull.svg" */
  logoPath: string;
  /** Hex colour for the team's branding stripe in the timing tower */
  colour: string;
  /** The two drivers currently racing for this team */
  drivers: [Driver, Driver];
}

/**
 * 2027 F1 grid — 11 constructors, 22 drivers.
 *
 * The PRD mentions 11 teams / 22 drivers. If a new constructor (e.g. Andretti
 * Cadillac) joins the grid for 2026, add them here as an additional entry.
 */
export const TEAMS: Team[] = [
  // ── 1. Red Bull ──────────────────────────────────────────
  {
    name: "Oracle Red Bull Racing",
    shortName: "Red Bull",
    logoPath: "/teams/2025redbullracinglogowhite.avif",
    colour: "#3671C6",
    drivers: [
      { name: "Max Verstappen", code: "VER", nationality: "Dutch",   number: 3, photoPath: "/drivers/2026redbullracingmaxver01right.avif" },
      { name: "Isack Hadjar",   code: "HAD", nationality: "French",  number: 6, photoPath: "/drivers/2026redbullracingisahad01right.avif" },
    ],
  },

  // ── 2. Ferrari ───────────────────────────────────────────
  {
    name: "Scuderia Ferrari",
    shortName: "Ferrari",
    logoPath: "/teams/2025ferrarilogolight.avif",
    colour: "#E8002D",
    drivers: [
      { name: "Charles Leclerc", code: "LEC", nationality: "Monégasque", number: 16, photoPath: "/drivers/2026ferrarichalec01right.avif" },
      { name: "Lewis Hamilton",  code: "HAM", nationality: "British",    number: 44, photoPath: "/drivers/2026ferrarilewham01right.avif" },
    ],
  },

  // ── 3. Mercedes ──────────────────────────────────────────
  {
    name: "Mercedes-AMG Petronas F1 Team",
    shortName: "Mercedes",
    logoPath: "/teams/2025mercedeslogowhite.avif",
    colour: "#27F4D2",
    drivers: [
      { name: "George Russell",        code: "RUS", nationality: "British", number: 63, photoPath: "/drivers/2026mercedesgeorus01right.avif" },
      { name: "Andrea Kimi Antonelli", code: "ANT", nationality: "Italian", number: 12, photoPath: "/drivers/2026mercedesandant01right.avif" },
    ],
  },

  // ── 4. McLaren ───────────────────────────────────────────
  {
    name: "McLaren F1 Team",
    shortName: "McLaren",
    logoPath: "/teams/2025mclarenlogowhite.avif",
    colour: "#FF8000",
    drivers: [
      { name: "Lando Norris",  code: "NOR", nationality: "British",    number: 4,  photoPath: "/drivers/2026mclarenlannor01right.avif" },
      { name: "Oscar Piastri", code: "PIA", nationality: "Australian", number: 81, photoPath: "/drivers/2026mclarenoscpia01right.avif" },
    ],
  },

  // ── 5. Aston Martin ──────────────────────────────────────
  {
    name: "Aston Martin Aramco F1 Team",
    shortName: "Aston Martin",
    logoPath: "/teams/2025astonmartinlogowhite.avif",
    colour: "#229971",
    drivers: [
      { name: "Fernando Alonso", code: "ALO", nationality: "Spanish",  number: 14, photoPath: "/drivers/2026astonmartinferalo01right.avif" },
      { name: "Lance Stroll",    code: "STR", nationality: "Canadian", number: 18, photoPath: "/drivers/2026astonmartinlanstr01right.avif" },
    ],
  },

  // ── 6. Alpine ────────────────────────────────────────────
  {
    name: "BWT Alpine F1 Team",
    shortName: "Alpine",
    logoPath: "/teams/2025alpinelogowhite.avif",
    colour: "#FF87BC",
    drivers: [
      { name: "Pierre Gasly",     code: "GAS", nationality: "French",      number: 10, photoPath: "/drivers/2026alpinepiegas01right.avif" },
      { name: "Franco Colapinto", code: "COL", nationality: "Argentinian", number: 43, photoPath: "/drivers/2026alpinefracol01right.avif" },
    ],
  },

  // ── 7. Williams ──────────────────────────────────────────
  {
    name: "Williams Racing",
    shortName: "Williams",
    logoPath: "/teams/2025williamslogowhite.avif",
    colour: "#64C4FF",
    drivers: [
      { name: "Alexander Albon", code: "ALB", nationality: "Thai",    number: 23, photoPath: "/drivers/2026williamsalealb01right.avif" },
      { name: "Carlos Sainz",    code: "SAI", nationality: "Spanish", number: 55, photoPath: "/drivers/2026williamscarsai01right.avif" },
    ],
  },

  // ── 8. Haas ──────────────────────────────────────────────
  {
    name: "MoneyGram Haas F1 Team",
    shortName: "Haas",
    logoPath: "/teams/2025haaslogowhite.avif",
    colour: "#B6BABD",
    drivers: [
      { name: "Rafael Câmara",  code: "CAM", nationality: "Brazilian", number: 51, photoPath: "https://media.formula1.com/image/upload/c_lfill,w_440/q_auto/v1740000001/common/f1/2026/haas/rafcam01/2026haasrafcam01right.webp" },
      { name: "Oliver Bearman", code: "BEA", nationality: "British",   number: 87, photoPath: "/drivers/2026haasolibea01right.avif" },
    ],
  },

  // ── 9. Racing Bulls ──────────────────────────────────────
  {
    name: "Visa Cash App RB F1 Team",
    shortName: "Racing Bulls",
    logoPath: "/teams/2025racingbullslogowhite.avif",
    colour: "#6692FF",
    drivers: [
      { name: "Arvid Lindblad", code: "LIN", nationality: "British",        number: 41, photoPath: "/drivers/2026racingbullsarvlin01right.avif" },
      { name: "Liam Lawson",    code: "LAW", nationality: "New Zealander",  number: 30, photoPath: "/drivers/2026racingbullslialaw01right.avif" },
    ],
  },

  // ── 10. Audi (formerly Kick Sauber) ──────────────────────
  {
    name: "Audi F1 Team",
    shortName: "Audi",
    logoPath: "/teams/2026audilogowhite.avif",
    colour: "#B0B0B0",
    drivers: [
      { name: "Nico Hülkenberg",   code: "HUL", nationality: "German",    number: 27, photoPath: "/drivers/2026audinichul01right.avif" },
      { name: "Gabriel Bortoleto", code: "BOR", nationality: "Brazilian", number: 5,  photoPath: "/drivers/2026audigabbor01right.avif" },
    ],
  },

  // ── 11. Andretti Cadillac ──────────────────
  {
    name: "Andretti Cadillac F1 Team",
    shortName: "Cadillac",
    logoPath: "/teams/2026cadillaclogowhite.avif",
    colour: "#ffffffa1",
    drivers: [
      { name: "Sergio Perez",    code: "PER", nationality: "Mexican", number: 11, photoPath: "/drivers/2026cadillacserper01right.avif" },
      { name: "Valtteri Bottas", code: "BOT", nationality: "Finnish", number: 77, photoPath: "/drivers/2026cadillacvalbot01right.avif" },
    ],
  },
];

// Runtime lookups now live in the database — see `src/lib/grid.ts`
// (getWeekendGrid / getWeekendDriverMap / getTeamMap). This file only provides
// the TEAMS seed payload above and the Driver / Team types.
