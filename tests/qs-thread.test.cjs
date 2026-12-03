const assert = require('node:assert/strict');
const { test } = require('node:test');
const { RoomType } = require('@rocket.chat/apps-engine/definition/rooms');
const { QsCommand } = require('../dist/test-build/src/commands/QsCommand');

for (const threadId of ['parent-message', undefined]) {
	test(`/qs sends its preview selection to ${
		threadId ? 'the thread' : 'the room'
	}`, async () => {
		const sender = { id: 'sender' };
		const room = { id: 'room', type: RoomType.DIRECT_MESSAGE };
		const context = {
			getSender: () => sender,
			getRoom: () => room,
			getThreadId: () => threadId,
		};
		const reply = { id: 'reply', name: 'Greeting', body: 'Hello!' };
		const read = {
			getPersistenceReader: () => ({
				readByAssociations: async () => [[reply]],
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

		await new QsCommand({}).executePreviewItem(
			{ id: reply.id },
			context,
			read,
			modify,
			{},
			{},
		);

		assert.deepEqual(messages, [
			{ roomId: room.id, text: 'Hello!', ...(threadId && { threadId }) },
		]);
	});
}
