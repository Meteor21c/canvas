"use client";

import { type ReactNode, useEffect, useState } from "react";
import { ConfigProvider, Switch } from "antd";

import { type CanvasTheme } from "@/lib/canvas-theme";
import type { AiConfig } from "@/stores/use-config-store";
import { useMeteorCapabilities } from "@/hooks/use-meteor-pricing";
import { imageAspectRatio, imageResolutionOptions, imageResolutionSelection, imageSizeAllowed, imageSizeTier, normalizeImageResolution, resolveImageRequestSize } from "@/lib/image-resolution";

const qualityOptions = [
    { value: "auto", label: "自动" },
    { value: "high", label: "高" },
    { value: "medium", label: "中" },
    { value: "low", label: "低" },
];
const DIMENSION_STEP = 16;

const aspectOptions = [
    { value: "1:1", label: "1:1", width: 1024, height: 1024, icon: "square" },
    { value: "3:2", label: "3:2", width: 1536, height: 1024, icon: "landscape" },
    { value: "2:3", label: "2:3", width: 1024, height: 1536, icon: "portrait" },
    { value: "4:3", label: "4:3", width: 1024, height: 768, icon: "landscape" },
    { value: "3:4", label: "3:4", width: 768, height: 1024, icon: "portrait" },
    { value: "16:9", label: "16:9", width: 1920, height: 1080, icon: "landscape" },
    { value: "9:16", label: "9:16", width: 1080, height: 1920, icon: "portrait" },
    { value: "21:9", label: "21:9", width: 1568, height: 672, icon: "landscape" },
];

export const imageSizeOptions = aspectOptions.map((item) => ({
    value: item.value,
    label: item.label,
}));

type ImageSettingsPanelProps = {
    config: AiConfig;
    onConfigChange: (key: "quality" | "imageResolution" | "imageOutputFormat" | "size" | "count" | "canvasImageCount", value: string) => void;
    theme: CanvasTheme;
    showTitle?: boolean;
    showSize?: boolean;
    showCount?: boolean;
    className?: string;
    maxCount?: number;
    quickCount?: number;
};

