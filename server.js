// ============================================================
//  FIFA WORLD CUP 2026 - Live Score API Server untuk Roblox
//  Sumber Data: github.com/rezarahiminia/worldcup2026 (GRATIS)
//  Deploy ke: Render.com (GRATIS)
// ============================================================

const express = require("express");
const https   = require("https");
const http    = require("http");
const app     = express();
const PORT    = process.env.PORT || 3000;

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Content-Type", "application/json");
  next();
});

// ============================================================
//  BASE URL API FIFA WC 2026 (Gratis, No Key)
//  GitHub: github.com/rezarahiminia/worldcup2026
// ============================================================
const WC_API = "https://worldcup2026.p.rapidapi.com"; // fallback ke raw GitHub jika perlu

// ── Karena API ini open-source, kita gunakan raw data dari GitHub ──
// Data akan di-cache dan diformat ulang untuk Roblox
const RAW_API = {
  matches:   "https://raw.githubusercontent.com/rezarahiminia/worldcup2026/main/data/matches.json",
  teams:     "https://raw.githubusercontent.com/rezarahiminia/worldcup2026/main/data/teams.json",
  groups:    "https://raw.githubusercontent.com/rezarahiminia/worldcup2026/main/data/groups.json",
  stadiums:  "https://raw.githubusercontent.com/rezarahiminia/worldcup2026/main/data/stadiums.json",
};

// ============================================================
//  CACHE (simpan data 60 detik agar tidak spam GitHub)
// ============================================================
let cache = {
  matches:  { data: null, time: 0 },
  teams:    { data: null, time: 0 },
  groups:   { data: null, time: 0 },
};
const CACHE_TTL = 60000; // 60 detik

// ── Bendera negara berdasarkan kode FIFA ──
const FLAGS = {
  ARG:"🇦🇷", BRA:"🇧🇷", FRA:"🇫🇷", ENG:"🏴󠁧󠁢󠁥󠁮󠁧󠁿", GER:"🇩🇪", ESP:"🇪🇸",
  POR:"🇵🇹", NED:"🇳🇱", BEL:"🇧🇪", ITA:"🇮🇹", URU:"🇺🇾", COL:"🇨🇴",
  MEX:"🇲🇽", USA:"🇺🇸", CAN:"🇨🇦", JAP:"🇯🇵", KOR:"🇰🇷", AUS:"🇦🇺",
  MAR:"🇲🇦", SEN:"🇸🇳", NGA:"🇳🇬", CMR:"🇨🇲", EGY:"🇪🇬", GHA:"🇬🇭",
  CIV:"🇨🇮", ALG:"🇩🇿", TUN:"🇹🇳", CRC:"🇨🇷", PAN:"🇵🇦", HON:"🇭🇳",
  CHI:"🇨🇱", ECU:"🇪🇨", PER:"🇵🇪", PAR:"🇵🇾", VEN:"🇻🇪", BOL:"🇧🇴",
  POL:"🇵🇱", CZE:"🇨🇿", AUT:"🇦🇹", SUI:"🇨🇭", DEN:"🇩🇰", SWE:"🇸🇪",
  NOR:"🇳🇴", CRO:"🇭🇷", SRB:"🇷🇸", SLO:"🇸🇮", UKR:"🇺🇦", ROU:"🇷🇴",
  HUN:"🇭🇺", SVK:"🇸🇰", WAL:"🏴󠁧󠁢󠁷󠁬󠁳󠁿", SCO:"🏴󠁧󠁢󠁳󠁣󠁴󠁿", IRL:"🇮🇪", GRE:"🇬🇷",
  TUR:"🇹🇷", IRN:"🇮🇷", SAU:"🇸🇦", QAT:"🇶🇦", IRQ:"🇮🇶", JOR:"🇯🇴",
  NZL:"🇳🇿", SYR:"🇸🇾", IDN:"🇮🇩",
};

