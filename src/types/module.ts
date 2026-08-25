import type { Pager, RequestBodyEncoding, RequestEndpointBase, RequestResponseType } from './api.js';
import type { OutputFormat } from './config.js';

export type ModuleActionType = 'list' | 'get' | 'create' | 'update' | 'delete' | 'action';
export type ModuleActionMethod = 'get' | 'put' | 'post' | 'delete';
export type ModuleActionName = ModuleActionType | (string & {});
export type ModuleActionParamOption = { value: unknown; label: string };

export interface ModuleActionParam {
  name: string;
  description?: string;
  required?: boolean;
  defaultValue?: unknown;
  type?: 'string' | 'number' | 'boolean';
  options?: ModuleActionParamOption[];
}

export type ModuleActionResultType = 'text' | 'object' | 'list';
export type ListPagerInfo = Pager;

export interface ModuleActionRequestBody {
  type?: 'object' | 'string';
  required?: boolean;
  schema: Record<string, unknown>;
  example?: unknown;
}

export type ModuleActionResultRenderType = OutputFormat;
export type ModuleActionResultRender = (result: unknown, type: ModuleActionResultRenderType, action: ModuleAction) => string;

export interface ModuleAction {
  name: ModuleActionName;
  type: ModuleActionType;
  display?: string;
  description?: string;
  method: ModuleActionMethod;
  path: string;
  endpointBase?: RequestEndpointBase;
  bodyEncoding?: RequestBodyEncoding;
  responseType?: RequestResponseType;
  pathParams?: Record<string, string | Omit<ModuleActionParam, 'name'>>;
  params?: ModuleActionParam[];
  requestBody?: ModuleActionRequestBody;
  resultType: ModuleActionResultType;
  pagerGetter?: string | Partial<Record<keyof ListPagerInfo, string>> | ((data: unknown, params: Record<string, unknown>) => ListPagerInfo);
  resultGetter?: string | Record<string, string> | ((data: unknown, params: Record<string, unknown>) => unknown);
  render?: string | ModuleActionResultRender | Record<ModuleActionResultRenderType, ModuleActionResultRender>;
}

export type ModuleName = 'user' | 'program' | 'product' | 'project' | 'execution' |
  'productplan' | 'story' | 'bug' | 'testcase' | 'task' | 'feedback' | 'ticket' |
  'build' | 'testtask' | 'release' | 'file' | 'department' | 'todo' | (string & {});

export interface ModuleDefinition {
  name: ModuleName;
  display?: string;
  description?: string;
  actions: ModuleAction[];
}

export interface ResolvedModuleCommand {
  module: string;
  action: ModuleAction;
  params: Record<string, unknown>;
  path: string;
  query?: Record<string, string | number>;
  data?: string | Record<string, unknown>;
  id?: number;
}

export interface ModuleActionOptions {
  id?: string;
  pick?: string;
  filter?: string[];
  sort?: string;
  search?: string[];
  searchFields?: string;
  page?: string;
  recPerPage?: string;
  all?: boolean;
  limit?: string;
  data?: string;
  params?: string;
  options?: string;
  yes?: boolean;
  silent?: boolean;
  batchFailFast?: boolean;
  product?: string;
  project?: string;
  execution?: string;
  format?: OutputFormat;
  insecure?: boolean;
  timeout?: number;
}

export interface GlobalOptions {
  format?: OutputFormat;
  silent?: boolean;
  insecure?: boolean;
  timeout?: number;
  config?: string;
  machineReadable?: boolean;
}
