export interface Pager {
  recTotal: number;
  recPerPage: number;
  pageTotal?: number;
  pageID: number;
}

export interface ApiResponse {
  [key: string]: unknown;
}

export interface LoginResponse {
  token: string;
}

export interface RequestOptions {
  query?: Record<string, string | number>;
  body?: unknown;
  timeout?: number;
}
