import type { Lang } from './types';

export function fmtUsd(value: number, digits = 2): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  return `${sign}$${abs.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function fmtUsdSigned(value: number, digits = 2): string {
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}$${Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function fmtNum(value: number, digits = 2): string {
  const normalized = Math.abs(value) < 1e-9 ? 0 : value;
  return normalized.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

export function fmtInj(value: number, digits = 7): string {
  if (value === 0) return '0';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

export function fmtCompact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(0)}k`;
  return fmtNum(value);
}

export function shortAddress(address: string): string {
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function shortHash(hash: string): string {
  if (hash.length <= 16) return hash;
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

export function fmtClock(timestamp: number): string {
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const MONTHS: Record<Lang, string[]> = {
  zh: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ja: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
  ko: ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  pt: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
  tr: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'],
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  vi: ['Thg 1', 'Thg 2', 'Thg 3', 'Thg 4', 'Thg 5', 'Thg 6', 'Thg 7', 'Thg 8', 'Thg 9', 'Thg 10', 'Thg 11', 'Thg 12'],
  id: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  hi: ['जन॰', 'फ़र॰', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुल॰', 'अग॰', 'सित॰', 'अक्तू॰', 'नव॰', 'दिस॰'],
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
};

export function fmtDateTime(timestamp: number, lang: Lang = 'zh'): string {
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const month = MONTHS[lang][d.getMonth()];
  switch (lang) {
    case 'en':
      return `${month} ${d.getDate()}, ${hm}`;
    case 'ar':
      return `${d.getDate()} ${month} ${hm}`;
    case 'vi':
    case 'es':
    case 'pt':
    case 'ru':
    case 'hi':
      return `${d.getDate()} ${month}, ${hm}`;
    case 'ko':
      return `${month}${d.getDate()}일 ${hm}`;
    case 'tr':
    case 'fr':
    case 'id':
      return `${d.getDate()} ${month} ${hm}`;
    default:
      return `${month}${d.getDate()}日 ${hm}`;
  }
}

const TIME_ENDED: Record<Lang, string> = {
  zh: '已结束',
  en: 'Ended',
  ja: '終了',
  ko: '종료됨',
  es: 'Finalizada',
  pt: 'Encerrada',
  ru: 'Завершена',
  tr: 'Sona erdi',
  fr: 'Terminée',
  vi: 'Đã kết thúc',
  id: 'Berakhir',
  hi: 'समाप्त',
  ar: 'انتهت',
};

export function timeLeft(expiry: number, lang: Lang = 'zh'): string {
  const diff = expiry - Date.now();
  if (diff <= 0) return TIME_ENDED[lang];
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  switch (lang) {
    case 'en':
      if (days >= 1) return `${days}d left`;
      if (hours >= 1) return `${hours}h left`;
      return '<1h left';
    case 'ja':
      if (days >= 1) return `残り ${days} 日`;
      if (hours >= 1) return `残り ${hours} 時間`;
      return '1 時間未満';
    case 'ko':
      if (days >= 1) return `${days}일 남음`;
      if (hours >= 1) return `${hours}시간 남음`;
      return '1시간 미만';
    case 'es':
      if (days >= 1) return `Quedan ${days} d`;
      if (hours >= 1) return `Quedan ${hours} h`;
      return 'Menos de 1 h';
    case 'pt':
      if (days >= 1) return `Faltam ${days} d`;
      if (hours >= 1) return `Faltam ${hours} h`;
      return 'Menos de 1 h';
    case 'ru':
      if (days >= 1) return `Осталось ${days} дн.`;
      if (hours >= 1) return `Осталось ${hours} ч`;
      return 'Меньше часа';
    case 'tr':
      if (days >= 1) return `${days} gün kaldı`;
      if (hours >= 1) return `${hours} saat kaldı`;
      return '1 saatten az';
    case 'fr':
      if (days >= 1) return `${days} j restants`;
      if (hours >= 1) return `${hours} h restantes`;
      return 'Moins d’1 h';
    case 'id':
      if (days >= 1) return `Sisa ${days} hari`;
      if (hours >= 1) return `Sisa ${hours} jam`;
      return 'Kurang dari 1 jam';
    case 'hi':
      if (days >= 1) return `${days} दिन बाकी`;
      if (hours >= 1) return `${hours} घंटे बाकी`;
      return '1 घंटे से कम';
    case 'ar':
      if (days >= 1) return `متبقٍ ${days} يوم`;
      if (hours >= 1) return `متبقٍ ${hours} ساعة`;
      return 'أقل من ساعة';
    case 'vi':
      if (days >= 1) return `còn ${days} ngày`;
      if (hours >= 1) return `còn ${hours} giờ`;
      return 'dưới 1 giờ';
    default:
      if (days >= 1) return `剩 ${days} 天`;
      if (hours >= 1) return `剩 ${hours} 小时`;
      return '不足 1 小时';
  }
}

export function pct(bps: number): string {
  const value = bps / 100;
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}

export function round(value: number, digits = 6): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function randomHex(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return `0x${Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}
