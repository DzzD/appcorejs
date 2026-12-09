/**
 * AppCoreJS Framework
 * CORE LAYER
 * NOT INTENDED TO BE MODIFIED IN APPLICATION PROJECTS
 * Copyright (c) 2026 Bruno Augier
 * Licensed under the MIT License
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { Log } from '../../src/app/Log.js';
import { copyDirectory, resolveProjectRoot } from './AppCore.helpers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function findEntry(entryPath)
{
    try
    {
        return await fs.lstat(entryPath);
    }
    catch (error)
    {
        if (error.code !== 'ENOENT')
        {
            throw error;
        }

        return null;
    }
}

async function migrateLegacyAgentFiles(legacyDirectory, skillDirectory)
{
    for (const entry of await fs.readdir(legacyDirectory, { withFileTypes: true }))
    {
        if (entry.name.toLowerCase() === 'agents.md')
        {
            continue;
        }

        const legacyPath = path.join(legacyDirectory, entry.name);
        const destinationPath = path.join(skillDirectory, entry.name);
        const destination = await findEntry(destinationPath);

        if (entry.isDirectory() && (!destination || destination.isDirectory()))
        {
            await migrateLegacyAgentFiles(legacyPath, destinationPath);
            continue;
        }

        if (entry.isFile() && destination?.isFile())
        {
            const [legacyContent, destinationContent] = await Promise.all([fs.readFile(legacyPath), fs.readFile(destinationPath)]);
            const sameMarkdown = path.extname(entry.name).toLowerCase() === '.md' &&
                legacyContent.toString().replaceAll('\r\n', '\n') === destinationContent.toString().replaceAll('\r\n', '\n');

            if (legacyContent.equals(destinationContent) || sameMarkdown)
            {
                await fs.unlink(legacyPath);
                continue;
            }
        }

        let migratedPath = destinationPath;

        if (destination)
        {
            let suffix = 0;

            do
            {
                suffix++;
                migratedPath = `${destinationPath}.legacy${suffix === 1 ? '' : `-${suffix}`}`;
            }
            while (await findEntry(migratedPath));
        }

        if (entry.isDirectory())
        {
            await migrateLegacyAgentFiles(legacyPath, migratedPath);
        }
        else
        {
            await fs.mkdir(skillDirectory, { recursive: true });
            await fs.rename(legacyPath, migratedPath);
        }
    }

    if ((await fs.readdir(legacyDirectory)).length === 0)
    {
        await fs.rmdir(legacyDirectory);
    }
}

export async function synchroniseAgentFiles(frameworkRoot = null, projectRoot = null, projectName = null)
{
    Log.info('[app-core] Agent files synchronisation...');

    const resolvedFrameworkRoot = frameworkRoot ?? path.resolve(__dirname, '..', '..');
    const resolvedProjectRoot = projectRoot ?? resolveProjectRoot();
    const skillPath = path.join('.agents', 'skills', 'appcorejs');
    const sourceAgent = path.join(resolvedFrameworkRoot, skillPath);
    const targetAgent = path.join(resolvedProjectRoot, skillPath);
    const legacyRoot = path.join(resolvedProjectRoot, 'agent');
    const legacyAgent = path.join(legacyRoot, 'appcorejs');

    if (sourceAgent !== targetAgent)
    {
        await copyDirectory(sourceAgent, targetAgent, { override: true });
    }

    if ((await findEntry(legacyRoot))?.isDirectory())
    {
        if ((await findEntry(legacyAgent))?.isDirectory())
        {
            await migrateLegacyAgentFiles(legacyAgent, targetAgent);
        }

        if ((await fs.readdir(legacyRoot)).length === 0)
        {
            await fs.rmdir(legacyRoot);
        }
    }

    Log.info('[app-core] Agent files synchronisation completed');
}
