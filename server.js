const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const db = require("./supabase");

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, "public");
const DATA = path.join(ROOT, "data", "site.json");
const SCHEDULE = path.join(ROOT, "data", "schedule.json");
const APPOINTMENTS = path.join(ROOT, "data", "appointments.json");
const UPLOADS = path.join(PUBLIC, "uploads");

const PORT = Number(process.env.PORT || 4000);
const HOST = "0.0.0.0";
const PASSWORD = process.env.ADMIN_PASSWORD || "102030";
const TOKEN_SECRET = process.env.ADMIN_TOKEN_SECRET || "local-dev-only-change-this-secret";

if (process.env.VERCEL && !process.env.ADMIN_TOKEN_SECRET) {
  throw new Error("ADMIN_TOKEN_SECRET não configurada.");
}

const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

const initialData = {
  brand: {
    name: "Polish & Glow",
    subtitle: "NAIL STUDIO",
    whatsapp: "5584999999999",
    instagram: "https://instagram.com/",
    facebook: "",
    address: "Natal, Rio Grande do Norte",
    phone: "(84) 99999-9999",
    hours: "Segunda a sábado, 09h às 18h",
    primaryColor: "#d35d83",
    backgroundColor: "#fff5f6"
  },
  hero: {
    eyebrow: "BEAUTY AT YOUR FINGERTIPS",
    title: "Unhas impecáveis.",
    highlight: "Toda vez.",
    description: "Cuidados profissionais para realçar sua beleza. Uma experiência de carinho, sofisticação e autoestima.",
    image: "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=1400&q=85",
    button: "AGENDAR HORÁRIO"
  },
  services: [
    {
      id: "s1",
      name: "Manicure",
      description: "Cuidado especial para unhas bonitas e saudáveis.",
      price: "35,00",
      duration: "45 minutos",
      image: "https://images.unsplash.com/photo-1610992015732-2449b76344bc?auto=format&fit=crop&w=700&q=85",
      active: true
    },
    {
      id: "s2",
      name: "Pedicure",
      description: "Relaxamento e cuidado especial para seus pés.",
      price: "40,00",
      duration: "50 minutos",
      image: "https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=700&q=85",
      active: true
    },
    {
      id: "s3",
      name: "Esmaltação em gel",
      description: "Brilho intenso e durabilidade para suas unhas.",
      price: "65,00",
      duration: "60 minutos",
      image: "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=700&q=85",
      active: true
    },
    {
      id: "s4",
      name: "Nail Art",
      description: "Decorações exclusivas para expressar seu estilo.",
      price: "50,00",
      duration: "60 minutos",
      image: "https://images.unsplash.com/photo-1604902396830-aca29e19b067?auto=format&fit=crop&w=700&q=85",
      active: true
    },
    {
      id: "s5",
      name: "Alongamento",
      description: "Unhas alongadas com acabamento impecável.",
      price: "120,00",
      duration: "120 minutos",
      image: "https://images.unsplash.com/photo-1610992015732-2449b76344bc?auto=format&fit=crop&w=700&q=85",
      active: true
    },
    {
      id: "s7",
      name: "Postiça realista",
      description: "Unhas postiças com aparência natural e acabamento delicado.",
      price: "90,00",
      duration: "90 minutos",
      image: "https://images.unsplash.com/photo-1610992015732-2449b76344bc?auto=format&fit=crop&w=700&q=85",
      active: true
    },
    {
      id: "s6",
      name: "Manutenção",
      description: "Renove o acabamento e mantenha suas unhas lindas.",
      price: "75,00",
      duration: "90 minutos",
      image: "https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=700&q=85",
      active: true
    }
  ],
  about: {
    eyebrow: "ABOUT US",
    title: "Onde beleza encontra",
    highlight: "relaxamento.",
    description: "Acreditamos que cada detalhe importa. Nosso espaço foi pensado para proporcionar uma experiência acolhedora, com atendimento personalizado, higiene e produtos de qualidade.",
    image: "https://images.unsplash.com/photo-1600948836101-f9ffda59d250?auto=format&fit=crop&w=1200&q=85"
  },
  promo: {
    active: true,
    eyebrow: "SPECIAL OFFER",
    title: "Oferta especial para novas clientes",
    highlight: "20% OFF",
    description: "Na sua primeira visita. Venha conhecer nosso trabalho!",
    image: "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=1400&q=85"
  },
  gallery: [
    {
      id: "g1",
      title: "Nude elegante",
      image: "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=800&q=85"
    },
    {
      id: "g2",
      title: "Nail art delicada",
      image: "https://images.unsplash.com/photo-1610992015732-2449b76344bc?auto=format&fit=crop&w=800&q=85"
    },
    {
      id: "g3",
      title: "Esmaltação",
      image: "https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=800&q=85"
    },
    {
      id: "g4",
      title: "Unhas sofisticadas",
      image: "https://images.unsplash.com/photo-1604902396830-aca29e19b067?auto=format&fit=crop&w=800&q=85"
    },
    {
      id: "g5",
      title: "Nail design",
      image: "https://images.unsplash.com/photo-1610992015732-2449b76344bc?auto=format&fit=crop&w=800&q=85"
    },
    {
      id: "g6",
      title: "Clássicas",
      image: "https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=800&q=85"
    }
  ],
  reviews: [
    {
      id: "r1",
      name: "Mariana S.",
      city: "Natal, RN",
      rating: 5,
      text: "Amei o resultado! Atendimento maravilhoso e muito capricho em cada detalhe."
    },
    {
      id: "r2",
      name: "Camila R.",
      city: "Natal, RN",
      rating: 5,
      text: "Ambiente lindo, profissional super atenciosa. Minhas unhas ficaram perfeitas!"
    },
    {
      id: "r3",
      name: "Amanda L.",
      city: "Natal, RN",
      rating: 5,
      text: "Experiência incrível. Com certeza voltarei mais vezes!"
    }
  ],
  contact: {
    title: "Pronta para se cuidar?",
    description: "Agende seu horário e venha viver uma experiência especial.",
    button: "AGENDAR MEU HORÁRIO"
  },
  footer: {
    description: "Beleza, cuidado e sofisticação em cada detalhe.",
    copyright: "© 2026 Polish & Glow. Todos os direitos reservados."
  }
};

