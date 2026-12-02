import { INSTRUCTOR, OFFERINGS } from "./data.js";
import { getCurrentUser, loginUser, logoutUser } from "./auth.js";
import { getSchedule, getUserBookings, bookSlot, cancelBooking } from "./booking.js";

let activeFilter = "all";

function renderStaticContent() {
  document.getElementById("instructor-bio").textContent = INSTRUCTOR.bio;

  const credList = document.getElementById("credentials-list");
  credList.innerHTML = INSTRUCTOR.credentials.map((c) => `<li>${c}</li>`).join("");

  const offeringsGrid = document.getElementById("offerings-grid");
  offeringsGrid.innerHTML = OFFERINGS.map(
    (item) => `
      <div class="card">
        <span class="badge">${item.duration} &bull; ${item.price}</span>
        <h3>${item.title}</h3>
        <p class="slot-meta" style="margin-top:0.5rem;">${item.description}</p>
      </div>
    `
  ).join("");
}

function renderAuthControls() {
  const container = document.getElementById("auth-controls");
  const user = getCurrentUser();

  if (user) {
    container.innerHTML = `
      <span style="font-size:0.9rem; margin-right:0.75rem;">Hi, <strong>${user.name}</strong></span>
      <button class="btn btn-outline" id="logout-btn">Log Out</button>
    `;
    document.getElementById("logout-btn").addEventListener("click", () => {
      logoutUser();
      refreshUI();
    });
  } else {
    container.innerHTML = `<button class="btn btn-primary" id="open-auth-btn">Client Log In</button>`;
    document.getElementById("open-auth-btn").addEventListener("click", openAuthModal);
  }
}

function renderSchedule() {
  const listEl = document.getElementById("schedule-list");
  const user = getCurrentUser();
  const userBookedIds = user ? getUserBookings(user.email) : [];
  const slots = getSchedule().filter((s) => activeFilter === "all" || s.type === activeFilter);

  listEl.innerHTML = slots
    .map((slot) => {
      const spotsLeft = slot.capacity - slot.bookedCount;
      const isBookedByUser = userBookedIds.includes(slot.id);
      const isFull = spotsLeft <= 0;

      let buttonHtml = "";
      if (isBookedByUser) {
        buttonHtml = `<button class="btn btn-outline" disabled>Booked &check;</button>`;
      } else if (isFull) {
        buttonHtml = `<button class="btn btn-outline" disabled>Full</button>`;
      } else {
        buttonHtml = `<button class="btn btn-primary book-btn" data-id="${slot.id}">
          ${user ? "Reserve Spot" : "Log In to Book"}
        </button>`;
      }

      return `
        <div class="slot-card">
          <div>
            <span class="badge">${slot.type === "individual" ? "1-to-1 Private" : "Group Class"}</span>
            <h3>${slot.title}</h3>
            <p class="slot-meta">${slot.date} &bull; ${slot.location}</p>
            <p class="slot-meta"><strong>${slot.price}</strong> &bull; ${
              isFull ? "0 spots left" : `${spotsLeft} of ${slot.capacity} spots available`
            }</p>
          </div>
          <div>${buttonHtml}</div>
        </div>
      `;
    })
    .join("");

  document.querySelectorAll(".book-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const currentUser = getCurrentUser();
      if (!currentUser) {
        openAuthModal();
        return;
      }
      const res = bookSlot(currentUser.email, btn.dataset.id);
      if (!res.ok) alert(res.message);
      refreshUI();
    });
  });
}

function renderMyBookings() {
  const panel = document.getElementById("my-bookings-panel");
  const list = document.getElementById("my-bookings-list");
  const user = getCurrentUser();

  if (!user) {
    panel.hidden = true;
    return;
  }

  panel.hidden = false;
  const bookedIds = getUserBookings(user.email);
  const schedule = getSchedule();
  const bookedSlots = schedule.filter((s) => bookedIds.includes(s.id));

  if (bookedSlots.length === 0) {
    list.innerHTML = `<p class="slot-meta" style="margin-top:0.5rem;">You have no upcoming sessions booked yet.</p>`;
    return;
  }

  list.innerHTML = bookedSlots
    .map(
      (s) => `
      <div class="slot-card" style="margin-top:0.75rem;">
        <div>
          <strong>${s.title}</strong>
          <p class="slot-meta">${s.date} &bull; ${s.location}</p>
        </div>
        <button class="btn btn-outline cancel-btn" data-id="${s.id}">Cancel Booking</button>
      </div>
    `
    )
    .join("");

  document.querySelectorAll(".cancel-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      cancelBooking(user.email, btn.dataset.id);
      refreshUI();
    });
  });
}

function openAuthModal() {
  document.getElementById("auth-modal").hidden = false;
}

function closeAuthModal() {
  document.getElementById("auth-modal").hidden = true;
}

function setupEvents() {
  document.getElementById("close-auth-modal").addEventListener("click", closeAuthModal);

  document.getElementById("auth-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("auth-name").value;
    const email = document.getElementById("auth-email").value;
    loginUser(name, email);
    closeAuthModal();
    refreshUI();
  });

  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeFilter = btn.dataset.filter;
      renderSchedule();
    });
  });
}

function refreshUI() {
  renderAuthControls();
  renderSchedule();
  renderMyBookings();
}

renderStaticContent();
setupEvents();
refreshUI();