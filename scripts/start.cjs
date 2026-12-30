const { existsSync } = require('node:fs');
const { createServer } = require('node:http');
const { parseArgs } = require('node:util');
const serve = require('serve-handler');

const { values } = parseArgs({
  options: {
    hostname: { type: 'string', short: 'H' },
    port: { type: 'string', short: 'p' },
  },
});
const port = Number(values.port ?? process.env.PORT ?? 3000);
if (!existsSync('out/index.html')) {
  throw new Error('Missing static export. Run npm run build before npm start.');
}

const server = createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  serve(req, res, { public: 'out', cleanUrls: true, directoryListing: false }).catch((error) => {
    console.error(error);
    if (res.headersSent) res.destroy();
    else res.writeHead(500).end();
  });
});

server.listen(port, values.hostname, () => {
  console.log(`Serving out/ on port ${server.address().port}`);
});
