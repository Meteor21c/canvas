"use client";

import { App } from "antd";
import { useEffect } from "react";

import { getCreationTemplate, type CreationTemplateKind } from "@/lib/creation-templates";
import { takeWorkbenchPrompt } from "@/lib/workbench-prompt-handoff";

export function useWorkbenchPrompt(kind: CreationTemplateKind, userId: string, onApply: (prompt: string) => void) {
    const { message } = App.useApp();

    useEffect(() => {
        if (!userId) return;

        const url = new URL(window.location.href);
        const templateId = url.searchParams.get("template");
        const draft = takeWorkbenchPrompt(kind, userId);
        if (templateId !== null) {
            url.searchParams.delete("template");
            window.history.replaceState(null, "", url);
            const template = getCreationTemplate(templateId, kind);
            if (!template) return;
            onApply(template.prompt);
            message.success(`已填入「${template.title}」`);
        } else if (draft) {
            onApply(draft.content);
            message.success(`已填入「${draft.title}」`);
        }
    }, [kind, userId, onApply, message]);
}