function ensureData() {
  if (process.env.VERCEL) return;

  fs.mkdirSync(path.dirname(DATA), { recursive: true });
  fs.mkdirSync(UPLOADS, { recursive: true });
  if (!fs.existsSync(SCHEDULE)) fs.writeFileSync(SCHEDULE, JSON.stringify({ dates: {} }, null, 2));
  if (!fs.existsSync(APPOINTMENTS)) fs.writeFileSync(APPOINTMENTS, JSON.stringify([], null, 2));

  if (!fs.existsSync(DATA)) {
    fs.writeFileSync(DATA, JSON.stringify(initialData, null, 2));
  }
}

async function readData() {
  ensureData();
  const remote = await db.getSite();
  if (remote) return remote;
  if (process.env.VERCEL) return initialData;
  return JSON.parse(fs.readFileSync(DATA, "utf8"));
}

async function saveData(data) {
  await db.saveSite(data);
  if (!process.env.VERCEL) {
    fs.writeFileSync(DATA, JSON.stringify(data, null, 2));
  }
}

function send(res, status, data, headers = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers
  });
  res.end(JSON.stringify(data));
}

function readBody(req, limit = 12 * 1024 * 1024) {
  if (req.body !== undefined) {
    try {
      if (typeof req.body === "string") return Promise.resolve(JSON.parse(req.body || "{}"));
      if (Buffer.isBuffer(req.body)) return Promise.resolve(JSON.parse(req.body.toString() || "{}"));
      return Promise.resolve(req.body || {});
    } catch {
      return Promise.reject(new Error("JSON inválido."));
    }
  }

  return new Promise((resolve, reject) => {
    let body = "";
    let size = 0;

    req.on("data", chunk => {
      size += chunk.length;

      if (size > limit) {
        reject(new Error("Arquivo ou requisição muito grande."));
        req.destroy();
        return;
      }

      body += chunk.toString();
    });

    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(new Error("JSON inválido."));
      }
    });

    req.on("error", reject);
  });
}

