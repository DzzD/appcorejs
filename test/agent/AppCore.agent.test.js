import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { synchroniseAgentFiles } from '../../bin/scripts/AppCore.agent.js';

const skillPath = '.agents/skills/appcorejs';

async function createFixture(context)
{
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'appcore-agent-'));
    context.after(() => fs.rm(root, { recursive: true, force: true }));

    async function write(relativePath, content)
    {
        const filePath = path.join(root, relativePath);
        await fs.mkdir(path.dirname(filePath), { recursive: true });
        await fs.writeFile(filePath, content);
    }

    return {
        write,
        mkdir: (relativePath) => fs.mkdir(path.join(root, relativePath), { recursive: true }),
        read: (relativePath) => fs.readFile(path.join(root, relativePath), 'utf8'),
        list: (relativePath) => fs.readdir(path.join(root, relativePath)),
        sync: () => synchroniseAgentFiles(path.join(root, 'framework'), path.join(root, 'project'))
    };
}

test('installs and updates the AppCoreJS skill without changing other instructions or skills', async (context) =>
{
    const { write, read, sync } = await createFixture(context);
    const source = `framework/${skillPath}`;
    const target = `project/${skillPath}`;

    await write(`${source}/SKILL.md`, 'Skill entry point');
    await write(`${source}/guide.md`, 'Initial guide');
    await write('project/.agents/skills/custom/SKILL.md', 'Custom skill');
    await write('project/AGENTS.md', 'Project instructions');
    await write('project/.github/copilot-instructions.md', 'Copilot instructions');
    await sync();

    assert.equal(await read(`${target}/SKILL.md`), 'Skill entry point');
    assert.equal(await read(`${target}/guide.md`), 'Initial guide');

    await write(`${source}/guide.md`, 'Updated guide');
    await sync();

    assert.equal(await read(`${target}/guide.md`), 'Updated guide');
    assert.equal(await read('project/.agents/skills/custom/SKILL.md'), 'Custom skill');
    assert.equal(await read('project/AGENTS.md'), 'Project instructions');
    assert.equal(await read('project/.github/copilot-instructions.md'), 'Copilot instructions');
});

test('migrates legacy docs without replacing project content or leaving a second copy', async (context) =>
{
    const { write, read, list, sync } = await createFixture(context);
    const legacy = 'project/agent/appcorejs';
    const source = `framework/${skillPath}`;
    const target = `project/${skillPath}`;

    await write(`${source}/guide.md`, 'Framework guide');
    await write(`${source}/reference.md`, 'Same reference\n');
    await write(`${legacy}/guide.md`, 'Modified legacy guide');
    await write(`${legacy}/reference.md`, 'Same reference\r\n');
    await write(`${legacy}/notes/project.md`, 'Legacy notes');
    await write(`${target}/guide.md.legacy`, 'Previously preserved guide');
    await write(`${target}/notes/project.md`, 'Current notes');
    await write('project/agent/custom.md', 'Unrelated agent file');
    await sync();
    await sync();

    assert.equal(await read(`${target}/guide.md`), 'Framework guide');
    assert.equal(await read(`${target}/guide.md.legacy`), 'Previously preserved guide');
    assert.equal(await read(`${target}/guide.md.legacy-2`), 'Modified legacy guide');
    assert.equal(await read(`${target}/notes/project.md`), 'Current notes');
    assert.equal(await read(`${target}/notes/project.md.legacy`), 'Legacy notes');
    assert.deepEqual((await list(target)).sort(), ['guide.md', 'guide.md.legacy', 'guide.md.legacy-2', 'notes', 'reference.md']);
    assert.deepEqual(await list('project/agent'), ['custom.md']);
});

test('removes the old agent directory when empty before or after migration', async (context) =>
{
    const { write, mkdir, read, list, sync } = await createFixture(context);
    const legacyRoot = 'project/agent';

    await write(`framework/${skillPath}/SKILL.md`, 'Skill entry point');
    await mkdir(legacyRoot);
    await sync();
    await assert.rejects(list(legacyRoot), { code: 'ENOENT' });

    await write(`${legacyRoot}/appcorejs/notes.md`, 'Legacy notes');
    await sync();
    await assert.rejects(list(legacyRoot), { code: 'ENOENT' });
    assert.equal(await read(`project/${skillPath}/notes.md`), 'Legacy notes');
});

test('leaves AGENTS.md in place even within the legacy directory', async (context) =>
{
    const { write, read, list, sync } = await createFixture(context);
    const legacy = 'project/agent/appcorejs';
    const target = `project/${skillPath}`;

    await write(`framework/${skillPath}/SKILL.md`, 'Skill entry point');
    await write(`${legacy}/notes/AGENTS.md`, 'Local instructions');
    await write(`${legacy}/instructions/AGENTS.md`, 'Other local instructions');
    await write(`${legacy}/notes/project.md`, 'Project notes');
    await sync();

    assert.equal(await read(`${legacy}/notes/AGENTS.md`), 'Local instructions');
    assert.deepEqual(await list(`${legacy}/notes`), ['AGENTS.md']);
    assert.equal(await read(`${target}/notes/project.md`), 'Project notes');
    await assert.rejects(read(`${target}/notes/AGENTS.md`), { code: 'ENOENT' });
    await assert.rejects(list(`${target}/instructions`), { code: 'ENOENT' });
});