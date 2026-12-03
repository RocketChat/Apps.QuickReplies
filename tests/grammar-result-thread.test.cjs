const assert = require('node:assert/strict');
const { test } = require('node:test');
const { RoomType } = require('@rocket.chat/apps-engine/definition/rooms');
const {
	QuickCommand,
} = require('../dist/test-build/src/commands/QuickCommand');

for (const threadId of ['thread-parent', undefined]) {
	test(`/quick grammar sends corrected text to ${
		threadId ? 'the thread' : 'the room'
	}`, async () => {
		const room = { id: 'room', type: RoomType.CHANNEL };
		const context = {
			getArguments: () => ['grammar', 'This', 'are', 'ready.'],
			getSender: () => ({ id: 'sender' }),
			getRoom: () => room,
			getTriggerId: () => undefined,
			getThreadId: () => threadId,
		};
		const preference = {
			language: 'en',
			AIusagePreference: 'Personal',
			AIconfiguration: {
				AIProvider: 'OpenAI',
				openAI: { apiKey: 'test-key', model: 'test-model' },
			},
		};
		const read = {
			getPersistenceReader: () => ({
				readByAssociation: async () => [{ preference }],
			}),
		};
		const sent = {};
		const builder = {
			setSender: () => builder,
			setRoom: (room) => {
				sent.roomId = room.id;
				return builder;
			},
			setGroupable: () => builder,
			setParseUrls: () => builder,
			setText: (text) => {
				sent.text = text;
				return builder;
			},
			setThreadId: (id) => {
				sent.threadId = id;
				return builder;
			},
		};
		const messages = [];
		const modify = {
			getCreator: () => ({
				startMessage: () => builder,
				finish: async () => messages.push(sent),
			}),
		};
		const http = {
			post: async () => ({
				statusCode: 200,
				data: { choices: [{ message: { content: 'This is ready.' } }] },
			}),
		};

		await new QuickCommand({}).executor(context, read, modify, http, {
			updateByAssociation: async () => {},
		});

		assert.deepEqual(messages, [
			{
				roomId: room.id,
				text: 'This is ready.',
				...(threadId && { threadId }),
			},
		]);
	});
}
