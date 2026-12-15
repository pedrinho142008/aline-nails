const fs = require("fs");
const path = require("path");

const envFile = path.join(__dirname, ".env");
const env = {};

if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const i = line.indexOf("=");
    if (i > 0) env[line.slice(0, i)] = line.slice(i + 1).trim();
  }
}

const BASE = process.env.SUPABASE_URL || env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SECRET_KEY || env.SUPABASE_SECRET_KEY;

if (!BASE || !KEY?.startsWith("sb_secret_")) {
  throw new Error("Configuração do Supabase inválida.");
}

async function request(table, query = "", options = {}) {
  let response;
  try {
    response = await fetch(`${BASE}/rest/v1/${table}${query}`, {
      ...options,
      signal: AbortSignal.timeout(15000),
      headers: {
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
        ...options.headers
      }
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new Error(`Tempo esgotado ao salvar no Supabase (${table}). Verifique a conexão e tente novamente.`);
    }
    throw error;
  }

  const text = await response.text();

  if (!response.ok) {
    throw new Error(`Supabase ${table}: HTTP ${response.status} - ${text}`);
  }

  return text ? JSON.parse(text) : null;
}

async function getSite() {
  const rows = await request(
    "site_content",
    "?id=eq.main&select=content&limit=1"
  );
  return rows[0]?.content || null;
}

async function saveSite(content) {
  return request("site_content", "?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify([{
      id: "main",
      content,
      updated_at: new Date().toISOString()
    }])
  });
}

async function getSchedule() {
  const rows = await request(
    "business_schedule",
    "?select=date,times,updated_at&order=date.asc"
  );

  const dates = {};
  let updatedAt = null;

  for (const row of rows) {
    const date = String(row.date).slice(0, 10);
    dates[date] = Array.isArray(row.times) ? row.times : [];

    if (row.updated_at && (!updatedAt || row.updated_at > updatedAt)) {
      updatedAt = row.updated_at;
    }
  }

  return { dates, updatedAt };
}

async function saveSchedule(dates) {
  const existing = await request(
    "business_schedule",
    "?select=date"
  );

  const keep = new Set(Object.keys(dates));

  for (const row of existing) {
    const date = String(row.date).slice(0, 10);

    if (!keep.has(date)) {
      await request(
        "business_schedule",
        `?date=eq.${encodeURIComponent(date)}`,
        { method: "DELETE" }
      );
    }
  }

  const rows = Object.entries(dates).map(([date, times]) => ({
    date,
    times,
    updated_at: new Date().toISOString()
  }));

  if (rows.length) {
    await request("business_schedule", "?on_conflict=date", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(rows)
    });
  }
}

function fromDatabase(row) {
  return {
    id: row.id,
    name: row.name,
    whatsapp: row.whatsapp,
    serviceId: row.service_id,
    serviceName: row.service_name,
    date: String(row.appointment_date).slice(0, 10),
    time: row.appointment_time,
    status: row.status,
    servicePrice: (() => {
      const events = row.history || [];
      const snapshot = [...events].reverse().find(event => event.action === "price_snapshot");
      return snapshot?.servicePrice || "";
    })(),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    tokenHash: row.token_hash,
    history: row.history || []
  };
}

function toDatabase(item) {
  return {
    id: item.id,
    name: item.name,
    whatsapp: item.whatsapp,
    service_id: item.serviceId,
    service_name: item.serviceName,
    appointment_date: item.date,
    appointment_time: item.time,
    status: item.status,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
    token_hash: item.tokenHash,
    history: item.history || []
  };
}

async function getAppointments() {
  const rows = await request(
    "appointments",
    "?select=*&order=created_at.desc"
  );
  return rows.map(fromDatabase);
}

async function insertAppointment(item) {
  await request("appointments", "", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify([toDatabase(item)])
  });
}

async function saveAppointments(items) {
  const rows = items.map(toDatabase);
  if (!rows.length) return;

  await request("appointments", "?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(rows)
  });
}

async function updateAppointment(item) {
  await request(
    "appointments",
    `?id=eq.${encodeURIComponent(item.id)}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(toDatabase(item))
    }
  );
}


async function deleteAppointment(id) {
  await request(
    "appointments",
    `?id=eq.${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      headers: { Prefer: "return=minimal" }
    }
  );
}



async function getRaffle() {
  const rows = await request(
    "site_content",
    "?id=eq.raffle&select=content&limit=1"
  );

  return rows[0]?.content || {
    prize: "",
    participants: [],
    winner: null,
    updatedAt: null
  };
}

async function saveRaffle(content) {
  return request("site_content", "?on_conflict=id", {
    method: "POST",
    headers: {
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify([{
      id: "raffle",
      content,
      updated_at: new Date().toISOString()
    }])
  });
}

async function uploadImage(filename, buffer, contentType) {
  const response = await fetch(
    `${BASE}/storage/v1/object/site-images/${encodeURIComponent(filename)}`,
    {
      method: "POST",
      headers: {
        apikey: KEY,
        Authorization: `Bearer ${KEY}`,
        "Content-Type": contentType,
        "x-upsert": "false"
      },
      body: buffer
    }
  );

  const result = await response.text();

  if (!response.ok) {
    throw new Error(`Supabase Storage: HTTP ${response.status} - ${result}`);
  }

  return `${BASE}/storage/v1/object/public/site-images/${encodeURIComponent(filename)}`;
}

module.exports = {
  getSite,
  saveSite,
  getRaffle,
  saveRaffle,
  getSchedule,
  saveSchedule,
  getAppointments,
  insertAppointment,
  saveAppointments,
  updateAppointment,
  deleteAppointment,
  uploadImage
};
