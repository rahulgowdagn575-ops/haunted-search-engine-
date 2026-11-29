import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface SearchResultItem {
  title: string;
  url: string;
  domain: string;
  snippet: string;
}

function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

function isLikelyUrlInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') || trimmed.startsWith('\\')) return true;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:(\/\/|\/|\\)/.test(trimmed)) return true;
  if (/^(https?|ftp|file|ws|wss|htp|htps|htttp|htttps):/i.test(trimmed)) return true;
  if (/^(https?|www)\s+/i.test(trimmed)) return true;
  if (/^www\./i.test(trimmed)) return true;
  if (/^localhost([:/?#]|$)/i.test(trimmed)) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}([:/?#]|$)/.test(trimmed)) return true;
  if (/\s\.(com|org|net|edu|gov|io|co|uk|in|ai|dev|app|xyz|info|biz|me|us|ca|de|fr)\b/i.test(trimmed)) {
    return true;
  }

  if (!/\s/.test(trimmed)) {
    if (/^[a-zA-Z0-9.-]+:\d+([/?#].*)?$/.test(trimmed)) return true;
    if (trimmed.includes('/')) return true;
    if (trimmed.includes('.') && !/^\d+(\.\d+)?$/.test(trimmed)) return true;
  }

  return false;
}

function decodeBasicEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/gi, '"');
}

function isSoft404OrParkedPage(title: string, htmlSample: string, finalUrl = ''): string | null {
  const cleanTitle = decodeBasicEntities(title).trim();
  const sample = htmlSample.slice(0, 5000);
  const cleanSample = decodeBasicEntities(sample);

  if (finalUrl.includes('__cookie_check.html')) {
    return 'Destination redirected through proxy check on an unresolved route.';
  }

  if (
    /^(error\s*)?404(\b|[:\-\s|])|^(page|file|site|route|url)\s+not\s+found\b|\b404\s*(not\s*found|error|—|-)\b|^not\s+found$|^coming\s+soon$|^this\s+is\s+not\s+a\s+web\s*site$/i.test(
      cleanTitle
    )
  ) {
    return 'Destination returned a 404 or placeholder page.';
  }

  if (/location\.href\s*=\s*["']\/lander["']/i.test(sample)) {
    return 'Destination is an inactive or parked domain.';
  }

  if (
    /domain\s+name\s+Resources\s+and\s+Information|sedoparking|hugedomains|dan\.com|afternic|bodis\.com|parked\s+domain|domain\s+(may\s+be|is)\s+for\s+sale|buy\s+this\s+domain/i.test(
      `${cleanTitle} ${cleanSample}`
    )
  ) {
    return 'Destination is an inactive or parked domain.';
  }

  return null;
}

function isOwnAppHost(host: string, req: express.Request): boolean {
  const h = host.toLowerCase();
  if (!h || h === 'localhost' || h === '127.0.0.1') return true;

  const requestHost = (req.headers.host || '').split(':')[0].toLowerCase();
  if (requestHost && h === requestHost) return true;

  const forwardedHeader = req.headers['x-forwarded-host'];
  const forwardedRaw = Array.isArray(forwardedHeader) ? forwardedHeader[0] : forwardedHeader || '';
  const forwardedHost = forwardedRaw.split(',')[0].split(':')[0].trim().toLowerCase();
  if (forwardedHost && h === forwardedHost) return true;

  const appUrlRaw = process.env.APP_URL;
  if (appUrlRaw && appUrlRaw !== 'MY_APP_URL') {
    try {
      const appHost = new URL(appUrlRaw).hostname.toLowerCase();
      if (h === appHost) return true;
    } catch {
      // ignore invalid APP_URL
    }
  }

  if (/^ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i.test(h)) {
    return true;
  }

  return false;
}

function formatGeminiErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'Search request failed.';
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('"code":429')) {
    return {
      status: 429,
      message: 'Search quota temporarily reached. Try again shortly or check your API billing tier.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Gemini API key is invalid or unauthorized. Check Settings > Secrets.',
    };
  }
  return { status: 500, message: raw };
}

app.post('/api/check-url', async (req, res) => {
  const rawInput = typeof req.body?.input === 'string' ? req.body.input.trim() : '';

  if (!rawInput) {
    res.status(400).json({ error: 'Empty input' });
    return;
  }

  if (!isLikelyUrlInput(rawInput)) {
    res.json({ isUrl: false, exists: true, normalizedUrl: rawInput });
    return;
  }

  // Local SPA paths: only "/" is a real page; any other path triggers the 404 Burning Pitch
  if (rawInput.startsWith('/')) {
    if (rawInput.startsWith('//')) {
      res.json({
        isUrl: true,
        exists: false,
        status: 404,
        normalizedUrl: rawInput,
        reason: 'Malformed protocol-relative URL.',
      });
      return;
    }
    const cleanPath = rawInput.split('?')[0].split('#')[0];
    if (cleanPath === '/' || cleanPath === '') {
      res.json({ isUrl: true, exists: true, status: 200, normalizedUrl: '/', title: 'Vesper Search' });
      return;
    }
    res.json({
      isUrl: true,
      exists: false,
      status: 404,
      normalizedUrl: rawInput,
      reason: `Path "${rawInput}" does not exist on this server.`,
    });
    return;
  }

  // Reject malformed protocol typos like htp://, http:/, https:foo, file://, or internal spaces
  if (
    /\s/.test(rawInput) ||
    rawInput.includes('\\') ||
    (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawInput) && !/^https?:\/\//i.test(rawInput))
  ) {
    res.json({
      isUrl: true,
      exists: false,
      status: 404,
      normalizedUrl: rawInput,
      reason: 'Malformed or unsupported URL syntax.',
    });
    return;
  }

  const candidate = /^https?:\/\//i.test(rawInput) ? rawInput : `https://${rawInput}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    res.json({
      isUrl: true,
      exists: false,
      status: 404,
      normalizedUrl: rawInput,
      reason: 'Malformed URL syntax.',
    });
    return;
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host.startsWith('.') ||
    host.endsWith('.') ||
    host.includes('..') ||
    host.endsWith('.invalid') ||
    host.endsWith('.fake') ||
    host.endsWith('.404') ||
    host.endsWith('.nonexistent') ||
    host.endsWith('.local') ||
    host.endsWith('.test')
  ) {
    res.json({
      isUrl: true,
      exists: false,
      status: 404,
      normalizedUrl: candidate,
      reason: `Host "${host || rawInput}" could not be resolved.`,
    });
    return;
  }

  // Check if pointing to this own host (including Cloud Run dev/shared URLs) with a non-root path
  if (isOwnAppHost(host, req)) {
    if (parsed.pathname !== '/' && parsed.pathname !== '') {
      res.json({
        isUrl: true,
        exists: false,
        status: 404,
        normalizedUrl: candidate,
        reason: `404 Not Found at ${parsed.pathname}`,
      });
      return;
    }
    res.json({
      isUrl: true,
      exists: true,
      status: 200,
      normalizedUrl: candidate,
      title: 'Vesper Search',
    });
    return;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const response = await fetch(candidate, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; VesperSearchBot/1.0)',
        Accept: 'text/html,application/xhtml+xml,*/*',
      },
    });
    clearTimeout(timer);

    if (response.status >= 400) {
      res.json({
        isUrl: true,
        exists: false,
        status: response.status,
        normalizedUrl: candidate,
        reason: `Destination returned HTTP ${response.status} ${response.statusText || 'Error'}.`,
      });
      return;
    }

    let title = extractDomain(candidate);
    let bodyText = '';
    try {
      bodyText = await response.text();
      const match = bodyText.match(/<title[^>]*>([^<]+)<\/title>/i);
      if (match && match[1]) {
        title = decodeBasicEntities(match[1]).trim().slice(0, 120);
      }
    } catch {
      // ignore body read errors if status was ok
    }

    const softReason = isSoft404OrParkedPage(title, bodyText, response.url || candidate);
    if (softReason) {
      res.json({
        isUrl: true,
        exists: false,
        status: 404,
        normalizedUrl: response.url || candidate,
        reason: softReason,
      });
      return;
    }

    res.json({
      isUrl: true,
      exists: true,
      status: response.status,
      normalizedUrl: response.url || candidate,
      title,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unreachable destination';
    res.json({
      isUrl: true,
      exists: false,
      status: 404,
      normalizedUrl: candidate,
      reason: `Could not reach URL (${msg}).`,
    });
  }
});

