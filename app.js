/* ==========================================================================
   有名歌手の生い立ちアーカイブ — SINGER ORIGINS
   Interactive Directory, Timeline, Origin Archetypes, Quiz & Modal Logic
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.SINGER_ORIGINS_DATA;
  if (!DATA || !Array.isArray(DATA.singers)) return;

  const SINGERS = DATA.singers;
  const ROOT_TYPES = DATA.rootTypes;
  const ERAS = DATA.eras;

  const ROOT_MAP = Object.fromEntries(ROOT_TYPES.map((r) => [r.id, r]));
  const SINGER_MAP = Object.fromEntries(SINGERS.map((s) => [s.id, s]));

  const STORAGE_KEYS = {
    theme: "singer_origins_theme_v1",
    bookmarks: "singer_origins_bookmarks_v1",
    read: "singer_origins_read_v1",
    resonates: "singer_origins_resonates_v1"
  };

  function loadSet(key) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || "[]");
      return new Set(Array.isArray(raw) ? raw : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveSet(key, setObj) {
    try {
      localStorage.setItem(key, JSON.stringify(Array.from(setObj)));
    } catch (_) {}
  }

  const state = {
    query: "",
    region: "all",
    decade: "all",
    root: "all",
    sort: "born-asc",
    bookmarkOnly: false,
    activeEra: "all",
    currentModalId: null,
    bookmarks: loadSet(STORAGE_KEYS.bookmarks),
    readIds: loadSet(STORAGE_KEYS.read),
    resonatedIds: loadSet(STORAGE_KEYS.resonates),
    quiz: {
      questions: [],
      index: 0,
      score: 0,
      answered: false,
      selectedId: null
    }
  };

  /* ------------------------------------------------------------------------
     DOM References
     ------------------------------------------------------------------------ */
  const els = {
    searchInput: document.getElementById("search-input"),
    searchClearBtn: document.getElementById("search-clear-btn"),
    sortSelect: document.getElementById("sort-select"),
    bookmarkOnlyBtn: document.getElementById("bookmark-only-btn"),
    regionFilters: document.getElementById("region-filters"),
    decadeFilters: document.getElementById("decade-filters"),
    rootFilters: document.getElementById("root-filters"),
    resultsCount: document.getElementById("results-count"),
    resetInlineBtn: document.getElementById("reset-filters-inline-btn"),
    resetEmptyBtn: document.getElementById("reset-filters-btn"),
    singerGrid: document.getElementById("singer-grid"),
    emptyState: document.getElementById("empty-state"),
    readCount: document.getElementById("read-count"),
    bookmarkCount: document.getElementById("bookmark-count"),

    heroRandomBtn: document.getElementById("hero-random-btn"),
    themeToggleBtn: document.getElementById("theme-toggle-btn"),
    themeSun: document.getElementById("theme-icon-sun"),
    themeMoon: document.getElementById("theme-icon-moon"),

    eraTabs: document.getElementById("era-tabs"),
    eraBanner: document.getElementById("era-banner"),
    timelineList: document.getElementById("timeline-list"),
    rootsGrid: document.getElementById("roots-grid"),

    quizShell: document.getElementById("quiz-shell"),
    quizRestartTopBtn: document.getElementById("quiz-restart-top-btn"),

    modal: document.getElementById("singer-modal"),
    modalDialog: document.getElementById("singer-modal-dialog"),
    modalBodyScroll: document.getElementById("modal-body-scroll"),
    modalCloseBtn: document.getElementById("modal-close-btn"),
    modalSeal: document.getElementById("modal-seal"),
    modalCatalog: document.getElementById("modal-catalog"),
    modalRegionLabel: document.getElementById("modal-region-label"),
    modalLifespan: document.getElementById("modal-lifespan"),
    modalName: document.getElementById("modal-singer-name"),
    modalSub: document.getElementById("modal-singer-sub"),
    modalBirthplace: document.getElementById("modal-birthplace"),
    modalDebut: document.getElementById("modal-debut"),
    modalGenres: document.getElementById("modal-genres"),
    modalQuote: document.getElementById("modal-quote"),
    modalChildhood: document.getElementById("modal-childhood"),
    modalTurningPoint: document.getElementById("modal-turning-point"),
    modalStruggle: document.getElementById("modal-struggle"),
    modalSongConnection: document.getElementById("modal-song-connection"),
    modalSongsList: document.getElementById("modal-songs-list"),
    modalMilestones: document.getElementById("modal-milestones"),
    modalTrivia: document.getElementById("modal-trivia"),
    modalRelatedBlock: document.getElementById("modal-related-block"),
    modalRelatedList: document.getElementById("modal-related-list"),
    modalResonateBtn: document.getElementById("modal-resonate-btn"),
    modalResonateCount: document.getElementById("modal-resonate-count"),
    modalBookmarkBtn: document.getElementById("modal-bookmark-btn"),
    modalCopyLinkBtn: document.getElementById("modal-copy-link-btn"),

    toast: document.getElementById("toast")
  };

  /* ------------------------------------------------------------------------
     Utilities
     ------------------------------------------------------------------------ */
  let toastTimer = null;
  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.toast.classList.remove("is-visible");
    }, 2400);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatLifespan(s) {
    return s.diedYear ? `${s.bornYear} – ${s.diedYear}` : `${s.bornYear} –`;
  }

  // Deterministic baseline resonance count per singer + user's own toggle
  function getResonateCount(singer) {
    let hash = 0;
    for (let i = 0; i < singer.id.length; i++) {
      hash = (hash * 31 + singer.id.charCodeAt(i)) % 97;
    }
    const base = 18 + (hash % 45);
    return base + (state.resonatedIds.has(singer.id) ? 1 : 0);
  }

  function updateProgressCounters() {
    if (els.readCount) els.readCount.textContent = String(state.readIds.size);
    if (els.bookmarkCount) els.bookmarkCount.textContent = String(state.bookmarks.size);
  }

  /* ------------------------------------------------------------------------
     Theme Toggle
     ------------------------------------------------------------------------ */
  function syncThemeIcons() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    if (els.themeSun) els.themeSun.toggleAttribute("hidden", isDark);
    if (els.themeMoon) els.themeMoon.toggleAttribute("hidden", !isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", isDark ? "#13110f" : "#f6f1e7");
  }

  function toggleTheme() {
    const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, next);
    } catch (_) {}
    syncThemeIcons();
    showToast(next === "dark" ? "ダークテーマに切り替えました" : "ライトテーマに切り替えました");
  }

  /* ------------------------------------------------------------------------
     Filtering & Rendering Directory
     ------------------------------------------------------------------------ */
  function matchesQuery(singer, q) {
    if (!q) return true;
    const norm = q.trim().toLowerCase();
    if (!norm) return true;
    const haystack = [
      singer.name,
      singer.kana,
      singer.enName,
      singer.birthplace,
      singer.regionLabel,
      singer.headline,
      singer.childhood,
      singer.turningPoint,
      singer.struggleAndDebut,
      singer.songConnection,
      singer.trivia,
      singer.genres.join(" "),
      singer.signatureSongs.join(" "),
      String(singer.bornYear),
      String(singer.debutYear)
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(norm);
  }

  function getFilteredSingers() {
    const list = SINGERS.filter((s) => {
      if (state.region !== "all" && s.region !== state.region) return false;
      if (state.decade !== "all" && s.decade !== state.decade) return false;
      if (state.root !== "all" && !s.roots.includes(state.root)) return false;
      if (state.bookmarkOnly && !state.bookmarks.has(s.id)) return false;
      if (!matchesQuery(s, state.query)) return false;
      return true;
    });

    list.sort((a, b) => {
      switch (state.sort) {
        case "born-desc":
          return b.bornYear - a.bornYear || a.name.localeCompare(b.name, "ja");
        case "debut-asc":
          return a.debutYear - b.debutYear || a.bornYear - b.bornYear;
        case "name-asc":
          return a.kana.localeCompare(b.kana, "ja");
        case "bookmarked": {
          const ba = state.bookmarks.has(a.id) ? 0 : 1;
          const bb = state.bookmarks.has(b.id) ? 0 : 1;
          return ba - bb || a.bornYear - b.bornYear;
        }
        case "born-asc":
        default:
          return a.bornYear - b.bornYear || a.name.localeCompare(b.name, "ja");
      }
    });

    return list;
  }

  function hasActiveFilters() {
    return (
      state.query.trim() !== "" ||
      state.region !== "all" ||
      state.decade !== "all" ||
      state.root !== "all" ||
      state.bookmarkOnly
    );
  }

  function renderDirectory() {
    const list = getFilteredSingers();
    const active = hasActiveFilters();

    if (els.resultsCount) {
      els.resultsCount.innerHTML = `表示中：<strong>${list.length}</strong> / ${SINGERS.length}組`;
    }
    if (els.resetInlineBtn) {
      els.resetInlineBtn.hidden = !active;
    }
    if (els.searchClearBtn) {
      els.searchClearBtn.hidden = state.query.trim() === "";
    }

    if (list.length === 0) {
      els.singerGrid.innerHTML = "";
      els.emptyState.hidden = false;
      return;
    }

    els.emptyState.hidden = true;
    els.singerGrid.innerHTML = list
      .map((s) => {
        const isRead = state.readIds.has(s.id);
        const isBookmarked = state.bookmarks.has(s.id);
        const rootChips = s.roots
          .map((rid) => `<span class="root-tag">${escapeHtml(ROOT_MAP[rid] ? ROOT_MAP[rid].shortLabel : rid)}</span>`)
          .join("");
        const songsPreview = s.signatureSongs.slice(0, 3).map((t) => `『${escapeHtml(t)}』`).join(" ");

        return `
          <button
            type="button"
            class="singer-card hue-${escapeHtml(s.accentHue)}${isRead ? " is-read" : ""}"
            data-singer-id="${escapeHtml(s.id)}"
            id="card-${escapeHtml(s.id)}"
          >
            <div class="card-top">
              <div class="vinyl-sleeve-wrap" aria-hidden="true">
                <div class="vinyl-disc"></div>
                <div class="vinyl-sleeve">
                  <span class="vinyl-monogram">${escapeHtml(s.monogram)}</span>
                  <span class="vinyl-catno">${escapeHtml(s.catalogNo)}</span>
                </div>
              </div>
              <div class="card-identity">
                <div class="card-meta-line">
                  <span class="card-region-tag">${escapeHtml(s.regionLabel)}</span>
                  <span>·</span>
                  <span class="tabular">${escapeHtml(formatLifespan(s))}</span>
                  ${isBookmarked ? '<span aria-label="お気に入り保存済み" title="お気に入り">★</span>' : ""}
                </div>
                <h3 class="card-name">${escapeHtml(s.name)}</h3>
                <p class="card-en">${escapeHtml(s.enName)} · ${escapeHtml(s.birthplace)}</p>
              </div>
            </div>

            <p class="card-headline">${escapeHtml(s.headline)}</p>

            <p class="card-songs"><strong>代表曲：</strong>${songsPreview}</p>

            <div class="card-footer">
              <div class="card-roots">${rootChips}</div>
              <span class="card-read-link">生い立ちを読む →</span>
            </div>
          </button>
        `;
      })
      .join("");
  }

  function resetAllFilters() {
    state.query = "";
    state.region = "all";
    state.decade = "all";
    state.root = "all";
    state.bookmarkOnly = false;
    if (els.searchInput) els.searchInput.value = "";
    if (els.bookmarkOnlyBtn) {
      els.bookmarkOnlyBtn.classList.remove("is-toggled");
      els.bookmarkOnlyBtn.setAttribute("aria-pressed", "false");
    }
    syncFilterButtons(els.regionFilters, "region", "all");
    syncFilterButtons(els.decadeFilters, "decade", "all");
    syncFilterButtons(els.rootFilters, "root", "all");
    renderDirectory();
  }

  function syncFilterButtons(container, attr, value) {
    if (!container) return;
    container.querySelectorAll(".chip").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset[attr] === value);
    });
  }

  /* ------------------------------------------------------------------------
     Timeline Section
     ------------------------------------------------------------------------ */
  function renderEraTabs() {
    if (!els.eraTabs) return;
    els.eraTabs.innerHTML = ERAS.map(
      (era) => `
        <button
          type="button"
          role="tab"
          aria-selected="${era.id === state.activeEra ? "true" : "false"}"
          class="era-tab${era.id === state.activeEra ? " is-active" : ""}"
          data-era="${escapeHtml(era.id)}"
          id="era-tab-${escapeHtml(era.id)}"
        >
          ${escapeHtml(era.label)}
        </button>
      `
    ).join("");
  }

  function renderTimeline() {
    const era = ERAS.find((e) => e.id === state.activeEra) || ERAS[0];
    if (els.eraBanner) {
      els.eraBanner.innerHTML = `
        <h3 class="era-banner-title">${escapeHtml(era.title)}</h3>
        <p class="era-banner-desc">${escapeHtml(era.description)}</p>
      `;
    }

    const items = SINGERS.filter((s) => state.activeEra === "all" || s.decade === state.activeEra)
      .slice()
      .sort((a, b) => a.bornYear - b.bornYear || a.debutYear - b.debutYear);

    if (els.timelineList) {
      els.timelineList.innerHTML = items
        .map(
          (s) => `
          <button type="button" class="timeline-item" data-singer-id="${escapeHtml(s.id)}">
            <div class="timeline-years">
              ${s.bornYear}年生
              <span class="timeline-debut">${s.debutYear}年 始動/デビュー</span>
            </div>
            <div>
              <div class="timeline-main-title">
                <span>${escapeHtml(s.name)}</span>
                <span class="timeline-place">${escapeHtml(s.regionLabel)} / ${escapeHtml(s.birthplace)}</span>
              </div>
              <p class="timeline-summary">${escapeHtml(s.headline)}</p>
            </div>
            <span class="timeline-arrow">伝記へ →</span>
          </button>
        `
        )
        .join("");
    }
  }

  /* ------------------------------------------------------------------------
     Five Origin Archetypes Section
     ------------------------------------------------------------------------ */
  function renderRootsSection() {
    if (!els.rootsGrid) return;
    els.rootsGrid.innerHTML = ROOT_TYPES.map((rt) => {
      const members = SINGERS.filter((s) => s.roots.includes(rt.id));
      const memberBtns = members
        .map(
          (s) => `
          <button
            type="button"
            class="root-singer-btn"
            data-singer-id="${escapeHtml(s.id)}"
            title="${escapeHtml(s.name)}（${escapeHtml(s.regionLabel)}）の生い立ちを読む"
          >
            ${escapeHtml(s.name)}
          </button>
        `
        )
        .join("");

      return `
        <article class="root-card">
          <div class="root-card-num">${escapeHtml(rt.eyebrow)} · ${members.length}組</div>
          <h3 class="root-card-title">${escapeHtml(rt.title)}</h3>
          <p class="root-card-desc">${escapeHtml(rt.description)}</p>
          <div class="root-singer-chips">${memberBtns}</div>
        </article>
      `;
    }).join("");
  }

  /* ------------------------------------------------------------------------
     Biography Detail Modal
     ------------------------------------------------------------------------ */
  let lastFocusedEl = null;

  function openModal(singerId, pushHash) {
    const singer = SINGER_MAP[singerId];
    if (!singer || !els.modal) return;

    if (els.modal.hidden) {
      lastFocusedEl = document.activeElement;
    }

    state.currentModalId = singer.id;
    if (!state.readIds.has(singer.id)) {
      state.readIds.add(singer.id);
      saveSet(STORAGE_KEYS.read, state.readIds);
      updateProgressCounters();
      renderDirectory();
    }

    els.modalSeal.className = `modal-seal hue-${singer.accentHue}`;
    els.modalSeal.textContent = singer.monogram;
    els.modalCatalog.textContent = singer.catalogNo;
    els.modalRegionLabel.textContent = singer.regionLabel;
    els.modalLifespan.textContent = formatLifespan(singer);
    els.modalName.textContent = singer.name;
    els.modalSub.textContent = `${singer.enName}（${singer.kana}）`;

    els.modalBirthplace.textContent = singer.birthplace;
    els.modalDebut.textContent = `${singer.debutYear}年`;
    els.modalGenres.textContent = singer.genres.join(" / ");
    els.modalQuote.textContent = singer.quote;

    els.modalChildhood.textContent = singer.childhood;
    els.modalTurningPoint.textContent = singer.turningPoint;
    els.modalStruggle.textContent = singer.struggleAndDebut;
    els.modalSongConnection.textContent = singer.songConnection;

    els.modalSongsList.innerHTML = singer.signatureSongs
      .map((song) => `<span class="song-chip">♪ ${escapeHtml(song)}</span>`)
      .join("");

    els.modalMilestones.innerHTML = singer.milestones
      .map(
        (m) => `<li><span class="milestone-year">${escapeHtml(m.year)}</span>${escapeHtml(m.text)}</li>`
      )
      .join("");

    els.modalTrivia.textContent = singer.trivia;

    const relatedSingers = (singer.related || []).map((id) => SINGER_MAP[id]).filter(Boolean);
    if (relatedSingers.length > 0) {
      els.modalRelatedBlock.hidden = false;
      els.modalRelatedList.innerHTML = relatedSingers
        .map(
          (r) => `
          <button type="button" class="btn btn-secondary btn-sm" data-singer-id="${escapeHtml(r.id)}">
            ${escapeHtml(r.name)}（${escapeHtml(r.regionLabel)}）→
          </button>
        `
        )
        .join("");
    } else {
      els.modalRelatedBlock.hidden = true;
    }

    syncModalActionButtons(singer);

    els.modal.hidden = false;
    document.body.style.overflow = "hidden";
    if (els.modalBodyScroll) els.modalBodyScroll.scrollTop = 0;
    els.modalCloseBtn.focus();

    if (pushHash !== false) {
      try {
        window.history.replaceState(null, "", `#singer=${encodeURIComponent(singer.id)}`);
      } catch (_) {}
    }
  }

  function syncModalActionButtons(singer) {
    const resonated = state.resonatedIds.has(singer.id);
    const bookmarked = state.bookmarks.has(singer.id);
    els.modalResonateCount.textContent = String(getResonateCount(singer));
    els.modalResonateBtn.classList.toggle("is-toggled", resonated);
    els.modalBookmarkBtn.classList.toggle("is-toggled", bookmarked);
    els.modalBookmarkBtn.textContent = bookmarked ? "★ お気に入り保存済み" : "☆ お気に入り保存";
  }

  function closeModal() {
    if (!els.modal || els.modal.hidden) return;
    els.modal.hidden = true;
    document.body.style.overflow = "";
    state.currentModalId = null;

    if (window.location.hash.startsWith("#singer=")) {
      try {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      } catch (_) {}
    }
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  function handleHashOpen() {
    const m = window.location.hash.match(/^#singer=([a-z0-9-]+)$/i);
    if (m && SINGER_MAP[m[1]]) {
      openModal(m[1], false);
    }
  }

  /* ------------------------------------------------------------------------
     Interactive Biography Quiz (10 Random Questions)
     ------------------------------------------------------------------------ */
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function startQuiz() {
    const picked = shuffle(SINGERS).slice(0, 10);
    state.quiz.questions = picked.map((target) => {
      // Pick 3 distractors preferring same region for a fair challenge
      const sameRegion = shuffle(SINGERS.filter((s) => s.id !== target.id && s.region === target.region));
      const others = shuffle(SINGERS.filter((s) => s.id !== target.id && s.region !== target.region));
      const distractors = sameRegion.concat(others).slice(0, 3);
      return {
        target,
        options: shuffle([target].concat(distractors))
      };
    });
    state.quiz.index = 0;
    state.quiz.score = 0;
    state.quiz.answered = false;
    state.quiz.selectedId = null;
    renderQuiz();
  }

  function renderQuiz() {
    if (!els.quizShell) return;
    const { questions, index, score, answered, selectedId } = state.quiz;

    if (index >= questions.length) {
      let rank = "音楽伝記ビギナー";
      let comment = "気になる歌手のカードを開いて、名曲の裏側にある物語を辿ってみましょう！";
      if (score === 10) {
        rank = "伝説のライナーノーツ博士";
        comment = "全問正解！日本と世界の音楽史・歌手の原点を完璧に把握されています。";
      } else if (score >= 8) {
        rank = "音楽アーカイブ・キュレーター";
        comment = "素晴らしい見識です！時代を超えた名歌手たちの軌跡を深くご存知ですね。";
      } else if (score >= 5) {
        rank = "レコード通リスナー";
        comment = "なかなかの音楽通！知らなかった歌手の伝記を読むと、名曲の聴こえ方が変わります。";
      }

      els.quizShell.innerHTML = `
        <div>
          <p class="section-eyebrow" style="margin-bottom:4px;">QUIZ COMPLETE</p>
          <div class="quiz-result-score">${score} / ${questions.length}</div>
          <h3 class="quiz-result-rank">称号：${escapeHtml(rank)}</h3>
          <p style="color:var(--ink-soft);margin:0 0 20px;">${escapeHtml(comment)}</p>
          <div class="quiz-footer-actions">
            <button type="button" class="btn btn-primary" id="quiz-retry-btn">もう1セット挑戦する</button>
            <a href="#archive" class="btn btn-secondary">伝記アーカイブへ戻る</a>
          </div>
        </div>
      `;
      const retryBtn = document.getElementById("quiz-retry-btn");
      if (retryBtn) retryBtn.addEventListener("click", startQuiz);
      return;
    }

    const q = questions[index];
    const pct = Math.round(((index + (answered ? 1 : 0)) / questions.length) * 100);
    const isCorrect = answered && selectedId === q.target.id;

    const optionsHtml = q.options
      .map((opt) => {
        let cls = "quiz-opt";
        if (answered) {
          if (opt.id === q.target.id) cls += " is-correct";
          else if (opt.id === selectedId) cls += " is-wrong";
        }
        return `
          <button
            type="button"
            class="${cls}"
            data-quiz-opt="${escapeHtml(opt.id)}"
            ${answered ? "disabled" : ""}
          >
            <span>${escapeHtml(opt.name)}</span>
            <span class="quiz-opt-sub">${escapeHtml(opt.regionLabel)}</span>
          </button>
        `;
      })
      .join("");

    const feedbackHtml = answered
      ? `
        <div class="quiz-feedback">
          <div class="quiz-feedback-head ${isCorrect ? "ok" : "ng"}">
            ${isCorrect ? "◎ 正解！" : `✕ 正解は「${escapeHtml(q.target.name)}」でした`}
          </div>
          <p style="margin:0 0 8px;">${escapeHtml(q.target.headline)}（${q.target.bornYear}年生・${escapeHtml(q.target.birthplace)}）</p>
          <p style="margin:0;font-size:13px;color:var(--ink-muted);">豆知識：${escapeHtml(q.target.trivia)}</p>
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-singer-id="${escapeHtml(q.target.id)}">
            ${escapeHtml(q.target.name)}の詳細伝記を読む →
          </button>
          <button type="button" class="btn btn-primary" id="quiz-next-btn">
            ${index + 1 < questions.length ? "次の問題へ →" : "結果を見る"}
          </button>
        </div>
      `
      : "";

    els.quizShell.innerHTML = `
      <div class="quiz-progress-row">
        <span>第 <strong class="tabular">${index + 1}</strong> / ${questions.length} 問</span>
        <span>現在のスコア：<strong class="tabular">${score}</strong> 点</span>
      </div>
      <div class="quiz-progress-bar" aria-hidden="true">
        <div class="quiz-progress-fill" style="width:${pct}%"></div>
      </div>
      <p class="quiz-question">${escapeHtml(q.target.quizHint)}</p>
      <div class="quiz-options">${optionsHtml}</div>
      ${feedbackHtml}
    `;

    els.quizShell.querySelectorAll("[data-quiz-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.quiz.answered) return;
        const chosen = btn.dataset.quizOpt;
        state.quiz.answered = true;
        state.quiz.selectedId = chosen;
        if (chosen === q.target.id) {
          state.quiz.score += 1;
        }
        renderQuiz();
      });
    });

    const nextBtn = document.getElementById("quiz-next-btn");
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        state.quiz.index += 1;
        state.quiz.answered = false;
        state.quiz.selectedId = null;
        renderQuiz();
      });
    }
  }

  /* ------------------------------------------------------------------------
     Event Listeners & Initialization
     ------------------------------------------------------------------------ */
  function bindEvents() {
    if (els.themeToggleBtn) {
      els.themeToggleBtn.addEventListener("click", toggleTheme);
    }

    if (els.heroRandomBtn) {
      els.heroRandomBtn.addEventListener("click", () => {
        const unread = SINGERS.filter((s) => !state.readIds.has(s.id));
        const pool = unread.length > 0 ? unread : SINGERS;
        const picked = pool[Math.floor(Math.random() * pool.length)];
        openModal(picked.id, true);
      });
    }

    if (els.searchInput) {
      els.searchInput.addEventListener("input", (e) => {
        state.query = e.target.value;
        renderDirectory();
      });
    }

    if (els.searchClearBtn) {
      els.searchClearBtn.addEventListener("click", () => {
        state.query = "";
        els.searchInput.value = "";
        els.searchInput.focus();
        renderDirectory();
      });
    }

    if (els.sortSelect) {
      els.sortSelect.addEventListener("change", (e) => {
        state.sort = e.target.value;
        renderDirectory();
      });
    }

    if (els.bookmarkOnlyBtn) {
      els.bookmarkOnlyBtn.addEventListener("click", () => {
        state.bookmarkOnly = !state.bookmarkOnly;
        els.bookmarkOnlyBtn.classList.toggle("is-toggled", state.bookmarkOnly);
        els.bookmarkOnlyBtn.setAttribute("aria-pressed", String(state.bookmarkOnly));
        renderDirectory();
      });
    }

    if (els.regionFilters) {
      els.regionFilters.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-region]");
        if (!btn) return;
        state.region = btn.dataset.region;
        syncFilterButtons(els.regionFilters, "region", state.region);
        renderDirectory();
      });
    }

    if (els.decadeFilters) {
      els.decadeFilters.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-decade]");
        if (!btn) return;
        state.decade = btn.dataset.decade;
        syncFilterButtons(els.decadeFilters, "decade", state.decade);
        renderDirectory();
      });
    }

    if (els.rootFilters) {
      els.rootFilters.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-root]");
        if (!btn) return;
        state.root = btn.dataset.root;
        syncFilterButtons(els.rootFilters, "root", state.root);
        renderDirectory();
      });
    }

    if (els.resetInlineBtn) els.resetInlineBtn.addEventListener("click", resetAllFilters);
    if (els.resetEmptyBtn) els.resetEmptyBtn.addEventListener("click", resetAllFilters);

    if (els.eraTabs) {
      els.eraTabs.addEventListener("click", (e) => {
        const tab = e.target.closest("[data-era]");
        if (!tab) return;
        state.activeEra = tab.dataset.era;
        renderEraTabs();
        renderTimeline();
      });
    }

    if (els.quizRestartTopBtn) {
      els.quizRestartTopBtn.addEventListener("click", () => {
        startQuiz();
        showToast("新しい10問をシャッフル出題しました");
      });
    }

    // Delegated clicks for any [data-singer-id] trigger across directory, timeline, roots, quiz, modal
    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-singer-id]");
      if (trigger) {
        const id = trigger.dataset.singerId;
        if (SINGER_MAP[id]) {
          openModal(id, true);
        }
      }
    });

    if (els.modalCloseBtn) {
      els.modalCloseBtn.addEventListener("click", closeModal);
    }

    if (els.modal) {
      els.modal.addEventListener("click", (e) => {
        if (e.target === els.modal) closeModal();
      });
    }

    if (els.modalResonateBtn) {
      els.modalResonateBtn.addEventListener("click", () => {
        const singer = SINGER_MAP[state.currentModalId];
        if (!singer) return;
        if (state.resonatedIds.has(singer.id)) {
          state.resonatedIds.delete(singer.id);
        } else {
          state.resonatedIds.add(singer.id);
          showToast(`「${singer.name}」の物語に共感しました`);
        }
        saveSet(STORAGE_KEYS.resonates, state.resonatedIds);
        syncModalActionButtons(singer);
      });
    }

    if (els.modalBookmarkBtn) {
      els.modalBookmarkBtn.addEventListener("click", () => {
        const singer = SINGER_MAP[state.currentModalId];
        if (!singer) return;
        if (state.bookmarks.has(singer.id)) {
          state.bookmarks.delete(singer.id);
          showToast("お気に入りから外しました");
        } else {
          state.bookmarks.add(singer.id);
          showToast(`「${singer.name}」をお気に入りに保存しました`);
        }
        saveSet(STORAGE_KEYS.bookmarks, state.bookmarks);
        updateProgressCounters();
        syncModalActionButtons(singer);
        renderDirectory();
      });
    }

    if (els.modalCopyLinkBtn) {
      els.modalCopyLinkBtn.addEventListener("click", () => {
        const singer = SINGER_MAP[state.currentModalId];
        if (!singer) return;
        const url = `${window.location.origin}${window.location.pathname}#singer=${encodeURIComponent(singer.id)}`;
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          navigator.clipboard
            .writeText(url)
            .then(() => showToast("この伝記のURLをコピーしました"))
            .catch(() => showToast("URLのコピーに失敗しました"));
        } else {
          showToast(url);
        }
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && els.modal && !els.modal.hidden) {
        closeModal();
      } else if (e.key === "/" && document.activeElement !== els.searchInput && els.modal && els.modal.hidden) {
        const tag = document.activeElement ? document.activeElement.tagName : "";
        if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
          e.preventDefault();
          els.searchInput.focus();
        }
      }
    });

    window.addEventListener("hashchange", handleHashOpen);
  }

  function init() {
    syncThemeIcons();
    updateProgressCounters();
    renderDirectory();
    renderEraTabs();
    renderTimeline();
    renderRootsSection();
    startQuiz();
    bindEvents();
    handleHashOpen();

    if (typeof window.initSingerVisitorCounter === "function") {
      window.initSingerVisitorCounter();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
