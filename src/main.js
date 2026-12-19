(() => {
  const $ = (id) => document.getElementById(id);
  document.documentElement.classList.add("js");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Scroll reveal, kept to opacity and transform on a few large blocks so Safari can run it on the GPU.
  // Only the visual blocks animate, never running text. Each eases up once.
  const blocks = [...document.querySelectorAll(
    ".review, .panels, .planes, .cta__mark"
  )];
  if (!calm && "IntersectionObserver" in window) {
    blocks.forEach((el) => {
      el.classList.add("rv");
      const n = blocks.filter((o) => o.parentElement === el.parentElement).indexOf(el);
      el.style.setProperty("--d", Math.min(n, 3) * 90 + "ms");
    });
    document.querySelector(".review")?.classList.add("rv--lift");
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in"); io.unobserve(e.target);
      e.target.addEventListener("transitionend", () => e.target.classList.add("done"), { once: true });
    }), { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    requestAnimationFrame(() => requestAnimationFrame(() => blocks.forEach((el) => io.observe(el))));
  }

  // In-page links glide, as on apple.com; the sticky header height comes from scroll-padding-top
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    const t = a && a.hash.length > 1 && document.getElementById(a.hash.slice(1));
    if (!t || calm) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: "smooth" });
    history.pushState(null, "", a.hash);
  });

  // Nav hairline appears once the page has moved
  const nav = $("nav");
  let scrolled = false;
  addEventListener("scroll", () => {
    const now = scrollY > 8;
    if (now !== scrolled) { scrolled = now; nav.classList.toggle("scrolled", now); }
  }, { passive: true });

  // Mobile nav
  const toggle = $("navToggle"), links = $("navLinks");
  const setNav = (open) => { toggle.setAttribute("aria-expanded", String(open)); links.classList.toggle("open", open); };
  if (toggle && links) {
    toggle.addEventListener("click", () => setNav(toggle.getAttribute("aria-expanded") !== "true"));
    links.addEventListener("click", (e) => { if (e.target.closest("a")) setNav(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setNav(false); });
  }

  // Security brief: highlight the current section in the table of contents
  const tocLinks = [...document.querySelectorAll(".toc a")];
  if (tocLinks.length && "IntersectionObserver" in window) {
    const byId = new Map(tocLinks.map((a) => [a.getAttribute("href").slice(1), a]));
    const spy = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      tocLinks.forEach((a) => a.removeAttribute("aria-current"));
      byId.get(e.target.id)?.setAttribute("aria-current", "true");
    }), { rootMargin: "-20% 0px -70% 0px" });
    byId.forEach((_, id) => { const el = document.getElementById(id); if (el) spy.observe(el); });
  }

  // Review-window demo (home page only), following ReviewViewModel: reviewing, then shredding, then committed
  const review = $("review");
  if (!review) return;
  const body = $("winBody"), btn = $("shredBtn"), actions = $("actions"), status = $("footHint");
  const chip = $("stateChip"), banner = $("banner"), scrim = $("scrim");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const START = 58 * 60 + 14;
  const chipHTML = chip.innerHTML, actionsHTML = actions.innerHTML, statusHTML = status.innerHTML;
  const trash = '<svg class="ic" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.8 4.2h10.4M6.2 4.2V2.6h3.6v1.6M4 4.2l.6 9.2h6.8l.6-9.2"/></svg><span>Shredded</span>';
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  let left = START, timer, phase = "reviewing";

  const tick = () => {
    left = Math.max(0, left - 1);
    const c = $("countdown"); if (c) c.textContent = fmt(left);
    chip.classList.toggle("urgent", left <= 300 && left > 60);
    chip.classList.toggle("critical", left <= 60);
  };
  const start = () => { clearInterval(timer); if (!reduced) timer = setInterval(tick, 1000); };

  // Names are struck to code names once the faces have loaded, so the bars land on final text
  const redact = (wait) => Promise.race([document.fonts ? document.fonts.ready : 0, new Promise((r) => setTimeout(r, 800))])
    .then(() => setTimeout(() => review.classList.add("redacted"), wait));
  redact(600);

  // Selecting a line lights the memo points drawn from it, and the other way round
  const lines = [...review.querySelectorAll("[data-line]")], bullets = [...review.querySelectorAll("[data-b]")];
  const clear = () => [...lines, ...bullets].forEach((el) => el.classList.remove("hl"));
  const srcOf = (b) => b.dataset.src.split(" ");
  lines.forEach((l) => l.addEventListener("click", () => {
    const on = !l.classList.contains("hl"); clear();
    if (!on) return;
    l.classList.add("hl");
    bullets.filter((b) => srcOf(b).includes(l.dataset.line)).forEach((b) => b.classList.add("hl"));
  }));
  bullets.forEach((b) => b.addEventListener("click", () => {
    const on = !b.classList.contains("hl"); clear();
    if (!on) return;
    b.classList.add("hl");
    lines.filter((l) => srcOf(b).includes(l.dataset.line)).forEach((l) => l.classList.add("hl"));
  }));

  const shred = () => {
    if (phase !== "reviewing") return;
    phase = "shredding"; clearInterval(timer); clear();
    btn.disabled = true; btn.textContent = "Shredding…";
    body.classList.add("shredding");
    setTimeout(() => {
      phase = "committed";
      body.classList.remove("shredding"); body.classList.add("committed");
      chip.className = "chip done"; chip.innerHTML = trash;
      banner.hidden = false;
      status.innerHTML = ""; 
      actions.innerHTML = '<button class="btn-bordered" type="button" aria-disabled="true" title="Not part of the preview">Export Markdown</button><button class="btn-bordered" type="button" aria-disabled="true" title="Not part of the preview">Export Word (.docx)</button><button class="rv-replay" type="button" id="replay">Replay</button>';
      $("replay").addEventListener("click", reset);
      status.textContent = "Transcript shredded.";
      status.className = "rv-status muted";
    }, reduced ? 0 : 900);
  };
  const reset = () => {
    phase = "reviewing"; left = START; clear();
    body.classList.remove("shredding", "committed"); review.classList.remove("redacted");
    chip.className = "chip"; chip.innerHTML = chipHTML;
    banner.hidden = true; actions.innerHTML = actionsHTML; status.innerHTML = statusHTML; status.className = "rv-status";
    bind(); start(); void review.offsetWidth; redact(350);
  };

  // The real app asks before approving with an open figure flag
  const openScrim = () => { scrim.hidden = false; $("alBack").focus(); };
  const closeScrim = () => { scrim.hidden = true; $("shredBtn").focus(); };
  $("alBack").addEventListener("click", closeScrim);
  $("alGo").addEventListener("click", () => { scrim.hidden = true; shred(); });
  review.addEventListener("keydown", (e) => { if (e.key === "Escape" && !scrim.hidden) closeScrim(); });
  function bind() { $("shredBtn").addEventListener("click", () => { if (phase === "reviewing") openScrim(); }); }
  bind();
  start();
})();
