const assert = require('node:assert/strict');
const { test } = require('node:test');
const { RoomType } = require('@rocket.chat/apps-engine/definition/rooms');
const {
	getReplacementValues,
	replacePlaceholders,
} = require('../dist/test-build/src/helper/message');

const sender = { id: 'sender' };
const recipient = { name: 'Ada', username: 'ada' };
const messageFrom = (id) => ({ sender: { _id: id }, createdAt: '2026-01-01' });

for (const type of [RoomType.CHANNEL, RoomType.PRIVATE_GROUP]) {
	const room = { id: 'room-id', type, slugifiedName: 'support' };

	for (const messages of [[], [messageFrom(sender.id)]]) {
		test(`resolves [room] in a ${type} with ${
			messages.length ? 'only the sender' : 'no messages'
		}`, async () => {
			const read = {
				getRoomReader: () => ({ getMessages: async () => messages }),
			};
			const replacements = await getReplacementValues(room, sender, read);

			assert.equal(
				replacePlaceholders('[name] in [room]', replacements),
				'[name] in support',
			);
		});
	}

	test(`resolves both the room and the recipient in ${type}`, async () => {
		const read = {
			getRoomReader: () => ({
				getMessages: async () => [messageFrom('recipient')],
			}),
			getUserReader: () => ({
				getById: async (id) => {
					assert.equal(id, 'recipient');
					return recipient;
				},
			}),
		};
		const replacements = await getReplacementValues(room, sender, read);

		assert.equal(
			replacePlaceholders('[name] in [room]', replacements),
			'Ada in support',
		);
	});
}
