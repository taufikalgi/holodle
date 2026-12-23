/** @type {import('next').NextConfig} */

// Origins the app legitimately needs. The API and auth hosts come from the
// build-time public env so staging and production each get their own CSP.
const apiOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL ?? "").origin;
  } catch {
    return "";
  }
})();
const authOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_GOOGLE_AUTH_URL ?? "").origin;
  } catch {
    return "";
  }
})();

const connectSrc = Array.from(
  new Set(["'self'", apiOrigin, authOrigin, "https://audio-ssl.itunes.apple.com"].filter(Boolean))
).join(" ");

// next/image renders through /_next/image, so the browser only talks to 'self';
// the iTunes preview audio is fetched directly by the player.
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "img-src 'self' data: blob: https://hololive.hololivepro.com https://lh3.googleusercontent.com https://*.mzstatic.com",
  "media-src 'self' blob: https://audio-ssl.itunes.apple.com https://*.mzstatic.com",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  // Next injects inline bootstrap scripts; a nonce-based policy is the next step.
  "script-src 'self' 'unsafe-inline'",
  `connect-src ${connectSrc}`,
].join("; ");

const securityHeaders = [
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  output: "standalone",
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "hololive.hololivepro.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "*.mzstatic.com",
      },
    ],
  },
  async redirects() {
    return [
      { source: "/classic", destination: "/classic/daily", permanent: true },
      { source: "/endless-classic", destination: "/classic/endless", permanent: true },
      { source: "/competitive-classic", destination: "/classic/competitive", permanent: true },
      { source: "/avatar", destination: "/avatar/daily", permanent: true },
      { source: "/avatar-endless", destination: "/avatar/endless", permanent: true },
      { source: "/holosong", destination: "/holosong/daily", permanent: true },
      { source: "/holosong/practice", destination: "/holosong/endless", permanent: true },
      { source: "/visitors", destination: "/admin/visitors", permanent: false },
    ];
  },
};

module.exports = nextConfig;