export function ImageSettingsPanel({ config, onConfigChange, theme, showTitle = true, showSize = true, showCount = true, className = "w-[320px] space-y-4 rounded-2xl px-1 py-0.5", maxCount = 4, quickCount = 4 }: ImageSettingsPanelProps) {
    const [snapDimensionToStep, setSnapDimensionToStep] = useState(true);
    const quality = config.quality || "auto";
    const count = Math.max(1, Math.min(4, maxCount, Math.floor(Math.abs(Number(config.count)) || 1)));
    const activeSize = config.size || "auto";
    const resolution = imageSizeTier(activeSize) || normalizeImageResolution(config.imageResolution);
    const capabilities = useMeteorCapabilities({ kind: "image", model: config.model, channelId: config.imageChannelId || config.activeChannelId });
    const gif = config.imageOutputFormat === "gif";
    const supportsGIF = capabilities.data?.outputFormats?.includes("gif");
    const selectFormat = (value: string) => {
        onConfigChange("imageOutputFormat", value);
        if (value === "gif") {
            onConfigChange("count", "1");
            onConfigChange("canvasImageCount", "1");
        }
    };
    useEffect(() => {
        if (gif && capabilities.data && !supportsGIF) onConfigChange("imageOutputFormat", "");
    }, [capabilities.data, gif, supportsGIF]);
    const resolutions = imageResolutionOptions.filter(option => capabilities.data?.resolutions.some(value => value.toLowerCase() === option.value));
    const selectedAspect = aspectOptions.find(item => item.value === imageAspectRatio(activeSize));
    const dimensions = readSizeDimensions(resolveImageRequestSize(resolution, activeSize) || "", selectedAspect || aspectOptions[0]);
    const selectResolution = (value: string) => {
        const selection = imageResolutionSelection(config.model, value, activeSize);
        onConfigChange("imageResolution", selection.imageResolution);
        onConfigChange("size", selection.size);
    };
    useEffect(() => {
        if (resolutions.length && !resolutions.some(option => option.value === resolution)) selectResolution(resolutions[0].value);
    }, [capabilities.data, resolution]);
    const selectAspect = (value: string) => {
        const option = aspectOptions.find((item) => item.value === value);
        if (!imageSizeAllowed(config.model, resolveImageRequestSize(resolution, value))) {
            const supported = resolutions.find(tier => imageSizeAllowed(config.model, resolveImageRequestSize(tier.value, value)));
            if (!supported) return;
            onConfigChange("imageResolution", supported.value);
        }
        onConfigChange("size", option?.value || "1:1");
    };
    const updateDimension = (key: "width" | "height", value: number | null) => {
        const next = Math.max(1, Math.floor(value || dimensions[key] || 1024));
        const width = key === "width" ? next : dimensions.width;
        const height = key === "height" ? next : dimensions.height;
        onConfigChange("size", `${alignDimension(width, snapDimensionToStep)}x${alignDimension(height, snapDimensionToStep)}`);
    };

    return (
        <ImageSettingsTheme theme={theme}>
            <div
                className={className}
                style={{ color: theme.node.text }}
                onMouseDown={(event) => {
                    event.stopPropagation();
                    if (event.target instanceof HTMLInputElement) return;
                    if (document.activeElement instanceof HTMLInputElement && event.currentTarget.contains(document.activeElement)) document.activeElement.blur();
                }}
            >
                {showTitle ? <div className="text-lg font-semibold">图像设置</div> : null}
                {supportsGIF ? <div className="space-y-2.5">
                    <SettingTitle color={theme.node.muted}>输出格式</SettingTitle>
                    <div className="grid grid-cols-2 gap-2.5">
                        <OptionPill selected={!gif} theme={theme} onClick={() => selectFormat("")}>默认图片</OptionPill>
                        <OptionPill selected={gif} theme={theme} onClick={() => selectFormat("gif")}>GIF 动图</OptionPill>
                    </div>
                </div> : null}
                {gif ? <p className="text-xs" style={{ color: theme.node.muted }}>每次生成 1 张动图，尺寸自动，暂不支持参考图。请下载原文件保存。</p> : null}
                <div className="space-y-2.5">
                    <SettingTitle color={theme.node.muted}>质量</SettingTitle>
                    <div className="grid grid-cols-4 gap-2.5">
                        {qualityOptions.map((item) => (
                            <OptionPill key={item.value} selected={quality === item.value} theme={theme} onClick={() => onConfigChange("quality", item.value)}>
                                {item.label}
                            </OptionPill>
                        ))}
                    </div>
                </div>
                {showSize && !gif ? (
                    <>
                        <div className="space-y-2.5">
                            <SettingTitle color={theme.node.muted}>分辨率</SettingTitle>
                            <div className="grid grid-cols-3 gap-2.5">
                                {(resolutions.length ? resolutions : imageResolutionOptions.filter(option => option.value === resolution)).map(option => <OptionPill key={option.value} selected={resolution === option.value} theme={theme} onClick={() => selectResolution(option.value)}>{option.label}</OptionPill>)}
                            </div>
                        </div>
                        <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-3">
                                <SettingTitle color={theme.node.muted}>尺寸</SettingTitle>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-medium" style={{ color: theme.node.muted }}>
                                        16倍数对齐
                                    </span>
                                    <span title="输入完成后自动向上补成 16 的倍数" onMouseDown={(event) => event.stopPropagation()}>
                                        <Switch size="small" checked={snapDimensionToStep} onChange={setSnapDimensionToStep} />
                                    </span>
                                </div>
                            </div>
                            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
                                <DimensionInput prefix="W" value={dimensions.width} disabled={activeSize === "auto"} theme={theme} alignToStep={snapDimensionToStep} onChange={(value) => updateDimension("width", value)} />
                                <span className="text-lg opacity-45">↔</span>
                                <DimensionInput prefix="H" value={dimensions.height} disabled={activeSize === "auto"} theme={theme} alignToStep={snapDimensionToStep} onChange={(value) => updateDimension("height", value)} />
                            </div>
                            {!imageSizeAllowed(config.model, resolveImageRequestSize(resolution, activeSize)) ? <p role="alert" className="text-xs text-red-500">当前模型不支持该尺寸，请调整分辨率或宽高。</p> : null}
                        </div>
                        <div className="space-y-2.5">
                            <SettingTitle color={theme.node.muted}>宽高比</SettingTitle>
                            <div className="grid grid-cols-4 gap-2.5">
                                {aspectOptions.map((item) => (
                                    <button
                                        key={item.value}
                                        type="button"
                                        className="flex h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border bg-transparent text-xs transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-30"
                                        disabled={!imageSizeAllowed(config.model, resolveImageRequestSize(resolution, item.value)) && !resolutions.some(tier => imageSizeAllowed(config.model, resolveImageRequestSize(tier.value, item.value)))}
                                        style={{ borderColor: selectedAspect?.value === item.value ? theme.node.text : theme.node.stroke, background: "transparent", color: theme.node.text }}
                                        onMouseDown={(event) => event.stopPropagation()}
                                        onClick={() => selectAspect(item.value)}
                                    >
                                        <AspectIcon type={item.icon} width={item.width} height={item.height} color={theme.node.text} />
                                        <span>{item.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </>
                ) : null}
                {showCount && !gif ? (
                    <div className="space-y-2.5">
                        <SettingTitle color={theme.node.muted}>生成张数</SettingTitle>
                        <div className="grid grid-cols-4 gap-2.5">
                            {Array.from({ length: Math.min(4, maxCount, quickCount) }, (_, index) => index + 1).map((value) => (
                                <OptionPill key={value} selected={count === value} theme={theme} onClick={() => onConfigChange("count", String(value))}>
                                    {value} 张
                                </OptionPill>
                            ))}
                        </div>
                    </div>
                ) : null}
            </div>
        </ImageSettingsTheme>
    );
}

export function ImageSettingsTheme({ theme, children }: { theme: CanvasTheme; children: ReactNode }) {
    return (
        <ConfigProvider
            theme={{
                token: { colorBgContainer: theme.toolbar.panel, colorBgElevated: theme.toolbar.panel, colorBorder: theme.node.stroke, colorPrimary: theme.node.activeStroke, colorText: theme.node.text, colorTextLightSolid: theme.node.panel },
                components: { Button: { defaultBg: theme.toolbar.panel, defaultBorderColor: theme.node.stroke, defaultColor: theme.node.text } },
            }}
        >
            {children}
        </ConfigProvider>
    );
}

export function imageQualityLabel(value: string) {
    return ({ auto: "自动", high: "高", medium: "中", low: "低" } as Record<string, string>)[value] || value;
}

export function imageSizeLabel(size: string) {
    return aspectOptions.find((item) => item.value === size)?.label || size;
}

function OptionPill({ selected, theme, onClick, children }: { selected: boolean; theme: CanvasTheme; onClick: () => void; children: ReactNode }) {
    return (
        <button
            type="button"
            className="h-9 cursor-pointer whitespace-nowrap rounded-lg border px-2 text-sm font-medium transition hover:opacity-80"
            style={{ background: selected ? theme.toolbar.activeBg : "transparent", borderColor: selected ? theme.node.activeStroke : theme.node.stroke, color: theme.node.text }}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={onClick}
        >
            {children}
        </button>
    );
}

function DimensionInput({ prefix, value, disabled, theme, alignToStep, onChange }: { prefix: string; value: number; disabled: boolean; theme: CanvasTheme; alignToStep: boolean; onChange: (value: number | null) => void }) {
    const commit = (input: HTMLInputElement) => {
        const next = alignDimension(Math.max(1, Math.floor(Number(input.value) || value || 1024)), alignToStep);
        input.value = String(next);
        onChange(next);
    };

    return (
        <label className="flex h-9 overflow-hidden rounded-xl text-sm" style={{ background: theme.node.fill, color: theme.node.text, opacity: disabled ? 0.55 : 1 }}>
            <span className="grid w-9 place-items-center" style={{ color: theme.node.muted }}>
                {prefix}
            </span>
            <input
                type="number"
                min={1}
                disabled={disabled}
                className="min-w-0 flex-1 bg-transparent px-2 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                defaultValue={value || ""}
                key={`${prefix}-${value}`}
                onBlur={(event) => commit(event.currentTarget)}
                onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                }}
                onMouseDown={(event) => event.stopPropagation()}
            />
        </label>
    );
}

function CountInput({ value, max, theme, onChange }: { value: number; max: number; theme: CanvasTheme; onChange: (value: number | null) => void }) {
    return (
        <label className="col-span-2 flex h-9 overflow-hidden rounded-full border text-sm" style={{ borderColor: theme.node.stroke, color: theme.node.text }}>
            <input
                type="number"
                min={1}
                max={max}
                className="min-w-0 flex-1 bg-transparent px-3 text-center outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                style={{ color: theme.node.text, WebkitTextFillColor: theme.node.text }}
                value={value || ""}
                onChange={(event) => onChange(Number(event.target.value) || null)}
                onMouseDown={(event) => event.stopPropagation()}
            />
        </label>
    );
}

function AspectIcon({ type, width, height, color }: { type: string; width: number; height: number; color: string }) {
    if (type === "auto") return null;
    const ratio = width / Math.max(1, height);
    const boxWidth = ratio >= 1 ? 24 : Math.max(10, 24 * ratio);
    const boxHeight = ratio >= 1 ? Math.max(10, 24 / ratio) : 24;
    return (
        <span className="grid h-7 w-9 place-items-center">
            <span className="border-2" style={{ width: boxWidth, height: boxHeight, borderColor: color }} />
        </span>
    );
}

function SettingTitle({ children, color }: { children: string; color: string }) {
    return (
        <div className="text-xs font-medium" style={{ color }}>
            {children}
        </div>
    );
}

function readSizeDimensions(size: string, fallback: { width: number; height: number }) {
    const match = size?.match(/^(\d+)x(\d+)$/);
    return {
        width: match ? Number(match[1]) : fallback.width,
        height: match ? Number(match[2]) : fallback.height,
    };
}

function alignDimension(value: number, enabled: boolean) {
    return enabled ? Math.ceil(value / DIMENSION_STEP) * DIMENSION_STEP : value;
}

export function imageFormatLabel(format: string) {
    const map: Record<string, string> = { png: "PNG", jpeg: "JPEG", webp: "WebP" };
    return map[format] || format;
}
