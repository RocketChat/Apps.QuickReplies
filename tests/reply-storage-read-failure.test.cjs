const assert = require('node:assert/strict');
const { test } = require('node:test');
const { ReplyStorage } = require('../dist/test-build/src/storage/ReplyStorage');
const {
	Language,
	t,
} = require('../dist/test-build/src/lib/Translation/translation');

const user = { id: 'user' };
const language = Language.en;

function createStorage(readByAssociations) {
	const writes = [];
	const storage = new ReplyStorage(
		{
			updateByAssociations: async (_associations, replies) => {
				writes.push(replies);
			},
		},
		{ readByAssociations },
	);
	return { storage, writes };
}

for (const [name, mutate] of [
	[
		'create',
		(storage) => storage.createReply(user, 'New', 'Hello', language),
	],
	[
		'update',
		(storage) =>
			storage.updateReplyById(user, 'existing', 'New', 'Hello', language),
	],
	[
		'delete',
		(storage) => storage.deleteReplyById(user, 'existing', language),
	],
]) {
	test(`${name} reports a storage read failure without writing`, async (context) => {
		context.mock.method(console, 'warn', () => {});
		const { storage, writes } = createStorage(async () => {
			throw new Error('Storage unavailable');
		});

		assert.deepEqual(await mutate(storage), {
			success: false,
			error: t('Error_Fail_Internal', language),
		});
		assert.deepEqual(writes, []);
	});
}

test('creates a first reply after a successful empty read', async () => {
	const { storage, writes } = createStorage(async () => []);

	assert.deepEqual(
		await storage.createReply(user, 'New', 'Hello', language),
		{
			success: true,
		},
	);
	assert.equal(writes.length, 1);
	assert.equal(writes[0].length, 1);
	assert.equal(writes[0][0].name, 'New');
});

test('a read-only lookup still falls back to an empty list', async (context) => {
	context.mock.method(console, 'warn', () => {});
	const { storage } = createStorage(async () => {
		throw new Error('Storage unavailable');
	});
	assert.deepEqual(await storage.getReplyForUser(user), []);
});

test('creating a reply preserves the previously saved replies', async () => {
	const existing = { id: 'existing', name: 'Existing', body: 'Saved reply' };
	const { storage, writes } = createStorage(async () => [[existing]]);

	assert.deepEqual(
		await storage.createReply(user, 'New', 'Hello', language),
		{
			success: true,
		},
	);
	assert.equal(writes.length, 1);
	assert.deepEqual(writes[0][0], existing);
	assert.equal(writes[0][1].name, 'New');
});

test('updating a reply can keep its name but cannot reuse another name', async () => {
	const { storage, writes } = createStorage(async () => [
		[
			{ id: 'first', name: 'First', body: 'Original reply' },
			{ id: 'second', name: 'Second', body: 'Other reply' },
		],
	]);

	assert.deepEqual(
		await storage.updateReplyById(
			user,
			'first',
			'Second',
			'Hello',
			language,
		),
		{
			success: false,
			error: t('Error_Reply_Name_Already_Exists', language),
		},
	);
	assert.deepEqual(writes, []);
	assert.deepEqual(
		await storage.updateReplyById(
			user,
			'first',
			'First',
			'Hello',
			language,
		),
		{
			success: true,
		},
	);
	assert.equal(writes[0][0].body, 'Hello');
});
