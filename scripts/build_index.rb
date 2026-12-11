#!/usr/bin/env ruby
# frozen_string_literal: true

# Builds posts.json (the index) from the front matter of every file in _posts. The post pages read the markdown straight from _posts, so there
# is only one copy of each post.
# Standard library only. Run from anywhere: ruby scripts/build_index.rb

require 'yaml'
require 'json'
require 'date'
require 'time'
require 'fileutils'

ROOT      = File.expand_path('..', __dir__)
# The site folder is the one holding _posts. On GitHub that is the repo root; in a local
# copy laid out as <root>/static-site it is static-site. Override with: ruby build_index.rb <dir>
SITE_DIR  = if ARGV[0]
              File.expand_path(ARGV[0])
            elsif File.directory?(File.join(ROOT, 'static-site', '_posts'))
              File.join(ROOT, 'static-site')
            else
              ROOT
            end
POSTS_DIR = File.join(SITE_DIR, '_posts')
abort "No _posts folder found in #{SITE_DIR}" unless File.directory?(POSTS_DIR)
OUT_FILE  = File.join(SITE_DIR, 'posts.json')
MAX_DESC  = 200

# Reduce a markdown/HTML paragraph to plain text.
def plain(text)
  text
    .gsub(/\{%.*?%\}|\{\{.*?\}\}/m, '')       # liquid
    .gsub(/<[^>]+>/, '')                       # html tags
    .gsub(/!\[[^\]]*\]\([^)]*\)/, '')          # images
    .gsub(/\[([^\]]*)\]\([^)]*\)/, '\1')       # links -> link text
    .gsub(/[*_`~]+/, '')                       # emphasis / code marks
    .gsub(/\s+/, ' ')
    .strip
end

# First paragraph that still has text once markup is removed.
# Headings, code fences, and lists are skipped.
def first_paragraph(body)
  body.split(/\n\s*\n/).each do |block|
    stripped = block.strip
    next if stripped.empty? || stripped =~ /\A(#|```|~~~|[-*+] |\d+\. |>)/
    text = plain(stripped)
    return text unless text.empty?
  end
  ''
end

def truncate(text, max)
  return text if text.length <= max
  cut = text[0, max]
  cut = cut.sub(/\s+\S*\z/, '') if cut =~ /\s/
  "#{cut.sub(/[\s.,;:!?-]+\z/, '')}…"
end

def split_list(value)
  list = value.is_a?(Array) ? value : value.to_s.split(/[\s,]+/)
  list.map(&:to_s).reject(&:empty?)
end

def build_post(path)
  filename = File.basename(path)
  raw = File.read(path, encoding: 'UTF-8').gsub(/\r\n?/, "\n")
  match = raw.match(/\A---\n(.*?)\n---\n?/m)
  meta = {}
  body = raw
  if match
    meta = YAML.safe_load(match[1], permitted_classes: [Time, Date]) || {}
    body = raw[match[0].length..-1]
  end

  name = filename.match(/\A(\d{4})-(\d{2})-(\d{2})-(.+)\.(?:markdown|md)\z/)
  raise "Unexpected filename: #{filename}" unless name

  date = meta['date']
  date = date.to_time if date.is_a?(Date) && !date.is_a?(DateTime)
  date = Time.parse(date) if date.is_a?(String)
  date ||= Time.utc(name[1].to_i, name[2].to_i, name[3].to_i)

  categories = split_list(meta['categories'] || meta['category'])
  # Tags: any number from the `tags` field, plus categories (de-duplicated, order kept).
  tags = (split_list(meta['tags']) + categories).uniq
  slug = name[4]
  raise "Unsafe slug in #{filename}" unless slug =~ /\A[\w.-]+\z/

  explicit_desc = plain(meta['description'].to_s)

  entry = {
    'title'       => (meta['title'] || name[4].tr('-', ' ')).to_s,
    'date'        => date.iso8601,
    # An explicit front matter `description` wins; otherwise fall back to the first paragraph.
    'description' => explicit_desc.empty? ? truncate(first_paragraph(body), MAX_DESC) : explicit_desc,
    'tags'        => tags,
    'file'        => filename,                 # read by post.js from _posts/<file>
    'url'         => "post.html?id=#{slug}"
  }
  [entry, slug]
end

built = Dir.glob(File.join(POSTS_DIR, '*.{markdown,md}')).sort.map { |p| build_post(p) }

slugs = built.map { |_, slug| slug }
dupes = slugs.select { |x| slugs.count(x) > 1 }.uniq
raise "Duplicate post slugs: #{dupes.join(', ')}" unless dupes.empty?

posts = built.map(&:first).sort_by { |p| p['date'] }.reverse

File.write(OUT_FILE, JSON.pretty_generate(posts) + "\n")
puts "Wrote #{posts.length} posts to #{OUT_FILE}"
