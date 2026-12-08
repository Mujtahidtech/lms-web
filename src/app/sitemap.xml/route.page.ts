const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export function GET() {
  const now = new Date().toISOString();
  const urls = [
    { loc: `${base}/`, priority: "1.0", freq: "weekly" },
    { loc: `${base}/register`, priority: "0.8", freq: "monthly" },
    { loc: `${base}/login`, priority: "0.6", freq: "monthly" },
    { loc: `${base}/brand`, priority: "0.2", freq: "yearly" },
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${now}</lastmod><changefreq>${u.freq}</changefreq><priority>${u.priority}</priority></url>`).join("\n")}\n</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml" } });
}
