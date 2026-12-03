const assert = require('node:assert/strict');
const { setImmediate } = require('node:timers/promises');
const { test } = require('node:test');
const {
	ExecuteActionButtonHandler,
} = require('../dist/test-build/src/handlers/ExecuteActionButtonHandler');
const { Handler } = require('../dist/test-build/src/handlers/Handler');
const {
	ActionButton,
} = require('../dist/test-build/src/enum/modals/common/ActionButtons');

for (const [actionId, method] of [
	[ActionButton.LIST_QUICK_REPLY_ACTION, 'ListReply'],
	[ActionButton.CREATE_QUICK_REPLY_ACTION, 'CreateReply'],
]) {
	test(`${method} waits for the room context to be saved`, async (t) => {
		const events = [];
		let startWrite;
		let finishWrite;
		const writing = new Promise((resolve) => {
			startWrite = resolve;
		});
		const saveRoom = new Promise((resolve) => {
			finishWrite = resolve;
		});
		const persistence = {
			updateByAssociation: async (_association, record) => {
				assert.deepEqual(record, { roomId: 'new-room' });
				startWrite();
				await saveRoom;
				events.push('saved');
			},
		};
		const read = {
			getPersistenceReader: () => ({ readByAssociation: async () => [] }),
		};
		const context = {
			getInteractionData: () => ({
				actionId,
				user: { id: 'user' },
				room: { id: 'new-room' },
			}),
			getInteractionResponder: () => ({
				successResponse: () => {
					events.push('response');
					return { success: true };
				},
			}),
		};
		t.mock.method(Handler.prototype, method, async () => {
			events.push('open');
		});

		const action = new ExecuteActionButtonHandler(
			{},
			read,
			{},
			persistence,
			{},
			context,
		).handleActions();
		await writing;
		await setImmediate();
		const beforeWrite = [...events];
		finishWrite();
		await action;

		assert.deepEqual(beforeWrite, []);
		assert.deepEqual(events, ['saved', 'open', 'response']);
	});
}
