/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  // jsPDF (public/nds/vendor/jspdf.umd.min.js, chargé côté serveur par lib/jeffreyPdf.ts) cite trois modules facultatifs
  // (conversion HTML vers PDF) que ni lui ni nous n'utilisons : on les remplace par un module vide.
  webpack(config) {
    config.resolve.alias = { ...config.resolve.alias, dompurify: false, canvg: false, html2canvas: false }
    return config
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: '/nds', destination: '/nds-partenaire.html' },
        { source: '/nds-partenaire', destination: '/nds-partenaire.html' },
        { source: '/jeu', destination: '/nds-parcours.html' },
        { source: '/carte', destination: '/carte.html' },
        { source: '/pro-nds', destination: '/pro-nds-live.html' },
        { source: '/prospection', destination: '/prospection.html' },
        // Compat QR legacy : /parcours/<module>.html -> /parcours/<module>
        // (les anciens QR imprimes avec .html ne tombent plus en 404 ; query string conservee)
        { source: '/parcours/:module(quiz|quizsolo|quizmaster|spin|vote|tombola|nds2026).html', destination: '/parcours/:module' },
      ],
    }
  },
}
module.exports = nextConfig
