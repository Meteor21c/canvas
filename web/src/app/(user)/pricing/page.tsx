"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, Coins, ImageIcon, RefreshCw, Video } from "lucide-react";
import { ModelPicker } from "@/components/model-picker";
import { imageSizeOptions } from "@/components/image-settings-panel";
import { imageAspectRatio, imageResolutionSelection, imageSizeAllowed, resolveImageRequestSize } from "@/lib/image-resolution";
import { boundVideoSeconds, VideoDurationControl } from "@/components/video-settings-panel";
import { QuoteDetails } from "@/components/pricing/price-summary";
import { useMeteorPricing, useVideoCostHistory } from "@/hooks/use-meteor-pricing";
import { formatOfficialRate, formatPrice, priceNumber, pricingUnit } from "@/lib/meteor-pricing";
import { normalizeLocalChannels, useEffectiveConfig, type AiConfig } from "@/stores/use-config-store";
import type { MeteorQuote, MeteorVideoCostRecord, PricingKind } from "@/types/meteor-pricing";

export default function PricingPage() {
    return <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">正在读取计价标准…</div>}><PricingWorkspace /></Suspense>;
}

function PricingWorkspace() {
    const search = useSearchParams();
    const config = useEffectiveConfig();
    const [kind, setKind] = useState<PricingKind>(search.get("kind") === "video" ? "video" : "image");
    const [selected, setSelected] = useState({ model: search.get("model") || "", channelId: search.get("channelId") || "" });
    const [parameters, setParameters] = useState<Partial<AiConfig>>({});
    const [inputVideo, setInputVideo] = useState(false);
    const [frameRate, setFrameRate] = useState(30);
    const [inputImageCount, setInputImageCount] = useState(0);
    const [inputVideoSeconds, setInputVideoSeconds] = useState(0);
    const choices = useMemo(() => (config.channelMode === "remote" ? config.publicChannels : normalizeLocalChannels(config)).flatMap(channel => (channel.models || []).filter(model => channel.modelCapabilities?.[model] === kind).map(model => ({ model, channelId: channel.id || "", channelName: channel.name || "本站分组" }))), [config, kind]);
    const current = choices.find(option => option.model === selected.model && option.channelId === selected.channelId) || choices[0];
    const localConfig = useMemo(() => ({ ...config, ...parameters, ...(kind === "image" ? { imageModel: current?.model || "", imageChannelId: current?.channelId || "" } : { videoModel: current?.model || "", videoChannelId: current?.channelId || "" }) }), [config, parameters, kind, current?.model, current?.channelId]);
    const { input, capabilities, quote } = useMeteorPricing(localConfig, kind, { model: current?.model || "", channelId: current?.channelId || "", inputVideo, frameRate, inputImageCount, inputVideoSeconds });
    const history = useVideoCostHistory({ model: input.model, channelId: input.channelId }, kind === "video" && Boolean(current));
    const enhancement = current?.model === "tencent-mps-superres";
    const capability = capabilities.data;
    const fixedPrice = kind === "video" && (capability?.videoProvider ?? config.publicChannels.find(channel => channel.id === current?.channelId)?.videoProvider) === "fixed-video";
    const h3 = current?.model === "MiniMax-H3" && !fixedPrice;
    const duration = capability?.duration;
    const imageMaxBatch = Math.min(4, Math.max(1, capability?.maxBatch || 4));
    const hasAudio = capability?.scenarios.some(scenario => scenario.audio) === true;
    const update = (patch: Partial<AiConfig>) => setParameters(previous => ({ ...previous, ...patch }));
    useEffect(() => {
        if (!capability?.available) return;
        const patch: Partial<AiConfig> = {};
        if (capability.resolutions.length && !capability.resolutions.some(value => value.toLowerCase() === input.resolution.toLowerCase())) {
            if (kind === "video") patch.vquality = capability.resolutions[0];
            else Object.assign(patch, imageResolutionSelection(current?.model || "", capability.resolutions[0], localConfig.size));
        }
        if (kind === "video" && duration) {
            const seconds = String(boundVideoSeconds(localConfig.videoSeconds, duration));
            if (seconds !== localConfig.videoSeconds) patch.videoSeconds = seconds;
        }
        if (kind === "image") {
            const count = String(Math.max(1, Math.min(imageMaxBatch, Math.round(Number(localConfig.count)) || 1)));
            if (count !== localConfig.count) patch.count = count;
        }
        if (kind === "video" && !capability.scenarios.some(scenario => scenario.audio) && localConfig.videoGenerateAudio === "true") patch.videoGenerateAudio = "false";
        if (Object.keys(patch).length) setParameters(previous => ({ ...previous, ...patch }));
    }, [capability, duration, imageMaxBatch, input.resolution, kind, localConfig.count, localConfig.videoSeconds, localConfig.videoGenerateAudio]);
    const changeKind = (next: PricingKind) => { setKind(next); setParameters({}); setSelected({ model: "", channelId: "" }); setInputVideo(false); };
    const requestRefresh = () => { void capabilities.refetch(); void quote.refetch(); if (kind === "video") void history.refetch(); };
    return (
        <main className="h-full overflow-y-auto bg-background px-4 py-8 sm:px-8">
            <div className="mx-auto max-w-5xl space-y-6 pb-10">
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div><p className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-muted-foreground"><Coins className="size-4" />流星 API 创作台</p><h1 className="text-3xl font-semibold tracking-tight">计价标准</h1><p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">查看当前账号的图片与视频计价，调整参数即可获取报价与预扣金额。</p></div>
                    <button type="button" onClick={requestRefresh} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs transition hover:bg-muted disabled:opacity-50" disabled={!current || capabilities.isFetching || quote.isFetching}><RefreshCw className={`size-3.5 ${capabilities.isFetching || quote.isFetching ? "animate-spin" : ""}`} />刷新价格</button>
                </header>
                <div className="inline-flex gap-1 rounded-xl border border-border p-1">{([{ value: "image", label: "图片", Icon: ImageIcon }, { value: "video", label: "视频", Icon: Video }] as const).map(({ value, label, Icon }) => <button key={value} type="button" onClick={() => changeKind(value)} aria-pressed={kind === value} style={kind === value ? { color: "var(--background)" } : undefined} className={`inline-flex items-center gap-2 rounded-lg px-5 py-2 text-sm transition ${kind === value ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted"}`}><Icon className="size-4" />{label}</button>)}</div>
                {!choices.length ? <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">当前账号暂无可用的{kind === "image" ? "图片" : "视频"}模型。请检查所用密钥的分组权限。</div> : <>
                    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                        <section className="rounded-2xl border border-border p-5 sm:p-6">
                            <h2 className="mb-5 text-base font-medium">选择模型与参数</h2>
                            <div className="space-y-5">
                                <Field label="模型 / 分组"><ModelPicker config={localConfig} value={current?.model} channelId={current?.channelId} capability={kind} showVideoModelDetails={kind === "video"} onChange={(model, channelId) => { setSelected({ model, channelId: channelId || "" }); setParameters({}); }} fullWidth /></Field>
                                <div className="grid grid-cols-2 gap-4">
                                    <Field label={kind === "video" ? "清晰度" : "分辨率"}><select aria-label={kind === "video" ? "视频清晰度" : "图片分辨率"} className={control} value={input.resolution} disabled={!capability?.available || !capability.resolutions.length} onChange={event => update(kind === "video" ? { vquality: event.target.value } : imageResolutionSelection(current?.model || "", event.target.value, localConfig.size))}>{capability?.resolutions.length ? capability.resolutions.map(resolution => <option key={resolution} value={resolution.toLowerCase()}>{resolution === "auto" && fixedPrice ? "模型默认" : resolution.toUpperCase()}</option>) : <option value={input.resolution}>{input.resolution.toUpperCase() || "暂无可用规格"}</option>}</select></Field>
                                    {!enhancement && (!fixedPrice || capability?.aspectRatios?.length) ? <Field label="画面比例">{kind === "image" ? <select aria-label="图片画面比例" className={control} value={imageAspectRatio(localConfig.size)} onChange={event => {
                                        const size = event.target.value;
                                        const supported = capability?.resolutions.find(resolution => imageSizeAllowed(current?.model || "", resolveImageRequestSize(resolution, size)));
                                        update({ size, ...(!imageSizeAllowed(current?.model || "", resolveImageRequestSize(localConfig.imageResolution, size)) && supported ? { imageResolution: supported } : {}) });
                                    }}>{imageSizeOptions.filter(option => imageSizeAllowed(current?.model || "", resolveImageRequestSize(localConfig.imageResolution, option.value)) || capability?.resolutions.some(resolution => imageSizeAllowed(current?.model || "", resolveImageRequestSize(resolution, option.value)))).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : fixedPrice ? <select aria-label="视频画面比例" className={control} value={input.size} onChange={event => update({ size: event.target.value })}>{capability?.aspectRatios?.map(ratio => <option key={ratio} value={ratio}>{ratio}</option>)}</select> : <input className={control} value={localConfig.size} onChange={event => update({ size: event.target.value })} placeholder="例如 16:9" />}</Field> : null}
                                </div>
                                {kind === "image" ? <><div className="grid grid-cols-2 gap-4"><Field label="质量"><select aria-label="图片质量" className={control} value={localConfig.quality} onChange={event => update({ quality: event.target.value })}>{[{ value: "auto", label: "自动" }, { value: "low", label: "低" }, { value: "medium", label: "中" }, { value: "high", label: "高" }].map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></Field><Field label="输出尺寸"><div className="flex h-10 items-center text-sm">{input.size === "auto" ? "自动" : input.size.replace("x", " × ")}</div></Field></div><Field label={"生成数量（最多 " + imageMaxBatch + " 张）"}><select aria-label="生成数量" className={control} value={localConfig.count} onChange={event => update({ count: event.target.value })}>{Array.from({ length: imageMaxBatch }, (_, index) => index + 1).map(count => <option key={count} value={String(count)}>{count} 张</option>)}</select></Field></>
                                    : enhancement ? <Field label="帧率档位"><select className={control} value={frameRate} onChange={event => setFrameRate(Number(event.target.value))}>{(capability?.frameRates?.length ? capability.frameRates : [30, 60, 120]).map(value => <option key={value} value={value}>{value} FPS</option>)}</select></Field> : <><Field label="时长（秒）">{duration && capability?.available ? <VideoDurationControl value={localConfig.videoSeconds} bounds={duration} onChange={value => update({ videoSeconds: value })} /> : <p className="text-xs text-muted-foreground">{capability?.fixedDuration ? "由模型决定" : "当前模型未提供可核实的时长范围。"}</p>}{duration ? <span className="mt-1.5 block text-xs text-muted-foreground">{duration.values?.length ? `可选 ${duration.values.join("、")} 秒` : `支持 ${duration.min}–${duration.max} 秒整数`}</span> : null}</Field>{!fixedPrice ? <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm"><label className="inline-flex items-center gap-2"><input type="checkbox" checked={localConfig.videoGenerateAudio === "true"} disabled={!capability?.available || !hasAudio} onChange={event => update({ videoGenerateAudio: String(event.target.checked) })} />生成音频</label><label className="inline-flex items-center gap-2"><input type="checkbox" checked={inputVideo} onChange={event => setInputVideo(event.target.checked)} />包含视频参考</label></div> : null}</>}
                                {h3 ? <div className="grid grid-cols-2 gap-4"><Field label="参考图数量"><input className={control} type="number" min={0} max={10} value={inputImageCount} onChange={event => setInputImageCount(Math.max(0, Math.min(10, Math.floor(Number(event.target.value) || 0))))} /></Field><Field label="参考视频总时长（秒）"><input className={control} type="number" min={0} value={inputVideoSeconds} onChange={event => { const seconds = Math.max(0, Number(event.target.value) || 0); setInputVideoSeconds(seconds); setInputVideo(seconds > 0); }} /></Field></div> : null}
                            </div>
                        </section>
                        <section className="rounded-2xl border border-border bg-muted/20 p-5 sm:p-6" aria-live="polite"><div className="mb-5 flex items-baseline justify-between gap-3"><h2 className="text-base font-medium">当前参数报价</h2><span className="truncate text-xs text-muted-foreground">{current?.channelName}</span></div>{quote.isLoading ? <p className="text-sm text-muted-foreground">正在读取报价…</p> : quote.error ? <p className="text-sm text-muted-foreground">当前报价暂不可用，请检查参数或稍后刷新。</p> : quote.data ? <QuoteDetails quote={quote.data} count={input.count} duration={input.duration} resolution={kind === "image" ? input.size : input.resolution} /> : <p className="text-sm text-muted-foreground">尚未取得报价。</p>}<div className="mt-6 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground"><p>{fixedPrice ? "视频按条结算。" : "按张计费按所选尺寸与数量结算，Token 计费按实际用量结算。"}</p><p className="mt-2">有预扣金额的任务将先冻结额度，完成后多退少补。余额变动可查看用量记录。</p></div></section>
                    </div>
                    <section className="overflow-hidden rounded-2xl border border-border"><div className="border-b border-border px-5 py-4"><h2 className="font-medium">模型计价规则</h2><p className="mt-1 text-xs text-muted-foreground">{fixedPrice ? "单价适用于当前模型和分组。" : "不同清晰度、音频和参考素材可能采用不同单价。"}</p></div>{capabilities.isLoading ? <p className="p-5 text-sm text-muted-foreground">正在读取规则…</p> : kind === "image" && quote.data ? <ImageRules quote={quote.data} /> : capabilities.error || !capability?.scenarios.length ? <p className="p-5 text-sm text-muted-foreground">当前没有可核实的计价规则。{capability?.notice}</p> : <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-muted/30 text-xs text-muted-foreground"><tr>{["规格 / 场景", "本站单价", "官方单价", "相对官方"].map(label => <th className="px-5 py-3 font-normal" key={label}>{label}</th>)}</tr></thead><tbody>{capability.scenarios.map((scenario, index) => <tr className="border-t border-border/70" key={index}><td className="px-5 py-3"><span className="uppercase">{scenario.resolutions.map(resolution => resolution === "auto" && fixedPrice ? "模型默认" : resolution).join(" / ") || "当前规格"}</span>{kind === "video" ? <span className="mt-1 block text-xs text-muted-foreground">{scenario.billingMode === "task" ? "按条计费" : scenario.frameRate ? `${scenario.frameRate} FPS` : `${scenario.audio ? "带音频" : "不带音频"} · ${scenario.inputVideo ? "含视频参考" : "无视频参考"}`}</span> : null}</td><td className="px-5 py-3">{formatPrice(scenario.siteUnitPrice, scenario.currency)}{priceNumber(scenario.siteUnitPrice) !== null ? pricingUnit(scenario.billingMode, scenario.unit) : ""}</td><td className="px-5 py-3 text-muted-foreground">{formatPrice(scenario.officialUnitPrice, scenario.currency)}{priceNumber(scenario.officialUnitPrice) !== null ? pricingUnit(scenario.billingMode, scenario.unit) : ""}</td><td className="px-5 py-3 text-xs">{formatOfficialRate(scenario.saleRateToOfficial) || "暂无可比数据"}{scenario.surcharges?.map(charge => <div key={charge.code} className="mt-1 text-muted-foreground">{charge.unit === "image" ? `前${charge.freeUnits}张参考图免费，超出` : "参考视频 "}{formatPrice(charge.siteUnitPrice, scenario.currency)} / {charge.unit === "image" ? "张" : "秒"}</div>)}</td></tr>)}</tbody></table></div>}</section>
                    {kind === "video" ? <section className="overflow-hidden rounded-2xl border border-border" aria-live="polite">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4"><div><h2 className="font-medium">我的费用参考</h2><p className="mt-1 text-xs text-muted-foreground">当前模型近 90 天最近 20 次已结算记录，仅展示参数与费用。</p></div><button type="button" className="text-xs underline underline-offset-2 disabled:opacity-50" disabled={history.isFetching} onClick={() => void history.refetch()}>刷新记录</button></div>
                        {history.isLoading ? <p className="p-5 text-sm text-muted-foreground">正在读取费用记录…</p> : history.error ? <p className="p-5 text-sm text-muted-foreground">费用记录暂不可用，请稍后刷新。</p> : history.data?.length ? <VideoCostRows rows={history.data} /> : <p className="p-5 text-sm text-muted-foreground">暂无已结算记录。完成任务后可在这里查看费用参考。</p>}
                    </section> : null}
                </>}
                <footer className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground"><span>价格随当前模型和分组规则更新。</span><a className="inline-flex items-center gap-1 underline" href="/usage">用量记录<ArrowUpRight className="size-3" /></a></footer>
            </div>
        </main>
    );
}

const control = "h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-foreground/50 disabled:opacity-50";
function VideoCostRows({ rows }: { rows: MeteorVideoCostRecord[] }) {
    return <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-muted/30 text-xs text-muted-foreground"><tr>{["时间", "参数", "时长", "输出 Token", "实际费用", "平均 / 秒"].map(label => <th key={label} className="px-5 py-3 font-normal">{label}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={`${row.createdAt}-${index}`} className="border-t border-border/70">
        <td className="whitespace-nowrap px-5 py-3 text-xs text-muted-foreground">{new Date(row.createdAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
        <td className="px-5 py-3"><span className="uppercase">{[row.resolution, row.frameRate ? `${row.frameRate} FPS` : "", row.aspectRatio].filter(Boolean).join(" · ")}</span><span className="mt-1 block text-xs text-muted-foreground">{[row.sceneName, row.audio === undefined ? "" : row.audio ? "带音频" : "不带音频", row.inputImageCount ? `${row.inputImageCount} 张参考图` : "", row.inputVideoSeconds ? `${row.inputVideoSeconds} 秒参考视频` : ""].filter(Boolean).join(" · ")}</span></td>
        <td className="px-5 py-3">{row.durationSeconds > 0 ? <>{row.durationSeconds} 秒<span className="block text-xs text-muted-foreground">{row.durationSource === "actual" ? "实际时长" : "参数时长"}</span></> : "—"}</td>
        <td className="px-5 py-3 tabular-nums">{row.outputTokens > 0 ? row.outputTokens.toLocaleString("zh-CN") : "—"}</td>
        <td className="px-5 py-3 font-medium tabular-nums">{formatPrice(row.actualAmount, row.currency)}</td>
        <td className="px-5 py-3 tabular-nums">{priceNumber(row.averagePerSecond) !== null ? formatPrice(row.averagePerSecond, row.currency) : "—"}</td>
    </tr>)}</tbody></table></div>;
}
function ImageRules({ quote }: { quote: MeteorQuote }) {
    const tiers = Object.entries(quote.imagePriceBySize || {}).filter(([, value]) => priceNumber(value) !== null);
    const tokenRows = ([
        ["inputPerMillion", "文本输入"], ["cacheReadPerMillion", "缓存读取"], ["imageInputPerMillion", "图片输入"], ["imageOutputPerMillion", "图片输出"], ["outputPerMillion", "文本输出"],
    ] as const).filter(([key]) => priceNumber(quote.tokenPrices?.[key]) !== null);
    return <div className="p-5 text-sm">{tiers.length ? <div className="grid gap-3 sm:grid-cols-3">{tiers.map(([tier, value]) => <div key={tier} className="rounded-xl bg-muted/30 px-4 py-3"><div className="text-xs uppercase text-muted-foreground">{tier}</div><div className="mt-1 font-medium">{formatPrice(value, quote.currency)} / 张</div></div>)}</div> : tokenRows.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{tokenRows.map(([key, label]) => <div key={key} className="rounded-xl bg-muted/30 px-4 py-3"><div className="text-xs text-muted-foreground">{label}</div><div className="mt-1 font-medium">{formatPrice(quote.tokenPrices?.[key], quote.currency)} / 百万 Token</div></div>)}</div> : <p className="text-muted-foreground">{quote.notice || "当前没有可核实的分档计价数据。"}</p>}</div>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return <div><label className="mb-2 block text-xs font-medium text-muted-foreground">{label}</label>{children}</div>;
}