function createAdminToken() {
  const payload = Buffer.from(JSON.stringify({
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000
  })).toString("base64url");

  const signature = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");

  return `${payload}.${signature}`;
}

function authorized(req) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [payload, signature] = parts;
  const expected = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest();

  let received;
  try {
    received = Buffer.from(signature, "base64url");
  } catch {
    return false;
  }

  if (received.length !== expected.length) return false;
  if (!crypto.timingSafeEqual(received, expected)) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return Number(data.exp) > Date.now();
  } catch {
    return false;
  }
}

function authRequired(req, res) {
  if (!authorized(req)) {
    send(res, 401, { error: "Acesso não autorizado." });
    return false;
  }
  return true;
}

function cleanFileName(name) {
  return String(name || "imagem")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 35) || "imagem";
}


async function readJSONFile(file, fallback) {
  ensureData();

  if (file === SCHEDULE) {
    const data = await db.getSchedule();
    if (!process.env.VERCEL) {
      fs.writeFileSync(SCHEDULE, JSON.stringify(data, null, 2));
    }
    return data;
  }

  if (file === APPOINTMENTS) {
    const data = await db.getAppointments();
    if (!process.env.VERCEL) {
      fs.writeFileSync(APPOINTMENTS, JSON.stringify(data, null, 2));
    }
    return data;
  }

  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

async function writeJSONFile(file, data) {
  if (file === SCHEDULE) {
    await db.saveSchedule(data.dates || {});
  } else if (file === APPOINTMENTS) {
    await db.saveAppointments(data);
  }

  if (!process.env.VERCEL) {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
  }
}

async function writeOneAppointment(item, appointments) {
  await db.updateAppointment(item);
  if (!process.env.VERCEL) {
    fs.writeFileSync(APPOINTMENTS, JSON.stringify(appointments, null, 2));
  }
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
  const history = item.history || [];

  const archiveEvents = history.filter(event => event.action === "archived");
  safe.archived = archiveEvents.length
    ? archiveEvents[archiveEvents.length - 1].archived === true
    : false;

  const debts = history.filter(event =>
    event.status === "completed" && event.paymentType === "fiado"
  );
  const debt = debts[debts.length - 1];

  if (debt) {
    const paid = history.some(event =>
      event.action === "debt_paid" && event.debtCompletionAt === debt.at
    );
    safe.debtPending = !paid;
    safe.debtAmount = Number(debt.debtAmount || 0);
  } else {
    safe.debtPending = false;
    safe.debtAmount = 0;
  }

  return safe;
}

async function api(req, res, url) {
  if (url.pathname === "/api/site" && req.method === "GET") {
    return send(res, 200, await readData());
  }

  if (url.pathname === "/api/login" && req.method === "POST") {
    const body = await readBody(req, 50000);

    if (body.password !== PASSWORD) {
      return send(res, 401, { error: "Senha incorreta." });
    }

    const token = createAdminToken();
    return send(res, 200, { token });
  }

  if (url.pathname === "/api/logout" && req.method === "POST") {
    return send(res, 200, { success: true });
  }

  if (url.pathname === "/api/content" && req.method === "PUT") {
    if (!authRequired(req, res)) return;

    const body = await readBody(req);

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return send(res, 400, { error: "Conteúdo inválido." });
    }

    if (
      !body.brand ||
      !Array.isArray(body.services) ||
      !Array.isArray(body.gallery) ||
      !Array.isArray(body.reviews)
    ) {
      return send(res, 400, { error: "Estrutura do conteúdo incompleta." });
    }

    await saveData(body);
    return send(res, 200, { success: true });
  }

  if (url.pathname === "/api/upload" && req.method === "POST") {
    if (!authRequired(req, res)) return;

    const body = await readBody(req, 9 * 1024 * 1024);

    const match = /^data:image\/(jpeg|jpg|png|webp);base64,([a-zA-Z0-9+/=]+)$/.exec(
      body.data || ""
    );

    if (!match) {
      return send(res, 400, { error: "Formato de imagem inválido." });
    }

    const ext = match[1] === "jpeg" ? "jpg" : match[1];
    const buffer = Buffer.from(match[2], "base64");

    if (!buffer.length || buffer.length > 6 * 1024 * 1024) {
      return send(res, 400, { error: "A imagem deve ter até 6 MB." });
    }

    const name = cleanFileName(body.name);
    const filename = `${name}-${crypto.randomBytes(5).toString("hex")}.${ext}`;

    const contentType = ext === "jpg"
      ? "image/jpeg"
      : `image/${ext}`;

    const imageUrl = await db.uploadImage(filename, buffer, contentType);

    return send(res, 200, {
      success: true,
      url: imageUrl
    });
  }


  if (url.pathname === "/api/availability" && req.method === "GET") {
    const month = url.searchParams.get("month") || "";
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return send(res, 400, { error: "Mês inválido." });
    }

    const schedule = await readJSONFile(SCHEDULE, { dates: {} });
    const appointments = await readJSONFile(APPOINTMENTS, []);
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

    const site = await readData();
    const service = (site.services || []).find(item => item.id === serviceId && item.active !== false);
    if (!service) return send(res, 400, { error: "Serviço indisponível. Atualize a página." });

    const schedule = await readJSONFile(SCHEDULE, { dates: {} });
    if (!(schedule.dates?.[date] || []).includes(time)) {
      return send(res, 409, { error: "Esse horário não está mais disponível." });
    }

    const appointments = await readJSONFile(APPOINTMENTS, []);
    if (busySlot(appointments, date, time)) {
      return send(res, 409, { error: "Esse horário acabou de ser reservado. Escolha outro." });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const now = new Date().toISOString();
    const appointment = {
      id: crypto.randomUUID(),
      name, whatsapp, serviceId,
      serviceName: service.name,
      servicePrice: String(service.price || ""),
      date, time,
      status: "pending",
      createdAt: now,
      updatedAt: now,
      tokenHash: crypto.createHash("sha256").update(token).digest("hex"),
      history: [
        { status: "pending", at: now, by: "client" },
        { action: "price_snapshot", servicePrice: String(service.price || ""), at: now }
      ]
    };

    appointments.push(appointment);
    await writeJSONFile(APPOINTMENTS, appointments);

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
    const item = (await readJSONFile(APPOINTMENTS, [])).find(entry => entry.tokenHash === hash);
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
    const appointments = await readJSONFile(APPOINTMENTS, []);
    const item = appointments.find(entry => entry.tokenHash === hash);
    if (!item) return send(res, 404, { error: "Agendamento não encontrado." });
    if (["cancelled", "declined"].includes(item.status)) {
      return send(res, 409, { error: "Este agendamento já foi encerrado." });
    }

    item.status = "cancelled";
    item.updatedAt = new Date().toISOString();
    item.history = item.history || [];
    item.history.push({ status: "cancelled", at: item.updatedAt, by: "client" });
    await writeJSONFile(APPOINTMENTS, appointments);
    return send(res, 200, { success: true, message: "Agendamento cancelado." });
  }


  if (url.pathname === "/api/admin/raffle" && req.method === "GET") {
    if (!authRequired(req, res)) return;
    return send(res, 200, await db.getRaffle());
  }

  if (url.pathname === "/api/admin/raffle" && req.method === "PUT") {
    if (!authRequired(req, res)) return;

    const body = await readBody(req, 30000);
    const current = await db.getRaffle();

    if (body.reset === true) {
      const resetRaffle = {
        prize: String(current.prize || "").trim(),
        participants: [],
        winner: null,
        updatedAt: new Date().toISOString()
      };

      await db.saveRaffle(resetRaffle);
      return send(res, 200, { success: true, raffle: resetRaffle });
    }

    if (current.winner) {
      return send(res, 409, {
        error: "O sorteio já foi realizado. Inicie um novo sorteio para alterar os dados."
      });
    }

    const prize = String(body.prize || "").trim().slice(0, 120);

    if (prize.length < 2) {
      return send(res, 400, { error: "Informe o prêmio do sorteio." });
    }

    if (!Array.isArray(body.participants)) {
      return send(res, 400, { error: "Lista de participantes inválida." });
    }

    const seen = new Set();
    const participants = [];

    for (const entry of body.participants) {
      const number = Number(entry.number);
      const name = String(entry.name || "").trim().slice(0, 100);
      const whatsapp = String(entry.whatsapp || "").replace(/\D/g, "").slice(0, 20);

      if (!Number.isInteger(number) || number < 1 || number > 100 || seen.has(number)) {
        return send(res, 400, { error: "Existe um número inválido ou repetido." });
      }

      if (name.length < 2 || whatsapp.length < 10) {
        return send(res, 400, {
          error: `Preencha nome e WhatsApp válidos para o número ${number}.`
        });
      }

      seen.add(number);
      participants.push({ number, name, whatsapp });
    }

    const raffle = {
      prize,
      participants: participants.sort((a, b) => a.number - b.number),
      winner: null,
      updatedAt: new Date().toISOString()
    };

    await db.saveRaffle(raffle);
    return send(res, 200, { success: true, raffle });
  }

  if (url.pathname === "/api/admin/raffle/draw" && req.method === "POST") {
    if (!authRequired(req, res)) return;

    const raffle = await db.getRaffle();

    if (raffle.winner) {
      return send(res, 409, { error: "Este sorteio já possui um vencedor." });
    }

    if (!raffle.prize) {
      return send(res, 400, { error: "Cadastre o prêmio antes de sortear." });
    }

    if (!Array.isArray(raffle.participants) || !raffle.participants.length) {
      return send(res, 400, { error: "Cadastre pelo menos uma participante." });
    }

    const winner = raffle.participants[crypto.randomInt(raffle.participants.length)];

    raffle.winner = {
      ...winner,
      drawnAt: new Date().toISOString()
    };

    raffle.updatedAt = raffle.winner.drawnAt;

    await db.saveRaffle(raffle);
    return send(res, 200, { success: true, raffle });
  }

  if (url.pathname === "/api/admin/availability" && req.method === "GET") {
    if (!authRequired(req, res)) return;
    return send(res, 200, await readJSONFile(SCHEDULE, { dates: {} }));
  }

  if (url.pathname === "/api/admin/availability" && req.method === "PUT") {
    if (!authRequired(req, res)) return;
    const body = await readBody(req, 100000);
    if (!body.dates || typeof body.dates !== "object" || Array.isArray(body.dates)) {
      return send(res, 400, { error: "Lista de datas inválida." });
    }

    const appointments = await readJSONFile(APPOINTMENTS, []);
    const previousSchedule = await readJSONFile(SCHEDULE, { dates: {} });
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

    await writeJSONFile(SCHEDULE, { dates: cleanDates, updatedAt: new Date().toISOString() });
    return send(res, 200, { success: true });
  }


  if (url.pathname === "/api/admin/appointments/manual" && req.method === "POST") {
    if (!authRequired(req, res)) return;

    const body = await readBody(req, 10000);
    const name = String(body.name || "").trim().slice(0, 100);
    const whatsapp = String(body.whatsapp || "").replace(/\D/g, "").slice(0, 20);
    const serviceId = String(body.serviceId || "");
    const date = String(body.date || "");
    const time = String(body.time || "");

    if (name.length < 2) return send(res, 400, { error: "Informe o nome da cliente." });
    if (whatsapp.length < 10) return send(res, 400, { error: "Informe um WhatsApp válido com DDD." });
    if (!validDate(date) || date < todayFortaleza()) {
      return send(res, 400, { error: "Escolha uma data válida." });
    }
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      return send(res, 400, { error: "Horário inválido." });
    }

    const site = await readData();
    const service = (site.services || []).find(item =>
      item.id === serviceId && item.active !== false
    );
    if (!service) return send(res, 400, { error: "Serviço indisponível." });

    const schedule = await readJSONFile(SCHEDULE, { dates: {} });
    if (!(schedule.dates?.[date] || []).includes(time)) {
      return send(res, 409, { error: "Esse horário não está cadastrado na agenda." });
    }

    const appointments = await readJSONFile(APPOINTMENTS, []);
    if (busySlot(appointments, date, time)) {
      return send(res, 409, { error: "Esse horário já possui um agendamento ativo." });
    }

    const now = new Date().toISOString();
    const token = crypto.randomBytes(32).toString("hex");

    const appointment = {
      id: crypto.randomUUID(),
      name,
      whatsapp,
      serviceId,
      serviceName: service.name,
      servicePrice: String(service.price || ""),
      date,
      time,
      status: "confirmed",
      createdAt: now,
      updatedAt: now,
      tokenHash: crypto.createHash("sha256").update(token).digest("hex"),
      history: [
        { status: "confirmed", at: now, by: "admin_manual" },
        { action: "price_snapshot", servicePrice: String(service.price || ""), at: now }
      ]
    };

    await db.insertAppointment(appointment);

    return send(res, 201, {
      success: true,
      message: "Agendamento manual cadastrado e confirmado."
    });
  }

  if (url.pathname === "/api/admin/appointments" && req.method === "GET") {
    if (!authRequired(req, res)) return;
    const appointments = (await readJSONFile(APPOINTMENTS, []))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .map(publicAppointment);
    return send(res, 200, { appointments });
  }

  const adminAppointmentMatch = url.pathname.match(/^\/api\/admin\/appointments\/([a-f0-9-]+)$/i);
  if (adminAppointmentMatch && req.method === "DELETE") {
    if (!authRequired(req, res)) return;

    const appointments = await readJSONFile(APPOINTMENTS, []);
    const index = appointments.findIndex(
      entry => String(entry.id) === String(adminAppointmentMatch[1])
    );

    if (index < 0) {
      return send(res, 404, { error: "Agendamento não encontrado." });
    }

    await db.deleteAppointment(adminAppointmentMatch[1]);
    appointments.splice(index, 1);

    if (!process.env.VERCEL) {
      fs.writeFileSync(APPOINTMENTS, JSON.stringify(appointments, null, 2));
    }

    return send(res, 200, {
      success: true,
      message: "Agendamento excluído."
    });
  }

  if (adminAppointmentMatch && req.method === "PATCH") {
    if (!authRequired(req, res)) return;
    const body = await readBody(req, 10000);

    const appointments = await readJSONFile(APPOINTMENTS, []);
    const item = appointments.find(entry => entry.id === adminAppointmentMatch[1]);
    if (!item) return send(res, 404, { error: "Agendamento não encontrado." });

    item.history = item.history || [];
    const now = new Date().toISOString();

    if (body.action === "pay_debt") {
      const debts = item.history.filter(event =>
        event.status === "completed" && event.paymentType === "fiado"
      );
      const debt = debts[debts.length - 1];

      if (!debt) {
        return send(res, 404, { error: "Fiado não encontrado." });
      }

      const alreadyPaid = item.history.some(event =>
        event.action === "debt_paid" && event.debtCompletionAt === debt.at
      );

      if (alreadyPaid) {
        return send(res, 409, { error: "Este fiado já foi pago." });
      }

      const amount = Number(debt.debtAmount);
      if (!Number.isFinite(amount) || amount < 0 || amount > 1000000) {
        return send(res, 400, { error: "Valor do fiado inválido." });
      }

      item.history.push({
        action: "debt_paid",
        debtCompletionAt: debt.at,
        amount: Math.round(amount * 100) / 100,
        at: now,
        paidDate: todayFortaleza(),
        by: "admin"
      });

      item.updatedAt = now;
      await writeOneAppointment(item, appointments);
      return send(res, 200, { success: true, appointment: publicAppointment(item) });
    }

    if (body.action === "archive") {
      if (item.status !== "completed") {
        return send(res, 409, { error: "Somente atendimentos concluídos podem ser arquivados." });
      }
      const archived = body.archived === true;
      item.history.push({ action: "archived", archived, at: now, by: "admin" });
      item.updatedAt = now;
      await writeOneAppointment(item, appointments);
      return send(res, 200, { success: true, appointment: publicAppointment(item) });
    }

    if (body.status === "completed") {
      if (item.status !== "confirmed") {
        return send(res, 409, { error: "Somente agendamentos confirmados podem ser finalizados." });
      }
      const paymentType = body.paymentType === "fiado" ? "fiado" : "paid";

      item.status = "completed";
      item.updatedAt = now;

      const completion = {
        status: "completed",
        at: now,
        by: "admin",
        completedDate: todayFortaleza(),
        paymentType
      };

      if (paymentType === "fiado") {
        const amount = Number(body.debtAmount);
        if (!Number.isFinite(amount) || amount < 0 || amount > 1000000) {
          return send(res, 400, { error: "Informe um valor válido para o fiado." });
        }
        completion.debtAmount = Math.round(amount * 100) / 100;
      } else {
        const amount = Number(body.receivedAmount);
        if (!Number.isFinite(amount) || amount < 0 || amount > 1000000) {
          return send(res, 400, { error: "Informe um valor recebido válido." });
        }
        completion.receivedAmount = Math.round(amount * 100) / 100;
      }

      item.history.push(completion);
      await writeOneAppointment(item, appointments);
      return send(res, 200, { success: true, appointment: publicAppointment(item) });
    }

    if (!["confirmed", "declined", "cancelled"].includes(body.status)) {
      return send(res, 400, { error: "Status inválido." });
    }
    if (["declined", "cancelled", "completed"].includes(item.status)) {
      return send(res, 409, { error: "Este agendamento já foi encerrado." });
    }

    item.status = body.status;
    item.updatedAt = now;
    item.history.push({ status: body.status, at: now, by: "admin" });
    await writeOneAppointment(item, appointments);
    return send(res, 200, { success: true, appointment: publicAppointment(item) });
  }

  if (url.pathname === "/api/health") {
    return send(res, 200, { status: "online" });
  }

  return send(res, 404, { error: "Rota não encontrada." });
}

