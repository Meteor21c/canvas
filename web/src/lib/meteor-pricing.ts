import { channelIdForActiveModel, type AiConfig } from "@/stores/use-config-store";
import { normalizeQuality, resolveRequestSize } from "@/services/api/image";
import { imageSizeTier, normalizeImageResolution } from "@/lib/image-resolution";
import { resolveFixedVideoSettings } from "@/lib/meteor-video-input";
import type { MeteorCapabilities, MeteorQuoteInput, PriceValue, PricingKind, PricingUnit } from "@/types/meteor-pricing";

export type PricingSelection = { model?: string; channelId?: string; count?: number; inputVideo?: boolean; inputVideoSeconds?: number; inputImageCount?: number; frameRate?: number; sourceDurationSeconds?: number };

export function pricingInputFromConfig(config: AiConfig, kind: PricingKind, selection: PricingSelection = {}, capabilities?: MeteorCapabilities): MeteorQuoteInput {
    const model = selection.model ?? (kind === "image" ? config.imageModel : config.videoModel);
    const channelId = selection.channelId ?? channelIdForActiveModel({ ...config, model });
    const fixedPrice = kind === "video" && (capabilities?.videoProvider ?? config.publicChannels.find(channel => channel.id === channelId)?.videoProvider) === "fixed-video";
    if (fixedPrice && capabilities?.available) config = { ...config, ...resolveFixedVideoSettings(config, capabilities) };
    const videoQuality = config.vquality.trim().toLowerCase();
    const videoResolution = /^\d+$/.test(videoQuality) ? `${videoQuality}p` : videoQuality;
    const res = model === "tencent-mps-superres" && !["720p", "1080p", "2k", "4k"].includes(videoResolution) ? "1080p"
        : model === "MiniMax-H3" && !fixedPrice && !["768p", "2k"].includes(videoResolution) ? "768p" : videoResolution;
    const duration = Number(config.videoSeconds);
    const count = Number(selection.count ?? config.count);
    const gif = kind === "image" && config.imageOutputFormat === "gif";
    const actualImageSize = gif ? "auto" : resolveRequestSize(config.imageResolution, config.size);
    const imageResolution = gif ? "auto" : imageSizeTier(actualImageSize) || normalizeImageResolution(config.imageResolution);
    return {
        kind, model, channelId,
        count: kind === "video" || gif ? 1 : Number.isInteger(count) && count > 0 ? count : 1,
        resolution: kind === "video" ? res : imageResolution,
        quality: normalizeQuality(config.quality),
        size: kind === "image" ? actualImageSize || "auto" : config.size,
        ...(kind === "video" && Number.isInteger(duration) && duration > 0 ? { duration } : {}),
        audio: kind === "video" && config.videoGenerateAudio === "true",
        inputVideo: kind === "video" && selection.inputVideo === true,
        ...(kind === "video" ? { frameRate: selection.frameRate ?? (model === "tencent-mps-superres" ? 30 : undefined), sourceDurationSeconds: selection.sourceDurationSeconds, inputVideoSeconds: selection.inputVideoSeconds, inputImageCount: selection.inputImageCount } : {}),
    };
}

export function priceNumber(value: PriceValue | undefined): number | null {
    if (typeof value !== "string" || !value.trim()) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function formatPrice(value: PriceValue | undefined, currency = "USD") {
    const amount = priceNumber(value);
    if (amount === null) return "暂无报价";
    const unit = currency === "USD" ? "$" : currency === "CNY" || currency === "RMB" ? "¥" : `${currency} `;
    if (amount > 0 && amount < 0.00000001) return `<${unit}0.00000001`;
    const number = new Intl.NumberFormat("zh-CN", { minimumFractionDigits: 0, maximumFractionDigits: 8 }).format(amount);
    return `${unit}${number}`;
}

export function formatOfficialRate(value: PriceValue | undefined) {
    const rate = priceNumber(value);
    if (rate === null) return "";
    const decimal = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 4 });
    return `${decimal.format(rate)} × 官方价${rate < 1 ? `（${decimal.format(rate * 10)} 折）` : ""}`;
}

export function pricingUnit(mode: string, unit?: PricingUnit) {
    if (unit === "unknown" || mode === "unknown") return "";
    if (mode === "task") return "/条";
    if (unit === "second") return "/秒";
    if (unit === "million_output_tokens" || mode === "token" || mode === "tokens" || mode === "per_token") return "/百万输出 Token";
    if (mode === "second" || mode === "seconds" || mode === "per_second") return "/秒";
    if (mode === "image" || mode === "per_image") return "/张";
    if (mode === "request" || mode === "per_request" || mode === "fixed") return "/次";
    return "";
}
