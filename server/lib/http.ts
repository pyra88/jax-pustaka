import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ApiRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
  params?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (body: unknown) => ApiResponse | void;
  send?: (body: unknown) => ApiResponse | void;
}

function getAllowedOrigins(): Set<string> {
  const raw = process.env.ALLOWED_ORIGINS || '';
  return new Set(
    raw
      .split(',')
      .map((origin) => origin.trim().replace(/\/$/, ''))
      .filter(Boolean)
  );
}

export function applyCors(req: ApiRequest, res: ApiResponse): boolean {
  const originHeader = req.headers.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  const allowedOrigins = getAllowedOrigins();

  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (origin && allowedOrigins.size > 0 && allowedOrigins.has(origin.replace(/\/$/, ''))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    if ((req.method || '').toUpperCase() === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return true;
    }
  }

  return false;
}

export function sendJson(res: ApiResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export function sendPdf(res: ApiResponse, fileId: string, buffer: Buffer): void {
  const safeHeaderName = fileId.replace(/[^a-zA-Z0-9_.\-]/g, '_');
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${safeHeaderName}"`);
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Length', String(buffer.length));
  res.end(buffer);
}

export function requireMethod(
  req: ApiRequest,
  res: ApiResponse,
  allowedMethods: string[]
): boolean {
  const method = (req.method || 'GET').toUpperCase();
  if (!allowedMethods.includes(method)) {
    res.setHeader('Allow', allowedMethods.join(', '));
    sendJson(res, 405, { error: `Metode ${method} tidak diizinkan pada endpoint ini.` });
    return false;
  }
  return true;
}

export function getRouteParam(req: ApiRequest, name: string): string | undefined {
  const fromParams = req.params?.[name];
  if (fromParams) {
    return Array.isArray(fromParams) ? fromParams[0] : fromParams;
  }

  const fromQuery = req.query?.[name];
  if (fromQuery) {
    return Array.isArray(fromQuery) ? fromQuery[0] : fromQuery;
  }

  if (req.url) {
    const parsedUrl = new URL(req.url, 'http://localhost');
    const queryVal = parsedUrl.searchParams.get(name);
    if (queryVal) return queryVal;
  }

  return undefined;
}

export async function readJsonBody(
  req: ApiRequest,
  maxBytes = 1024 * 1024
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }

  if (typeof req.body === 'string') {
    const trimmed = req.body.trim();
    return trimmed ? (JSON.parse(trimmed) as Record<string, unknown>) : {};
  }

  if (Buffer.isBuffer(req.body)) {
    const text = req.body.toString('utf-8').trim();
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new Error('Ukuran body permintaan melebihi batas maksimal.');
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}
