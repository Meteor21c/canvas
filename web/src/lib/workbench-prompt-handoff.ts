import type { CreationTemplateKind } from "@/lib/creation-templates";

type WorkbenchPrompt = { content: string; title: string };

let pending: { kind: CreationTemplateKind; ownerId: string; prompt: WorkbenchPrompt; expiresAt: number } | undefined;

export function stageWorkbenchPrompt(kind: CreationTemplateKind, ownerId: string, prompt: WorkbenchPrompt) {
    if (!ownerId || !prompt.content.trim()) return false;
    pending = { kind, ownerId, prompt, expiresAt: Date.now() + 120_000 };
    return true;
}

export function takeWorkbenchPrompt(kind: CreationTemplateKind, ownerId: string) {
    const entry = pending;
    pending = undefined;
    if (entry?.kind === kind && entry.ownerId === ownerId && entry.expiresAt > Date.now()) return entry.prompt;
}
