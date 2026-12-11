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

  if (!/^[\w.-]+$/.test(post.file || "")) {
    return fail("This post is missing from the index. Re-run scripts/build_index.rb and publish the new posts.json.");
  }
  const res = await fetch(`_posts/${post.file}`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`_posts/${post.file} returned ${res.status}`);
  // Single source of truth: strip the front matter from the original post file.
  const markdown = (await res.text()).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");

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
  statusEl.textContent = location.protocol === "file:"
    ? "Could not load post: open this site through a web server, not as a file (browsers block file:// requests)."
    : `Could not load post: ${err.message}`;
});
