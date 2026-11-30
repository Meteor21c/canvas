const fixedVideoDescriptions = new Map([
    ["seedance-2.0", "Seedance 2.0 常规版。4–15 秒，可用图片、视频和音频作参考。"],
    ["seedance-2.0-900", "Seedance 2.0。可选 4–15 秒，通常约 10 分钟出片。"],
    ["sd 933", "竖屏多素材。9:16、1080p，4–15 秒，最多 9 张图、3 段视频和 3 段音频。"],
    ["TK-seedance-2.0", "TK 竖屏版。9:16、1080p，4–15 秒，生成可能需要较长时间。"],
    ["TK-seedance-2.0-fast", "TK 竖屏快速版。9:16、1080p，4–15 秒。"],
    ["dola-seedance-20-fast-text-video", "Seedance 2.0 快速版，固定生成 15 秒。"],
    ["MiniMax-H3", "海螺 H3。原生 720p，3–15 秒，可用图片、视频和音频作参考。"],
]);

export function videoModelDescription(model: string, provider?: string): string | undefined {
    return provider === "fixed-video" ? fixedVideoDescriptions.get(model) : undefined;
}
