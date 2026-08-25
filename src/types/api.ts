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

export type RequestEndpointBase = 'v1' | 'server';
export type RequestBodyEncoding = 'json' | 'form';
export type RequestResponseType = 'json' | 'web-action';

export interface RequestOptions {
  query?: Record<string, string | number>;
  body?: unknown;
  timeout?: number;
  endpointBase?: RequestEndpointBase;
  bodyEncoding?: RequestBodyEncoding;
  responseType?: RequestResponseType;
}