// ============================================================
//  HELPER: HTTP GET
// ============================================================
function fetchURL(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith("https") ? https : http;
    lib.get(url, { headers: { "User-Agent": "RobloxLivescore/1.0" } }, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error("JSON parse error: " + e.message)); }
      });
    }).on("error", reject);
  });
}

async function getCached(key, url) {
  const now = Date.now();
  if (cache[key].data && now - cache[key].time < CACHE_TTL) {
    return cache[key].data;
  }
  try {
    const data = await fetchURL(url);
    cache[key] = { data, time: now };
    return data;
  } catch (e) {
    console.warn(`[CACHE] Gagal fetch ${key}:`, e.message);
    return cache[key].data || null; // kembalikan cache lama jika ada
  }
}

// ============================================================
//  FORMAT DATA UNTUK ROBLOX
// ============================================================
function formatMatches(rawMatches, rawTeams) {
  if (!rawMatches || !Array.isArray(rawMatches)) return { live: [], fixtures: [], results: [] };

  const teamMap = {};
  if (rawTeams && Array.isArray(rawTeams)) {
    rawTeams.forEach(t => { teamMap[t.id] = t; });
  }

  const now = new Date();
  const live = [], fixtures = [], results = [];

  rawMatches.forEach(m => {
    const homeTeam = teamMap[m.home_team_id] || {};
    const awayTeam = teamMap[m.away_team_id] || {};
    const homeCode = homeTeam.fifa_code || "";
    const awayCode = awayTeam.fifa_code || "";

    const matchDate = m.date ? new Date(m.date) : null;
    const isLive    = m.status === "live" || m.status === "in_progress";
    const isDone    = m.status === "finished" || m.status === "completed";
    const isSched   = !isLive && !isDone;

    const matchObj = {
      id:         m.id || "",
      home:       homeTeam.name_en || m.home_team || "TBD",
      away:       awayTeam.name_en || m.away_team || "TBD",
      home_code:  homeCode,
      away_code:  awayCode,
      home_flag:  FLAGS[homeCode] || "🏳",
      away_flag:  FLAGS[awayCode] || "🏳",
      home_score: m.home_score ?? (isLive || isDone ? 0 : null),
      away_score: m.away_score ?? (isLive || isDone ? 0 : null),
      minute:     m.minute || 0,
      status:     m.status || "scheduled",
      date:       m.date ? m.date.substring(0, 10) : "TBD",
      time:       m.time || m.date ? (m.date || "").substring(11, 16) : "TBD",
      group:      m.group || "",
      stage:      m.stage || "Group Stage",
      venue:      m.venue || m.stadium || "",
      events:     (m.events || []).map(ev => ({
        minute: ev.minute || 0,
        type:   ev.type || "",
        player: ev.player || "",
        team:   ev.team  || "",
      })),
    };

    if (isLive)       live.push(matchObj);
    else if (isDone)  results.push(matchObj);
    else              fixtures.push(matchObj);
  });

  // Urutkan: live by minute, fixtures by date, results by date desc
  live.sort((a, b) => b.minute - a.minute);
  fixtures.sort((a, b) => new Date(a.date) - new Date(b.date));
  results.sort((a, b) => new Date(b.date) - new Date(a.date));

  return { live, fixtures: fixtures.slice(0, 10), results: results.slice(0, 10) };
}

function formatStandings(rawGroups, rawTeams) {
  if (!rawGroups) return [];
  const teamMap = {};
  if (rawTeams && Array.isArray(rawTeams)) {
    rawTeams.forEach(t => { teamMap[t.id] = t; });
  }

  const result = [];
  const groupsArr = Array.isArray(rawGroups) ? rawGroups : Object.values(rawGroups);

  groupsArr.forEach(group => {
    const groupName = group.group || group.name || "?";
    (group.teams || []).forEach((entry, idx) => {
      const team = teamMap[entry.team_id] || {};
      const code = team.fifa_code || "";
      result.push({
        group: groupName,
        pos:   idx + 1,
        team:  team.name_en || entry.team_id || "TBD",
        code,
        flag:  FLAGS[code] || "🏳",
        played: parseInt(entry.played || entry.mp || 0),
        won:   parseInt(entry.won || entry.w || 0),
        drawn: parseInt(entry.drawn || entry.d || 0),
        lost:  parseInt(entry.lost || entry.l || 0),
        gf:    parseInt(entry.gf || 0),
        ga:    parseInt(entry.ga || 0),
        pts:   parseInt(entry.pts || entry.points || 0),
      });
    });
  });

  return result;
}

