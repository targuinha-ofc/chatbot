const fs = require('node:fs');
const path = require('node:path');

const apiBaseUrl = process.env.API_BASE_URL || 'https://chatbot-1-i0i5.onrender.com';

let apiOrigin;

try {
    const url = new URL(apiBaseUrl);

    if (!['http:', 'https:'].includes(url.protocol)
        || url.username
        || url.password
        || url.pathname !== '/'
        || url.search
        || url.hash) {
        throw new Error();
    }

    apiOrigin = url.origin;
} catch {
    throw new Error('API_BASE_URL deve ser uma URL http(s) de origem, sem caminho ou barra final.');
}

const outputDirectory = path.join(__dirname, 'dist');
fs.mkdirSync(outputDirectory, { recursive: true });

for (const file of ['index.html', 'app.js', 'styles.css', 'dashboard.html', 'dashboard.js']) {
    fs.copyFileSync(path.join(__dirname, file), path.join(outputDirectory, file));
}

fs.writeFileSync(
    path.join(outputDirectory, 'api-config.js'),
    `window.APP_CONFIG = Object.freeze({ apiBaseUrl: ${JSON.stringify(apiOrigin)} });\n`
);
