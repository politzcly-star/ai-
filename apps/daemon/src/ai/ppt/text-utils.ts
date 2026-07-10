import type { PptLanguage } from './types.js';

export function cleanText(value: string, fallback: string, max: number): string {
  const cleaned = value.replace(/\s+/g, ' ').replace(/[{}[\]`]/g, '').trim();
  return (cleaned || fallback).slice(0, max).trim();
}

export function slugify(value: string, fallback: string): string {
  const ascii = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u3400-\u9fff]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return ascii || fallback;
}

export function titleCase(value: string, language: PptLanguage): string {
  if (language === 'zh-CN') return value.trim();
  return value.replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}

export function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function cssFont(value: string): string {
  return value.includes(' ') ? `"${value.replace(/"/g, '')}"` : value.replace(/[^a-zA-Z0-9_-]/g, '');
}