function serveStatic(req, res, url) {
  let pathname = decodeURIComponent(url.pathname);

  if (pathname === "/") pathname = "/index.html";

  const filename = path.resolve(PUBLIC, "." + pathname);

  if (!filename.startsWith(PUBLIC + path.sep)) {
    res.writeHead(403);
    return res.end("Acesso negado.");
  }

  fs.readFile(filename, (error, buffer) => {
    if (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Página não encontrada.");
    }

    const ext = path.extname(filename).toLowerCase();

    res.writeHead(200, {
      "Content-Type": mime[ext] || "application/octet-stream",
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600"
    });

    res.end(buffer);
  });
}

async function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  try {
    if (url.pathname.startsWith("/api/")) {
      return await api(req, res, url);
    }

    if (process.env.VERCEL) {
      return send(res, 404, { error: "Página não encontrada." });
    }

    return serveStatic(req, res, url);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) {
      send(res, 500, { error: error.message || "Erro interno." });
    }
  }
}

if (require.main === module) {
  ensureData();

  const server = http.createServer(handler);
  server.listen(PORT, HOST, () => {
    console.log("");
    console.log("==================================");
    console.log("       POLISH & GLOW ONLINE");
    console.log("==================================");
    console.log(`Site:   http://127.0.0.1:${PORT}`);
    console.log(`Admin:  http://127.0.0.1:${PORT}/admin.html`);
    console.log("==================================");
    console.log("");
  });
}

module.exports = handler;
