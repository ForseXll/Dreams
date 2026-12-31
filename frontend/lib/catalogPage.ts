import { perPage } from '../config';

export function catalogPage(value?: string | string[]) {
  const page = Number(Array.isArray(value) ? value[0] : value);
  const offset = (page - 1) * perPage;
  return Number.isSafeInteger(page) && page > 0 && offset <= 2147483647 ? page : 1;
}
