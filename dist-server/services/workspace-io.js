import { readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, basename } from 'node:path';
/** Allowed workspace files that can be read/written */
export const ALLOWED_WORKSPACE_FILES = new Set([
    'SOUL.md', 'USER.md', 'AGENTS.md', 'MEMORY.md', 'TOOLS.md',
    'IDENTITY.md', 'HEARTBEAT.md', 'BOOT.md', 'BOOTSTRAP.md',
]);
/** Read a workspace file */
export async function readWorkspaceFile(workspacePath, filename) {
    if (!ALLOWED_WORKSPACE_FILES.has(filename))
        return null;
    const filePath = join(workspacePath, filename);
    try {
        return await readFile(filePath, 'utf-8');
    }
    catch {
        return null;
    }
}
/** Write a workspace file (atomic) */
export async function writeWorkspaceFile(workspacePath, filename, content) {
    if (!ALLOWED_WORKSPACE_FILES.has(filename))
        return false;
    const filePath = join(workspacePath, filename);
    try {
        await writeFile(filePath, content, 'utf-8');
        return true;
    }
    catch {
        return false;
    }
}
/** List daily memory logs from memory/ directory */
export async function listMemoryLogs(workspacePath) {
    const memoryDir = join(workspacePath, 'memory');
    if (!existsSync(memoryDir))
        return [];
    try {
        const entries = await readdir(memoryDir);
        const logs = entries
            .filter(e => e.endsWith('.md'))
            .sort()
            .reverse()
            .map(e => ({ date: basename(e, '.md'), path: join(memoryDir, e) }));
        return logs;
    }
    catch {
        return [];
    }
}
/** Read a specific memory log */
export async function readMemoryLog(workspacePath, date) {
    // Sanitize date to prevent path traversal
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
        return null;
    const filePath = join(workspacePath, 'memory', `${date}.md`);
    try {
        return await readFile(filePath, 'utf-8');
    }
    catch {
        return null;
    }
}
/** List skills in agent workspace skills/ directory */
export async function listWorkspaceSkills(workspacePath) {
    const skillsDir = join(workspacePath, 'skills');
    if (!existsSync(skillsDir))
        return [];
    try {
        const entries = await readdir(skillsDir, { withFileTypes: true });
        const skills = [];
        for (const entry of entries) {
            if (!entry.isDirectory())
                continue;
            const skillMd = join(skillsDir, entry.name, 'SKILL.md');
            let description;
            try {
                const content = await readFile(skillMd, 'utf-8');
                const descMatch = content.match(/description:\s*(.+)/mi);
                description = descMatch?.[1]?.trim();
            }
            catch { /* no SKILL.md */ }
            skills.push({ name: entry.name, description });
        }
        return skills;
    }
    catch {
        return [];
    }
}
/** List shared skills from ~/.openclaw/skills/ */
export async function listSharedSkills(openclawRoot) {
    const skillsDir = join(openclawRoot, 'skills');
    if (!existsSync(skillsDir))
        return [];
    try {
        const entries = await readdir(skillsDir, { withFileTypes: true });
        const skills = [];
        for (const entry of entries) {
            if (!entry.isDirectory())
                continue;
            const skillMd = join(skillsDir, entry.name, 'SKILL.md');
            let description;
            try {
                const content = await readFile(skillMd, 'utf-8');
                const descMatch = content.match(/description:\s*(.+)/mi);
                description = descMatch?.[1]?.trim();
            }
            catch { /* no SKILL.md */ }
            skills.push({ name: entry.name, description });
        }
        return skills;
    }
    catch {
        return [];
    }
}
//# sourceMappingURL=workspace-io.js.map