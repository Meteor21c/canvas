export type CreationTemplateKind = "image" | "video";

export type CreationTemplate = {
    id: string;
    kind: CreationTemplateKind;
    title: string;
    description: string;
    referenceHint: string;
    prompt: string;
};

export const CREATION_TEMPLATES: readonly CreationTemplate[] = [
    {
        id: "product-white-background",
        kind: "image",
        title: "商品白底图",
        description: "适合商城主图，让商品的轮廓和材质清晰可见。",
        referenceHint: "可上传一张清楚的商品正面图。",
        prompt: "为【商品名称】制作电商白底主图。商品完整居中，保留真实的颜色、结构和材质。采用纯白背景与柔和棚拍光，底部留自然的接触阴影。去掉无关道具和额外的文字。",
    },
    {
        id: "character-design",
        kind: "image",
        title: "角色设定图",
        description: "一次呈现角色的正面、侧面与背面，便于后续复用。",
        referenceHint: "可上传已有的角色草图或服装参考。",
        prompt: "为【角色名与身份】设计全身三视图。角色的发型、服装与配件参考【主要特征】，三个视角保持比例、配色和细节一致。正面、侧面、背面并排呈现，使用素色背景，四肢与鞋履完整入画。",
    },
    {
        id: "product-showcase",
        kind: "video",
        title: "商品展示短片",
        description: "用全貌、细节和定格突出一个商品卖点。",
        referenceHint: "可上传商品全貌或卖点细节图。",
        prompt: "展示【商品名称】和它的【核心卖点】。开场呈现商品全貌，镜头平稳推近到一个能体现卖点的细节，最后回到清晰的商品定格。保持各镜头的商品外形与标识一致，背景干净，光线自然。",
    },
    {
        id: "short-drama-storyboard",
        kind: "video",
        title: "短剧分镜",
        description: "把一个剧情转折拆成有衔接的镜头。",
        referenceHint: "可上传角色设定图或场景参考图。",
        prompt: "将【人物与剧情】拍成一个连贯片段。先用中景建立人物与环境，关键动作发生时切近景突出表情或关键物件，最后停在【人物反应或悬念】。各镜保持人物造型、主光方向与动作衔接一致。",
    },
];

export function getCreationTemplate(id: string, kind: CreationTemplateKind): CreationTemplate | undefined {
    return CREATION_TEMPLATES.find((template) => template.id === id && template.kind === kind);
}
