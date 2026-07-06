/**
 * Alipay F2F + WeChat Pay Native integration.
 * Uses Node.js built-in `node:crypto` and the existing `undici` HTTP client.
 * No external payment SDK dependencies required.
 */
import { createHmac, createSign, createVerify, randomUUID, timingSafeEqual } from 'node:crypto';
import type { PaymentConfig } from './db.js';

const ALIPAY_GATEWAY = 'https://openapi.alipay.com/gateway.do';
const WECHAT_GATEWAY = 'https://api.mch.weixin.qq.com/pay/unifiedorder';

export type PaymentGatewayProvider = 'alipay' | 'wechat';

export class PaymentGatewayError extends Error {
  readonly provider: PaymentGatewayProvider;
  readonly gateway: Record<string, string>;

  constructor(provider: PaymentGatewayProvider, gateway: Record<string, string>, fallbackMessage: string) {
    const summary = Object.entries(gateway)
      .map(([key, value]) => `${key}=${value}`)
      .join(', ');
    super(`${provider} gateway error: ${summary || fallbackMessage}`);
    this.name = 'PaymentGatewayError';
    this.provider = provider;
    this.gateway = gateway;
    Object.setPrototypeOf(this, PaymentGatewayError.prototype);
  }
}

function redactSensitiveFragments(value: string): string {
  return value.replace(
    /\b(app_?id|appid|mch_?id|sign|key)\b\s*[:=]\s*[^,\s&;]+/gi,
    '$1=[redacted]',
  );
}

function sanitizeGatewayValue(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const text = redactSensitiveFragments(String(value).replace(/[\r\n\t]+/g, ' ').trim());
  return text ? text.slice(0, 500) : undefined;
}

function pickGatewayFields<T extends string>(
  source: Partial<Record<T, unknown>> | undefined,
  fields: readonly T[],
): Record<T, string> {
  const result = {} as Record<T, string>;
  if (!source) return result;
  for (const field of fields) {
    const value = sanitizeGatewayValue(source[field]);
    if (value !== undefined) result[field] = value;
  }
  return result;
}

// ---------- Alipay helpers ----------

function rsaSign(
  privateKey: string,
  signContent: string,
): string {
  const sign = createSign('RSA-SHA256');
  sign.update(signContent);
  return sign.sign(privateKey, 'base64');
}

function alipaySign(
  params: Record<string, string>,
  privateKey: string,
): string {
  return rsaSign(privateKey, buildAlipaySignContent(params));
}

