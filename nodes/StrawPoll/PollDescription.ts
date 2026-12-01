import type { INodeProperties } from 'n8n-workflow';

export const pollOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['poll'] } },
		options: [
			{
				name: 'Close',
				value: 'close',
				description: 'Stop a poll from taking votes',
				action: 'Close a poll',
			},
			{
				name: 'Create',
				value: 'create',
				description: 'Create a poll and publish it',
				action: 'Create a poll',
			},
			{
				name: 'Delete',
				value: 'delete',
				description: 'Move a poll to the trash',
				action: 'Delete a poll',
			},
			{
				name: 'Get',
				value: 'get',
				description: 'Get a poll with its options and votes',
				action: 'Get a poll',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many of your polls',
				action: 'Get many polls',
			},
			{
				name: 'Get Results',
				value: 'getResults',
				description: 'Get the votes per option and the leading option',
				action: 'Get poll results',
			},
			{
				name: 'Reopen',
				value: 'reopen',
				description: 'Let a closed poll take votes again',
				action: 'Reopen a poll',
			},
		],
		default: 'create',
	},
];

const pollLocator: INodeProperties = {
	displayName: 'Poll',
	name: 'pollId',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	displayOptions: {
		show: { resource: ['poll'], operation: ['close', 'delete', 'get', 'getResults', 'reopen'] },
	},
	description: 'The poll to use',
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			typeOptions: { searchListMethod: 'searchPolls', searchable: true },
		},
		{
			displayName: 'By URL',
			name: 'url',
			type: 'string',
			placeholder: 'https://strawpoll.com/r/NPgxkzPqrn2',
			validation: [
				{
					type: 'regex',
					properties: {
						regex: 'https?://.+/(r|polls|forms|embed)/[A-Za-z0-9_-]+.*',
						errorMessage: 'Paste the poll link, like https://strawpoll.com/r/NPgxkzPqrn2',
					},
				},
			],
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'NPgxkzPqrn2',
		},
	],
};

const showCreate = { resource: ['poll'], operation: ['create'] };

export const pollFields: INodeProperties[] = [
	pollLocator,

	// Create
	{
		displayName: 'Question',
		name: 'title',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'Where should we go for lunch?',
		displayOptions: { show: showCreate },
		description: 'The question voters see',
	},
	{
		displayName: 'Poll Type',
		name: 'type',
		type: 'options',
		default: 'multiple_choice',
		displayOptions: { show: showCreate },
		options: [
			{
				name: 'Meeting',
				value: 'meeting',
				description: 'Voters say which dates or time slots work for them',
			},
			{
				name: 'Multiple Choice',
				value: 'multiple_choice',
				description: 'Voters pick one option, or several if allowed',
			},
			{
				name: 'Ranked Choice',
				value: 'ranked_choice',
				description:
					'An instant-runoff election: voters rank and the winner is found round by round',
			},
			{
				name: 'Ranking',
				value: 'ranking',
				description: 'Voters put the options in order and the results add up points',
			},
		],
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'string',
		required: true,
		default: '',
		typeOptions: { rows: 4 },
		placeholder: 'Thai\nPizza\nSushi',
		displayOptions: { show: showCreate },
		description:
			'One option per line, or a list from an expression. For a meeting, a date like 2026-11-03 or a time slot like 2026-11-03 14:00-15:00.',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: showCreate },
		options: [
			{
				displayName: 'Allow Multiple Answers',
				name: 'allowMultiple',
				type: 'boolean',
				default: false,
				description: 'Whether voters may pick more than one option (multiple choice only)',
			},
			{
				displayName: 'Allow Other',
				name: 'allowOther',
				type: 'boolean',
				default: false,
				description: 'Whether voters may type in their own answer (multiple choice only)',
			},
			{
				displayName: 'Closes At',
				name: 'closesAt',
				type: 'dateTime',
				default: '',
				description: 'When the poll stops taking votes',
			},
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				typeOptions: { rows: 2 },
				default: '',
				description: 'Text shown under the question',
			},
			{
				displayName: 'Duplicate Check',
				name: 'duplicateCheck',
				type: 'options',
				default: 'ip',
				description: 'How StrawPoll stops people from voting twice',
				options: [
					{ name: 'Access Code', value: 'code' },
					{ name: 'Browser Session', value: 'session' },
					{ name: 'Email Address', value: 'email' },
					{ name: 'IP Address', value: 'ip' },
					{ name: 'Name', value: 'name' },
					{ name: 'None', value: 'none' },
				],
			},
			{
				displayName: 'Publish',
				name: 'publish',
				type: 'boolean',
				default: true,
				description:
					'Whether to publish the poll right away, or keep it as a draft to finish in StrawPoll',
			},
			{
				displayName: 'Require Names',
				name: 'requireNames',
				type: 'boolean',
				default: false,
				description: 'Whether voters must enter their name',
			},
			{
				displayName: 'Results Visibility',
				name: 'resultsVisibility',
				type: 'options',
				default: 'public',
				description: 'Who can see the results, and when',
				options: [
					{ name: 'Always', value: 'public' },
					{ name: 'After Voting', value: 'public_after_response' },
					{ name: 'After the Poll Closes', value: 'public_after_close' },
					{ name: 'Only Me', value: 'private' },
				],
			},
			{
				displayName: 'Time Zone',
				name: 'timezone',
				type: 'string',
				default: '',
				placeholder: 'Europe/Berlin',
				description:
					'The time zone of a meeting poll’s time slots, as an IANA name. Defaults to UTC.',
			},
		],
	},

	// Get Many
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		displayOptions: { show: { resource: ['poll'], operation: ['getAll'] } },
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		default: 50,
		typeOptions: { minValue: 1 },
		displayOptions: { show: { resource: ['poll'], operation: ['getAll'], returnAll: [false] } },
		description: 'Max number of results to return',
	},

	// Delete
	{
		displayName: 'Delete Permanently',
		name: 'permanent',
		type: 'boolean',
		default: false,
		displayOptions: { show: { resource: ['poll'], operation: ['delete'] } },
		description:
			'Whether to delete the poll and its votes for good instead of moving it to the trash, where it can be restored for 30 days',
	},
];
