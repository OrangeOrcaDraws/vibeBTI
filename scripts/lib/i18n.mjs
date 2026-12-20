export const packs = {
  en: {
    languageTag: 'en',
    font: '"Helvetica Neue", Arial, system-ui, sans-serif',
    edition: { normal: 'Personality', roast: 'Roast' },
    commentary: { normal: 'How you work', roast: 'Your AI has notes' },
    editions: { normal: 'Personality traits', roast: 'Current mental state' },
    normal: [['E', 'Talk it out', 'Think it through'], ['S', 'Examples', 'Patterns'], ['T', 'Logic', 'Impact on people'], ['J', 'Lock it in', 'Keep it open']],
    roast: [['night', 'One last fix before bed'], ['pressure', 'Caps Lock mileage'], ['potato', 'You’ve got this, I’m horizontal'], ['hopping', 'Seeing other bots']],
    profile: 'Personality profile',
    moment: 'Signature moment',
    kryptonite: 'Instant turn-off',
    bestMatch: 'Dream teammate',
    nemesis: 'Nemesis',
    save: 'Save PNG',
    confidence: ['Limited sample', 'Early sketch'],
    untitled: 'Chat personality poster',
  },
  zh: {
    languageTag: 'zh-Hans',
    font: '"PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", system-ui, sans-serif',
    edition: { normal: '正常版', roast: '恶搞版' },
    commentary: { normal: '灵魂锐评', roast: '来自 AI 的吐槽' },
    editions: { normal: '人格维度', roast: '精神状态' },
    normal: [['E', '边聊边想', '想好再说'], ['S', '看实例', '找规律'], ['T', '看逻辑', '顾感受'], ['J', '先定方案', '边做边定']],
    roast: [['night', '睡前再改一处'], ['pressure', '键盘敲出火星子'], ['potato', '你干活我躺会儿'], ['hopping', '隔壁模型也在聊']],
    profile: '人格档案',
    moment: '名场面',
    kryptonite: '最怕遇到',
    bestMatch: '天菜拍档',
    nemesis: '死对头',
    save: '保存图片',
    confidence: ['样本不足', '初步速写'],
    untitled: '对话人格海报',
  },
  ja: {
    languageTag: 'ja',
    font: '"Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic", system-ui, sans-serif',
    edition: { normal: '性格診断', roast: '辛口診断' },
    commentary: { normal: 'AIから見たあなた', roast: 'AIの本音' },
    editions: { normal: '性格の傾向', roast: 'ただいまの精神状態' },
    normal: [['E', '話しながら考える', '考えてから話す'], ['S', '実例から', '全体像から'], ['T', '筋を通す', '気持ちを汲む'], ['J', '先に決める', '作りながら決める']],
    roast: [['night', '寝る寝る詐欺'], ['pressure', '台パン寸前'], ['potato', 'あとは丸投げ'], ['hopping', 'よそのAIに浮気中']],
    profile: '性格プロフィール',
    moment: '名場面',
    kryptonite: 'いちばん苦手',
    bestMatch: '最高の相棒',
    nemesis: '天敵',
    save: '画像を保存',
    confidence: ['データ不足', '暫定スケッチ'],
    untitled: 'チャット性格ポスター',
  },
};

