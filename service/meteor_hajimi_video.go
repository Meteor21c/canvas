package service

import (
	"context"
	"slices"
	"strconv"
	"strings"

	"github.com/tigerowo/infinite-canvas/model"
)

const MeteorFixedVideoProvider = "fixed-video"

type meteorHajimiVideoInput struct {
	Modes                   []string `json:"modes"`
	RequiresVisualReference bool     `json:"requires_visual_reference"`
	AudioOnlyReferences     bool     `json:"audio_only_references"`
	ReferenceLimits         struct {
		Image int `json:"image"`
		Video int `json:"video"`
		Audio int `json:"audio"`
		Total int `json:"total"`
	} `json:"reference_limits"`
}

func meteorHajimiVideoCapabilities(ctx context.Context, channel model.ModelChannel, cap MeteorCapabilities) MeteorCapabilities {
	raw, err := meteorMainVideoCatalog(ctx, channel, cap.Model)
	if err != nil {
		cap.Notice = "视频参数暂不可用，请稍后刷新"
		return cap
	}
	cap.FixedDuration = raw.Duration != nil && raw.Duration.Fixed
	if raw.Duration != nil && !cap.FixedDuration && raw.Duration.Min > 0 && raw.Duration.Min <= raw.Duration.Max && raw.Duration.Max <= 30 {
		cap.Duration = raw.Duration
	}
	for _, ratio := range raw.AspectRatios {
		if slices.Contains([]string{"16:9", "9:16", "1:1", "4:3", "3:4", "21:9"}, ratio) {
			cap.AspectRatios = append(cap.AspectRatios, ratio)
		}
	}
	for _, value := range raw.Resolutions {
		value = strings.ToLower(value)
		if meteorValidResolution(value) || value == "auto" {
			cap.Resolutions = append(cap.Resolutions, value)
		}
	}
	if len(cap.Resolutions) == 0 {
		cap.Resolutions = []string{"auto"}
	}
	cap.VideoInput = &MeteorVideoInputPolicy{Modes: []string{"text"}, ReferenceTypes: []string{}}
	if input := raw.VideoInput; input != nil {
		policy := cap.VideoInput
		policy.Modes = input.Modes
		policy.RequiresVisualReference = input.RequiresVisualReference
		policy.AudioOnlyReferences = input.AudioOnlyReferences
		policy.ReferenceLimits = MeteorReferenceLimits{
			Images: min(max(0, input.ReferenceLimits.Image), 30),
			Videos: min(max(0, input.ReferenceLimits.Video), 10),
			Audios: min(max(0, input.ReferenceLimits.Audio), 10),
			Total:  min(max(0, input.ReferenceLimits.Total), 50),
		}
		for _, material := range []struct {
			Type  string
			Limit int
		}{{"image", policy.ReferenceLimits.Images}, {"video", policy.ReferenceLimits.Videos}, {"audio", policy.ReferenceLimits.Audios}} {
			if material.Limit > 0 {
				policy.ReferenceTypes = append(policy.ReferenceTypes, material.Type)
			}
		}
		if policy.RequiresVisualReference {
			policy.ValidationNotice = "至少添加一张参考图或一段参考视频"
		}
		cap.MaxReferences = policy.ReferenceLimits.Images
	}
	for _, row := range raw.Scenarios {
		if row.Mode != "task" || (row.Currency != "CNY" && row.Currency != "USD") || !meteorPositivePrice(row.SaleTask) {
			continue
		}
		resolutions := row.Resolutions
		if len(resolutions) == 0 && row.Resolution != "" {
			resolutions = []string{row.Resolution}
		}
		if len(resolutions) == 0 {
			resolutions = cap.Resolutions
		}
		var valid []string
		for _, value := range resolutions {
			if slices.Contains(cap.Resolutions, strings.ToLower(value)) {
				valid = append(valid, strings.ToLower(value))
			}
		}
		if len(valid) == 0 {
			continue
		}
		cap.Scenarios = append(cap.Scenarios, MeteorScenario{
			Resolutions: valid, BillingMode: "task", Unit: "request", Currency: row.Currency, SiteUnitPrice: meteorDecimal(row.SaleTask),
			OfficialUnitPrice: meteorDecimal(row.OfficialTask), SaleRateToOfficial: meteorDecimal(row.Ratio),
		})
	}
	cap.Available = len(cap.Scenarios) > 0 && (cap.Duration != nil || cap.FixedDuration) && (raw.PricingAvailable == nil || *raw.PricingAvailable)
	if !cap.Available {
		cap.Notice = "当前分组暂未开放此模型的计价"
	}
	return cap
}

func meteorPositivePrice(value []byte) bool {
	amount := meteorDecimal(value)
	if amount == nil {
		return false
	}
	number, err := strconv.ParseFloat(*amount, 64)
	return err == nil && number > 0
}
