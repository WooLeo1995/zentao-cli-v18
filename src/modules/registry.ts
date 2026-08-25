import type { ModuleDefinition } from '../types/index.js';

const V1_PAGER = { pageID: 'page', recPerPage: 'limit', recTotal: 'total' } as const;

export const MODULES: ModuleDefinition[] = [
  /* ── product ── */
  {
    name: 'product',
    display: '产品',
    description: '产品管理，支持获取产品列表、获取产品详情、创建产品、修改产品、删除产品',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/products',
        display: '获取产品列表',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'products',
        params: [
          { name: 'status', type: 'string', description: '产品状态', defaultValue: 'all' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/products/{productID}', display: '获取产品详情', resultType: 'object', pathParams: { productID: '产品ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/products', display: '创建产品', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['name', 'code'], properties: {
          name: { type: 'string', description: '产品名称', required: true },
          code: { type: 'string', description: '产品代号', required: true },
          line: { type: 'number', description: '产品线' },
          type: { type: 'string', description: '产品类型', defaultValue: 'normal' },
          desc: { type: 'string', description: '产品描述' },
          acl: { type: 'string', description: '访问控制', defaultValue: 'open' },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/products/{productID}', display: '更新产品', resultType: 'object',
        pathParams: { productID: '产品ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          name: { type: 'string', description: '产品名称' },
          code: { type: 'string', description: '产品代号' },
          desc: { type: 'string', description: '产品描述' },
          status: { type: 'string', description: '产品状态' },
        } } },
      },
      { name: 'delete', type: 'delete', method: 'delete', path: '/products/{productID}', display: '删除产品', resultType: 'text', pathParams: { productID: '产品ID' }, render: 'action' },
    ],
  },

  /* ── project ── */
  {
    name: 'project',
    display: '项目',
    description: '项目管理，支持获取项目列表、获取项目详情、创建项目、修改项目、删除项目',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/projects',
        display: '获取项目列表',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'projects',
        params: [
          { name: 'status', type: 'string', description: '项目状态', defaultValue: 'all' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/projects/{projectID}', display: '获取项目详情', resultType: 'object', pathParams: { projectID: '项目ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/projects', display: '创建项目', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['name', 'code', 'begin', 'end'], properties: {
          name: { type: 'string', description: '项目名称', required: true },
          code: { type: 'string', description: '项目代号', required: true },
          begin: { type: 'string', description: '开始日期 (YYYY-MM-DD)', required: true },
          end: { type: 'string', description: '结束日期 (YYYY-MM-DD)', required: true },
          desc: { type: 'string', description: '项目描述' },
          acl: { type: 'string', description: '访问控制', defaultValue: 'open' },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/projects/{projectID}', display: '更新项目', resultType: 'object',
        pathParams: { projectID: '项目ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          name: { type: 'string', description: '项目名称' },
          begin: { type: 'string', description: '开始日期' },
          end: { type: 'string', description: '结束日期' },
          status: { type: 'string', description: '项目状态' },
          desc: { type: 'string', description: '项目描述' },
        } } },
      },
      { name: 'delete', type: 'delete', method: 'delete', path: '/projects/{projectID}', display: '删除项目', resultType: 'text', pathParams: { projectID: '项目ID' }, render: 'action' },
    ],
  },

  /* ── execution ── */
  {
    name: 'execution',
    display: '执行',
    description: '执行（迭代/冲刺）管理，支持获取执行列表、获取执行详情、创建执行、修改执行、删除执行',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/executions',
        display: '获取执行列表',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'executions',
        params: [
          { name: 'status', type: 'string', description: '执行状态', defaultValue: 'all' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/executions/{executionID}', display: '获取执行详情', resultType: 'object', pathParams: { executionID: '执行ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/executions', display: '创建执行', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['project', 'name', 'code', 'begin', 'end', 'days'], properties: {
          project: { type: 'number', description: '所属项目ID', required: true },
          name: { type: 'string', description: '执行名称', required: true },
          code: { type: 'string', description: '执行代号', required: true },
          begin: { type: 'string', description: '开始日期 (YYYY-MM-DD)', required: true },
          end: { type: 'string', description: '结束日期 (YYYY-MM-DD)', required: true },
          days: { type: 'number', description: '可用工作日', required: true },
          desc: { type: 'string', description: '执行描述' },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/executions/{executionID}', display: '更新执行', resultType: 'object',
        pathParams: { executionID: '执行ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          name: { type: 'string', description: '执行名称' },
          begin: { type: 'string', description: '开始日期' },
          end: { type: 'string', description: '结束日期' },
          status: { type: 'string', description: '执行状态' },
        } } },
      },
      { name: 'delete', type: 'delete', method: 'delete', path: '/executions/{executionID}', display: '删除执行', resultType: 'text', pathParams: { executionID: '执行ID' }, render: 'action' },
    ],
  },

  /* ── story ── */
  {
    name: 'story',
    display: '需求',
    description: '需求管理，支持获取产品下的需求列表、获取需求详情、创建需求、修改需求、删除需求',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/stories',
        display: '获取需求列表（需指定 --product）',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'stories',
        params: [
          { name: 'product', type: 'number', description: '产品ID（必填）', required: true },
          { name: 'status', type: 'string', description: '需求状态', defaultValue: 'all' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/stories/{storyID}', display: '获取需求详情', resultType: 'object', pathParams: { storyID: '需求ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/stories', display: '创建需求', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['product', 'title'], properties: {
          product: { type: 'number', description: '产品ID', required: true },
          title: { type: 'string', description: '需求标题', required: true },
          spec: { type: 'string', description: '需求描述' },
          pri: { type: 'number', description: '优先级 (1-4)', defaultValue: 3 },
          category: { type: 'string', description: '需求类别', defaultValue: 'feature' },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/stories/{storyID}', display: '更新需求', resultType: 'object',
        pathParams: { storyID: '需求ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          title: { type: 'string', description: '需求标题' },
          spec: { type: 'string', description: '需求描述' },
          pri: { type: 'number', description: '优先级' },
          stage: { type: 'string', description: '需求阶段' },
        } } },
      },
      { name: 'delete', type: 'delete', method: 'delete', path: '/stories/{storyID}', display: '删除需求', resultType: 'text', pathParams: { storyID: '需求ID' }, render: 'action' },
    ],
  },

  /* ── bug ── */
  {
    name: 'bug',
    display: 'Bug',
    description: 'Bug管理，支持获取产品下的Bug列表、获取Bug详情、创建Bug、修改Bug、删除Bug、解决Bug、关闭Bug、激活Bug、添加Bug备注',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/bugs',
        display: '获取Bug列表（需指定 --product）',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'bugs',
        params: [
          { name: 'product', type: 'number', description: '产品ID（必填）', required: true },
          { name: 'status', type: 'string', description: 'Bug状态', defaultValue: 'all' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/bugs/{bugID}', display: '获取Bug详情', resultType: 'object', pathParams: { bugID: 'Bug ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/bugs', display: '创建Bug', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['product', 'title', 'openedBuild'], properties: {
          product: { type: 'number', description: '产品ID', required: true },
          title: { type: 'string', description: 'Bug标题', required: true },
          openedBuild: { type: 'string', description: '影响版本（如 trunk）', required: true },
          pri: { type: 'number', description: '优先级 (1-4)', defaultValue: 3 },
          severity: { type: 'number', description: '严重程度 (1-4)', defaultValue: 3 },
          type: { type: 'string', description: 'Bug类型', defaultValue: 'codeerror' },
          assignedTo: { type: 'string', description: '指派给' },
          steps: { type: 'string', description: '重现步骤' },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/bugs/{bugID}', display: '更新Bug', resultType: 'object',
        pathParams: { bugID: 'Bug ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          title: { type: 'string', description: 'Bug标题' },
          assignedTo: { type: 'string', description: '指派给' },
          pri: { type: 'number', description: '优先级' },
          severity: { type: 'number', description: '严重程度' },
          steps: { type: 'string', description: '重现步骤' },
        } } },
      },
      { name: 'delete', type: 'delete', method: 'delete', path: '/bugs/{bugID}', display: '删除Bug', resultType: 'text', pathParams: { bugID: 'Bug ID' }, render: 'action' },
      {
        name: 'resolve', type: 'action', method: 'put', path: '/bugs/{bugID}/resolve', display: '解决Bug', resultType: 'text',
        pathParams: { bugID: 'Bug ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          resolution: { type: 'string', description: '解决方案', defaultValue: 'fixed' },
          resolvedBuild: { type: 'string', description: '解决版本', defaultValue: 'trunk' },
        } } },
        render: 'action',
      },
      { name: 'close', type: 'action', method: 'put', path: '/bugs/{bugID}/close', display: '关闭Bug', resultType: 'text', pathParams: { bugID: 'Bug ID' }, render: 'action' },
      { name: 'activate', type: 'action', method: 'put', path: '/bugs/{bugID}/activate', display: '激活Bug', resultType: 'text', pathParams: { bugID: 'Bug ID' }, render: 'action' },
      {
        name: 'comment',
        type: 'action',
        method: 'post',
        path: '/action-comment-bug-{bugID}.html',
        endpointBase: 'server',
        bodyEncoding: 'form',
        responseType: 'web-action',
        display: '添加Bug备注',
        description: '新增纯 Commented 备注，不修改Bug状态、负责人或指派时间',
        resultType: 'object',
        pathParams: { bugID: 'Bug ID' },
        requestBody: {
          type: 'object',
          required: true,
          schema: {
            type: 'object',
            required: ['comment'],
            additionalProperties: false,
            properties: {
              comment: {
                type: 'string',
                minLength: 1,
                not: { enum: ['0'] },
                description: '非空备注内容',
                required: true,
              },
            },
          },
        },
        render: 'action',
      },
    ],
  },

  /* ── task ── */
  {
    name: 'task',
    display: '任务',
    description: '任务管理，支持获取执行下的任务列表、获取任务详情、创建任务、修改任务、删除任务、完成任务、关闭任务',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/tasks',
        display: '获取任务列表',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'tasks',
        params: [
          { name: 'execution', type: 'number', description: '执行ID（按执行筛选）' },
          { name: 'status', type: 'string', description: '任务状态', defaultValue: 'all' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/tasks/{taskID}', display: '获取任务详情', resultType: 'object', pathParams: { taskID: '任务ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/executions/{executionID}/tasks', display: '创建任务', resultType: 'object',
        pathParams: { executionID: '执行ID' },
        requestBody: { type: 'object', schema: { type: 'object', required: ['name', 'assignedTo'], properties: {
          name: { type: 'string', description: '任务名称', required: true },
          assignedTo: { type: 'string', description: '指派给', required: true },
          type: { type: 'string', description: '任务类型', defaultValue: 'devel' },
          pri: { type: 'number', description: '优先级 (1-4)', defaultValue: 3 },
          estimate: { type: 'number', description: '预计工时' },
          estStarted: { type: 'string', description: '预计开始日期 (YYYY-MM-DD)' },
          deadline: { type: 'string', description: '截止日期 (YYYY-MM-DD)' },
          desc: { type: 'string', description: '任务描述' },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/tasks/{taskID}', display: '更新任务', resultType: 'object',
        pathParams: { taskID: '任务ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          name: { type: 'string', description: '任务名称' },
          assignedTo: { type: 'string', description: '指派给' },
          pri: { type: 'number', description: '优先级' },
          estimate: { type: 'number', description: '预计工时' },
          deadline: { type: 'string', description: '截止日期' },
        } } },
      },
      { name: 'delete', type: 'delete', method: 'delete', path: '/tasks/{taskID}', display: '删除任务', resultType: 'text', pathParams: { taskID: '任务ID' }, render: 'action' },
      { name: 'finish', type: 'action', method: 'put', path: '/tasks/{taskID}/finish', display: '完成任务', resultType: 'text', pathParams: { taskID: '任务ID' }, render: 'action' },
      { name: 'close', type: 'action', method: 'put', path: '/tasks/{taskID}/close', display: '关闭任务', resultType: 'text', pathParams: { taskID: '任务ID' }, render: 'action' },
    ],
  },

  /* ── testcase ── */
  {
    name: 'testcase',
    display: '测试用例',
    description: '测试用例管理，支持获取产品下的测试用例列表、获取测试用例详情、创建测试用例、修改测试用例、删除测试用例',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/testcases',
        display: '获取测试用例列表（需指定 --product）',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'testcases',
        params: [
          { name: 'product', type: 'number', description: '产品ID（必填）', required: true },
          { name: 'status', type: 'string', description: '用例状态', defaultValue: 'all' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/testcases/{caseID}', display: '获取测试用例详情', resultType: 'object', pathParams: { caseID: '用例ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/testcases', display: '创建测试用例', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['product', 'title'], properties: {
          product: { type: 'number', description: '产品ID', required: true },
          title: { type: 'string', description: '用例标题', required: true },
          type: { type: 'string', description: '用例类型', defaultValue: 'feature' },
          pri: { type: 'number', description: '优先级 (1-4)', defaultValue: 3 },
          precondition: { type: 'string', description: '前置条件' },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/testcases/{caseID}', display: '更新测试用例', resultType: 'object',
        pathParams: { caseID: '用例ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          title: { type: 'string', description: '用例标题' },
          pri: { type: 'number', description: '优先级' },
          type: { type: 'string', description: '用例类型' },
        } } },
      },
      { name: 'delete', type: 'delete', method: 'delete', path: '/testcases/{caseID}', display: '删除测试用例', resultType: 'text', pathParams: { caseID: '用例ID' }, render: 'action' },
    ],
  },

  /* ── testtask ── */
  {
    name: 'testtask',
    display: '测试单',
    description: '测试单管理，支持获取测试单列表、获取测试单详情、创建测试单',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/testtasks',
        display: '获取测试单列表',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'testtasks',
        params: [
          { name: 'product', type: 'number', description: '产品ID' },
          { name: 'status', type: 'string', description: '测试单状态', defaultValue: 'all' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/testtasks/{testtaskID}', display: '获取测试单详情', resultType: 'object', pathParams: { testtaskID: '测试单ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/testtasks', display: '创建测试单', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['project', 'product', 'execution', 'build'], properties: {
          project: { type: 'number', description: '项目ID', required: true },
          product: { type: 'number', description: '产品ID', required: true },
          execution: { type: 'number', description: '执行ID', required: true },
          build: { type: 'number', description: '版本ID', required: true },
          name: { type: 'string', description: '测试单名称' },
        } } },
      },
    ],
  },

  /* ── productplan ── */
  {
    name: 'productplan',
    display: '产品计划',
    description: '产品计划管理，支持获取产品计划列表、获取产品计划详情、创建产品计划、修改产品计划',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/productplans',
        display: '获取产品计划列表（需指定 --product）',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'productplans',
        params: [
          { name: 'product', type: 'number', description: '产品ID（必填）', required: true },
          { name: 'status', type: 'string', description: '计划状态', defaultValue: 'all' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/productplans/{planID}', display: '获取产品计划详情', resultType: 'object', pathParams: { planID: '计划ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/productplans', display: '创建产品计划', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['product', 'title', 'begin', 'end'], properties: {
          product: { type: 'number', description: '产品ID', required: true },
          title: { type: 'string', description: '计划标题', required: true },
          begin: { type: 'string', description: '开始日期 (YYYY-MM-DD)', required: true },
          end: { type: 'string', description: '结束日期 (YYYY-MM-DD)', required: true },
          desc: { type: 'string', description: '计划描述' },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/productplans/{planID}', display: '更新产品计划', resultType: 'object',
        pathParams: { planID: '计划ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          title: { type: 'string', description: '计划标题' },
          begin: { type: 'string', description: '开始日期' },
          end: { type: 'string', description: '结束日期' },
          status: { type: 'string', description: '计划状态' },
        } } },
      },
    ],
  },

  /* ── release ── */
  {
    name: 'release',
    display: '发布',
    description: '发布管理，支持获取发布列表、获取发布详情、创建发布、修改发布',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/releases',
        display: '获取发布列表（需指定 --product）',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'releases',
        params: [
          { name: 'product', type: 'number', description: '产品ID（必填）', required: true },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/releases/{releaseID}', display: '获取发布详情', resultType: 'object', pathParams: { releaseID: '发布ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/releases', display: '创建发布', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['product', 'name', 'build', 'date'], properties: {
          product: { type: 'number', description: '产品ID', required: true },
          name: { type: 'string', description: '发布名称', required: true },
          build: { type: 'string', description: '关联版本', required: true },
          date: { type: 'string', description: '发布日期 (YYYY-MM-DD)', required: true },
          desc: { type: 'string', description: '发布说明' },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/releases/{releaseID}', display: '更新发布', resultType: 'object',
        pathParams: { releaseID: '发布ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          name: { type: 'string', description: '发布名称' },
          date: { type: 'string', description: '发布日期' },
          desc: { type: 'string', description: '发布说明' },
        } } },
      },
    ],
  },

  /* ── build ── */
  {
    name: 'build',
    display: '版本',
    description: '版本（构建）管理，支持获取版本列表、获取版本详情、创建版本',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/builds',
        display: '获取版本列表（需指定 --product）',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'builds',
        params: [
          { name: 'product', type: 'number', description: '产品ID（必填）', required: true },
          { name: 'execution', type: 'number', description: '执行ID' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/builds/{buildID}', display: '获取版本详情', resultType: 'object', pathParams: { buildID: '版本ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/builds', display: '创建版本', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['product', 'name', 'date'], properties: {
          product: { type: 'number', description: '产品ID', required: true },
          execution: { type: 'number', description: '执行ID' },
          name: { type: 'string', description: '版本名称', required: true },
          date: { type: 'string', description: '版本日期 (YYYY-MM-DD)', required: true },
          desc: { type: 'string', description: '版本说明' },
        } } },
      },
    ],
  },

  /* ── user ── */
  {
    name: 'user',
    display: '用户',
    description: '用户管理，支持获取用户列表、获取用户详情、创建用户、修改用户',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/users',
        display: '获取用户列表',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'users',
        params: [
          { name: 'browse', type: 'string', description: '浏览类型', defaultValue: 'inside' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/users/{userID}', display: '获取用户详情', resultType: 'object', pathParams: { userID: '用户ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/users', display: '创建用户', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['account', 'password', 'realname'], properties: {
          account: { type: 'string', description: '用户名', required: true },
          password: { type: 'string', description: '密码', required: true },
          realname: { type: 'string', description: '真实姓名', required: true },
          email: { type: 'string', description: '邮箱' },
          role: { type: 'string', description: '角色' },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/users/{userID}', display: '更新用户', resultType: 'object',
        pathParams: { userID: '用户ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          realname: { type: 'string', description: '真实姓名' },
          email: { type: 'string', description: '邮箱' },
          mobile: { type: 'string', description: '手机' },
          role: { type: 'string', description: '角色' },
        } } },
      },
    ],
  },

  /* ── department ── */
  {
    name: 'department',
    display: '部门',
    description: '部门管理，支持获取部门列表、获取部门详情',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/departments',
        display: '获取部门列表',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'departments',
        params: [
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 100 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/departments/{deptID}', display: '获取部门详情', resultType: 'object', pathParams: { deptID: '部门ID' } },
    ],
  },

  /* ── todo ── */
  {
    name: 'todo',
    display: '待办',
    description: '待办事项管理，支持获取待办列表、获取待办详情、创建待办、修改待办、删除待办',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/todos',
        display: '获取待办列表',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'todos',
        params: [
          { name: 'status', type: 'string', description: '待办状态', defaultValue: 'all' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/todos/{todoID}', display: '获取待办详情', resultType: 'object', pathParams: { todoID: '待办ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/todos', display: '创建待办', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['name', 'date'], properties: {
          name: { type: 'string', description: '待办名称', required: true },
          date: { type: 'string', description: '日期 (YYYY-MM-DD)', required: true },
          type: { type: 'string', description: '待办类型', defaultValue: 'custom' },
          pri: { type: 'number', description: '优先级', defaultValue: 3 },
          desc: { type: 'string', description: '描述' },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/todos/{todoID}', display: '更新待办', resultType: 'object',
        pathParams: { todoID: '待办ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          name: { type: 'string', description: '待办名称' },
          date: { type: 'string', description: '日期' },
          status: { type: 'string', description: '状态' },
        } } },
      },
      { name: 'delete', type: 'delete', method: 'delete', path: '/todos/{todoID}', display: '删除待办', resultType: 'text', pathParams: { todoID: '待办ID' }, render: 'action' },
    ],
  },

  /* ── feedback ── */
  {
    name: 'feedback',
    display: '反馈',
    description: '反馈管理，支持获取反馈列表、获取反馈详情、创建反馈、修改反馈',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/feedbacks',
        display: '获取反馈列表',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'feedbacks',
        params: [
          { name: 'status', type: 'string', description: '反馈状态', defaultValue: 'all' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/feedbacks/{feedbackID}', display: '获取反馈详情', resultType: 'object', pathParams: { feedbackID: '反馈ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/feedbacks', display: '创建反馈', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['title'], properties: {
          title: { type: 'string', description: '反馈标题', required: true },
          content: { type: 'string', description: '反馈内容' },
          type: { type: 'string', description: '反馈类型', defaultValue: 'bug' },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/feedbacks/{feedbackID}', display: '更新反馈', resultType: 'object',
        pathParams: { feedbackID: '反馈ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          title: { type: 'string', description: '反馈标题' },
          status: { type: 'string', description: '反馈状态' },
        } } },
      },
    ],
  },

  /* ── ticket ── */
  {
    name: 'ticket',
    display: '工单',
    description: '工单管理，支持获取工单列表、获取工单详情、创建工单、修改工单',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/tickets',
        display: '获取工单列表',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'tickets',
        params: [
          { name: 'status', type: 'string', description: '工单状态', defaultValue: 'all' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/tickets/{ticketID}', display: '获取工单详情', resultType: 'object', pathParams: { ticketID: '工单ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/tickets', display: '创建工单', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['title'], properties: {
          title: { type: 'string', description: '工单标题', required: true },
          content: { type: 'string', description: '工单内容' },
          pri: { type: 'number', description: '优先级', defaultValue: 3 },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/tickets/{ticketID}', display: '更新工单', resultType: 'object',
        pathParams: { ticketID: '工单ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          title: { type: 'string', description: '工单标题' },
          status: { type: 'string', description: '工单状态' },
        } } },
      },
    ],
  },

  /* ── file ── */
  {
    name: 'file',
    display: '附件',
    description: '附件管理，支持获取附件列表、获取附件详情、删除附件',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/files',
        display: '获取附件列表',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'files',
        params: [
          { name: 'objectType', type: 'string', description: '对象类型（如 bug, story, task）' },
          { name: 'objectID', type: 'number', description: '对象ID' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/files/{fileID}', display: '获取附件详情', resultType: 'object', pathParams: { fileID: '附件ID' } },
      { name: 'delete', type: 'delete', method: 'delete', path: '/files/{fileID}', display: '删除附件', resultType: 'text', pathParams: { fileID: '附件ID' }, render: 'action' },
    ],
  },

  /* ── program ── */
  {
    name: 'program',
    display: '项目集',
    description: '项目集管理，支持获取项目集列表、获取项目集详情、创建项目集、修改项目集',
    actions: [
      {
        name: 'list', type: 'list', method: 'get', path: '/programs',
        display: '获取项目集列表',
        resultType: 'list', pagerGetter: V1_PAGER, resultGetter: 'programs',
        params: [
          { name: 'status', type: 'string', description: '项目集状态', defaultValue: 'all' },
          { name: 'order', type: 'string', description: '排序', defaultValue: 'id_desc' },
          { name: 'limit', type: 'number', description: '每页条数', defaultValue: 20 },
          { name: 'page', type: 'number', description: '页码', defaultValue: 1 },
        ],
      },
      { name: 'get', type: 'get', method: 'get', path: '/programs/{programID}', display: '获取项目集详情', resultType: 'object', pathParams: { programID: '项目集ID' } },
      {
        name: 'create', type: 'create', method: 'post', path: '/programs', display: '创建项目集', resultType: 'object',
        requestBody: { type: 'object', schema: { type: 'object', required: ['name', 'code'], properties: {
          name: { type: 'string', description: '项目集名称', required: true },
          code: { type: 'string', description: '项目集代号', required: true },
          begin: { type: 'string', description: '开始日期 (YYYY-MM-DD)' },
          end: { type: 'string', description: '结束日期 (YYYY-MM-DD)' },
          desc: { type: 'string', description: '项目集描述' },
        } } },
      },
      {
        name: 'update', type: 'update', method: 'put', path: '/programs/{programID}', display: '更新项目集', resultType: 'object',
        pathParams: { programID: '项目集ID' },
        requestBody: { type: 'object', schema: { type: 'object', properties: {
          name: { type: 'string', description: '项目集名称' },
          status: { type: 'string', description: '项目集状态' },
          desc: { type: 'string', description: '项目集描述' },
        } } },
      },
    ],
  },
];
