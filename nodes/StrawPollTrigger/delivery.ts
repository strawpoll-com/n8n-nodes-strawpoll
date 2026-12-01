import { createHmac, timingSafeEqual } from 'crypto';
import type { IDataObject } from 'n8n-workflow';

type Header = string | string[] | undefined;

const one = (value: Header) => (Array.isArray(value) ? value[0] : value) ?? '';

/**
 * StrawPoll signs `<delivery id>.<timestamp>.<body>` with HMAC-SHA256 and sends it as
 * `X-StrawPoll-Signature: sha256=<hex>`, see https://strawpoll.com/docs/webhooks.
 */
export function verifySignature(
	secret: string,
	body: string,
	headers: { delivery: Header; timestamp: Header; signature: Header },
): boolean {
	const delivery = one(headers.delivery);
	const timestamp = one(headers.timestamp);
	const given = Buffer.from(one(headers.signature));
	if (!delivery || !timestamp || !given.length) return false;
	const expected = Buffer.from(
		`sha256=${createHmac('sha256', secret).update(`${delivery}.${timestamp}.${body}`).digest('hex')}`,
	);
	return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Each answer keyed by its question, so later nodes can map `fields["Q1 · Lunch?"]` without
 * splitting the answers list. A question asked twice gets " (2)", like a spreadsheet column.
 */
export function answersByQuestion(payload: IDataObject): Record<string, string> {
	const response = (payload.response ?? {}) as { answers?: { question?: string; text?: string }[] };
	const fields: Record<string, string> = {};
	for (const answer of response.answers ?? []) {
		const base = String(answer.question ?? '');
		let name = base;
		for (let suffix = 2; name in fields; suffix += 1) name = `${base} (${suffix})`;
		fields[name] = String(answer.text ?? '');
	}
	return fields;
}
