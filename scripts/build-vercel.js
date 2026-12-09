'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist');
const browserStorageOnly = !process.env.DATABASE_URL;

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.html')) {
        const destination = path.join(output, entry.name);
        fs.copyFileSync(path.join(root, entry.name), destination);
        if (browserStorageOnly) {
            const html = fs.readFileSync(destination, 'utf8');
            if (!/<html\b/i.test(html)) {
                throw new Error(`Could not enable browser-storage mode in ${entry.name}.`);
            }
            fs.writeFileSync(destination, html.replace(/<html\b/i, '<html data-luxe-static-mode="true"'));
        }
    }
}

for (const directory of ['css', 'fonts', 'images', 'js']) {
    fs.cpSync(path.join(root, directory), path.join(output, directory), { recursive: true });
}

const fontUrl = '../node_modules/@fortawesome/fontawesome-free/webfonts/';
const fontAwesomeStylesheet = path.join(output, 'css/all.min.css');
const fontAwesomeCss = fs.readFileSync(fontAwesomeStylesheet, 'utf8');
if (!fontAwesomeCss.includes(fontUrl)) {
    throw new Error('Font Awesome font URLs were not found in css/all.min.css.');
}
fs.writeFileSync(fontAwesomeStylesheet, fontAwesomeCss.replaceAll(fontUrl, '/webfonts/'));

for (const asset of ['luxe-icon.svg', 'luxe-mark.svg']) {
    fs.copyFileSync(path.join(root, asset), path.join(output, asset));
}

const fontAwesomeFonts = path.join(root, 'node_modules/@fortawesome/fontawesome-free/webfonts');
if (!fs.existsSync(fontAwesomeFonts)) {
    throw new Error('Font Awesome fonts are missing. Run npm install before building for Vercel.');
}
fs.cpSync(
    fontAwesomeFonts,
    path.join(output, 'webfonts'),
    { recursive: true }
);

console.log(`Built static LUXE_HOMES site in dist/ (${browserStorageOnly ? 'browser-storage' : 'API-enabled'} mode).`);
