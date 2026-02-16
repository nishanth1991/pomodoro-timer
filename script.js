// ================= CONSTANTS =================
const DEFAULT_WORK = 25 * 60;
const DEFAULT_BREAK = 5 * 60;

// ================= PROGRESS RING =================
const progressRing = document.getElementById("progressRing");
const radius = 253.5;
const circumference = 2 * Math.PI * radius;

progressRing.style.strokeDasharray = circumference;
progressRing.style.strokeDashoffset = circumference;

// ================= ELEMENTS =================
const container = document.querySelector(".container");
const modeDisplay = document.getElementById("mode");
const timerDisplay = document.getElementById("timer");
const startPauseBtn = document.getElementById("startPause");

const settingsBtn = document.getElementById("settingsBtn");
const settingsPanel = document.getElementById("settingsPanel");

const workInput = document.getElementById("workDuration");
const breakInput = document.getElementById("breakDuration");
const saveBtn = document.getElementById("saveSettings");

const themeToggle = document.getElementById("themeToggle");

// ================= AUDIO =================
const sounds = {
  start: new Audio("audio/start.wav"),
  reset: new Audio("audio/reset.mp3"),
  pause: new Audio("audio/beep.mp3"),
  end: new Audio("audio/timerend.mp3")
};

const playSound = (audio) => {
  if (!audio) return;

  audio.pause();
  audio.currentTime = 0;

  const playPromise = audio.play();

  if (playPromise !== undefined) {
    playPromise.catch(err => {
      console.warn("Audio blocked:", err);
    });
  }
};

// ================= STATE =================
let workTime = DEFAULT_WORK;
let breakTime = DEFAULT_BREAK;

let timeLeft = workTime;
let isWork = true;
let isRunning = false;
let timer = null;
let endTime = null;

function unlockAudio() {
  Object.values(sounds).forEach(audio => {
    audio.volume = 0;
    audio.play().then(() => {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = 1;
    }).catch(() => {});
  });

  document.removeEventListener("click", unlockAudio);
}

document.addEventListener("click", unlockAudio);


// ================= SETTINGS =================
function loadSettings() {
  const savedWork = parseInt(localStorage.getItem("workTime"));
  const savedBreak = parseInt(localStorage.getItem("breakTime"));

  workTime = !isNaN(savedWork) ? savedWork : DEFAULT_WORK;
  breakTime = !isNaN(savedBreak) ? savedBreak : DEFAULT_BREAK;

  workInput.value = workTime / 60;
  breakInput.value = breakTime / 60;

  timeLeft = workTime;
}

settingsBtn.onclick = () => settingsPanel.classList.toggle("open");

saveBtn.onclick = () => {
  const newWork = parseInt(workInput.value);
  const newBreak = parseInt(breakInput.value);

  if (newWork > 0 && newBreak > 0) {
    workTime = newWork * 60;
    breakTime = newBreak * 60;

    localStorage.setItem("workTime", workTime);
    localStorage.setItem("breakTime", breakTime);

    resetTimer();
    settingsPanel.classList.remove("open");
  } else {
    alert("Enter valid values");
  }
};

// ================= THEME =================
function loadTheme() {
  const saved = localStorage.getItem("theme");
  const isDark = saved === "dark";

  document.body.classList.toggle("dark", isDark);
  themeToggle.checked = isDark;
}

themeToggle.addEventListener("change", () => {
  const isDark = themeToggle.checked;
  document.body.classList.toggle("dark", isDark);
  localStorage.setItem("theme", isDark ? "dark" : "light");
});

// ================= STATE =================
function saveState() {
  localStorage.setItem("pomodoroState", JSON.stringify({
    timeLeft,
    isWork,
    isRunning,
    endTime
  }));
}

function loadState() {
  const saved = localStorage.getItem("pomodoroState");
  if (!saved) return;

  const state = JSON.parse(saved);

  isWork = state.isWork;
  isRunning = state.isRunning;
  endTime = state.endTime;

  if (isRunning && endTime) {
    const remaining = Math.floor((endTime - Date.now()) / 1000);

    if (remaining > 0) {
      timeLeft = remaining;
      startTimer(); // resume correctly
    } else {
      switchMode();
    }
  } else {
    timeLeft = state.timeLeft;
  }

  updateButtonState();
}

