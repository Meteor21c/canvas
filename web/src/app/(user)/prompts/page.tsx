"use client";

import { ArrowUpRight, Clapperboard, FolderPlus, ImagePlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type UIEvent, useState } from "react";
import { App, Button, Empty, Input, Spin, Tag } from "antd";

import { PromptCard } from "@/components/prompts/prompt-card";
import { PromptDetailDialog } from "@/components/prompts/prompt-detail-dialog";
import { usePromptList } from "@/components/prompts/use-prompt-list";
import { useCopyText } from "@/hooks/use-copy-text";
import { CREATION_TEMPLATES, type CreationTemplateKind } from "@/lib/creation-templates";
import { cn } from "@/lib/utils";
import { stageWorkbenchPrompt } from "@/lib/workbench-prompt-handoff";
import { useAssetStore } from "@/stores/use-asset-store";
import { useUserStore } from "@/stores/use-user-store";
import { ALL_PROMPTS_OPTION, type Prompt } from "@/services/api/prompts";

export default function PromptsPage() {
    const { message } = App.useApp();
    const router = useRouter();
    const ownerId = useUserStore((state) => state.user?.id || "");
    const [titleKeyword, setTitleKeyword] = useState("");
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [selectedCategory, setSelectedCategory] = useState(ALL_PROMPTS_OPTION);
    const [selectedPrompt, setSelectedPrompt] = useState<Prompt | null>(null);
    const addAsset = useAssetStore((state) => state.addAsset);
    const copyText = useCopyText();
    const { query, items: promptItems, tags: promptTags, categories: promptCategoryOptions, total: totalPrompts } = usePromptList({ keyword: titleKeyword, tags: selectedTags, category: selectedCategory });

    const toggleTag = (tag: string) => {
        if (tag === ALL_PROMPTS_OPTION) return setSelectedTags([]);
        setSelectedTags((items) => (items.includes(tag) ? items.filter((item) => item !== tag) : [...items, tag]));
    };

    const savePromptAsset = (item: Prompt) => {
        addAsset({ kind: "text", title: item.title, coverUrl: item.coverUrl, tags: item.tags, source: item.category, data: { content: item.prompt }, metadata: { source: "prompt-library", promptId: item.id, githubUrl: item.githubUrl } });
        message.success("已加入我的素材");
    };

    const usePromptInWorkbench = (kind: CreationTemplateKind, item: Prompt) => {
        if (!stageWorkbenchPrompt(kind, ownerId, { content: item.prompt, title: item.title })) {
            message.error("无法带入提示词，请复制后在工作台粘贴");
            return;
        }
        router.push(`/${kind}`);
    };

    const handleListScroll = (event: UIEvent<HTMLDivElement>) => {
        const target = event.currentTarget;
        if (query.hasNextPage && !query.isFetchingNextPage && target.scrollTop + target.clientHeight >= target.scrollHeight - 160) {
            void query.fetchNextPage();
        }
    };

    return (
        <main className="h-full min-h-0 overflow-y-auto bg-background px-4 py-6 text-stone-900 sm:px-7 sm:py-8 dark:text-stone-100" onScroll={handleListScroll}>
            <div className="mx-auto max-w-7xl">
                <h1 className="text-3xl font-semibold tracking-tight">创作模板</h1>
                <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {CREATION_TEMPLATES.map((template) => {
                        const isImage = template.kind === "image";
                        const Icon = isImage ? ImagePlus : Clapperboard;

                        return (
                            <Link
                                key={template.id}
                                href={{ pathname: `/${template.kind}`, query: { template: template.id } }}
                                className="group flex min-w-0 gap-3 rounded-xl border border-stone-200 p-3.5 text-inherit transition-colors hover:border-stone-400 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-500 dark:border-stone-800 dark:hover:border-stone-600 dark:hover:bg-stone-900"
                            >
                                <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", isImage ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300" : "bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300")}>
                                    <Icon className="size-4" aria-hidden="true" />
                                </span>
                                <div className="flex min-w-0 flex-1 flex-col items-start">
                                    <span className="text-[11px] text-stone-500 dark:text-stone-400">{isImage ? "生图模板" : "视频模板"}</span>
                                    <h2 className="mt-0.5 text-sm font-semibold">{template.title}</h2>
                                    <p className="mt-1 text-xs leading-5 text-stone-600 dark:text-stone-400">{template.description}</p>
                                    <p className="mt-1 text-xs leading-5 text-stone-500 dark:text-stone-400">{template.referenceHint}</p>
                                    <span className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-medium">
                                        套用模板 <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                                    </span>
                                </div>
                            </Link>
                        );
                    })}
                </div>

                <section className="mt-8 border-t border-stone-200 pt-5 dark:border-stone-800" aria-labelledby="prompt-library-title">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-baseline gap-2">
                            <h2 id="prompt-library-title" className="text-lg font-semibold">提示词库</h2>
                            {query.isSuccess ? <span className="text-xs text-stone-500 dark:text-stone-400">{totalPrompts} 条</span> : null}
                        </div>
                        <Input.Search allowClear className="w-full sm:max-w-xs" aria-label="搜索提示词" placeholder="搜索标题或提示词" onSearch={(value) => setTitleKeyword(value.trim())} />
                    </div>
                    {query.data ? (
                        <div className="mt-4 grid gap-2.5">
                            <div className="grid gap-2 sm:grid-cols-[44px_minmax(0,1fr)] sm:items-start">
                                <div className="pt-1 text-xs font-medium text-stone-500 dark:text-stone-400">分类</div>
                                <div className="flex flex-wrap gap-2">
                                    {promptCategoryOptions.map((category) => (
                                        <Tag.CheckableTag key={category} checked={selectedCategory === category} className={cn("prompt-filter-tag", selectedCategory === category && "is-active")} onChange={() => setSelectedCategory(category)}>
                                            {category}
                                        </Tag.CheckableTag>
                                    ))}
                                </div>
                            </div>
                            <div className="grid gap-2 sm:grid-cols-[44px_minmax(0,1fr)] sm:items-start">
                                <div className="pt-1 text-xs font-medium text-stone-500 dark:text-stone-400">标签</div>
                                <div className="thin-scrollbar flex max-h-24 flex-wrap gap-2 overflow-y-auto pr-1">
                                    {promptTags.map((tag) => {
                                        const checked = tag === ALL_PROMPTS_OPTION ? selectedTags.length === 0 : selectedTags.includes(tag);
                                        return <Tag.CheckableTag key={tag} checked={checked} className={cn("prompt-filter-tag", checked && "is-active")} onChange={() => toggleTag(tag)}>{tag}</Tag.CheckableTag>;
                                    })}
                                </div>
                            </div>
                        </div>
                    ) : null}
                    {query.isLoading ? <div className="flex h-36 items-center justify-center"><Spin /></div> : null}
                    {query.isError ? (
                        <div className="mt-5 flex items-center justify-between gap-3 rounded-lg border border-stone-200 p-3 text-sm dark:border-stone-800" role="status">
                            <span>提示词加载失败</span>
                            <Button size="small" onClick={() => void query.refetch()}>重试</Button>
                        </div>
                    ) : null}
                    {promptItems.length > 0 ? (
                        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                            {promptItems.map((item) => (
                                <PromptCard
                                    key={item.id}
                                    item={item}
                                    onOpen={() => setSelectedPrompt(item)}
                                    onCopy={() => copyText(item.prompt, "提示词已复制")}
                                    extraAction={
                                        <Button size="small" icon={<FolderPlus className="size-3.5" />} onClick={() => savePromptAsset(item)}>
                                            加入我的素材
                                        </Button>
                                    }
                                />
                            ))}
                        </div>
                    ) : null}
                    {query.isSuccess && promptItems.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="没有找到匹配的提示词" className="py-10" /> : null}
                    {query.hasNextPage ? (
                        <div className="mt-5 text-center">
                            <Button loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>加载更多</Button>
                        </div>
                    ) : null}
                </section>
            </div>

            <PromptDetailDialog prompt={selectedPrompt} onClose={() => setSelectedPrompt(null)} onCopy={(prompt) => copyText(prompt, "提示词已复制")} onSaveAsset={savePromptAsset} onUsePrompt={usePromptInWorkbench} />
        </main>
    );
}
