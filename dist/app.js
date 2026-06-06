const CURRENT_USER_KEY = "world-cup-fun-beans-current-user";
const AUTH_TOKEN_KEY = "world-cup-fun-beans-auth-token";
const ADMIN_TOKEN_KEY = "world-cup-fun-beans-admin-token";
const ACTIVE_CIRCLE_KEY = "world-cup-fun-beans-active-circle";
const ACTIVE_LEADERBOARD_KEY = "world-cup-fun-beans-active-leaderboard";
const ADMIN_USERNAME =
  typeof window.__ADMIN_USERNAME === "string" && window.__ADMIN_USERNAME.trim()
    ? window.__ADMIN_USERNAME.trim().toLowerCase()
    : "admin";
const API_BASE_URL =
  typeof window.__API_BASE_URL === "string" && window.__API_BASE_URL.trim()
    ? window.__API_BASE_URL.trim().replace(/\/$/, "")
    : window.location.protocol === "http:" || window.location.protocol === "https:"
      ? `${window.location.protocol}//${window.location.hostname}:8086`
      : "http://127.0.0.1:8086";
const RESULT_LABELS = {
  home: "主胜",
  draw: "平局",
  away: "客胜",
};
const PICK_HELP = {
  home: "支持主队赢球",
  draw: "相信双方打平",
  away: "支持客队赢球",
};
const PLAY_TYPES = [
  { key: "result", label: "胜平负", hint: "主胜 / 平局 / 客胜" },
  { key: "score", label: "比分", hint: "猜最终准确比分" },
  { key: "goals", label: "总进球数", hint: "猜全场进球区间" },
];
const SCORE_LABELS = {
  "1-0": "1-0",
  "2-0": "2-0",
  "2-1": "2-1",
  "3-0": "3-0",
  "3-1": "3-1",
  "3-2": "3-2",
  "4-0": "4-0",
  "4-1": "4-1",
  "4-2": "4-2",
  "5-0": "5-0",
  "5-1": "5-1",
  "5-2": "5-2",
  "win-other": "胜其它",
  "0-0": "0-0",
  "1-1": "1-1",
  "2-2": "2-2",
  "3-3": "3-3",
  "draw-other": "平其它",
  "0-1": "0-1",
  "0-2": "0-2",
  "1-2": "1-2",
  "0-3": "0-3",
  "1-3": "1-3",
  "2-3": "2-3",
  "0-4": "0-4",
  "1-4": "1-4",
  "2-4": "2-4",
  "0-5": "0-5",
  "1-5": "1-5",
  "2-5": "2-5",
  "lose-other": "负其它",
};
const SCORE_GROUPS = [
  { label: "主队比分", picks: ["1-0", "2-0", "2-1", "3-0", "3-1", "3-2", "4-0", "4-1", "4-2", "5-0", "5-1", "5-2", "win-other"] },
  { label: "平局比分", picks: ["0-0", "1-1", "2-2", "3-3", "draw-other"] },
  { label: "客队比分", picks: ["0-1", "0-2", "1-2", "0-3", "1-3", "2-3", "0-4", "1-4", "2-4", "0-5", "1-5", "2-5", "lose-other"] },
];
const GOALS_LABELS = {
  0: "0",
  1: "1",
  2: "2",
  3: "3",
  4: "4",
  5: "5",
  6: "6",
  "7+": "7+",
};
const LEADERBOARD_TYPES = [
  { key: "beans", label: "快乐豆榜", hint: "看谁手里豆最多" },
  { key: "accuracy", label: "命中率榜", hint: "已结算 3 次起算" },
  { key: "profit", label: "暴富榜", hint: "看累计净收益" },
];
const ACCURACY_MIN_SETTLED = 3;

let state = {
  users: [],
  matches: [],
  guesses: [],
  settlements: [],
  circles: [],
  circleMembers: [],
};
let authToken = localStorage.getItem(AUTH_TOKEN_KEY) || "";
let currentUserId = localStorage.getItem(CURRENT_USER_KEY) || "";
let adminToken = sessionStorage.getItem(ADMIN_TOKEN_KEY) || "";
let activeCircleId = localStorage.getItem(ACTIVE_CIRCLE_KEY) || "global";
let activeLeaderboardType = localStorage.getItem(ACTIVE_LEADERBOARD_KEY) || "beans";
let circleSearchResults = [];
let authMode = "login";
let selectedPicks = {};
let activePlayTypes = {};
let adminEditingMatchId = "";
let toastTimer = 0;
let refreshTimer = 0;

const entryView = document.querySelector("#entry-view");
const mainView = document.querySelector("#main-view");
const authForm = document.querySelector("#auth-form");
const authTitle = document.querySelector("#auth-title");
const authHelp = document.querySelector("#auth-help");
const authSubmit = document.querySelector("#auth-submit");
const registerFields = document.querySelector("#register-fields");
const usernameInput = document.querySelector("#username");
const passwordInput = document.querySelector("#password");
const nicknameInput = document.querySelector("#nickname");
const avatarInput = document.querySelector("#avatar");
const avatarPreview = document.querySelector("#avatar-preview");
const balanceEl = document.querySelector("#balance");
const currentUserNameEl = document.querySelector("#current-user-name");
const currentUserAvatarEl = document.querySelector("#current-user-avatar");
const matchListEl = document.querySelector("#match-list");
const historyListEl = document.querySelector("#history-list");
const leaderboardListEl = document.querySelector("#leaderboard-list");
const circleFilterListEl = document.querySelector("#circle-filter-list");
const activeCircleSummaryEl = document.querySelector("#active-circle-summary");
const circleCreateForm = document.querySelector("#circle-create-form");
const circleSearchForm = document.querySelector("#circle-search-form");
const circleSearchResultsEl = document.querySelector("#circle-search-results");
const leaderboardTypeSwitcherEl = document.querySelector("#leaderboard-type-switcher");
const adminOverviewEl = document.querySelector("#admin-overview");
const adminMatchListEl = document.querySelector("#admin-match-list");
const adminUserListEl = document.querySelector("#admin-user-list");
const adminCircleListEl = document.querySelector("#admin-circle-list");
const adminForm = document.querySelector("#admin-form");
const adminSubmitButton = document.querySelector("#admin-submit");
const adminCancelEditButton = document.querySelector("#admin-cancel-edit");
const adminLoginForm = document.querySelector("#admin-login-form");
const adminConsole = document.querySelector("#admin-console");
const adminLogoutButton = document.querySelector("#admin-logout");
const toastEl = document.querySelector("#toast");
const connectionBanner = document.querySelector("#connection-banner");

