"use client";
import { useEffect } from "react";
import { useVideoCapabilities } from "@/hooks/use-meteor-pricing";
import { boundVideoSeconds, normalizeVideoResolutionValue, videoSizeForResolution } from "@/components/video-settings-panel";
import type { AiConfig } from "@/stores/use-config-store";
import { resolveFixedVideoSettings } from "@/lib/meteor-video-input";

type VideoChange = (key: "vquality" | "size" | "videoSeconds" | "videoGenerateAudio", value: string) => void;
export function useVideoSelection(config: AiConfig, onChange: VideoChange, enabled = true) {
    const query = useVideoCapabilities(config, config.model || config.videoModel, undefined, enabled);
    const data = query.data;
    const resolutions = data?.resolutions.map(value => normalizeVideoResolutionValue(value).toLowerCase()) || [];
    const resolution = normalizeVideoResolutionValue(config.vquality).toLowerCase();
    const bounds = data?.duration;
    const seconds = Number(config.videoSeconds);
    const validDuration = data?.fixedDuration || bounds && Number.isInteger(seconds) && seconds >= bounds.min && seconds <= bounds.max && (!bounds.values?.length || bounds.values.includes(seconds));
    const valid = Boolean(data?.available && validDuration && resolutions.includes(resolution));
    useEffect(() => {
        if (!enabled || !data?.available) return;
        if (data.videoProvider === "fixed-video") {
            const next = resolveFixedVideoSettings(config, data);
            for (const key of ["vquality", "size", "videoSeconds", "videoGenerateAudio"] as const) {
                if (next[key] !== config[key]) onChange(key, next[key]);
            }
            return;
        }
        if (!bounds) return;
        if (resolutions.length && !resolutions.includes(resolution)) {
            onChange("vquality", resolutions[0]);
            onChange("size", videoSizeForResolution(resolutions[0], config.size));
        }
        const next = String(boundVideoSeconds(config.videoSeconds, bounds));
        if (next !== config.videoSeconds) onChange("videoSeconds", next);
        if (!data.supportsAudio && config.videoGenerateAudio === "true") onChange("videoGenerateAudio", "false");
    }, [data, enabled, config.vquality, config.videoSeconds, config.videoGenerateAudio, config.size, resolution, onChange]);
    return { ...query, valid };
}
