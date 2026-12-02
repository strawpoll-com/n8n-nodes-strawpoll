import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes } from 'n8n-workflow';
import { getForms, strawPollApiRequest } from '../StrawPoll/GenericFunctions';
import { answersByQuestion, verifySignature } from './delivery';

type StaticData = { webhookId?: string; secret?: string };

/**
 * Programmatic: the trigger registers its webhook with StrawPoll when the workflow is
 * activated (POST /n8n/hooks), removes it when deactivated, and checks every delivery's
 * signature with the secret StrawPoll handed out.
 */
export class StrawPollTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'StrawPoll Trigger',
		name: 'strawPollTrigger',
		icon: { light: 'file:../../icons/strawpoll.svg', dark: 'file:../../icons/strawpoll.dark.svg' },
		group: ['trigger'],
		version: 1,
		// "Responses: created, updated" rather than the raw event names
		subtitle:
			'={{"Responses: " + $parameter["events"].map((event) => event.split(".")[1]).join(", ")}}',
		description: 'Starts the workflow when someone votes in or answers one of your polls',
		defaults: { name: 'StrawPoll Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'strawPollApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				default: ['response.created'],
				options: [
					{
						name: 'Response Created',
						value: 'response.created',
						description: 'Someone votes or submits a response',
					},
					{
						name: 'Response Deleted',
						value: 'response.deleted',
						description: 'A response is deleted',
					},
					{
						name: 'Response Updated',
						value: 'response.updated',
						description: 'Someone changes their vote or response',
					},
				],
			},
			{
				displayName: 'Poll Name or ID',
				name: 'poll',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getForms' },
				default: '',
				description:
					'The poll, survey or form to watch, or all of yours. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Ignore Test Events',
						name: 'ignorePing',
						type: 'boolean',
						default: false,
						description:
							'Whether to skip the sample responses StrawPoll sends when you click Send test on the integration',
					},
				],
			},
		],
	};

	methods = {
		loadOptions: { getForms },
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node') as StaticData;
				if (!data.webhookId) return false;
				try {
					await strawPollApiRequest.call(this, 'GET', `/n8n/hooks/${data.webhookId}`);
					return true;
				} catch (error) {
					if ((error as NodeApiError).httpCode === '404') {
						delete data.webhookId;
						delete data.secret;
						return false;
					}
					throw new NodeApiError(this.getNode(), error as JsonObject);
				}
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const body: IDataObject = {
					url: this.getNodeWebhookUrl('default'),
					events: this.getNodeParameter('events') as string[],
				};
				const poll = this.getNodeParameter('poll', '') as string;
				if (poll) body.form_id = poll;
				const created = await strawPollApiRequest.call(this, 'POST', '/n8n/hooks', body);
				if (!created.id) return false;
				const data = this.getWorkflowStaticData('node') as StaticData;
				data.webhookId = String(created.id);
				data.secret = String(created.secret ?? '');
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node') as StaticData;
				if (data.webhookId) {
					try {
						await strawPollApiRequest.call(this, 'DELETE', `/n8n/hooks/${data.webhookId}`);
					} catch (error) {
						this.logger.warn(
							`StrawPoll could not remove webhook ${data.webhookId}: ${(error as Error).message}`,
						);
						return false;
					}
				}
				delete data.webhookId;
				delete data.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const request = this.getRequestObject();
		const data = this.getWorkflowStaticData('node') as StaticData;
		const raw = (request as unknown as { rawBody?: Buffer }).rawBody;
		const body = raw ? raw.toString('utf8') : JSON.stringify(request.body);

		if (data.secret) {
			const valid = verifySignature(data.secret, body, {
				delivery: this.getHeaderData()['x-strawpoll-delivery'],
				timestamp: this.getHeaderData()['x-strawpoll-timestamp'],
				signature: this.getHeaderData()['x-strawpoll-signature'],
			});
			if (!valid) {
				const response = this.getResponseObject();
				response.status(401).json({ error: 'Invalid signature' });
				return { noWebhookResponse: true };
			}
		}

		const payload = request.body as IDataObject;
		const options = this.getNodeParameter('options', {}) as { ignorePing?: boolean };
		if (payload.event === 'ping' && options.ignorePing) return {};

		return {
			workflowData: [
				this.helpers.returnJsonArray({
					...payload,
					test: payload.event === 'ping',
					fields: answersByQuestion(payload),
				}),
			],
		};
	}
}
