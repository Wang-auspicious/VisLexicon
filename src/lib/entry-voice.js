/**
 * 人工撰写的短简介、风格判断、获取路径。
 * 风格聚焦组件与视觉资产本身的界面美学与设计语言，不用网站营销文案。
 */

const VOICE = {
  "auto-animate": {
    "lede": {
      "zh": "零配置入场动画。MIT。",
      "en": "Zero-config enter/leave animation. MIT."
    },
    "style": {
      "zh": "零配置平滑过渡。列表增删自适应。布局形变自动补间。极简自然。",
      "en": "Zero-config smooth transitions. Adaptive list inserts/deletes. Automatic layout morphing. Minimalist natural."
    }
  },
  "babylonjs": {
    "lede": {
      "zh": "WebGL 与 WebGPU 3D 引擎。Apache-2.0。",
      "en": "WebGL and WebGPU 3D engine. Apache-2.0."
    },
    "style": {
      "zh": "深色产品营销。全出血星轨。等轴测立方徽标。轮播标题。",
      "en": "Dark product marketing. Full-bleed star trails. Isometric cube mark. Carousel title."
    },
    "acquire": {
      "zh": [
        {
          "k": "命令行",
          "v": "npm install babylonjs"
        }
      ],
      "en": [
        {
          "k": "CLI",
          "v": "npm install babylonjs"
        }
      ]
    }
  },
  "chartjs": {
    "lede": {
      "zh": "Canvas 图表库。",
      "en": "Canvas charting library."
    },
    "style": {
      "zh": "浅色文档。简单折线标本。品牌绿。",
      "en": "Light docs. Simple line specimens. Brand green."
    }
  }
}

export function entryVoice(entryId) {
  return VOICE[entryId] || null
}

export function voiceText(entryId, field, locale) {
  const row = VOICE[entryId]?.[field]
  if (!row) return null
  return row[locale] || (locale === 'en' ? null : row.zh) || null
}