function buildAlipaySignContent(params: Record<string, string>): string {
  return Object.keys(params)
    .filter((k) => k !== 'sign' && params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
}

export function verifyAlipayNotify(
  params: Record<string, string>,
  publicKey: string,
): boolean {
  const sign = params.sign;
  if (!sign) return false;
  const verifier = createVerify('RSA-SHA256');
  verifier.update(buildAlipaySignContent(params));
  return verifier.verify(publicKey, sign, 'base64');
}

function buildAlipayRequest(
  method: string,
  bizContent: Record<string, unknown>,
  appId: string,
  privateKey: string,
  notifyUrl: string,
): Record<string, string> {
  const timestamp = new Date().toISOString().replace(/\.\d{3}Z$/, '').replace('T', ' ');
  const params: Record<string, string> = {
    app_id: appId,
    method,
    charset: 'utf-8',
    sign_type: 'RSA2',
    timestamp,
    version: '1.0',
    notify_url: notifyUrl,
    biz_content: JSON.stringify(bizContent),
  };
  params.sign = alipaySign(params, privateKey);
  return params;
}

// ---------- WeChat Pay helpers ----------

function wechatSign(
  params: Record<string, string>,
  apiKey: string,
): string {
  const sorted = Object.keys(params)
    .filter((k) => k !== 'sign' && params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  const signStr = `${sorted}&key=${apiKey}`;
  return createHmac('sha256', apiKey).update(signStr).digest('hex').toUpperCase();
}

export function parseWechatXml(xml: string): Record<string, string> {
  const result: Record<string, string> = {};
  const body = xml
    .replace(/^\s*<\?xml[^>]*>\s*/i, '')
    .replace(/^\s*<xml>\s*/i, '')
    .replace(/\s*<\/xml>\s*$/i, '');
  const matches = body.matchAll(/<(\w+)>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/\1>/g);
  for (const m of matches) {
    const key = m[1];
    const value = m[2];
    if (key && key !== 'xml' && value !== undefined) result[key] = value;
  }
  return result;
}

export function verifyWechatNotify(
  params: Record<string, string>,
  apiKey: string,
): boolean {
  const expected = params.sign;
  if (!expected) return false;
  const actual = wechatSign(params, apiKey);
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function buildWechatRequest(
  params: Record<string, string>,
  apiKey: string,
): string {
  const signed = { ...params, sign: wechatSign(params, apiKey) };
  const xmlParts = Object.entries(signed)
    .map(([k, v]) => `<${k}><![CDATA[${v}]]></${k}>`)
    .join('');
  return `<xml>${xmlParts}</xml>`;
}

function formatWechatTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const beijingTime = new Date(date.getTime() + 8 * 60 * 60_000);
  return [
    beijingTime.getUTCFullYear(),
    pad(beijingTime.getUTCMonth() + 1),
    pad(beijingTime.getUTCDate()),
    pad(beijingTime.getUTCHours()),
    pad(beijingTime.getUTCMinutes()),
    pad(beijingTime.getUTCSeconds()),
  ].join('');
}

// ---------- Public API ----------

export interface AlipayQRResult {
  qrCode: string; // Alipay-format payment token
  tradeNo: string;
}

export interface WechatQRResult {
  codeUrl: string; // weixin://... URL
  prepayId: string;
  mwebUrl?: string; // mobile redirect URL
}

/**
 * Create an Alipay F2F barcode trade and return a payment token.
 * The token can be converted to a QR code on the frontend via:
 *   `https://qr.alipay.com/${token}` or the Alipay app deep link.
 */
export async function createAlipayTrade(
  orderId: string,
  amount: number,
  subject: string,
  config: PaymentConfig,
  notifyUrl: string,
): Promise<AlipayQRResult> {
  if (!config.alipayAppId || !config.alipayPrivateKey || !config.alipayPublicKey) {
    throw new Error('Alipay is not configured');
  }
  const bizContent: Record<string, unknown> = {
    out_trade_no: orderId,
    total_amount: amount.toFixed(2),
    subject,
    product_code: 'FACE_TO_FACE_PAYMENT',
    store_id: 'DEFAULT',
  };
  const params = buildAlipayRequest(
    'alipay.trade.precreate',
    bizContent,
    config.alipayAppId,
    config.alipayPrivateKey,
    notifyUrl,
  );

  const resp = await fetch(ALIPAY_GATEWAY, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8' },
    body: new URLSearchParams(params).toString(),
  });
  const data = await resp.json() as {
    alipay_trade_precreate_response?: {
      qr_code?: string;
      out_trade_no?: string;
      code?: string;
      msg?: string;
      sub_code?: string;
      sub_msg?: string;
    };
    sign?: string;
  };

  const r = data.alipay_trade_precreate_response;
  if (!r || r.code !== '10000') {
    throw new PaymentGatewayError(
      'alipay',
      pickGatewayFields(r, ['code', 'msg', 'sub_code', 'sub_msg']),
      'Alipay precreate failed',
    );
  }
  return {
    qrCode: r.qr_code ?? '',
    tradeNo: r.out_trade_no ?? orderId,
  };
}

/**
 * Create a WeChat Pay unified order and return a code_url for QR display.
 */
export async function createWechatPayTrade(
  orderId: string,
  amount: number,
  subject: string,
  config: PaymentConfig,
  notifyUrl: string,
): Promise<WechatQRResult> {
  if (!config.wechatMchId || !config.wechatApiKey || !config.wechatAppId) {
    throw new Error('WeChat Pay is not configured');
  }
  const params: Record<string, string> = {
    appid: config.wechatAppId,
    mch_id: config.wechatMchId,
    nonce_str: randomUUID().replace(/-/g, ''),
    body: subject,
    out_trade_no: orderId,
    total_fee: String(amount),
    spbill_create_ip: '0.0.0.0',
    notify_url: notifyUrl,
    trade_type: 'NATIVE',
    sign_type: 'HMAC-SHA256',
    time_expire: formatWechatTime(new Date(Date.now() + 30 * 60_000)),
  };

  const xmlBody = buildWechatRequest(params, config.wechatApiKey);

  const resp = await fetch(WECHAT_GATEWAY, {
    method: 'POST',
    body: xmlBody,
    headers: { 'Content-Type': 'text/xml' },
  });
  const xmlText = await resp.text() as string;

  const r = parseWechatXml(xmlText);
  if (r.return_code !== 'SUCCESS' || r.result_code !== 'SUCCESS') {
    throw new PaymentGatewayError(
      'wechat',
      pickGatewayFields(r, ['return_code', 'result_code', 'err_code', 'err_code_des', 'return_msg']),
      'WeChat unifiedorder failed',
    );
  }
  const result: WechatQRResult = {
    codeUrl: r.code_url as string,
    prepayId: r.prepay_id as string,
  };
  if (r.mweb_url) {
    result.mwebUrl = r.mweb_url as string;
  }
  return result;
}