// Seven locales
Object.assign(packs, {
  "zh-Hant": {
    "languageTag": "zh-Hant",
    "font": "\"PingFang TC\", \"Noto Sans CJK TC\", \"Microsoft JhengHei\", sans-serif",
    "edition": {
      "normal": "正常版",
      "roast": "惡搞版"
    },
    "commentary": {
      "normal": "靈魂銳評",
      "roast": "來自 AI 的吐槽"
    },
    "editions": {
      "normal": "人格維度",
      "roast": "精神狀態"
    },
    "normal": [
      [
        "E",
        "邊聊邊想",
        "想好再說"
      ],
      [
        "S",
        "看例項",
        "找規律"
      ],
      [
        "T",
        "看邏輯",
        "顧感受"
      ],
      [
        "J",
        "先定方案",
        "邊做邊定"
      ]
    ],
    "roast": [
      [
        "night",
        "睡前再改一處"
      ],
      [
        "pressure",
        "鍵盤敲出火星子"
      ],
      [
        "potato",
        "你幹活我躺會兒"
      ],
      [
        "hopping",
        "隔壁模型也在聊"
      ]
    ],
    "profile": "人格檔案",
    "moment": "名場面",
    "kryptonite": "最怕遇到",
    "bestMatch": "天菜拍檔",
    "nemesis": "死對頭",
    "save": "儲存圖片",
    "confidence": [
      "樣本不足",
      "初步速寫"
    ],
    "untitled": "對話人格海報"
  },
  "ko": {
    "languageTag": "ko",
    "font": "\"Apple SD Gothic Neo\", \"Malgun Gothic\", \"Noto Sans KR\", sans-serif",
    "edition": {
      "normal": "성격 유형",
      "roast": "팩폭"
    },
    "commentary": {
      "normal": "일하는 방식",
      "roast": "AI의 한마디"
    },
    "editions": {
      "normal": "성격 지표",
      "roast": "지금 내 상태"
    },
    "normal": [
      [
        "E",
        "말하며 정리",
        "생각한 뒤 말하기"
      ],
      [
        "S",
        "사례",
        "패턴"
      ],
      [
        "T",
        "논리",
        "사람에게 미칠 영향"
      ],
      [
        "J",
        "계획대로",
        "일단 열어 두기"
      ]
    ],
    "roast": [
      [
        "night",
        "자기 전 딱 한 번만"
      ],
      [
        "pressure",
        "키보드 수난 지수"
      ],
      [
        "potato",
        "넌 일해 난 누울게"
      ],
      [
        "hopping",
        "다른 AI와 썸 타기"
      ]
    ],
    "profile": "성격 프로필",
    "moment": "결정적 순간",
    "kryptonite": "질색하는 것",
    "bestMatch": "최고의 짝꿍",
    "nemesis": "천적",
    "save": "PNG 저장",
    "confidence": [
      "표본 부족",
      "첫인상"
    ],
    "untitled": "코딩 성격 카드"
  },
  "es": {
    "languageTag": "es",
    "font": "\"Helvetica Neue\", Arial, system-ui, sans-serif",
    "edition": {
      "normal": "Personalidad",
      "roast": "Roast"
    },
    "commentary": {
      "normal": "Cómo trabajas",
      "roast": "Tu IA se desahoga"
    },
    "editions": {
      "normal": "Rasgos",
      "roast": "Estado de ánimo"
    },
    "normal": [
      [
        "E",
        "Hablar",
        "Reflexionar"
      ],
      [
        "S",
        "Ejemplos",
        "Patrones"
      ],
      [
        "T",
        "Lógica",
        "Empatía"
      ],
      [
        "J",
        "Decidir ya",
        "Improvisar"
      ]
    ],
    "roast": [
      [
        "night",
        "Un arreglo antes de dormir"
      ],
      [
        "pressure",
        "Abuso de mayúsculas"
      ],
      [
        "potato",
        "Tú trabajas, yo descanso"
      ],
      [
        "hopping",
        "Coqueteo con otras IA"
      ]
    ],
    "profile": "Tu perfil",
    "moment": "Momento estelar",
    "kryptonite": "Lo que no soportas",
    "bestMatch": "Dúo ideal",
    "nemesis": "Rival",
    "save": "Guardar PNG",
    "confidence": [
      "Pocos datos",
      "Primer vistazo"
    ],
    "untitled": "Perfil al programar"
  },
  "pt-BR": {
    "languageTag": "pt-BR",
    "font": "\"Helvetica Neue\", Arial, system-ui, sans-serif",
    "edition": {
      "normal": "Personalidade",
      "roast": "Zoação"
    },
    "commentary": {
      "normal": "Seu jeito de trabalhar",
      "roast": "Sua IA desabafa"
    },
    "editions": {
      "normal": "Traços",
      "roast": "Estado de espírito"
    },
    "normal": [
      [
        "E",
        "Conversar",
        "Refletir"
      ],
      [
        "S",
        "Exemplos",
        "Padrões"
      ],
      [
        "T",
        "Lógica",
        "Empatia"
      ],
      [
        "J",
        "Planejar",
        "Improvisar"
      ]
    ],
    "roast": [
      [
        "night",
        "Só mais um ajuste antes de dormir"
      ],
      [
        "pressure",
        "Uso do Caps Lock"
      ],
      [
        "potato",
        "Você trabalha, eu descanso"
      ],
      [
        "hopping",
        "Paquera com outras IAs"
      ]
    ],
    "profile": "Seu perfil",
    "moment": "Cena clássica",
    "kryptonite": "O que te irrita",
    "bestMatch": "Dupla ideal",
    "nemesis": "Rival",
    "save": "Salvar PNG",
    "confidence": [
      "Poucos dados",
      "Primeiro retrato"
    ],
    "untitled": "Perfil de programação"
  }
});
