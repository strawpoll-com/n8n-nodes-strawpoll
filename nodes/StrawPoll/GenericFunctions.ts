import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	INodeListSearchItems,
	INodeListSearchResult,
	INodePropertyOptions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

type Context = IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions;

const DEFAULT_BASE_URL = 'https://api.strawpoll.com/v4';

/** Calls the StrawPoll API v4 as the connected account. `path` starts with a slash. */
export async function strawPollApiRequest(
	this: Context,
	method: IHttpRequestMethods,
	path: string,
	body?: IDataObject,
	qs?: IDataObject,
): Promise<IDataObject> {
	const credentials = await this.getCredentials<{ baseUrl?: string }>('strawPollApi');
	const baseUrl = (credentials.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
	const options: IHttpRequestOptions = {
		method,
		url: `${baseUrl}${path}`,
		json: true,
	};
	if (body) options.body = body;
	if (qs) options.qs = qs;
	try {
		return (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'strawPollApi',
			options,
		)) as IDataObject;
	} catch (error) {
		// StrawPoll answers errors as { error, code }: show its sentence rather than the status.
		const response = (error as { response?: { body?: { error?: unknown } } }).response;
		const message = typeof response?.body?.error === 'string' ? response.body.error : undefined;
		throw new NodeApiError(this.getNode(), error as JsonObject, message ? { message } : {});
	}
}

/**
 * A poll's link ID from what people paste: the ID itself, a voting or results link
 * (https://strawpoll.com/r/NPgxkzPqrn2/results) or an editor link (/forms/NPgxkzPqrn2/edit).
 */
export function pollId(value: string): string {
	const text = String(value ?? '').trim();
	const match = text.match(/\/(?:r|polls|forms|embed)\/([A-Za-z0-9_-]+)/);
	return match ? match[1] : text.replace(/^\/+|\/+$/g, '');
}

type PollSummary = { id: string; title: string; urls?: { voteUrl?: string; editUrl?: string } };

/** The account's polls for the Poll field, newest first, filtered by title. */
export async function searchPolls(
	this: ILoadOptionsFunctions,
	filter?: string,
	paginationToken?: string,
): Promise<INodeListSearchResult> {
	const offset = Number(paginationToken) || 0;
	const limit = 100;
	const response = await strawPollApiRequest.call(this, 'GET', '/polls', undefined, {
		limit,
		offset,
	});
	const polls = (response.data as PollSummary[]) ?? [];
	const total = Number((response.pagination as IDataObject | undefined)?.total ?? 0);
	const needle = (filter ?? '').toLowerCase();
	const results: INodeListSearchItems[] = polls
		.filter((poll) => !needle || (poll.title || '').toLowerCase().includes(needle))
		.map((poll) => ({
			name: poll.title || 'Untitled poll',
			value: poll.id,
			url: poll.urls?.editUrl ?? poll.urls?.voteUrl,
		}));
	return {
		results,
		paginationToken: offset + limit < total ? String(offset + limit) : undefined,
	};
}

type FormSummary = { slug: string; name?: string; status?: string; userId?: string };

/** Every poll, survey and form of the account for the trigger's Poll field. */
export async function getForms(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const response = await strawPollApiRequest.call(this, 'GET', '/forms');
	const forms = (response.data as FormSummary[]) ?? [];
	return [
		{ name: 'All Polls', value: '', description: 'Responses to any poll or form you own' },
		...forms
			.filter((form) => form.status !== 'deleted')
			.map((form) => ({ name: form.name || 'Untitled poll', value: form.slug })),
	];
}
