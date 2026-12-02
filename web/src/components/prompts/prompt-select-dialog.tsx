"use client";

import { Check, Search } from "lucide-react";
import { type UIEvent, useEffect, useState } from "react";
import { App, Button, Empty, Input, Modal, Segmented, Spin, Tag } from "antd";

import { CREATION_TEMPLATES, type CreationTemplateKind } from "@/lib/creation-templates";
import { ALL_PROMPTS_OPTION } from "@/services/api/prompts";
import { cn } from "@/lib/utils";
import { PromptCard } from "./prompt-card";
import { usePromptList } from "./use-prompt-list";

export function PromptSelectDialog({ open, onOpenChange, onSelect, kind }: { open: boolean; onOpenChange: (open: boolean) => void; onSelect: (prompt: string) => void; kind?: CreationTemplateKind }) {
    const { message } = App.useApp();
    const [view, setView] = useState<"templates" | "library">("templates");
    const [keyword, setKeyword] = useState("");
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [selectedCategory, setSelectedCategory] = useState(ALL_PROMPTS_OPTION);
    const showLibrary = !kind || view === "library";
    const { query, items, tags: promptTags, categories: promptCategories } = usePromptList({ keyword, tags: selectedTags, category: selectedCategory, enabled: open && showLibrary });
    const toggleTag = (tag: string) => {
        if (tag === ALL_PROMPTS_OPTION) return setSelectedTags([]);
        setSelectedTags((items) => (items.includes(tag) ? items.filter((item) => item !== tag) : [...items, tag]));
    };
    const close = () => {
        onOpenChange(false);
        setView("templates");
    };
    const selectPrompt = (prompt: string) => {
        onSelect(prompt);
        close();
    };

    useEffect(() => {
        if (open && showLibrary && query.isError) message.error(query.error instanceof Error ? query.error.message : "获取提示词失败");
    }, [message, open, query.error, query.isError, showLibrary]);

    const handleListScroll = (event: UIEvent<HTMLDivElement>) => {
        const target = event.currentTarget;
        if (query.hasNextPage && !query.isFetchingNextPage && target.scrollTop + target.clientHeight >= target.scrollHeight - 160) void query.fetchNextPage();
    };

    return (
        <Modal title={kind ? "选择创作模板" : "提示词库"} open={open} onCancel={close} footer={null} width={1040} centered>
            <div data-canvas-no-zoom onWheelCapture={(event) => event.stopPropagation()}>
                {kind ? (
                    <Segmented<"templates" | "library">
                        className="mb-4"
                        value={view}
                        onChange={setView}
                        options={[{ value: "templates", label: "推荐模板" }, { value: "library", label: "提示词库" }]}
                    />
                ) : null}
                {!showLibrary ? (
                    <div className="thin-scrollbar grid max-h-[60dvh] gap-3 overflow-y-auto pt-1 sm:grid-cols-2">
                        {CREATION_TEMPLATES.filter((template) => template.kind === kind).map((template) => (
                            <article key={template.id} className="flex min-w-0 flex-col gap-3 rounded-xl border border-border p-4 sm:p-5">
                                <div>
                                    <h3 className="text-base font-semibold">{template.title}</h3>
                                    <p className="mt-1 text-sm text-muted-foreground">{template.description}</p>
                                </div>
                                <p className="rounded-lg bg-muted/60 px-3 py-2.5 text-sm leading-6">{template.prompt}</p>
                                <p className="text-xs text-muted-foreground">{template.referenceHint}</p>
                                <Button type="primary" className="mt-auto self-start" icon={<Check className="size-4" />} onClick={() => selectPrompt(template.prompt)}>
                                    使用模板
                                </Button>
                            </article>
                        ))}
                    </div>
                ) : null}
                <div hidden={!showLibrary}>
                    <div className="mx-auto max-w-2xl">
                        <Input size="large" prefix={<Search className="size-4 text-stone-400" />} value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="按标题查询" />
                    </div>
                    <div className="mt-5 grid gap-3">
                        <div className="grid gap-2 sm:grid-cols-[56px_minmax(0,1fr)] sm:items-start">
                            <div className="pt-2 text-xs font-medium text-stone-500 dark:text-stone-400">分类</div>
                            <div className="flex flex-wrap gap-2">
                                {promptCategories.map((category) => (
                                    <Tag.CheckableTag key={category} checked={selectedCategory === category} className={cn("prompt-filter-tag", selectedCategory === category && "is-active")} onChange={() => setSelectedCategory(category)}>
                                        {category}
                                    </Tag.CheckableTag>
                                ))}
                            </div>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-[56px_minmax(0,1fr)] sm:items-start">
                            <div className="pt-2 text-xs font-medium text-stone-500 dark:text-stone-400">标签</div>
                            <div className="thin-scrollbar flex max-h-[112px] flex-wrap gap-2 overflow-y-auto pr-1">
                                {promptTags.map((tag) => {
                                    const active = tag === ALL_PROMPTS_OPTION ? selectedTags.length === 0 : selectedTags.includes(tag);
                                    return (
                                        <Tag.CheckableTag key={tag} checked={active} className={cn("prompt-filter-tag", active && "is-active")} onChange={() => toggleTag(tag)}>
                                            {tag}
                                        </Tag.CheckableTag>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                    <div className="thin-scrollbar mt-6 max-h-[520px] overflow-y-auto pr-2" data-canvas-no-zoom onScroll={handleListScroll} onWheelCapture={(event) => event.stopPropagation()}>
                        {query.isLoading ? (
                            <div className="flex h-40 items-center justify-center">
                                <Spin />
                            </div>
                        ) : null}
                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {items.map((item) => (
                                <PromptCard key={item.id} item={item} onOpen={() => selectPrompt(item.prompt)} onCopy={() => selectPrompt(item.prompt)} actionLabel="使用此提示词" actionIcon={<Check className="size-3.5" />} actionType="primary" />
                            ))}
                        </div>
                        {!query.isLoading && items.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="没有找到匹配的提示词" className="py-8" /> : null}
                        {query.isFetchingNextPage ? (
                            <div className="py-4 text-center">
                                <Spin size="small" />
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>
        </Modal>
    );
}
