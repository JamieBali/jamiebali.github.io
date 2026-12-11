"use strict";

const state = { posts: [], sort: "desc", tags: new Set(), perPage: 20, page: 1 };

const $ = (id) => document.getElementById(id);
const grid = $("grid");
const statusEl = $("status");
const pager = $("pager");
const menuBtn = $("menu-toggle");
const panel = $("filter-panel");

// ---------- menu ----------
menuBtn.addEventListener("click", () => {
  const open = menuBtn.getAttribute("aria-expanded") !== "true";
  menuBtn.setAttribute("aria-expanded", String(open));
  panel.hidden = !open;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !panel.hidden) {
    menuBtn.setAttribute("aria-expanded", "false");
    panel.hidden = true;
    menuBtn.focus();
  }
});

// ---------- filters ----------
document.querySelectorAll('input[name="sort"]').forEach((r) =>
  r.addEventListener("change", () => { state.sort = r.value; state.page = 1; render(); })
);
document.querySelectorAll('input[name="per-page"]').forEach((r) =>
  r.addEventListener("change", () => { state.perPage = Number(r.value); state.page = 1; render(); })
);
$("clear-tags").addEventListener("click", () => {
  state.tags.clear();
  state.page = 1;
  document.querySelectorAll("#tag-list input").forEach((i) => (i.checked = false));
  render();
});

function buildTagFilters() {
  const tags = [...new Set(state.posts.flatMap((p) => p.tags))].sort((a, b) => a.localeCompare(b));
  const list = $("tag-list");
  list.replaceChildren(...tags.map((tag) => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = tag;
    input.addEventListener("change", () => {
      input.checked ? state.tags.add(tag) : state.tags.delete(tag);
      state.page = 1;
      render();
    });
    label.append(input, document.createTextNode(tag));
    return label;
  }));
}

// ---------- rendering ----------
const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

function card(post) {
  const li = document.createElement("li");
  const a = document.createElement("a");
  a.className = "card";
  a.href = post.url;

  const h2 = document.createElement("h2");
  h2.textContent = post.title;

  const time = document.createElement("time");
  time.dateTime = post.date;
  time.textContent = fmt.format(new Date(post.date));

  const p = document.createElement("p");
  p.textContent = post.description;

  const tags = document.createElement("div");
  tags.className = "tags";
  post.tags.forEach((t) => {
    const s = document.createElement("span");
    s.className = "tag";
    s.textContent = t;
    tags.append(s);
  });

  a.append(h2, time, p, tags);
  li.append(a);
  return li;
}

// Page numbers to show: first, last, and a window around the current page ("…" for gaps).
function pageItems(current, total) {
  const keep = new Set([1, total, current - 1, current, current + 1]);
  const items = [];
  let last = 0;
  for (let n = 1; n <= total; n++) {
    if (!keep.has(n)) continue;
    if (n - last > 1) items.push("…");
    items.push(n);
    last = n;
  }
  return items;
}

function pagerButton(label, page, { current = false, disabled = false, aria } = {}) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  if (aria) b.setAttribute("aria-label", aria);
  if (current) b.setAttribute("aria-current", "page");
  b.disabled = disabled;
  b.addEventListener("click", () => {
    state.page = page;
    render();
    window.scrollTo({ top: 0 });
  });
  return b;
}

function renderPager(total) {
  if (total <= 1) {
    pager.hidden = true;
    pager.replaceChildren();
    return;
  }
  const p = state.page;
  pager.replaceChildren(
    pagerButton("‹", p - 1, { disabled: p === 1, aria: "Previous page" }),
    ...pageItems(p, total).map((item) => {
      if (item === "…") {
        const gap = document.createElement("span");
        gap.className = "gap";
        gap.textContent = "…";
        return gap;
      }
      return pagerButton(String(item), item, { current: item === p, aria: `Page ${item}` });
    }),
    pagerButton("›", p + 1, { disabled: p === total, aria: "Next page" })
  );
  pager.hidden = false;
}

function render() {
  const shown = state.posts
    .filter((p) => state.tags.size === 0 || p.tags.some((t) => state.tags.has(t)))
    .sort((a, b) => (state.sort === "asc" ? 1 : -1) * (new Date(a.date) - new Date(b.date)));

  const totalPages = Math.max(1, Math.ceil(shown.length / state.perPage));
  state.page = Math.min(Math.max(1, state.page), totalPages);
  const start = (state.page - 1) * state.perPage;

  grid.replaceChildren(...shown.slice(start, start + state.perPage).map(card));
  statusEl.textContent = shown.length ? "" : "No posts match the selected filters.";
  renderPager(totalPages);
}

// ---------- load ----------
fetch("posts.json", { cache: "no-cache" })
  .then((res) => {
    if (!res.ok) throw new Error(`posts.json returned ${res.status}`);
    return res.json();
  })
  .then((posts) => {
    state.posts = posts;
    buildTagFilters();
    render();
  })
  .catch((err) => {
    statusEl.textContent = location.protocol === "file:"
      ? "Could not load posts: open this site through a web server, not as a file (browsers block file:// requests)."
      : `Could not load posts: ${err.message}`;
  });