// ================= UI =================
function applyModeUI() {
  container.classList.remove("work", "break");

  if (!isRunning) {
    modeDisplay.textContent = "Ready";
    return;
  }

  container.classList.add(isWork ? "work" : "break");
  modeDisplay.textContent = isWork ? "Work" : "Break";
}

function updateDisplay() {
  const m = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const s = String(timeLeft % 60).padStart(2, "0");

  timerDisplay.textContent = `${m}:${s}`;
  updateProgress();
}

function updateProgress() {
  const total = isWork ? workTime : breakTime;
  const progress = timeLeft / total;
  const offset = circumference * (1 - progress);

  progressRing.style.strokeDashoffset = offset;
}

function updateButtonState() {
  if (isRunning) {
    startPauseBtn.textContent = "Pause";
  } else {
    const fullTime = isWork ? workTime : breakTime;
    startPauseBtn.textContent = timeLeft < fullTime ? "Resume" : "Start";
  }
}

// ================= TIMER =================
function startTimer() {
  if (timer) clearInterval(timer);

  endTime = Date.now() + timeLeft * 1000;

  timer = setInterval(() => {
    const remaining = Math.floor((endTime - Date.now()) / 1000);

    timeLeft = remaining > 0 ? remaining : 0;

    updateDisplay();
    saveState();

    if (timeLeft <= 0) {
      clearInterval(timer);
      timer = null;

      sounds.end.currentTime = 0;
      sounds.end.play();

      notifyUser();

      switchMode();
      startTimer(); // continue next session
    }
  }, 1000);

  isRunning = true;
  updateButtonState();
  applyModeUI();
}


function toggleTimer() {
  if (!isRunning) {
    // ▶️ START / RESUME
    playSound(sounds.start);

    if (timer) clearInterval(timer);

    startTimer(); // 👈 IMPORTANT (you were mixing runTimer earlier)

  } else {
    // ⏸️ PAUSE
    playSound(sounds.pause);

    clearInterval(timer);
    timer = null;

    isRunning = false;

    startPauseBtn.textContent = "Resume";
  }

  applyModeUI();
  saveState();
}


function switchMode() {
  isWork = !isWork;
  timeLeft = isWork ? workTime : breakTime;
  applyModeUI();
}

function resetTimer() {
  sounds.reset.currentTime = 0;
  sounds.reset.play().catch(() => {});

  clearInterval(timer);
  timer = null;

  isRunning = false;
  isWork = true;
  timeLeft = workTime;

  localStorage.removeItem("pomodoroState");

  updateButtonState();
  applyModeUI();
  updateDisplay();
}

function updateButtonState() {
  if (isRunning) {
    startPauseBtn.textContent = "Pause";
  } else {
    if (timeLeft !== (isWork ? workTime : breakTime)) {
      startPauseBtn.textContent = "Resume";
    } else {
      startPauseBtn.textContent = "Start";
    }
  }
}

// ================= NOTIFICATIONS =================
function notifyUser() {
  if (Notification.permission === "granted") {
    new Notification(
      isWork ? "Work complete ✅" : "Break over 🚀",
      {
        body: isWork ? "Time for a break!" : "Back to work!",
        icon: "/icons/icon-192.png"
      }
    );
  }
}

// ================= EVENTS =================
startPauseBtn.onclick = toggleTimer;

document.getElementById("reset").onclick = resetTimer;

// ================= INIT =================
loadSettings();
loadTheme();
loadState();
updateDisplay();
applyModeUI();

// ================= SERVICE WORKER =================
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("service-worker.js")
    .then(() => console.log("SW Registered"))
    .catch(err => console.log("SW error:", err));
}

const ASSETS = [
  "/",
  "/index.html",
  "/script.js",
  "/audio/start.mp3",
  "/audio/pause.mp3",
  "/audio/reset.wav",
  "/audio/timerend.mp3"
];
