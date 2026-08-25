import type { ZentaoClient } from '../api/client.js';
import type {
    ListPagerInfo,
    ModuleActionName,
    ModuleActionOptions,
    ModuleDefinition,
    ResolvedModuleCommand,
    UserConfig,
} from '../types/index.js';
import { filterData, pickFields, pickFieldsSingle, searchData, sortData } from '../utils/data.js';
import { convertHtmlFields, convertHtmlFieldsInArray } from '../utils/html.js';
import { ZentaoError } from '../errors.js';
import { extractPager, extractResult, resolveModuleCommand } from './resolver.js';

export interface ModuleExecutionResult {
    command: ResolvedModuleCommand;
    data: unknown;
    rawResponse: Record<string, unknown>;
    pager?: ListPagerInfo;
    fields?: string[];
    isList: boolean;
}

type BugAction = Record<string, unknown> & {
    id?: unknown;
    action?: unknown;
    actor?: unknown;
    comment?: unknown;
};

type BugCommentVerification = {
    previousActionIDs: Set<string>;
    expectedComment: unknown;
    expectedActors: Set<string>;
};

function normalizeActionActor(value: unknown): string {
    const actor = String(value ?? '');
    const separator = actor.indexOf(':');
    return separator >= 0 ? actor.slice(separator + 1) : actor;
}

function isBugComment(command: ResolvedModuleCommand): boolean {
    return command.module === 'bug'
        && command.action.name === 'comment'
        && command.action.responseType === 'web-action'
        && command.id !== undefined;
}

async function getBugActions(client: ZentaoClient, bugID: number): Promise<BugAction[]> {
    const response = await client.request<Record<string, unknown>>('get', `/bugs/${bugID}`);
    if (!Array.isArray(response.actions)) {
        throw new ZentaoError('E2008', {
            url: `/bugs/${bugID}`,
            status: '200',
            statusText: 'OK',
            serverResponse: '响应中缺少 actions 数组',
        });
    }
    return response.actions.filter((action): action is BugAction => Boolean(action) && typeof action === 'object');
}

async function getCurrentActorNames(client: ZentaoClient): Promise<Set<string>> {
    const response = await client.request<Record<string, unknown>>('get', '/user');
    const nestedProfile = response.profile;
    const profile = nestedProfile && typeof nestedProfile === 'object'
        ? nestedProfile as Record<string, unknown>
        : response;
    const displayedActor = typeof profile.realname === 'string' && profile.realname.length > 0
        ? profile.realname
        : profile.account;
    if (typeof displayedActor !== 'string' || displayedActor.length === 0) {
        throw new ZentaoError('E2008', {
            url: '/user',
            status: '200',
            statusText: 'OK',
            serverResponse: '响应中缺少当前用户的 account/realname',
        });
    }
    return new Set([normalizeActionActor(displayedActor)]);
}

async function findVerifiedBugComment(
    client: ZentaoClient,
    bugID: number,
    verification: BugCommentVerification,
): Promise<BugAction | undefined> {
    const actions = await getBugActions(client, bugID);
    const candidates = actions.filter((action) =>
        action.id !== undefined
        && !verification.previousActionIDs.has(String(action.id))
        && String(action.action ?? '').toLowerCase() === 'commented'
        && action.comment === verification.expectedComment
        && verification.expectedActors.has(normalizeActionActor(action.actor))
    );
    return candidates.length === 1 ? candidates[0] : undefined;
}

function parseFields(fields?: string): string[] | undefined {
    const parsed = fields?.split(',').map((field) => field.trim()).filter(Boolean);
    return parsed && parsed.length > 0 ? parsed : undefined;
}

export async function executeModuleCommand(
    client: ZentaoClient,
    module: ModuleDefinition,
    actionName: ModuleActionName,
    args: string[],
    options: ModuleActionOptions,
    config: UserConfig,
): Promise<ModuleExecutionResult> {
    const command = resolveModuleCommand(module, actionName, options, args);
    return executeResolvedModuleCommand(client, command, options, config);
}

export async function executeResolvedModuleCommand(
    client: ZentaoClient,
    command: ResolvedModuleCommand,
    options: ModuleActionOptions,
    config: UserConfig,
): Promise<ModuleExecutionResult> {
    let commentVerification: BugCommentVerification | undefined;
    if (isBugComment(command)) {
        const actions = await getBugActions(client, command.id!);
        const expectedActors = await getCurrentActorNames(client);
        commentVerification = {
            previousActionIDs: new Set(actions.map((action) => String(action.id))),
            expectedComment: (command.data as Record<string, unknown> | undefined)?.comment,
            expectedActors,
        };
    }

    let rawResponse: Record<string, unknown>;
    let uncertainPostError: ZentaoError | undefined;
    try {
        rawResponse = await client.request(command.action.method, command.path, {
            query: command.query,
            body: command.data,
            endpointBase: command.action.endpointBase,
            bodyEncoding: command.action.bodyEncoding,
            responseType: command.action.responseType,
        }) as Record<string, unknown>;
    } catch (error) {
        if (!commentVerification
            || !(error instanceof ZentaoError)
            || error.code !== '5003') {
            throw error;
        }
        uncertainPostError = error;
        rawResponse = {};
    }

    if (commentVerification && command.id !== undefined) {
        let addedComment: BugAction | undefined;
        try {
            addedComment = await findVerifiedBugComment(client, command.id, commentVerification);
        } catch (error) {
            if (uncertainPostError) throw uncertainPostError;
            throw new ZentaoError('E2011', undefined, {
                cause: (error as Error).message ?? String(error),
            });
        }
        if (!addedComment) {
            if (uncertainPostError) throw uncertainPostError;
            throw new ZentaoError('E2011');
        }
        rawResponse = {
            ...(uncertainPostError
                ? { status: 'success', verifiedAfterUncertainResponse: true }
                : rawResponse),
            verifiedActionID: addedComment.id,
        };
    }
    const fields = parseFields(options.pick);

    if (command.action.type === 'list') {
        let data = extractResult(command.action, rawResponse) as Record<string, unknown>[];
        const pager = extractPager(command.action, rawResponse);

        if (config.htmlToMarkdown !== false) {
            data = convertHtmlFieldsInArray(data);
        }
        if (options.filter?.length) {
            data = filterData(data, options.filter);
        }
        if (options.search?.length) {
            data = searchData(data, options.search, options.searchFields?.split(','));
        }
        if (options.sort) {
            data = sortData(data, options.sort);
        }
        if (options.limit && Number(options.limit) < data.length) {
            data = data.slice(0, Number(options.limit));
        }
        if (fields) {
            data = pickFields(data, fields);
        }

        return { command, data, rawResponse, pager, fields, isList: true };
    }

    if (command.action.type === 'get') {
        let data = (extractResult(command.action, rawResponse) ?? rawResponse) as Record<string, unknown>;
        if (config.htmlToMarkdown !== false) {
            data = convertHtmlFields(data);
        }
        if (fields) {
            data = pickFieldsSingle(data, fields);
        }

        return { command, data, rawResponse, fields, isList: false };
    }

    const data = extractResult(command.action, rawResponse);
    return { command, data, rawResponse, fields, isList: false };
}
