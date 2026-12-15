/**
 * The live site's address, for absolute links and social previews: NEXT_PUBLIC_SITE_URL when set,
 * else the production domain Vercel gives every project, else localhost in development.
 * So a fresh deploy works without setting anything.
 */
export const siteUrl = () =>
  (
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')
  ).replace(/\/$/, '')
