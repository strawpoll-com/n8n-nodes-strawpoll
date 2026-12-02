import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class StrawPollApi implements ICredentialType {
	name = 'strawPollApi';

	displayName = 'StrawPoll API';

	icon: Icon = { light: 'file:../icons/strawpoll.svg', dark: 'file:../icons/strawpoll.dark.svg' };

	documentationUrl = 'https://strawpoll.com/help/n8n';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description:
				'Create a key with full access in StrawPoll under Settings → API keys. A read-only key can list and read polls, but not start the trigger or create polls.',
		},
		{
			displayName: 'API URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://strawpoll.com/api/v4',
			description: 'Leave as it is, unless StrawPoll asked you to connect to another server',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'X-API-Key': '={{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl.replace(/\\/$/, "")}}',
			url: '/me',
			method: 'GET',
		},
	};
}
