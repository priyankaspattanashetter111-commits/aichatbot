const apiUrl = (process.env.API_URL || `http://127.0.0.1:${process.env.API_PORT || 4000}`).replace(/\/+$/, '');
const nextConfig = {
  skipTrailingSlashRedirect: true,
  async rewrites() { return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }, { source: '/socket.io/:path*', destination: `${apiUrl}/socket.io/:path*` }]; }
};
export default nextConfig;
