const fs = require("fs");

function loadEnv() {
  const lines = fs.readFileSync(".env", "utf8").split(/\r?\n/);
  const env = {};
  for (const line of lines) {
    const i = line.indexOf("=");
    if (i > 0) env[line.slice(0, i)] = line.slice(i + 1);
  }
  return env;
}

const env = loadEnv();
const BASE = env.SUPABASE_URL;
const KEY = env.SUPABASE_SECRET_KEY;

if (!BASE || !KEY?.startsWith("sb_secret_")) {
  throw new Error("Configuração do Supabase inválida.");
}

async function upsert(table, rows, conflict = "id") {
  if (!rows.length) {
    console.log(`${table}: nenhum registro para migrar.`);
    return;
  }

  const response = await fetch(
    `${BASE}/rest/v1/${table}?on_conflict=${conflict}`,
    {
      method: "POST",
      headers: {
        apikey: KEY,
        Authorization: `Bearer ${KEY}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify(rows)
    }
  );

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`${table}: HTTP ${response.status} - ${detail}`);
  }

  console.log(`${table}: ${rows.length} registro(s) migrado(s).`);
}

async function main() {
  const site = JSON.parse(fs.readFileSync("data/site.json", "utf8"));
  const schedule = JSON.parse(fs.readFileSync("data/schedule.json", "utf8"));
  const appointments = JSON.parse(fs.readFileSync("data/appointments.json", "utf8"));

  await upsert("site_content", [{
    id: "main",
    content: site,
    updated_at: new Date().toISOString()
  }]);

  const scheduleRows = Object.entries(schedule.dates || {}).map(([date, times]) => ({
    date,
    times,
    updated_at: new Date().toISOString()
  }));

  await upsert("business_schedule", scheduleRows, "date");

  const appointmentRows = appointments.map(item => ({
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
  }));

  await upsert("appointments", appointmentRows);

  console.log("\nMigração concluída.");
}

main().catch(error => {
  console.error("\nFalha na migração:", error.message);
  process.exitCode = 1;
});
