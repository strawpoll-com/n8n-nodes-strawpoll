import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { pollId } = require('../dist/nodes/StrawPoll/GenericFunctions.js');
const { pollResults } = require('../dist/nodes/StrawPoll/results.js');
const {
	verifySignature,
	answersByQuestion,
} = require('../dist/nodes/StrawPollTrigger/delivery.js');

test('pollId takes an ID or any poll link', () => {
	assert.equal(pollId('NPgxkzPqrn2'), 'NPgxkzPqrn2');
	assert.equal(pollId(' https://strawpoll.com/r/NPgxkzPqrn2 '), 'NPgxkzPqrn2');
	assert.equal(pollId('https://strawpoll.com/r/NPgxkzPqrn2/results'), 'NPgxkzPqrn2');
	assert.equal(pollId('https://strawpoll.com/forms/NPgxkzPqrn2/edit'), 'NPgxkzPqrn2');
	assert.equal(pollId('https://strawpoll.com/polls/NPgxkzPqrn2'), 'NPgxkzPqrn2');
});

const poll = (type, options, extra = {}) => ({
	id: 'abc',
	title: 'Lunch?',
	type,
	status: 'published',
	isOpen: true,
	voteCount: 12,
	options,
	urls: {
		voteUrl: 'https://strawpoll.com/r/abc',
		resultsUrl: 'https://strawpoll.com/r/abc/results',
	},
	settings: { closesAt: null },
	...extra,
});

test('pollResults names the leader and lists options by votes', () => {
	const result = pollResults(
		poll('multiple_choice', [
			{ id: '1', label: 'Pizza', votes: 1 },
			{ id: '2', label: 'Thai', votes: 7 },
		]),
	);
	assert.equal(result.leadingOption, 'Thai');
	assert.equal(result.leadingScore, 7);
	assert.equal(result.tied, false);
	assert.equal(result.summary, 'Thai: 7 votes\nPizza: 1 vote');
	assert.deepEqual(result.options, [
		{ label: 'Thai', votes: 7 },
		{ label: 'Pizza', votes: 1 },
	]);
});

test('pollResults reports ties and no leader without votes', () => {
	const tied = pollResults(
		poll('multiple_choice', [
			{ id: '1', label: 'A', votes: 3 },
			{ id: '2', label: 'B', votes: 3 },
		]),
	);
	assert.equal(tied.tied, true);
	assert.deepEqual(tied.tiedOptions, ['A', 'B']);

	const empty = pollResults(poll('multiple_choice', [{ id: '1', label: 'A', votes: 0 }]));
	assert.equal(empty.leadingOption, null);
	assert.equal(empty.tied, false);
});

test('pollResults uses points for rankings and the winner for elections', () => {
	const ranking = pollResults(
		poll('ranking', [
			{ id: '1', label: 'A', points: 4 },
			{ id: '2', label: 'B', points: 9 },
		]),
	);
	assert.equal(ranking.leadingOption, 'B');
	assert.equal(ranking.summary, 'B: 9 points\nA: 4 points');

	const election = pollResults(
		poll(
			'ranked_choice',
			[
				{ id: '1', label: 'A', finalRoundVotes: 6 },
				{ id: '2', label: 'B', finalRoundVotes: 0 },
			],
			{ winner: 'A', tied: [] },
		),
	);
	assert.equal(election.leadingOption, 'A');
	assert.equal(election.tied, false);
});

test('verifySignature accepts StrawPoll signatures and nothing else', () => {
	const secret = 'whsec_test';
	const body = JSON.stringify({ event: 'response.created' });
	const signature = `sha256=${createHmac('sha256', secret).update(`d1.1700000000.${body}`).digest('hex')}`;
	const headers = { delivery: 'd1', timestamp: '1700000000', signature };
	assert.equal(verifySignature(secret, body, headers), true);
	assert.equal(verifySignature('whsec_other', body, headers), false);
	assert.equal(verifySignature(secret, body + ' ', headers), false);
	assert.equal(verifySignature(secret, body, { ...headers, timestamp: '1700000001' }), false);
	assert.equal(verifySignature(secret, body, { ...headers, signature: undefined }), false);
});

test('answersByQuestion keys answers by question and numbers repeats', () => {
	const fields = answersByQuestion({
		response: {
			answers: [
				{ question: 'Q1 · Lunch?', text: 'Thai' },
				{ question: 'Name', text: 'Ada' },
				{ question: 'Name', text: 'Lovelace' },
			],
		},
	});
	assert.deepEqual(fields, { 'Q1 · Lunch?': 'Thai', Name: 'Ada', 'Name (2)': 'Lovelace' });
});