async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  const token = options.admin ? adminToken : authToken;
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    const url = path.startsWith("http") ? path : `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
    response = await fetch(url, { ...options, headers });
  } catch {
    const isLocalFile = window.location.protocol === "file:";
    const hint = isLocalFile
      ? "请通过 Nginx 或本地 Web 服务打开 dist，并确认 Spring Boot 后端运行在 8086。"
      : "无法连接后端服务，请确认 Spring Boot 后端运行在 8086，且后端已开启跨域。";
    throw new Error(hint);
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "请求失败，请稍后重试。");
  return body;
}

async function loadState(options = {}) {
  try {
    state = await api("/api/state");
    connectionBanner.classList.add("hidden");
    render();
  } catch (error) {
    connectionBanner.textContent = "暂时连不上竞猜数据，页面会保留当前内容。请确认后端服务运行在 8086。";
    connectionBanner.classList.remove("hidden");
    if (!options.silent) showToast(error.message);
  }
}

function getCurrentUser() {
  return state.users.find((user) => user.id === currentUserId) || null;
}

function getUser(userId) {
  return state.users.find((user) => user.id === userId) || null;
}

function setSession(result) {
  authToken = result.token;
  currentUserId = result.user.id;
  localStorage.setItem(AUTH_TOKEN_KEY, authToken);
  localStorage.setItem(CURRENT_USER_KEY, currentUserId);
}

function clearSession() {
  authToken = "";
  currentUserId = "";
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(CURRENT_USER_KEY);
}

function showMain() {
  document.body.classList.remove("admin-page");
  entryView.classList.add("hidden");
  mainView.classList.remove("hidden");
  render();
}

function showAdminPage() {
  entryView.classList.add("hidden");
  mainView.classList.remove("hidden");
  document.body.classList.add("admin-page");
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showEntry() {
  document.body.classList.remove("admin-page");
  mainView.classList.add("hidden");
  entryView.classList.remove("hidden");
}

function formatBeans(value) {
  return Math.round(Number(value) || 0).toLocaleString("zh-CN");
}

function formatTime(value) {
  if (!value) return "时间待定";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.replace("T", " ");
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function pickKey(matchId, playType) {
  return `${matchId}:${playType}`;
}

function playLabel(playType) {
  return PLAY_TYPES.find((item) => item.key === playType)?.label || "竞猜";
}

function labelForPick(playType, pick) {
  if (playType === "result") return RESULT_LABELS[pick] || pick;
  if (playType === "score") return SCORE_LABELS[pick] || pick;
  if (playType === "goals") return GOALS_LABELS[pick] || pick;
  return pick;
}

function helpForPick(playType, pick) {
  if (playType === "result") return PICK_HELP[pick] || "";
  if (playType === "score") return "命中全场准确比分";
  if (playType === "goals") return "命中全场总进球数";
  return "";
}

function entriesForPlay(match, playType) {
  if (playType === "result") {
    return [
      ["home", match.rates.home],
      ["draw", match.rates.draw],
      ["away", match.rates.away],
    ];
  }
  const rates = playType === "score" ? match.rates.scores : match.rates.goals;
  return Object.entries(rates || {});
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function initials(name) {
  const value = String(name || "我").trim();
  return (value ? value.slice(0, 2) : "我").toUpperCase();
}

function cleanAvatar(value) {
  const avatar = String(value || "").trim();
  return avatar.toLowerCase() === "null" ? "" : avatar;
}

function avatarMarkup(user, className = "user-avatar") {
  const fallback = escapeHtml(initials(user?.nickname));
  const avatar = cleanAvatar(user?.avatar);
  return `
    <span class="${className}" data-fallback="${fallback}">
      ${avatar ? `<img src="${escapeHtml(avatar)}" alt="${escapeHtml(user.nickname)}的头像" loading="lazy" onerror="this.remove();" />` : ""}
    </span>
  `;
}

function setAvatarElement(element, user) {
  if (!element) return;
  element.dataset.fallback = initials(user?.nickname);
  const avatar = cleanAvatar(user?.avatar);
  element.innerHTML = avatar
    ? `<img src="${escapeHtml(avatar)}" alt="${escapeHtml(user.nickname)}的头像" onerror="this.remove();" />`
    : "";
}

function showToast(message) {
  clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.classList.add("show");
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
}

function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll(".auth-mode button").forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });
  const isRegister = mode === "register";
  registerFields.classList.toggle("hidden", !isRegister);
  authTitle.textContent = isRegister ? "注册账号" : "账号登录";
  authHelp.textContent = isRegister ? "注册后默认获得 1000 快乐豆，马上进场开猜。" : "输入用户名和密码，进场看今晚谁更准。";
  authSubmit.textContent = isRegister ? "注册并进入" : "登录";
  passwordInput.autocomplete = isRegister ? "new-password" : "current-password";
}

function isAdminLogin(formData) {
  return authMode === "login" && String(formData.get("username") || "").trim().toLowerCase() === ADMIN_USERNAME;
}

function getCircle(circleId) {
  return state.circles.find((circle) => circle.id === circleId) || null;
}

function circleMembers(circleId) {
  return state.circleMembers.filter((member) => member.circleId === circleId).map((member) => member.userId);
}

function userCircles(userId) {
  const joinedIds = new Set(state.circleMembers.filter((member) => member.userId === userId).map((member) => member.circleId));
  return state.circles.filter((circle) => joinedIds.has(circle.id));
}

function ensureActiveCircle(userId) {
  if (activeCircleId === "global") return;
  const isMember = state.circleMembers.some((member) => member.circleId === activeCircleId && member.userId === userId);
  if (!isMember) {
    activeCircleId = "global";
    localStorage.setItem(ACTIVE_CIRCLE_KEY, activeCircleId);
  }
}

function activeCircleName() {
  return activeCircleId === "global" ? "全站榜" : getCircle(activeCircleId)?.name || "全站榜";
}

function ensureActiveLeaderboardType() {
  if (LEADERBOARD_TYPES.some((item) => item.key === activeLeaderboardType)) return;
  activeLeaderboardType = "beans";
  localStorage.setItem(ACTIVE_LEADERBOARD_KEY, activeLeaderboardType);
}

function formatSignedBeans(value) {
  const number = Number(value) || 0;
  return `${number >= 0 ? "+" : ""}${formatBeans(number)}`;
}

function formatPercent(value) {
  if (!Number.isFinite(value)) return "0%";
  return `${Math.round(value * 100)}%`;
}

function leaderboardStats(userId) {
  const guesses = state.guesses.filter((guess) => guess.userId === userId);
  const settled = guesses.filter((guess) => guess.status === "settled");
  const wins = settled.filter((guess) => guess.result === "hit").length;
  const profit = settled.reduce((sum, guess) => sum + (Number(guess.delta) || 0), 0);
  const bestWin = Math.max(0, ...settled.map((guess) => Number(guess.delta) || 0));
  const accuracy = settled.length ? wins / settled.length : 0;
  const lastSettlement = [...state.settlements].reverse().find((item) => item.userId === userId);

  return {
    played: guesses.length,
    settled: settled.length,
    wins,
    accuracy,
    accuracyQualified: settled.length >= ACCURACY_MIN_SETTLED,
    profit,
    bestWin,
    lastDelta: lastSettlement ? lastSettlement.delta : 0,
  };
}

function compareNames(a, b) {
  return a.nickname.localeCompare(b.nickname, "zh-CN");
}

function rankUsers(circleId = activeCircleId, leaderboardType = activeLeaderboardType) {
  const allowedIds = circleId === "global" ? null : new Set(circleMembers(circleId));
  return state.users
    .filter((user) => !allowedIds || allowedIds.has(user.id))
    .sort((a, b) => {
      const aStats = leaderboardStats(a.id);
      const bStats = leaderboardStats(b.id);
      if (leaderboardType === "accuracy") {
        return (
          Number(bStats.accuracyQualified) - Number(aStats.accuracyQualified) ||
          bStats.accuracy - aStats.accuracy ||
          bStats.wins - aStats.wins ||
          bStats.settled - aStats.settled ||
          compareNames(a, b)
        );
      }
      if (leaderboardType === "profit") {
        return bStats.profit - aStats.profit || bStats.bestWin - aStats.bestWin || b.beans - a.beans || compareNames(a, b);
      }
      return b.beans - a.beans || compareNames(a, b);
    });
}

function userStats(userId, circleId = activeCircleId, leaderboardType = activeLeaderboardType) {
  const stats = leaderboardStats(userId);
  const rank = rankUsers(circleId, leaderboardType).findIndex((user) => user.id === userId) + 1;

  return {
    ...stats,
    rank: rank || "-",
  };
}

function render() {
  if (adminToken && document.body.classList.contains("admin-page")) {
    renderAdmin();
    return;
  }

  const user = getCurrentUser();
  if (!user) {
    showEntry();
    return;
  }
  ensureActiveCircle(user.id);
  ensureActiveLeaderboardType();

  balanceEl.textContent = formatBeans(user.beans);
  currentUserNameEl.textContent = user.nickname;
  setAvatarElement(currentUserAvatarEl, user);
  const stats = userStats(user.id);
  document.querySelector("#stat-played").textContent = stats.played;
  document.querySelector("#stat-wins").textContent = stats.wins;
  document.querySelector("#stat-last").textContent = `${stats.lastDelta >= 0 ? "+" : ""}${formatBeans(stats.lastDelta)}`;
  document.querySelector("#stat-rank").textContent = stats.rank === "-" ? "-" : `第 ${stats.rank}`;

  renderMatches(user);
  renderHistory(user);
  renderLeaderboard(user);
  renderAdmin();
}

function renderMatches(user) {
  if (!state.matches.length) {
    matchListEl.innerHTML = `<p class="empty-state">还没有比赛。左下角后台解锁后可以先添加几场朋友们要看的球。</p>`;
    return;
  }

  matchListEl.innerHTML = state.matches
    .map((match) => {
      const guessCount = new Set(state.guesses.filter((item) => item.matchId === match.id).map((item) => item.userId)).size;
      const isSettled = match.status === "settled";
      const activePlayType = activePlayTypes[match.id] || "result";
      const guess = state.guesses.find((item) => item.userId === user.id && item.matchId === match.id && (item.playType || "result") === activePlayType);
      const selected = selectedPicks[pickKey(match.id, activePlayType)] || guess?.pick || "";
      const disabled = Boolean(guess) || isSettled;
      const resultText = isSettled
        ? `最终 ${match.finalHomeScore ?? "-"}-${match.finalAwayScore ?? "-"} · ${RESULT_LABELS[match.finalResult]}`
        : `开放竞猜中 · ${guessCount} 人已参与`;

      return `
        <article class="match-card ${isSettled ? "is-settled" : "is-live"}">
          <div class="match-main">
            <div class="team">
              <strong>${escapeHtml(match.homeTeam)}</strong>
              <span class="match-meta">开赛 ${formatTime(match.kickoff)}</span>
            </div>
            <div class="versus">VS</div>
            <div class="team away">
              <strong>${escapeHtml(match.awayTeam)}</strong>
              <span class="status-pill ${isSettled ? "status-settled" : ""}">${resultText}</span>
            </div>
          </div>
          <div class="play-switcher" data-match-id="${match.id}">
            ${PLAY_TYPES.map((play) => playTab(match, user.id, play, activePlayType, isSettled)).join("")}
          </div>
          <div class="pick-zone ${activePlayType === "score" ? "score-pick-zone" : ""}" data-match-id="${match.id}" data-play-type="${activePlayType}">
            ${renderPickZone(match, activePlayType, selected, disabled)}
          </div>
          ${renderGuessArea(match, guess, isSettled, user, activePlayType)}
        </article>
      `;
    })
    .join("");
}

function renderPickZone(match, playType, selected, disabled) {
  if (playType !== "score") {
    return entriesForPlay(match, playType).map(([pick, rate]) => pickButton(match, playType, pick, rate, selected, disabled)).join("");
  }

  const rates = match.rates.scores || {};
  return SCORE_GROUPS.map((group) => {
    const buttons = group.picks
      .filter((pick) => Object.prototype.hasOwnProperty.call(rates, pick))
      .map((pick) => pickButton(match, playType, pick, rates[pick], selected, disabled))
      .join("");
    return buttons ? `<div class="score-pick-group"><span class="score-group-label">${group.label}</span>${buttons}</div>` : "";
  }).join("");
}

function playTab(match, userId, play, activePlayType, isSettled) {
  const guess = state.guesses.find((item) => item.userId === userId && item.matchId === match.id && (item.playType || "result") === play.key);
  const active = play.key === activePlayType ? "active" : "";
  const done = guess ? "已确认" : isSettled ? "已收盘" : play.hint;
  return `
    <button class="play-tab ${active}" type="button" data-play-type="${play.key}">
      <strong>${play.label}</strong>
      <span>${done}</span>
    </button>
  `;
}

function renderGuessArea(match, guess, isSettled, user, playType) {
  if (guess) {
    const settlementText =
      guess.status === "settled"
        ? `结算变化 ${guess.delta >= 0 ? "+" : ""}${formatBeans(guess.delta)} 快乐豆。`
        : "等待赛后结算。";
    return `<div class="card-footnote">已确认 ${playLabel(guess.playType || "result")}：${labelForPick(guess.playType || "result", guess.pick)}，投入 ${formatBeans(
      guess.stake
    )} 快乐豆，锁定倍率 ${guess.rate}。${settlementText}</div>`;
  }

  if (isSettled) {
    return `<div class="card-footnote">本场已经完成结算，不能继续参与竞猜。</div>`;
  }

  return `
    <form class="guess-form" data-match-id="${match.id}" data-play-type="${playType}">
      <div class="guess-input-wrap">
        <input name="stake" type="number" min="1" max="${Math.max(user.beans, 0)}" step="1" placeholder="投入快乐豆数量" required />
        <p class="form-hint" data-live-balance-for="${escapeHtml(user.id)}">实时余额 ${formatBeans(user.beans)} 快乐豆，确认后本场 ${playLabel(playType)} 不能重复竞猜。</p>
      </div>
      <button type="submit">确认竞猜</button>
    </form>
  `;
}

function pickButton(match, playType, pick, rate, selected, disabled) {
  const active = selected === pick ? "active" : "";
  return `
    <button class="pick-button ${active}" type="button" data-pick="${pick}" ${disabled ? "disabled" : ""}>
      <strong>${labelForPick(playType, pick)}</strong>
      <span>倍率 ${rate}</span>
    </button>
  `;
}

function renderHistory(user) {
  const guesses = state.guesses
    .filter((guess) => guess.userId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (!guesses.length) {
    historyListEl.innerHTML = `<p class="empty-state">还没有竞猜记录。去赛程竞猜里选一场，看看今天手感如何。</p>`;
    return;
  }

  historyListEl.innerHTML = guesses
    .map((guess) => {
      const match = state.matches.find((item) => item.id === guess.matchId);
      const matchName = match ? `${match.homeTeam} vs ${match.awayTeam}` : "已移除比赛";
      const status = guess.status === "settled" ? "已结算" : "等待结算";
      const delta = guess.status === "settled" ? `${guess.delta >= 0 ? "+" : ""}${formatBeans(guess.delta)}` : "待更新";

      return `
        <article class="record-card">
          <span class="record-meta">${escapeHtml(matchName)} / ${status}</span>
          <p>${playLabel(guess.playType || "result")}选择 <strong>${labelForPick(guess.playType || "result", guess.pick)}</strong>，投入 <strong>${formatBeans(
            guess.stake
          )}</strong> 快乐豆，锁定倍率 <strong>${guess.rate}</strong>。</p>
          <span class="record-meta">结算变化：${delta} 快乐豆</span>
        </article>
      `;
    })
    .join("");
}

function renderCircleControls(user) {
  const joined = userCircles(user.id);
  const activeCircle = getCircle(activeCircleId);
  const activeMemberCount = activeCircleId === "global" ? state.users.length : activeCircle?.memberCount || circleMembers(activeCircleId).length;
  activeCircleSummaryEl.textContent =
    activeCircleId === "global"
      ? `当前显示全站排行榜，共 ${state.users.length} 位朋友。`
      : `当前显示“${activeCircle?.name || "圈子"}”排行榜，共 ${activeMemberCount} 位成员。`;

  circleFilterListEl.innerHTML = [
    `<button class="circle-chip ${activeCircleId === "global" ? "active" : ""}" type="button" data-circle-filter="global">全站榜</button>`,
    ...joined.map(
      (circle) =>
        `<button class="circle-chip ${activeCircleId === circle.id ? "active" : ""}" type="button" data-circle-filter="${circle.id}">${escapeHtml(circle.name)}<span>${circle.memberCount} 人</span></button>`
    ),
  ].join("");

  renderCircleSearchResults();
}

function renderLeaderboardTypeSwitcher() {
  leaderboardTypeSwitcherEl.innerHTML = LEADERBOARD_TYPES.map(
    (type) => `
      <button class="leaderboard-type-button ${activeLeaderboardType === type.key ? "active" : ""}" type="button" data-leaderboard-type="${type.key}">
        <strong>${type.label}</strong>
        <span>${type.hint}</span>
      </button>
    `
  ).join("");
}

function renderCircleSearchResults() {
  if (!circleSearchResults.length) {
    circleSearchResultsEl.innerHTML = "";
    return;
  }

  circleSearchResultsEl.innerHTML = circleSearchResults
    .map(
      (circle) => `
        <article class="circle-result">
          <div>
            <strong>${escapeHtml(circle.name)}</strong>
            <span>${circle.memberCount} 位成员</span>
          </div>
          <button type="button" data-join-circle="${circle.id}" ${circle.joined ? "disabled" : ""}>${circle.joined ? "已加入" : "加入圈子"}</button>
        </article>
      `
    )
    .join("");
}

function renderLeaderboard(user = getCurrentUser()) {
  if (user) renderCircleControls(user);
  renderLeaderboardTypeSwitcher();
  const users = rankUsers();

  if (!users.length) {
    leaderboardListEl.innerHTML =
      activeCircleId === "global"
        ? `<p class="empty-state">还没有朋友加入。第一个注册的人会暂时坐上榜首。</p>`
        : `<p class="empty-state">这个圈子里还没有其他成员。把圈子名称和口令发给朋友，等他们加入后这里就会开始排名。</p>`;
    return;
  }

  leaderboardListEl.innerHTML = users
    .map((user, index) => {
      const stats = leaderboardStats(user.id);
      const metric = leaderboardMetric(user, stats);
      return `
        <article class="rank-row rank-row-${activeLeaderboardType} ${index < 3 ? "rank-row-podium" : ""}">
          <div class="rank-number">${index + 1}</div>
          ${avatarMarkup(user)}
          <div class="rank-profile">
            <div class="rank-name-line">
              <div class="rank-name">${escapeHtml(user.nickname)}</div>
              <span class="rank-badge">${rankBadge(activeLeaderboardType, index, stats)}</span>
            </div>
            <span class="rank-meta">${metric.meta}</span>
          </div>
          <div class="rank-beans">
            <strong>${metric.value}</strong>
            <span>${metric.label}</span>
          </div>
        </article>
      `;
    })
    .join("");
}

function leaderboardMetric(user, stats) {
  if (activeLeaderboardType === "accuracy") {
    return {
      value: stats.accuracyQualified ? formatPercent(stats.accuracy) : "样本不足",
      label: "命中率",
      meta: `参与 ${stats.played} 场 / 猜中 ${stats.wins} 次 / 已结算 ${stats.settled} 次`,
    };
  }
  if (activeLeaderboardType === "profit") {
    return {
      value: formatSignedBeans(stats.profit),
      label: "累计净收益",
      meta: `参与 ${stats.played} 场 / 最大单场 ${formatSignedBeans(stats.bestWin)} 快乐豆`,
    };
  }
  return {
    value: formatBeans(user.beans),
    label: "快乐豆",
    meta: `参与 ${stats.played} 场 / 猜中 ${stats.wins} 次 / 命中率 ${formatPercent(stats.accuracy)}`,
  };
}

function rankBadge(leaderboardType, index, stats) {
  if (leaderboardType === "accuracy") {
    if (!stats.accuracyQualified) return "样本不足";
    if (index === 0) return "神射手";
    if (stats.accuracy >= 0.6) return "预言家";
    if (stats.wins > 0) return "手感回暖";
    return "继续校准";
  }
  if (leaderboardType === "profit") {
    if (index === 0 && stats.profit > 0) return "一夜暴富";
    if (stats.bestWin >= 500) return "冷门猎手";
    if (stats.profit > 0) return "翻盘剧本";
    return "还在蓄力";
  }
  if (index === 0) return "榜一大哥";
  if (stats.wins >= 3 || stats.profit >= 0) return "稳健豆王";
  return "潜力选手";
}

function setRateFields(rates = {}) {
  const scores = rates.scores || {};
  const goals = rates.goals || {};
  adminForm.elements.homeRate.value = rates.home ?? "1.8";
  adminForm.elements.drawRate.value = rates.draw ?? "2.6";
  adminForm.elements.awayRate.value = rates.away ?? "2.1";
  adminForm.elements.score_1_0.value = scores["1-0"] ?? "14.0";
  adminForm.elements.score_2_0.value = scores["2-0"] ?? "25.0";
  adminForm.elements.score_2_1.value = scores["2-1"] ?? "13.0";
  adminForm.elements.score_3_0.value = scores["3-0"] ?? "60.0";
  adminForm.elements.score_3_1.value = scores["3-1"] ?? "39.0";
  adminForm.elements.score_3_2.value = scores["3-2"] ?? "42.0";
  adminForm.elements.score_4_0.value = scores["4-0"] ?? "150.0";
  adminForm.elements.score_4_1.value = scores["4-1"] ?? "100.0";
  adminForm.elements.score_4_2.value = scores["4-2"] ?? "100.0";
  adminForm.elements.score_5_0.value = scores["5-0"] ?? "300.0";
  adminForm.elements.score_5_1.value = scores["5-1"] ?? "250.0";
  adminForm.elements.score_5_2.value = scores["5-2"] ?? "250.0";
  adminForm.elements.score_win_other.value = scores["win-other"] ?? "120.0";
  adminForm.elements.score_0_0.value = scores["0-0"] ?? "13.0";
  adminForm.elements.score_1_1.value = scores["1-1"] ?? "7.0";
  adminForm.elements.score_2_2.value = scores["2-2"] ?? "15.0";
  adminForm.elements.score_3_3.value = scores["3-3"] ?? "60.0";
  adminForm.elements.score_draw_other.value = scores["draw-other"] ?? "300.0";
  adminForm.elements.score_0_1.value = scores["0-1"] ?? "7.0";
  adminForm.elements.score_0_2.value = scores["0-2"] ?? "7.5";
  adminForm.elements.score_1_2.value = scores["1-2"] ?? "6.5";
  adminForm.elements.score_0_3.value = scores["0-3"] ?? "12.5";
  adminForm.elements.score_1_3.value = scores["1-3"] ?? "11.5";
  adminForm.elements.score_2_3.value = scores["2-3"] ?? "22.0";
  adminForm.elements.score_0_4.value = scores["0-4"] ?? "27.0";
  adminForm.elements.score_1_4.value = scores["1-4"] ?? "25.0";
  adminForm.elements.score_2_4.value = scores["2-4"] ?? "55.0";
  adminForm.elements.score_0_5.value = scores["0-5"] ?? "55.0";
  adminForm.elements.score_1_5.value = scores["1-5"] ?? "65.0";
  adminForm.elements.score_2_5.value = scores["2-5"] ?? "120.0";
  adminForm.elements.score_lose_other.value = scores["lose-other"] ?? "45.0";
  adminForm.elements.goals_0.value = goals["0"] ?? "13.0";
  adminForm.elements.goals_1.value = goals["1"] ?? "5.0";
  adminForm.elements.goals_2.value = goals["2"] ?? "3.6";
  adminForm.elements.goals_3.value = goals["3"] ?? "3.35";
  adminForm.elements.goals_4.value = goals["4"] ?? "5.25";
  adminForm.elements.goals_5.value = goals["5"] ?? "9.25";
  adminForm.elements.goals_6.value = goals["6"] ?? "16.0";
  adminForm.elements.goals_7_plus.value = goals["7+"] ?? "25.0";
}

function ratesFromForm(formData) {
  return {
    home: Number(formData.get("homeRate")),
    draw: Number(formData.get("drawRate")),
    away: Number(formData.get("awayRate")),
    scores: {
      "1-0": Number(formData.get("score_1_0")),
      "2-0": Number(formData.get("score_2_0")),
      "2-1": Number(formData.get("score_2_1")),
      "3-0": Number(formData.get("score_3_0")),
      "3-1": Number(formData.get("score_3_1")),
      "3-2": Number(formData.get("score_3_2")),
      "4-0": Number(formData.get("score_4_0")),
      "4-1": Number(formData.get("score_4_1")),
      "4-2": Number(formData.get("score_4_2")),
      "5-0": Number(formData.get("score_5_0")),
      "5-1": Number(formData.get("score_5_1")),
      "5-2": Number(formData.get("score_5_2")),
      "win-other": Number(formData.get("score_win_other")),
      "0-0": Number(formData.get("score_0_0")),
      "1-1": Number(formData.get("score_1_1")),
      "2-2": Number(formData.get("score_2_2")),
      "3-3": Number(formData.get("score_3_3")),
      "draw-other": Number(formData.get("score_draw_other")),
      "0-1": Number(formData.get("score_0_1")),
      "0-2": Number(formData.get("score_0_2")),
      "1-2": Number(formData.get("score_1_2")),
      "0-3": Number(formData.get("score_0_3")),
      "1-3": Number(formData.get("score_1_3")),
      "2-3": Number(formData.get("score_2_3")),
      "0-4": Number(formData.get("score_0_4")),
      "1-4": Number(formData.get("score_1_4")),
      "2-4": Number(formData.get("score_2_4")),
      "0-5": Number(formData.get("score_0_5")),
      "1-5": Number(formData.get("score_1_5")),
      "2-5": Number(formData.get("score_2_5")),
      "lose-other": Number(formData.get("score_lose_other")),
    },
    goals: {
      "0": Number(formData.get("goals_0")),
      "1": Number(formData.get("goals_1")),
      "2": Number(formData.get("goals_2")),
      "3": Number(formData.get("goals_3")),
      "4": Number(formData.get("goals_4")),
      "5": Number(formData.get("goals_5")),
      "6": Number(formData.get("goals_6")),
      "7+": Number(formData.get("goals_7_plus")),
    },
  };
}

function resetAdminMatchForm() {
  adminEditingMatchId = "";
  adminForm.reset();
  setRateFields();
  adminSubmitButton.textContent = "新增比赛";
  adminCancelEditButton.classList.add("hidden");
}

function editMatch(matchId) {
  const match = state.matches.find((item) => item.id === matchId);
  if (!match || match.status === "settled") return;
  adminEditingMatchId = match.id;
  adminForm.elements.homeTeam.value = match.homeTeam;
  adminForm.elements.awayTeam.value = match.awayTeam;
  adminForm.elements.kickoff.value = String(match.kickoff || "").slice(0, 16);
  setRateFields(match.rates);
  adminSubmitButton.textContent = "保存修改";
  adminCancelEditButton.classList.remove("hidden");
  adminForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function renderAdmin() {
  const unlocked = Boolean(adminToken);
  adminLoginForm.classList.toggle("hidden", unlocked);
  adminConsole.classList.toggle("hidden", !unlocked);
  adminLogoutButton.classList.toggle("hidden", !unlocked);

  if (!unlocked) return;
  renderAdminOverview();
  renderAdminCircles();
  renderAdminUsers();
  if (!state.matches.length) {
    adminMatchListEl.innerHTML = `<p class="empty-state">暂无比赛。</p>`;
    return;
  }

  adminMatchListEl.innerHTML = state.matches
    .map((match) => {
      const isSettled = match.status === "settled";
      const settlementHint = isSettled
        ? "已完成胜平负、比分、总进球数统一结算"
        : "录入最终比分后，将同时结算胜平负、比分、总进球数";
      return `
        <article class="admin-card">
          <div>
            <h3>${escapeHtml(match.homeTeam)} vs ${escapeHtml(match.awayTeam)}</h3>
            <p class="record-meta">${formatTime(match.kickoff)} / 胜平负 ${match.rates.home}-${match.rates.draw}-${match.rates.away} / 比分 ${Object.keys(match.rates.scores || {}).length} 项 / 总进球 ${Object.keys(match.rates.goals || {}).length} 项</p>
            <p class="record-meta">${settlementHint}</p>
            <span class="status-pill ${isSettled ? "status-settled" : ""}">${
              isSettled ? `已结算：${match.finalHomeScore ?? "-"}-${match.finalAwayScore ?? "-"}` : "等待赛果"
            }</span>
          </div>
          <div class="admin-actions">
            <input data-home-score-for="${match.id}" type="number" min="0" max="30" placeholder="主队分" ${isSettled ? "disabled" : ""} />
            <input data-away-score-for="${match.id}" type="number" min="0" max="30" placeholder="客队分" ${isSettled ? "disabled" : ""} />
            <button type="button" data-edit-match="${match.id}" ${isSettled ? "disabled" : ""}>修改</button>
            <button type="button" data-settle="${match.id}" ${isSettled ? "disabled" : ""}>录入并结算</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderAdminOverview() {
  const pendingMatches = state.matches.filter((match) => match.status !== "settled").length;
  const settledMatches = state.matches.length - pendingMatches;
  const totalMembers = state.circleMembers.length;
  const totalBeans = state.users.reduce((sum, user) => sum + Number(user.beans || 0), 0);

  adminOverviewEl.innerHTML = `
    <article class="admin-stat-card">
      <span>比赛</span>
      <strong>${state.matches.length}</strong>
      <small>${pendingMatches} 场待结算</small>
    </article>
    <article class="admin-stat-card">
      <span>用户</span>
      <strong>${state.users.length}</strong>
      <small>${formatBeans(totalBeans)} 快乐豆</small>
    </article>
    <article class="admin-stat-card">
      <span>排行榜圈子</span>
      <strong>${state.circles.length}</strong>
      <small>${totalMembers} 个成员关系</small>
    </article>
    <article class="admin-stat-card">
      <span>已结算</span>
      <strong>${settledMatches}</strong>
      <small>${state.settlements.length} 条结算记录</small>
    </article>
  `;
}

