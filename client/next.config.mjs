import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const api = (process.env.API_URL || 'http://localhost:4000').replace(/\/$/, '');

export default {
  turbopack: { root: dirname(fileURLToPath(import.meta.url)) },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${api}/api/:path*` }];
  },
};
