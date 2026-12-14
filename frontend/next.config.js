const { PHASE_DEVELOPMENT_SERVER } = require('next/constants');

module.exports = (phase) => ({
  reactStrictMode: true,
  async rewrites() {
    if (phase !== PHASE_DEVELOPMENT_SERVER) return [];
    const backend = (process.env.AYASHMART_BACKEND_INTERNAL_URL || 'http://127.0.0.1:4000').replace(/\/$/, '');
    return [
      { source: '/api/:path*', destination: `${backend}/api/:path*` },
      { source: '/uploads/:filename', destination: `${backend}/uploads/:filename` },
    ];
  },
});