function getLastGoal(liveMatches) {
  let lastGoal = null;
  for (const m of liveMatches) {
    const goals = (m.events || []).filter(e => e.type === "goal" || e.type === "GOAL");
    for (const g of goals) {
      if (!lastGoal || g.minute > lastGoal.minute) {
        lastGoal = {
          minute: g.minute,
          player: g.player,
          team:   g.team === "home" ? m.home : m.away,
          flag:   g.team === "home" ? m.home_flag : m.away_flag,
          match:  `${m.home} ${m.home_score}-${m.away_score} ${m.away}`,
        };
      }
    }
  }
  return lastGoal;
}

// ============================================================
//  ENDPOINTS
// ============================================================

app.get("/", (req, res) => {
  res.json({
    status:  "ok",
    service: "FIFA WC 2026 Livescore API for Roblox",
    source:  "github.com/rezarahiminia/worldcup2026 (FREE)",
    endpoints: ["/api/all", "/api/live", "/api/standings", "/api/fixtures", "/api/results"]
  });
});

// ── ENDPOINT UTAMA (semua data sekaligus) ──────────────────
app.get("/api/all", async (req, res) => {
  try {
    const [rawMatches, rawTeams, rawGroups] = await Promise.all([
      getCached("matches", RAW_API.matches),
      getCached("teams",   RAW_API.teams),
      getCached("groups",  RAW_API.groups),
    ]);

    const { live, fixtures, results } = formatMatches(rawMatches, rawTeams);
    const standings = formatStandings(rawGroups, rawTeams);
    const lastGoal  = getLastGoal(live);

    res.json({
      ok:           true,
      timestamp:    Date.now(),
      live_matches: live,
      fixtures,
      results,
      standings,
      last_goal:    lastGoal,
      total_live:   live.length,
      total_upcoming: fixtures.length,
    });
  } catch (err) {
    console.error("[/api/all] Error:", err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/live", async (req, res) => {
  try {
    const [rawMatches, rawTeams] = await Promise.all([
      getCached("matches", RAW_API.matches),
      getCached("teams",   RAW_API.teams),
    ]);
    const { live } = formatMatches(rawMatches, rawTeams);
    res.json({ ok: true, timestamp: Date.now(), matches: live });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/standings", async (req, res) => {
  try {
    const [rawGroups, rawTeams] = await Promise.all([
      getCached("groups", RAW_API.groups),
      getCached("teams",  RAW_API.teams),
    ]);
    const standings = formatStandings(rawGroups, rawTeams);
    res.json({ ok: true, timestamp: Date.now(), standings });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/fixtures", async (req, res) => {
  try {
    const [rawMatches, rawTeams] = await Promise.all([
      getCached("matches", RAW_API.matches),
      getCached("teams",   RAW_API.teams),
    ]);
    const { fixtures } = formatMatches(rawMatches, rawTeams);
    res.json({ ok: true, timestamp: Date.now(), fixtures });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/results", async (req, res) => {
  try {
    const [rawMatches, rawTeams] = await Promise.all([
      getCached("matches", RAW_API.matches),
      getCached("teams",   RAW_API.teams),
    ]);
    const { results } = formatMatches(rawMatches, rawTeams);
    res.json({ ok: true, timestamp: Date.now(), results });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`✅ FIFA WC 2026 API Server jalan di port ${PORT}`);
  console.log(`   Sumber: github.com/rezarahiminia/worldcup2026 (GRATIS)`);
});
