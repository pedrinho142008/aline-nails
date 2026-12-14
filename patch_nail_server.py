from pathlib import Path

p = Path("server.js")
s = p.read_text()

if "const SCHEDULE =" in s or "/api/appointments" in s:
    raise SystemExit("Agendamentos já parecem instalados. Nenhuma alteração feita.")

s = s.replace(
    'const DATA = path.join(ROOT, "data", "site.json");',
    'const DATA = path.join(ROOT, "data", "site.json");\n'
    'const SCHEDULE = path.join(ROOT, "data", "schedule.json");\n'
    'const APPOINTMENTS = path.join(ROOT, "data", "appointments.json");'
)

s = s.replace(
    '  fs.mkdirSync(UPLOADS, { recursive: true });',
    '  fs.mkdirSync(UPLOADS, { recursive: true });\n'
    '  if (!fs.existsSync(SCHEDULE)) fs.writeFileSync(SCHEDULE, JSON.stringify({ dates: {} }, null, 2));\n'
    '  if (!fs.existsSync(APPOINTMENTS)) fs.writeFileSync(APPOINTMENTS, JSON.stringify([], null, 2));'
)

helpers = r'''
function readJSONFile(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJSONFile(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function todayFortaleza() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const get = type => parts.find(part => part.type === type)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const date = new Date(`${value}T12:00:00-03:00`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}

function busySlot(appointments, date, time) {
  return appointments.some(item =>
    item.date === date &&
    item.time === time &&
    ["pending", "confirmed"].includes(item.status)
  );
}

function publicAppointment(item) {
  const { tokenHash, ...safe } = item;
  return safe;
}
'''

marker = "async function api(req, res, url) {"
if marker not in s:
    raise SystemExit("Não encontrei o início da função api().")

s = s.replace(marker, helpers + "\n" + marker, 1)