app.post('/api/search', async (req, res) => {
  const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
  const category = typeof req.body?.category === 'string' ? req.body.category.trim() : 'web';

  if (!query) {
    res.status(400).json({ error: 'Search query cannot be empty.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Search backend requires GEMINI_API_KEY configured in Settings > Secrets.',
    });
    return;
  }

  try {
    const categoryInstruction =
      category === 'news'
        ? 'Focus on recent news, articles, and timely reporting.'
        : category === 'images'
          ? 'Focus on visual guides, photo galleries, and media references.'
          : 'Provide a concise, factual search overview with authoritative web sources.';

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Search query: "${query}". ${categoryInstruction}`,
      config: {
        systemInstruction:
          'You are Vesper Search, a clean factual web search engine. Summarize the best answer clearly in 2-4 crisp sentences grounded in search results. Do not use markdown headers or emojis.',
        tools: [{ googleSearch: {} }],
      },
    });

    const summary = (response.text || '').trim();
    const metadata = response.candidates?.[0]?.groundingMetadata;
    const chunks = metadata?.groundingChunks || [];
    const supports = metadata?.groundingSupports || [];
    const webSearchQueries = metadata?.webSearchQueries || [];

    const snippetByChunkIndex = new Map<number, string>();
    for (const sup of supports) {
      const text = sup.segment?.text?.trim();
      const indices = sup.groundingChunkIndices || [];
      if (text) {
        for (const idx of indices) {
          if (!snippetByChunkIndex.has(idx)) {
            snippetByChunkIndex.set(idx, text);
          }
        }
      }
    }

    const seenUrls = new Set<string>();
    const results: SearchResultItem[] = [];

    chunks.forEach((chunk, index) => {
      const uri = chunk.web?.uri;
      const title = chunk.web?.title;
      if (uri && !seenUrls.has(uri)) {
        seenUrls.add(uri);
        results.push({
          title: title || extractDomain(uri),
          url: uri,
          domain: extractDomain(uri),
          snippet:
            snippetByChunkIndex.get(index) ||
            `Source referenced for "${query}" on ${extractDomain(uri)}.`,
        });
      }
    });

    res.json({
      query,
      category,
      summary,
      results,
      relatedQueries: webSearchQueries.slice(0, 4),
      timestamp: Date.now(),
    });
  } catch (err) {
    const formatted = formatGeminiErrorMessage(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await import('vite');
    const viteServer = await vite.createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(viteServer.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Not built');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vesper Search server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
