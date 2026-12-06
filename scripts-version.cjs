// Después de compilar: marca la versión en index.html (app.js?v=...) y en version.json,
// para que los celulares y PCs dejen la copia vieja y carguen la nueva.
const fs = require('fs'), crypto = require('crypto');
const js = fs.readFileSync('public/app.js'), v = crypto.createHash('sha1').update(js).update(fs.readFileSync('public/app.css')).digest('hex').slice(0, 10);
let h = fs.readFileSync('public/index.html', 'utf8');
h = h.replace(/app\.css(\?v=[0-9a-f]+)?"/, `app.css?v=${v}"`).replace(/app\.js(\?v=[0-9a-f]+)?"/, `app.js?v=${v}"`).replace(/<meta name="rp-version" content="[^"]*">\n?/, '');
h = h.replace('</head>', `<meta name="rp-version" content="${v}">\n</head>`);
fs.writeFileSync('public/index.html', h);
fs.writeFileSync('public/version.json', JSON.stringify({ v }));
let sw = fs.readFileSync('public/sw.js', 'utf8').replace(/const CACHE = '[^']*';/, `const CACHE = 'rosita-talento-${v}';`);
fs.writeFileSync('public/sw.js', sw);
console.log('versión', v);
