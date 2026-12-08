const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export function GET() {
  const txt = `User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /verify-otp\n\nSitemap: ${base}/sitemap.xml\n`;
  return new Response(txt, { headers: { "Content-Type": "text/plain" } });
}
