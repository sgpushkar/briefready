const dev = process.env.NODE_ENV !== 'production';
const csp = `default-src 'self'; script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}; style-src 'self' 'unsafe-inline'; connect-src 'self'${dev ? ' ws:' : ''}; frame-ancestors 'none'; object-src 'none'`;
export default {
  transpilePackages: ['@briefready/core'],
  async headers() {
    return [{ source: '/:path*', headers: [{ key: 'Content-Security-Policy', value: csp }] }];
  },
};
