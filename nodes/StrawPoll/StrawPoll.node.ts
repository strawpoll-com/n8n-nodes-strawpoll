import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { pollId, searchPolls, strawPollApiRequest } from './GenericFunctions';
import { pollFields, pollOperations } from './PollDescription';
import { pollResults, type Poll } from './results';

/**
 * Programmatic rather than declarative: Get Results reshapes the poll into its leading option
 * and a line per option, and Create turns one option per line into the list the API takes.
 */
export class StrawPoll implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'StrawPoll',
		name: 'strawPoll',
		icon: { light: 'file:../../icons/strawpoll.svg', dark: 'file:../../icons/strawpoll.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Create, close and read polls on StrawPoll',
		defaults: { name: 'StrawPoll' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'strawPollApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [{ name: 'Poll', value: 'poll' }],
				default: 'poll',
			},
			...pollOperations,
			...pollFields,
		],
	};

	methods = {
		listSearch: { searchPolls },
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const operation = this.getNodeParameter('operation', i) as string;
				const id = () => {
					const value = pollId(
						this.getNodeParameter('pollId', i, '', { extractValue: true }) as string,
					);
					if (!value)
						throw new NodeOperationError(this.getNode(), 'Choose a poll', { itemIndex: i });
					return encodeURIComponent(value);
				};
				let result: IDataObject | IDataObject[];

				if (operation === 'create') {
					const fields = this.getNodeParameter('additionalFields', i) as IDataObject;
					const raw = this.getNodeParameter('options', i) as unknown as string | string[];
					const options = (Array.isArray(raw) ? raw : String(raw).split('\n'))
						.map((option) => String(option).trim())
						.filter(Boolean);
					if (options.length < 2) {
						throw new NodeOperationError(this.getNode(), 'Add at least two options, one per line', {
							itemIndex: i,
						});
					}
					const body: IDataObject = {
						title: this.getNodeParameter('title', i) as string,
						type: this.getNodeParameter('type', i) as string,
						options,
						status: fields.publish === false ? 'draft' : 'published',
					};
					for (const key of [
						'description',
						'allowMultiple',
						'allowOther',
						'requireNames',
						'resultsVisibility',
						'duplicateCheck',
						'timezone',
					]) {
						if (fields[key] !== undefined && fields[key] !== '') body[key] = fields[key];
					}
					if (fields.closesAt) body.closesAt = new Date(fields.closesAt as string).toISOString();
					result = await strawPollApiRequest.call(this, 'POST', '/polls', body);
				} else if (operation === 'get') {
					result = await strawPollApiRequest.call(this, 'GET', `/polls/${id()}`);
				} else if (operation === 'getResults') {
					const poll = await strawPollApiRequest.call(this, 'GET', `/polls/${id()}`);
					result = pollResults(poll as unknown as Poll);
				} else if (operation === 'getAll') {
					const returnAll = this.getNodeParameter('returnAll', i) as boolean;
					const max = returnAll ? Infinity : (this.getNodeParameter('limit', i) as number);
					const polls: IDataObject[] = [];
					for (let offset = 0; polls.length < max; offset += 100) {
						const page = await strawPollApiRequest.call(this, 'GET', '/polls', undefined, {
							limit: 100,
							offset,
						});
						const data = (page.data as IDataObject[]) ?? [];
						polls.push(...data);
						const total = Number((page.pagination as IDataObject | undefined)?.total ?? 0);
						if (data.length === 0 || offset + 100 >= total) break;
					}
					result = polls.slice(0, max);
				} else if (operation === 'close' || operation === 'reopen') {
					result = await strawPollApiRequest.call(this, 'PATCH', `/polls/${id()}`, {
						isOpen: operation === 'reopen',
					});
				} else if (operation === 'delete') {
					const permanent = this.getNodeParameter('permanent', i) as boolean;
					const pollRef = id();
					await strawPollApiRequest.call(
						this,
						'DELETE',
						`/polls/${pollRef}`,
						undefined,
						permanent ? { permanent: 'true' } : undefined,
					);
					result = { id: decodeURIComponent(pollRef), deleted: true, permanent };
				} else {
					throw new NodeOperationError(this.getNode(), `Unknown operation "${operation}"`, {
						itemIndex: i,
					});
				}

				const list = Array.isArray(result) ? result : [result];
				returnData.push(...list.map((json) => ({ json, pairedItem: { item: i } })));
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				// Both constructors hand back an error that is already theirs, keeping its HTTP status.
				if (error instanceof NodeApiError) {
					throw new NodeApiError(this.getNode(), error as unknown as JsonObject, { itemIndex: i });
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
