"use strict";

const $ = (id) => document.getElementById(id);
const statusEl = $("status");

// Convert Jekyll's {% highlight lang %} ... {% endhighlight %} into fenced code.
function convertLiquid(md) {
  return md.replace(
    /\{%\s*highlight\s*(\w*)[^%]*%\}\n?([\s\S]*?)\{%\s*endhighlight\s*%\}/g,
    (_, lang, code) => `\n~~~~${lang}\n${code.replace(/\n+$/, "")}\n~~~~\n`
  );
}

function fail(message) {
  statusEl.textContent = message;
  document.title = "Not found · Jamie Bali";
}

async function load() {
  const id = new URLSearchParams(location.search).get("id");
  if (!id || !/^[\w.-]+$/.test(id)) return fail("No post specified.");

  const index = await fetch("posts.json", { cache: "no-cache" });
  if (!index.ok) throw new Error(`posts.json returned ${index.status}`);
  const post = (await index.json()).find((p) => p.url === `post.html?id=${id}`);
  if (!post) return fail("Post not found.");

  const res = await fetch(`posts/${id}.md`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`posts/${id}.md returned ${res.status}`);
  const markdown = await res.text();

  document.title = `${post.title} · Jamie Bali`;
  $("post-title").textContent = post.title;
  const time = $("post-date");
  time.dateTime = post.date;
  time.textContent = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" })
    .format(new Date(post.date));
  $("post-desc").textContent = post.description;
  $("post-tags").replaceChildren(...post.tags.map((t) => {
    const s = document.createElement("span");
    s.className = "tag";
    s.textContent = t;
    return s;
  }));
  // Post bodies are the author's own markdown (raw HTML such as <img> is intended).
  $("post-body").innerHTML = marked.parse(convertLiquid(markdown), { gfm: true });

  statusEl.textContent = "";
  $("post").hidden = false;
}

load().catch((err) => {
  statusEl.textContent = `Could not load post: ${err.message}. Serve this folder over HTTP (file:// is blocked by browsers).`;
});
