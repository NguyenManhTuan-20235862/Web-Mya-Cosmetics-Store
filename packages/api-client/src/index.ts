import createClient from 'openapi-fetch';
import type { paths } from './generated.js';

export const api = createClient<paths>({ baseUrl: '', credentials: 'same-origin' });
export type { components, paths } from './generated.js';
