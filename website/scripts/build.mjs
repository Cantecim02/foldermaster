import { cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const sourceDir = fileURLToPath(new URL("..", import.meta.url));
const outputDir = path.join(sourceDir, "dist");
const siteUrl = "https://editioapp.com";
const languages = ["tr", "en"];
const pages = { home: "/", privacy: "/privacy/", terms: "/terms/", support: "/support/" };

const monetizationLive = boolEnv("MONETIZATION_LIVE");
const speechVerified = boolEnv("SPEECH_VERIFIED");
const appStoreUrl = process.env.APP_STORE_URL ?? "";
if (appStoreUrl && !/^https:\/\/apps\.apple\.com\/(?:[a-z]{2}\/)?app\/(?:[a-z0-9-]+\/)?id\d+\/?$/i.test(appStoreUrl)) {
  throw new Error("APP_STORE_URL must be the public HTTPS App Store product page.");
}
if (monetizationLive && !appStoreUrl) {
  throw new Error("MONETIZATION_LIVE requires the public APP_STORE_URL.");
}

const translationSource = await readFile(path.join(sourceDir, "assets/js/translations.js"), "utf8");
const translationContext = { window: {} };
vm.runInNewContext(translationSource, translationContext);
const translations = translationContext.window.EDITIO_TRANSLATIONS;

function boolEnv(name) {
  const value = process.env[name] ?? "false";
  if (!/^(true|false)$/.test(value)) throw new Error(`${name} must be true or false.`);
  return value === "true";
}

function routeFor(route, language) {
  return language === "en" ? `/en${route}` : route;
}

function outputFile(route) {
  return path.join(outputDir, route, "index.html");
}

function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function copy(language, key) {
  const value = key.split(".").reduce((current, part) => current?.[part], translations[language]);
  if (typeof value !== "string") throw new Error(`Missing ${language} copy for ${key}`);
  return escapeHtml(value);
}

function chooseBlock(source, group, kept, removed) {
  return source
    .replace(new RegExp(`^ *<!-- ${group}_${removed}_START -->[\\s\\S]*?<!-- ${group}_${removed}_END -->\\n?`, "gm"), "")
    .replace(new RegExp(`^ *<!-- ${group}_${kept}_(?:START|END) -->\\n?`, "gm"), "");
}

function rewriteLink(value, route, language) {
  if (value.startsWith("#") || /^[a-z]+:/i.test(value)) return value;
  const url = new URL(value, siteUrl + route);
  const localPath = Object.values(pages).includes(url.pathname)
    ? routeFor(url.pathname, language)
    : url.pathname;
  return localPath + url.search + url.hash;
}

function renderPage(source, page, route, language) {
  const localizedRoute = routeFor(route, language);
  let html = chooseBlock(source, "MONETIZATION", monetizationLive ? "LIVE" : "SOON", monetizationLive ? "SOON" : "LIVE");
  html = chooseBlock(html, "SPEECH", speechVerified ? "VERIFIED" : "PENDING", speechVerified ? "PENDING" : "VERIFIED");
  html = chooseBlock(html, "STORE", appStoreUrl ? "LIVE" : "SOON", appStoreUrl ? "SOON" : "LIVE");
  if (/<!-- (?:MONETIZATION|SPEECH|STORE)_/.test(html)) throw new Error("Unresolved content gate");

  html = html
    .replace('<html lang="tr">', `<html lang="${language}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${copy(language, `meta.${page}.title`)}</title>`)
    .replace(/(<meta (?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*"/g,
      (_tag, prefix) => `${prefix}${copy(language, `meta.${page}.description`)}"`)
    .replace(/(<meta (?:property|name)="(?:og:title|twitter:title)" content=")[^"]*"/g,
      (_tag, prefix) => `${prefix}${copy(language, `meta.${page}.title`)}"`)
    .replace(/(<meta property="og:url" content="|<link rel="canonical" href=")[^"]*"/g,
      (_tag, prefix) => `${prefix}${siteUrl + localizedRoute}"`)
    .replace(/(<meta property="og:locale" content=")[^"]*"/, `$1${language === "tr" ? "tr_TR" : "en_US"}"`)
    .replace(/(<meta property="og:locale:alternate" content=")[^"]*"/, `$1${language === "tr" ? "en_US" : "tr_TR"}"`)
    .replace(/(<link rel="alternate" hreflang="(en|tr|x-default)" href=")[^"]*"/g,
      (_tag, prefix, alternate) => `${prefix}${siteUrl + routeFor(route, alternate)}"`)
    .replace(/(<meta property="og:image:alt" content=")[^"]*"/,
      (_tag, prefix) => `${prefix}${copy(language, "home.aboutAlt")}"`);

  html = html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (_tag, body) => {
    const data = JSON.parse(body);
    if (data.url) data.url = siteUrl + localizedRoute;
    if (data.description) data.description = translations[language].meta[page].description;
    if (data.inLanguage) data.inLanguage = language;
    if (data["@type"] === "ContactPage") data.name = translations[language].meta[page].title;
    return `<script type="application/ld+json">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>`;
  });

  html = html
    .replace(/<a (class="[^"]+") href="[^"]*" aria-disabled="true" data-app-store-link>[^<]*<\/a>/g,
      (_tag, classAttribute) => appStoreUrl
        ? `<a ${classAttribute} href="${escapeHtml(appStoreUrl)}">${copy(language, "common.appStore")}</a>`
        : `<span ${classAttribute} aria-disabled="true">${copy(language, "common.appStoreSoon")}</span>`)
    .replace(/(<[\w-]+\b[^>]*?) data-i18n-(aria|alt)="([^"]+)"([^>]*>)/g, (_tag, before, type, key, after) => {
      const attribute = type === "aria" ? "aria-label" : "alt";
      return (before + after).replace(new RegExp(` ${attribute}="[^"]*"`), ` ${attribute}="${copy(language, key)}"`);
    })
    .replace(/<([\w-]+)([^>]*?) data-i18n="([^"]+)"([^>]*)>[^<]*<\/\1>/g,
      (_tag, name, before, key, after) => `<${name}${before}${after}>${copy(language, key)}</${name}>`)
    .replace(/(<img\b[^>]*?) src="([^"]+)" data-en-src="([^"]+)"/g,
      (_tag, before, original, english) => `${before} src="${language === "en" ? english : original}"`)
    .replace(/\b(href|src)="([^"]+)"/g,
      (_tag, attribute, value) => `${attribute}="${rewriteLink(value, route, language)}"`)
    .replace(/<button type="button" data-language="(tr|en)" aria-pressed="(?:true|false)">[A-Z]+<\/button>/g,
      (_tag, alternate) => `<a href="${routeFor(route, alternate)}" data-language="${alternate}" lang="${alternate}" hreflang="${alternate}"${alternate === language ? ' aria-current="page"' : ""}>${alternate.toUpperCase()}</a>`);

  if (/\bdata-i18n(?:-\w+)?=/.test(html)) throw new Error(`Unsupported translation markup in ${localizedRoute}`);
  if (page === "support") {
    const support = translations[language].support;
    const dynamicKeys = [
      "noAttachment", "sending", "sendButton", "requiredFields", "invalidEmail", "fileTooLarge",
      "sent", "sentDraftPreserved", "sendFailed", "networkError", "rateLimited", "previewUnavailable"
    ];
    const data = Object.fromEntries(dynamicKeys.map((key) => [key, support[key]]));
    supportScripts.set(language, `window.EDITIO_SUPPORT_COPY = Object.freeze(${JSON.stringify(data)});\n`);
    html = html.replace('src="/assets/js/app.js"', `src="/assets/js/support-${language}.js"></script><script defer src="/assets/js/app.js"`);
  }
  return html;
}

