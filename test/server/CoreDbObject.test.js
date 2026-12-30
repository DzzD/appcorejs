import assert from "node:assert/strict";
import test from "node:test";
import { DbManager } from "../../src/app/db/DbManager.js";
import { DbObject } from "../../src/app/db/DbObject.js";

class Example extends DbObject
{
  _tableName = "example";
  _primaryKeys = ["id"];
  _fields = {
    id: { columnName: "id", attributeName: "id" },
    name: { columnName: "name", attributeName: "name" },
    updated_at: { columnName: "updated_at", attributeName: "updatedAt" }
  };
}

function capture(t, row)
{
  const calls = [];
  t.mock.method(DbManager, "getConnector", () => ({
    query: (sql, params) => calls.push({ sql, params }),
    next: () => row
  }));
  return calls;
}

test("beforeUpdate can add a field and normalize another", async t =>
{
  const calls = capture(t, { name: "new", updated_at: 2 });
  const obj = new Example();
  obj.fromRow({ id: 1, name: "old", updated_at: 1 });
  obj.name = " new ";
  obj.beforeUpdate = () =>
  {
    obj.name = obj.name.trim();
    obj.updatedAt = 2;
    return true;
  };
  await obj.save();
  assert.match(calls[0].sql, /SET "name" = \$2, "updated_at" = \$3/);
  assert.deepEqual(calls[0].params, [1, "new", 2]);
  assert.deepEqual(obj.getChangedFields(), []);
});

test("beforeInsert adds fields to normal and forced inserts", async t =>
{
  const calls = capture(t, { id: 1, name: "new", updated_at: 2 });
  for (const force of [false, true])
  {
    const obj = new Example();
    obj.name = "new";
    obj.beforeInsert = () =>
    {
      obj.updatedAt = 2;
      return true;
    };
    await obj.save(force);
    assert.match(calls.at(-1).sql, /INSERT INTO "example" \("name", "updated_at"\)/);
    assert.deepEqual(calls.at(-1).params, ["new", 2]);
  }
});

test("save respects getChangedFields overrides before and after the hook", async t =>
{
  const calls = capture(t);
  class Filtered extends Example
  {
    getChangedFields()
    {
      return super.getChangedFields().filter(field => field.attributeName !== "updatedAt");
    }
  }
  const obj = new Filtered();
  obj.fromRow({ id: 1, name: "old", updated_at: 1 });
  obj.updatedAt = 2;
  const hook = t.mock.method(obj, "beforeUpdate", () =>
  {
    obj.name = "old";
    return true;
  });
  await obj.save();
  assert.equal(hook.mock.callCount(), 0);
  obj.name = "new";
  await obj.save();
  assert.equal(hook.mock.callCount(), 1);
  assert.deepEqual(calls, []);
});

test("forced insert with no values uses defaults", async t =>
{
  const calls = capture(t, { id: 1 });
  await new Example().save(true);
  assert.match(calls[0].sql, /DEFAULT VALUES RETURNING/);
});