routes = r'''
  if (url.pathname === "/api/availability" && req.method === "GET") {
    const month = url.searchParams.get("month") || "";
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return send(res, 400, { error: "Mês inválido." });
    }

    const schedule = readJSONFile(SCHEDULE, { dates: {} });
    const appointments = readJSONFile(APPOINTMENTS, []);
    const dates = {};

    for (const [date, times] of Object.entries(schedule.dates || {})) {
      if (!date.startsWith(month) || !Array.isArray(times)) continue;
      const available = times.filter(time => !busySlot(appointments, date, time));
      if (available.length) dates[date] = available;
    }

    return send(res, 200, { dates });
  }

  if (url.pathname === "/api/appointments" && req.method === "POST") {
    const body = await readBody(req, 30000);
    const name = String(body.name || "").trim().slice(0, 100);
    const whatsapp = String(body.whatsapp || "").replace(/\D/g, "").slice(0, 20);
    const serviceId = String(body.serviceId || "");
    const date = String(body.date || "");
    const time = String(body.time || "");

    if (name.length < 2) return send(res, 400, { error: "Informe seu nome." });
    if (whatsapp.length < 10) return send(res, 400, { error: "Informe um WhatsApp válido com DDD." });
    if (!validDate(date) || date < todayFortaleza()) return send(res, 400, { error: "Escolha uma data válida." });
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return send(res, 400, { error: "Horário inválido." });

    const site = readData();
    const service = (site.services || []).find(item => item.id === serviceId && item.active !== false);
    if (!service) return send(res, 400, { error: "Serviço indisponível. Atualize a página." });

    const schedule = readJSONFile(SCHEDULE, { dates: {} });
    if (!(schedule.dates?.[date] || []).includes(time)) {
      return send(res, 409, { error: "Esse horário não está mais disponível." });
    }

    const appointments = readJSONFile(APPOINTMENTS, []);
    if (busySlot(appointments, date, time)) {
      return send(res, 409, { error: "Esse horário acabou de ser reservado. Escolha outro." });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const now = new Date().toISOString();
    const appointment = {
      id: crypto.randomUUID(),
      name, whatsapp, serviceId,
      serviceName: service.name,
      date, time,
      status: "pending",
      createdAt: now,
      updatedAt: now,
      tokenHash: crypto.createHash("sha256").update(token).digest("hex"),
      history: [{ status: "pending", at: now, by: "client" }]
    };

    appointments.push(appointment);
    writeJSONFile(APPOINTMENTS, appointments);

    return send(res, 201, {
      success: true,
      reference: appointment.id.slice(0, 8).toUpperCase(),
      token,
      message: "Solicitação enviada! Aguarde a confirmação da Aline."
    });
  }

  if (url.pathname === "/api/appointment-status" && req.method === "GET") {
    const token = String(url.searchParams.get("token") || "");
    if (!/^[a-f0-9]{64}$/.test(token)) return send(res, 400, { error: "Código inválido." });

    const hash = crypto.createHash("sha256").update(token).digest("hex");
    const item = readJSONFile(APPOINTMENTS, []).find(entry => entry.tokenHash === hash);
    if (!item) return send(res, 404, { error: "Agendamento não encontrado." });

    return send(res, 200, {
      reference: item.id.slice(0, 8).toUpperCase(),
      serviceName: item.serviceName,
      date: item.date,
      time: item.time,
      status: item.status
    });
  }

  if (url.pathname === "/api/appointment-cancel" && req.method === "POST") {
    const body = await readBody(req, 10000);
    const token = String(body.token || "");
    if (!/^[a-f0-9]{64}$/.test(token)) return send(res, 400, { error: "Código inválido." });

    const hash = crypto.createHash("sha256").update(token).digest("hex");
    const appointments = readJSONFile(APPOINTMENTS, []);
    const item = appointments.find(entry => entry.tokenHash === hash);
    if (!item) return send(res, 404, { error: "Agendamento não encontrado." });
    if (["cancelled", "declined"].includes(item.status)) {
      return send(res, 409, { error: "Este agendamento já foi encerrado." });
    }

    item.status = "cancelled";
    item.updatedAt = new Date().toISOString();
    item.history = item.history || [];
    item.history.push({ status: "cancelled", at: item.updatedAt, by: "client" });
    writeJSONFile(APPOINTMENTS, appointments);
    return send(res, 200, { success: true, message: "Agendamento cancelado." });
  }

  if (url.pathname === "/api/admin/availability" && req.method === "GET") {
    if (!authRequired(req, res)) return;
    return send(res, 200, readJSONFile(SCHEDULE, { dates: {} }));
  }

  if (url.pathname === "/api/admin/availability" && req.method === "PUT") {
    if (!authRequired(req, res)) return;
    const body = await readBody(req, 100000);
    if (!body.dates || typeof body.dates !== "object" || Array.isArray(body.dates)) {
      return send(res, 400, { error: "Lista de datas inválida." });
    }

    const appointments = readJSONFile(APPOINTMENTS, []);
    const previousSchedule = readJSONFile(SCHEDULE, { dates: {} });
    const cleanDates = {};

    for (const [date, times] of Object.entries(body.dates)) {
      if (!validDate(date) || date < todayFortaleza() || !Array.isArray(times)) {
        return send(res, 400, { error: `Data inválida: ${date}` });
      }

      const cleanTimes = [...new Set(times.map(String))];
      if (cleanTimes.some(time => !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))) {
        return send(res, 400, { error: `Horário inválido na data ${date}.` });
      }

      const previous = previousSchedule.dates?.[date] || [];
      const removed = previous.filter(time => !cleanTimes.includes(time));
      if (removed.some(time => busySlot(appointments, date, time))) {
        return send(res, 409, { error: `Não é possível remover horário com agendamento ativo em ${date}.` });
      }

      if (cleanTimes.length) cleanDates[date] = cleanTimes.sort();
    }

    for (const item of appointments) {
      if (["pending", "confirmed"].includes(item.status) && !cleanDates[item.date]?.includes(item.time)) {
        return send(res, 409, { error: `O horário ${item.time} de ${item.date} possui agendamento ativo e precisa continuar cadastrado.` });
      }
    }

    writeJSONFile(SCHEDULE, { dates: cleanDates, updatedAt: new Date().toISOString() });
    return send(res, 200, { success: true });
  }

  if (url.pathname === "/api/admin/appointments" && req.method === "GET") {
    if (!authRequired(req, res)) return;
    const appointments = readJSONFile(APPOINTMENTS, [])
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .map(publicAppointment);
    return send(res, 200, { appointments });
  }

  const adminAppointmentMatch = url.pathname.match(/^\/api\/admin\/appointments\/([a-f0-9-]+)$/i);
  if (adminAppointmentMatch && req.method === "PATCH") {
    if (!authRequired(req, res)) return;
    const body = await readBody(req, 10000);
    if (!["confirmed", "declined", "cancelled"].includes(body.status)) {
      return send(res, 400, { error: "Status inválido." });
    }

    const appointments = readJSONFile(APPOINTMENTS, []);
    const item = appointments.find(entry => entry.id === adminAppointmentMatch[1]);
    if (!item) return send(res, 404, { error: "Agendamento não encontrado." });
    if (["declined", "cancelled"].includes(item.status)) {
      return send(res, 409, { error: "Este agendamento já foi encerrado." });
    }

    item.status = body.status;
    item.updatedAt = new Date().toISOString();
    item.history = item.history || [];
    item.history.push({ status: body.status, at: item.updatedAt, by: "admin" });
    writeJSONFile(APPOINTMENTS, appointments);
    return send(res, 200, { success: true, appointment: publicAppointment(item) });
  }

'''

marker = '  if (url.pathname === "/api/health") {'
if marker not in s:
    raise SystemExit("Não encontrei a rota /api/health.")

s = s.replace(marker, routes + marker, 1)
p.write_text(s)
print("Servidor atualizado com sucesso.")