function renderNotFound(language) {
  return `<!doctype html>
<html lang="${language}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <link rel="stylesheet" href="/assets/css/site.css">
  <title>${copy(language, "common.notFoundTitle")} · Editio</title>
</head>
<body>
  <main class="container legal-hero">
    <a class="brand" href="${routeFor("/", language)}">Editio</a>
    <h1>${copy(language, "common.notFoundTitle")}</h1>
    <p class="section-lead">${copy(language, "common.notFoundText")}</p>
    <p><a class="button button-secondary" href="${routeFor("/", language)}">${copy(language, "common.home")}</a></p>
  </main>
</body>
</html>
`;
}

function renderSitemap() {
  const paths = Object.values(pages).flatMap((route) => languages.map((language) => {
    const alternates = [...languages, "x-default"].map((alternate) =>
      `    <xhtml:link rel="alternate" hreflang="${alternate}" href="${siteUrl + routeFor(route, alternate)}"/>`).join("\n");
    return `  <url>\n    <loc>${siteUrl + routeFor(route, language)}</loc>\n${alternates}\n  </url>`;
  }));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${paths.join("\n")}\n</urlset>\n`;
}

const supportScripts = new Map();
const rendered = new Map();
for (const [page, route] of Object.entries(pages)) {
  const source = await readFile(path.join(sourceDir, route, "index.html"), "utf8");
  for (const language of languages) {
    rendered.set(outputFile(routeFor(route, language)), renderPage(source, page, route, language));
  }
}

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
for (const entry of ["assets", "manifest.webmanifest", "robots.txt"]) {
  await cp(path.join(sourceDir, entry), path.join(outputDir, entry), {
    recursive: true,
    filter: (file) => !/\/translations\.js$|\/editio-screen-(?:convert|archive|settings)\.png$/.test(file)
  });
}
for (const [language, supportScript] of supportScripts) {
  await writeFile(path.join(outputDir, `assets/js/support-${language}.js`), supportScript);
}
for (const [file, html] of rendered) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html);
}
for (const language of languages) {
  await writeFile(path.join(outputDir, routeFor("/", language), "404.html"), renderNotFound(language));
}
await writeFile(path.join(outputDir, "sitemap.xml"), renderSitemap());

for (const [file, html] of rendered) {
  if (/foldermaster|lorem ipsum|kota veya paywall yok|no quota or paywall/i.test(html)) {
    throw new Error(`Obsolete or placeholder copy in ${file}`);
  }
  const references = html.matchAll(/\b(?:href|src)="(\/[^"#?]*)(?:#[^"]*)?"/g);
  for (const [, reference] of references) {
    const target = path.join(outputDir, reference, reference.endsWith("/") ? "index.html" : "");
    if (!(await stat(target).catch(() => null))?.isFile()) throw new Error(`${file}: missing ${reference}`);
  }
}
console.log(`Editio website built and verified: ${outputDir}`);
console.log(`${rendered.size} localized pages, 2 error pages, MONETIZATION_LIVE=${monetizationLive}, SPEECH_VERIFIED=${speechVerified}.`);