function renderAdminCircles() {
  if (!state.circles.length) {
    adminCircleListEl.innerHTML = `<p class="empty-state">暂无排行榜圈子。用户在排行榜页创建圈子后，这里会出现成员管理入口。</p>`;
    return;
  }

  adminCircleListEl.innerHTML = state.circles
    .map((circle) => {
      const owner = getUser(circle.ownerUserId);
      const members = circleMembers(circle.id)
        .map((userId) => getUser(userId))
        .filter(Boolean);
      const memberMarkup = members.length
        ? members
            .map(
              (member) => `
                <span class="admin-member-chip">
                  <span>${escapeHtml(member.nickname)}${member.id === circle.ownerUserId ? "（圈主）" : ""}</span>
                  <button class="subtle-button danger-button" type="button" data-remove-circle-member="${circle.id}" data-member-id="${member.id}" ${
                    member.id === circle.ownerUserId ? "disabled" : ""
                  }>移除</button>
                </span>
              `
            )
            .join("")
        : `<p class="record-meta">暂无成员。</p>`;

      return `
        <article class="admin-card admin-circle-card">
          <div>
            <h3>${escapeHtml(circle.name)}</h3>
            <p class="record-meta">圈主 ${escapeHtml(owner?.nickname || "已删除用户")} / ${circle.memberCount} 位成员 / 创建于 ${formatTime(circle.createdAt)}</p>
            <div class="admin-circle-members">${memberMarkup}</div>
          </div>
          <div class="admin-actions">
            <button class="danger-button" type="button" data-delete-circle="${circle.id}">删除圈子</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderAdminUsers() {
  if (!state.users.length) {
    adminUserListEl.innerHTML = `<p class="empty-state">暂无注册用户。</p>`;
    return;
  }

  adminUserListEl.innerHTML = `
    <p class="admin-list-title">注册用户</p>
    ${state.users
      .map((user) => {
        const stats = userStats(user.id);
        return `
          <article class="admin-card admin-user-card">
            <div>
              <h3>${escapeHtml(user.nickname)}</h3>
              <p class="record-meta">${escapeHtml(user.username)} / ${formatBeans(user.beans)} 快乐豆 / 竞猜 ${stats.played} 场</p>
            </div>
            <div class="admin-actions">
              <div class="admin-beans-editor">
                <input data-beans-for="${user.id}" type="number" min="0" step="1" value="${user.beans}" aria-label="快乐豆数量" />
                <button type="button" data-save-beans="${user.id}">保存快乐豆</button>
              </div>
              <button class="danger-button" type="button" data-delete-user="${user.id}">删除用户</button>
            </div>
          </article>
        `;
      })
      .join("")}
  `;
}

async function submitAuth(formData) {
  if (isAdminLogin(formData)) {
    const result = await api("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({
        username: formData.get("username"),
        password: formData.get("password"),
      }),
    });
    adminToken = result.token;
    state = result.state || (await api("/api/state"));
    sessionStorage.setItem(ADMIN_TOKEN_KEY, adminToken);
    clearSession();
    authForm.reset();
    showToast("Admin login successful.");
    showAdminPage();
    return;
  }

  const endpoint = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
  const payload = {
    username: formData.get("username"),
    password: formData.get("password"),
  };
  if (authMode === "register") {
    payload.nickname = formData.get("nickname") || formData.get("username");
    payload.avatar = formData.get("avatar") || "";
  }

  const result = await api(endpoint, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  state = result.state;
  setSession(result);
  adminToken = "";
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  showToast(authMode === "register" ? "注册成功，已领取 1000 快乐豆。" : "登录成功，欢迎回来。");
  showMain();
}

async function createCircle(formData) {
  try {
    const result = await api("/api/circles", {
      method: "POST",
      body: JSON.stringify({
        name: formData.get("name"),
        passcode: formData.get("passcode"),
      }),
    });
    state = result.state;
    const circle = state.circles.find((item) => item.name === String(formData.get("name")).trim());
    activeCircleId = circle?.id || "global";
    localStorage.setItem(ACTIVE_CIRCLE_KEY, activeCircleId);
    circleSearchResults = [];
    circleCreateForm.reset();
    showToast(`圈子“${circle?.name || formData.get("name")}”已建立。`);
    render();
  } catch (error) {
    showToast(error.message);
  }
}

async function searchCircles(query) {
  try {
    circleSearchResults = await api(`/api/circles/search?q=${encodeURIComponent(query)}`);
    if (!circleSearchResults.length) showToast("没有搜到同名圈子，确认一下名称再试。");
    renderCircleSearchResults();
  } catch (error) {
    showToast(error.message);
  }
}

async function joinCircle(circleId) {
  const passcode = circleSearchForm.elements.passcode.value;
  if (!passcode.trim()) {
    showToast("请输入圈子口令。");
    return;
  }

  try {
    const result = await api(`/api/circles/${encodeURIComponent(circleId)}/join`, {
      method: "POST",
      body: JSON.stringify({ passcode }),
    });
    state = result.state;
    activeCircleId = circleId;
    localStorage.setItem(ACTIVE_CIRCLE_KEY, activeCircleId);
    circleSearchResults = circleSearchResults.map((circle) => (circle.id === circleId ? { ...circle, joined: true } : circle));
    circleSearchForm.reset();
    showToast(`已加入“${activeCircleName()}”。`);
    render();
  } catch (error) {
    showToast(error.message);
  }
}

async function submitGuess(matchId, playType, stakeValue) {
  const pick = selectedPicks[pickKey(matchId, playType)];
  if (!pick) {
    showToast(`请先选择一个${playLabel(playType)}选项。`);
    return;
  }
  await loadState({ silent: true });
  const stake = Number(stakeValue);
  const user = getCurrentUser();
  if (!Number.isFinite(stake) || stake <= 0) {
    showToast("请输入正整数快乐豆数量。");
    return;
  }
  if (user && stake > user.beans) {
    showToast(`余额只有 ${formatBeans(user.beans)} 快乐豆，少押一点也很有参与感。`);
    return;
  }

  try {
    const result = await api("/api/guesses", {
      method: "POST",
      body: JSON.stringify({
        matchId,
        playType,
        pick,
        stake,
      }),
    });
    state = result.state;
    delete selectedPicks[pickKey(matchId, playType)];
    showToast(`竞猜已确认：${playLabel(playType)} ${labelForPick(playType, pick)}，投入 ${formatBeans(stake)} 快乐豆。`);
    render();
  } catch (error) {
    showToast(error.message);
  }
}

async function createMatch(formData) {
  try {
    const result = await api("/api/admin/matches", {
      admin: true,
      method: "POST",
      body: JSON.stringify({
        homeTeam: formData.get("homeTeam"),
        awayTeam: formData.get("awayTeam"),
        kickoff: formData.get("kickoff"),
        rates: ratesFromForm(formData),
      }),
    });
    state = result.state;
    resetAdminMatchForm();
    showToast("比赛已新增。");
    render();
  } catch (error) {
    showToast(error.message);
  }
}

async function updateMatch(matchId, formData) {
  try {
    const result = await api(`/api/admin/matches/${encodeURIComponent(matchId)}`, {
      admin: true,
      method: "PUT",
      body: JSON.stringify({
        homeTeam: formData.get("homeTeam"),
        awayTeam: formData.get("awayTeam"),
        kickoff: formData.get("kickoff"),
        rates: ratesFromForm(formData),
      }),
    });
    state = result.state;
    resetAdminMatchForm();
    showToast("比赛已修改。");
    render();
  } catch (error) {
    showToast(error.message);
  }
}

async function settleMatch(matchId, homeScore, awayScore) {
  const home = Number(homeScore);
  const away = Number(awayScore);
  if (!Number.isInteger(home) || !Number.isInteger(away) || home < 0 || away < 0) {
    showToast("请录入有效的主队和客队比分。");
    return;
  }
  if (!window.confirm(`确认按最终比分 ${home}-${away} 结算这场比赛吗？\n将同时结算胜平负、比分、总进球数三种玩法。`)) return;

  try {
    const result = await api(`/api/admin/matches/${encodeURIComponent(matchId)}/settle`, {
      admin: true,
      method: "POST",
      body: JSON.stringify({ homeScore: home, awayScore: away }),
    });
    state = result.state;
    showToast(`已按最终比分 ${home}-${away} 完成三种玩法结算。`);
    render();
  } catch (error) {
    showToast(error.message);
  }
}

async function deleteUser(userId) {
  const user = state.users.find((item) => item.id === userId);
  if (!user) return;
  if (!window.confirm(`确认删除用户“${user.nickname}”吗？该用户的竞猜、结算记录和登录令牌也会被清理。`)) return;

  try {
    const result = await api(`/api/admin/users/${encodeURIComponent(userId)}`, {
      admin: true,
      method: "DELETE",
    });
    state = result.state;
    if (currentUserId === userId) clearSession();
    showToast("用户已删除。");
    render();
  } catch (error) {
    showToast(error.message);
  }
}

async function updateUserBeans(userId, beansValue) {
  const user = state.users.find((item) => item.id === userId);
  if (!user) return;
  const beans = Number(beansValue);
  if (!Number.isInteger(beans) || beans < 0) {
    showToast("请输入不小于 0 的整数快乐豆。");
    return;
  }

  try {
    const result = await api(`/api/admin/users/${encodeURIComponent(userId)}/beans`, {
      admin: true,
      method: "PUT",
      body: JSON.stringify({ beans }),
    });
    state = result.state;
    showToast(`已把“${user.nickname}”的快乐豆改为 ${formatBeans(beans)}。`);
    render();
  } catch (error) {
    showToast(error.message);
  }
}

async function deleteCircle(circleId) {
  const circle = getCircle(circleId);
  if (!circle) return;
  if (!window.confirm(`确认删除圈子“${circle.name}”吗？该圈子的排行榜范围和成员关系会一起清理。`)) return;

  try {
    const result = await api(`/api/admin/circles/${encodeURIComponent(circleId)}`, {
      admin: true,
      method: "DELETE",
    });
    state = result.state;
    if (activeCircleId === circleId) {
      activeCircleId = "global";
      localStorage.setItem(ACTIVE_CIRCLE_KEY, activeCircleId);
    }
    showToast("圈子已删除。");
    render();
  } catch (error) {
    showToast(error.message);
  }
}

async function removeCircleMember(circleId, userId) {
  const circle = getCircle(circleId);
  const user = getUser(userId);
  if (!circle || !user) return;
  if (!window.confirm(`确认把“${user.nickname}”移出圈子“${circle.name}”吗？`)) return;

  try {
    const result = await api(`/api/admin/circles/${encodeURIComponent(circleId)}/members/${encodeURIComponent(userId)}`, {
      admin: true,
      method: "DELETE",
    });
    state = result.state;
    showToast("圈子成员已移除。");
    render();
  } catch (error) {
    showToast(error.message);
  }
}

document.querySelectorAll(".auth-mode button").forEach((button) => {
  button.addEventListener("click", () => setAuthMode(button.dataset.mode));
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  authSubmit.disabled = true;
  try {
    await submitAuth(new FormData(authForm));
  } catch (error) {
    showToast(error.message);
  } finally {
    authSubmit.disabled = false;
  }
});

[avatarInput, nicknameInput, usernameInput].forEach((input) => {
  input.addEventListener("input", () => {
    setAvatarElement(avatarPreview, {
      nickname: nicknameInput.value || usernameInput.value || "我",
      avatar: avatarInput.value,
    });
  });
});

document.querySelector("#switch-user").addEventListener("click", () => {
  clearSession();
  adminToken = "";
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  authForm.reset();
  setAvatarElement(avatarPreview, { nickname: "我", avatar: "" });
  showEntry();
});

document.querySelector("#refresh-state").addEventListener("click", () => {
  loadState();
});

function setActiveTab(tabName) {
  document.querySelectorAll(".tab").forEach((item) => item.classList.toggle("active", item.dataset.tab === tabName));
  document.querySelectorAll(".tab-panel").forEach((item) => item.classList.toggle("active", item.id === `${tabName}-tab`));
  mainView.dataset.activeTab = tabName;
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    setActiveTab(tab.dataset.tab);
  });
});

matchListEl.addEventListener("click", (event) => {
  const playButton = event.target.closest(".play-tab");
  if (playButton) {
    const switcher = playButton.closest(".play-switcher");
    activePlayTypes[switcher.dataset.matchId] = playButton.dataset.playType;
    render();
    return;
  }
  const button = event.target.closest(".pick-button");
  if (!button || button.disabled) return;
  const zone = button.closest(".pick-zone");
  selectedPicks[pickKey(zone.dataset.matchId, zone.dataset.playType)] = button.dataset.pick;
  render();
});

matchListEl.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target.closest(".guess-form");
  submitGuess(form.dataset.matchId, form.dataset.playType, form.elements.stake.value);
});

circleFilterListEl.addEventListener("click", (event) => {
  const button = event.target.closest("[data-circle-filter]");
  if (!button) return;
  activeCircleId = button.dataset.circleFilter;
  localStorage.setItem(ACTIVE_CIRCLE_KEY, activeCircleId);
  render();
});

circleCreateForm.addEventListener("submit", (event) => {
  event.preventDefault();
  createCircle(new FormData(circleCreateForm));
});

circleSearchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  searchCircles(circleSearchForm.elements.query.value);
});

circleSearchResultsEl.addEventListener("click", (event) => {
  const button = event.target.closest("[data-join-circle]");
  if (!button || button.disabled) return;
  joinCircle(button.dataset.joinCircle);
});

leaderboardTypeSwitcherEl.addEventListener("click", (event) => {
  const button = event.target.closest("[data-leaderboard-type]");
  if (!button) return;
  activeLeaderboardType = button.dataset.leaderboardType;
  localStorage.setItem(ACTIVE_LEADERBOARD_KEY, activeLeaderboardType);
  render();
});

adminLoginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const result = await api("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ username: ADMIN_USERNAME, password: adminLoginForm.elements.password.value }),
    });
    adminToken = result.token;
    if (result.state) state = result.state;
    sessionStorage.setItem(ADMIN_TOKEN_KEY, adminToken);
    adminLoginForm.reset();
    showToast("后台已解锁。");
    render();
    showAdminPage();
  } catch (error) {
    showToast(error.message);
  }
});

adminLogoutButton.addEventListener("click", () => {
  adminToken = "";
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  document.body.classList.remove("admin-page");
  showToast("已退出后台。");
  render();
});

adminForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(adminForm);
  if (adminEditingMatchId) {
    updateMatch(adminEditingMatchId, formData);
  } else {
    createMatch(formData);
  }
});

adminCancelEditButton.addEventListener("click", () => {
  resetAdminMatchForm();
});

adminMatchListEl.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit-match]");
  if (editButton) {
    editMatch(editButton.dataset.editMatch);
    return;
  }
  const button = event.target.closest("[data-settle]");
  if (!button) return;
  const matchId = button.dataset.settle;
  const homeScore = adminMatchListEl.querySelector(`[data-home-score-for="${matchId}"]`).value;
  const awayScore = adminMatchListEl.querySelector(`[data-away-score-for="${matchId}"]`).value;
  settleMatch(matchId, homeScore, awayScore);
});

adminUserListEl.addEventListener("click", (event) => {
  const saveButton = event.target.closest("[data-save-beans]");
  if (saveButton) {
    const userId = saveButton.dataset.saveBeans;
    const input = adminUserListEl.querySelector(`[data-beans-for="${userId}"]`);
    updateUserBeans(userId, input?.value);
    return;
  }

  const button = event.target.closest("[data-delete-user]");
  if (!button) return;
  deleteUser(button.dataset.deleteUser);
});

adminCircleListEl.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete-circle]");
  if (deleteButton) {
    deleteCircle(deleteButton.dataset.deleteCircle);
    return;
  }

  const removeButton = event.target.closest("[data-remove-circle-member]");
  if (removeButton) {
    removeCircleMember(removeButton.dataset.removeCircleMember, removeButton.dataset.memberId);
  }
});

document.querySelector("#seed-reset").addEventListener("click", async () => {
  if (!window.confirm("确认恢复样例数据？这会清空竞猜和结算记录，并把所有用户快乐豆重置为 1000。")) return;

  try {
    const result = await api("/api/admin/reset", {
      admin: true,
      method: "POST",
      body: JSON.stringify({}),
    });
    state = result.state;
    selectedPicks = {};
    showToast("已恢复样例比赛，并重置快乐豆记录。");
    render();
  } catch (error) {
    showToast(error.message);
  }
});

setAuthMode("login");
loadState({ silent: true }).then(() => {
  if (adminToken) showAdminPage();
  else if (authToken && getCurrentUser()) showMain();
});
refreshTimer = window.setInterval(() => {
  if (adminToken || getCurrentUser()) loadState({ silent: true });
}, 5000);

window.addEventListener("beforeunload", () => {
  window.clearInterval(refreshTimer);
});
