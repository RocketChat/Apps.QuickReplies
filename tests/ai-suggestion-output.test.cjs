const assert = require('node:assert/strict');
const { test } = require('node:test');
const AIHandler = require('../dist/test-build/src/handlers/AIHandler').default;
const {
	PostMessageSentHandler,
} = require('../dist/test-build/src/handlers/PostMessageSentHandler');
const notifications = require('../dist/test-build/src/helper/notification');

for (const { name, response, expected } of [
	{
		name: 'keeps up to three usable suggestions from a mixed array',
		response: JSON.stringify([
			null,
			' ',
			3,
			'First',
			'Second',
			'Third',
			'Fourth',
		]),
		expected: [['First', 'Second', 'Third']],
	},
	{
		name: 'skips notification when an array has no usable suggestions',
		response: JSON.stringify([null, {}, '  ']),
		expected: [],
	},
	{
		name: 'keeps the plain-text fallback',
		response: 'Plain text reply',
		expected: [['Plain text reply']],
	},
]) {
	test(name, async (t) => {
		const notificationsSent = [];
		const errors = [];
		t.mock.method(
			AIHandler.prototype,
			'handleResponse',
			async () => response,
		);
		t.mock.method(
			notifications,
			'sendSuggestionNotification',
			async (_app, _read, _modify, _user, _room, suggestions) => {
				notificationsSent.push(suggestions);
			},
		);
		const sender = { id: 'sender', username: 'sender' };
		const app = {
			getLogger: () => ({
				log() {},
				error: (error) => errors.push(error),
			}),
		};
		const message = { sender, room: { id: 'room' }, text: 'Hello' };
		const preference = {
			language: 'en',
			autoSuggestEnabled: true,
			AIconfiguration: { AIProvider: 'OpenAI' },
		};
		const read = {
			getUserReader: () => ({ getAppUser: async () => ({ id: 'app' }) }),
			getRoomReader: () => ({
				getMembers: async () => [
					sender,
					{ id: 'recipient', username: 'recipient' },
				],
				getMessages: async () => [message],
			}),
			getPersistenceReader: () => ({
				readByAssociation: async () => [{ preference }],
			}),
		};

		await new PostMessageSentHandler(app, message, read, {}, {}, {}).run();
		assert.deepEqual(errors, []);
		assert.deepEqual(notificationsSent, expected);
	});
}
