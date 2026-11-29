const backend = new URL(process.env.RENDER_BACKEND_URL || 'http://localhost:3000');
if (backend.protocol !== 'https:' && process.env.VERCEL) {
  throw new Error('Set RENDER_BACKEND_URL to the HTTPS origin of the Render API.');
}

export const config = {
  framework: 'vite',
  installCommand: '(test -f config.json || cp config.json.example config.json) && NODE_ENV=development npm ci --include=dev',
  buildCommand: 'npm run client:build',
  outputDirectory: 'website/client/dist',
  rewrites: [
    { source: '/api/:path*', destination: `${backend.origin}/api/:path*` },
    { source: '/export/:path*', destination: `${backend.origin}/export/:path*` },
    { source: '/logout-server', destination: `${backend.origin}/logout-server` },
    { source: '/(.*)', destination: '/index.html' },
  ],
};
