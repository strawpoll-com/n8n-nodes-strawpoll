import type { IDataObject } from 'n8n-workflow';

export type PollOption = {
	id: string;
	label: string;
	votes?: number;
	ifNeedBe?: number;
	points?: number;
	averageRank?: number | null;
	finalRoundVotes?: number;
	eliminatedInRound?: number | null;
};

export type Poll = {
	id: string;
	title: string;
	type: 'multiple_choice' | 'ranking' | 'ranked_choice' | 'meeting';
	status: string;
	isOpen: boolean;
	voteCount: number;
	options: PollOption[];
	winner?: string | null;
	tied?: string[];
	urls?: { voteUrl?: string; resultsUrl?: string };
	settings?: { closesAt?: string | null };
};

/** What decides an option's place: votes, or points for a ranking, final-round votes for an election. */
function score(poll: Poll, option: PollOption) {
	if (poll.type === 'ranking') return option.points ?? 0;
	if (poll.type === 'ranked_choice') return option.finalRoundVotes ?? 0;
	return option.votes ?? 0;
}

/**
 * A poll's results in one item, so a workflow can post "Thai won with 7 votes" without a Code
 * node: the leading option, whether it is tied, a line per option and the options in order.
 */
export function pollResults(poll: Poll): IDataObject {
	const ranked = [...(poll.options ?? [])].sort((a, b) => score(poll, b) - score(poll, a));
	const top = ranked[0];
	const topScore = top ? score(poll, top) : 0;
	const leaders = topScore > 0 ? ranked.filter((option) => score(poll, option) === topScore) : [];

	let leadingOption: string | null = leaders[0]?.label ?? null;
	let tied = leaders.length > 1;
	if (poll.type === 'ranked_choice' && poll.winner !== undefined) {
		leadingOption = poll.winner ?? null;
		tied = (poll.tied ?? []).length > 1;
	}

	const unit = poll.type === 'ranking' ? 'points' : 'votes';
	return {
		id: poll.id,
		title: poll.title,
		type: poll.type,
		isOpen: poll.isOpen,
		voteCount: poll.voteCount,
		leadingOption,
		leadingScore: topScore,
		tied,
		tiedOptions: tied
			? poll.type === 'ranked_choice'
				? (poll.tied ?? [])
				: leaders.map((option) => option.label)
			: [],
		summary: ranked
			.map((option) => {
				const value = score(poll, option);
				return `${option.label}: ${value} ${value === 1 ? unit.slice(0, -1) : unit}`;
			})
			.join('\n'),
		options: ranked.map((option) => ({ label: option.label, [unit]: score(poll, option) })),
		voteUrl: poll.urls?.voteUrl ?? null,
		resultsUrl: poll.urls?.resultsUrl ?? null,
		closesAt: poll.settings?.closesAt ?? null,
	};
}
