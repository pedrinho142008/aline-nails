(() => {
  const $ = id => document.getElementById(id);

  const modal = $("bookingModal");
  const form = $("bookingForm");
  const serviceSelect = $("bookingService");
  const daysBox = $("calendarDays");
  const timesBox = $("bookingTimes");

  if (!modal || !form) return;

  let services = [];
  let monthDate = new Date();
  monthDate.setDate(1);

  let availability = {};
  let selectedDate = "";
  let selectedTime = "";
  let modalHistoryOpen = false;

  const monthNames = [
    "janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"
  ];

  function localDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function today() {
    return localDate(new Date());
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
    })[c]);
  }

  function formatDate(value) {
    if (!value) return "";
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("pt-BR", {
      day: "2-digit", month: "long", year: "numeric"
    });
  }

  async function request(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.error || "Não foi possível concluir a operação.");
    }

    return data;
  }

  async function loadServices() {
    const response = await request("/api/site");
    services = (response.services || []).filter(item => item.active !== false);

    serviceSelect.innerHTML =
      '<option value="">Selecione um serviço</option>' +
      services.map(item =>
        `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)} · R$ ${escapeHTML(item.price || "Consulte")}</option>`
      ).join("");
  }

  async function loadAvailability() {
    const year = monthDate.getFullYear();
    const month = String(monthDate.getMonth() + 1).padStart(2, "0");
    const key = `${year}-${month}`;

    $("calendarMonth").textContent =
      `${monthNames[monthDate.getMonth()]} de ${year}`;

    daysBox.innerHTML = '<span class="calendar-loading">Carregando...</span>';
    availability = {};

    try {
      const data = await request(`/api/availability?month=${key}`);
      availability = data.dates || {};
      renderCalendar();
    } catch (error) {
      daysBox.innerHTML = '<span class="calendar-loading">Não foi possível carregar as datas.</span>';
      $("calendarHint").textContent = error.message;
    }
  }

  function renderCalendar() {
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const count = new Date(year, month + 1, 0).getDate();

    let html = "";

    for (let i = 0; i < offset; i++) {
      html += '<span class="calendar-blank"></span>';
    }

    for (let day = 1; day <= count; day++) {
      const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const available = Array.isArray(availability[date]) &&
        availability[date].length > 0;
      const past = date < today();
      const selected = date === selectedDate;

      html += `
        <button type="button"
          class="calendar-day ${available && !past ? "available" : "unavailable"} ${selected ? "selected" : ""}"
          data-date="${date}"
          ${!available || past ? "disabled" : ""}
          aria-label="${day} de ${monthNames[month]}">
          ${day}
        </button>`;
    }

    daysBox.innerHTML = html;

    daysBox.querySelectorAll("[data-date]").forEach(button => {
      button.addEventListener("click", () => selectDate(button.dataset.date));
    });

    $("calendarPrev").disabled =
      year < Number(today().slice(0, 4)) ||
      (year === Number(today().slice(0, 4)) &&
       month <= Number(today().slice(5, 7)) - 1);

    if (selectedDate && !availability[selectedDate]) {
      selectedDate = "";
      selectedTime = "";
      renderTimes();
    }
  }

  function selectDate(date) {
    selectedDate = date;
    selectedTime = "";
    renderCalendar();
    renderTimes();

    $("calendarHint").textContent = formatDate(date);
  }

  function renderTimes() {
    const times = availability[selectedDate] || [];

    if (!selectedDate) {
      timesBox.innerHTML = '<p class="booking-empty">Primeiro escolha uma data.</p>';
      return;
    }

    if (!times.length) {
      timesBox.innerHTML = '<p class="booking-empty">Não há horários disponíveis nesta data.</p>';
      return;
    }

    timesBox.innerHTML = times.map(time => `
      <button type="button"
        class="booking-time ${selectedTime === time ? "selected" : ""}"
        data-time="${escapeHTML(time)}">${escapeHTML(time)}</button>
    `).join("");

    timesBox.querySelectorAll("[data-time]").forEach(button => {
      button.addEventListener("click", () => {
        selectedTime = button.dataset.time;
        renderTimes();
      });
    });
  }

  function openModal(serviceId = "") {
    if (modal.classList.contains("open")) {
      if (serviceId) serviceSelect.value = serviceId;
      return;
    }

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    if (!modalHistoryOpen) {
      history.pushState({ bookingModal: true }, "");
      modalHistoryOpen = true;
    }

    $("bookingSuccess").hidden = true;
    form.hidden = false;
    $("bookingError").textContent = "";

    if (serviceId) serviceSelect.value = serviceId;

    loadAvailability();
  }

  function hideModal() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function closeModal() {
    if (!modal.classList.contains("open")) return;

    hideModal();

    if (modalHistoryOpen) {
      modalHistoryOpen = false;
      history.back();
    }
  }

  window.addEventListener("popstate", () => {
    if (modal.classList.contains("open")) {
      modalHistoryOpen = false;
      hideModal();
    }
  });

  document.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;

    const serviceButton = event.target.closest("[data-book-service]");
    if (serviceButton) {
      event.preventDefault();
      openModal(serviceButton.dataset.bookService);
      return;
    }

    const mainButton = event.target.closest(
      "#navBook, #heroBook, #promoBook, #contactBook"
    );

    if (mainButton) {
      event.preventDefault();
      openModal();
    }
  });

  $("bookingClose").addEventListener("click", closeModal);

  modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && modal.classList.contains("open")) {
      closeModal();
    }
  });

  $("calendarPrev").addEventListener("click", () => {
    monthDate.setMonth(monthDate.getMonth() - 1);
    selectedDate = "";
    selectedTime = "";
    renderTimes();
    loadAvailability();
  });

  $("calendarNext").addEventListener("click", () => {
    monthDate.setMonth(monthDate.getMonth() + 1);
    selectedDate = "";
    selectedTime = "";
    renderTimes();
    loadAvailability();
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const name = $("bookingName").value.trim();
    const whatsapp = $("bookingWhatsapp").value.trim();
    const serviceId = serviceSelect.value;

    $("bookingError").textContent = "";

    if (!serviceId) {
      $("bookingError").textContent = "Selecione um serviço.";
      return;
    }

    if (!selectedDate || !selectedTime) {
      $("bookingError").textContent = "Escolha uma data e um horário.";
      return;
    }

    const submit = $("bookingSubmit");
    submit.disabled = true;
    submit.textContent = "ENVIANDO SOLICITAÇÃO...";

    try {
      const result = await request("/api/appointments", {
        method: "POST",
        body: JSON.stringify({
          name,
          whatsapp,
          serviceId,
          date: selectedDate,
          time: selectedTime
        })
      });


      form.hidden = true;
      $("bookingSuccess").hidden = false;

      await loadAvailability();
    } catch (error) {
      $("bookingError").textContent = error.message;
      await loadAvailability();
    } finally {
      submit.disabled = false;
      submit.textContent = "SOLICITAR AGENDAMENTO →";
    }
  });


  loadServices().catch(error => {
    serviceSelect.innerHTML = '<option value="">Erro ao carregar serviços</option>';
    $("bookingError").textContent = error.message;
  });

})();
