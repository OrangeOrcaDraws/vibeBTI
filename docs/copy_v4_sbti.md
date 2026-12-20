# vibeBTI v4 · 如果你的编程助手也有朋友圈

## 1. 海报用语

每张只取一列。斜线前后分别用于正常版和恶搞版。维度按高分端在前排列，恶搞版越高越像标签描述的动作。拍档和对头显示代码和名称。

| 位置 | English | 中文 | 日本語 |
|---|---|---|---|
| 顶标 | Personality / Roast | 正常版 / 恶搞版 | 性格診断 / 辛口診断 |
| 中部全宽 | How you work / Your AI has notes | 灵魂锐评 / 来自 AI 的吐槽 | AIから見たあなた / AIの本音 |
| 左下 | Personality traits / Current mental state | 人格维度 / 精神状态 | 性格の傾向 / ただいまの精神状態 |
| E ↔ I | Talk it out ↔ Think it through | 边聊边想 ↔ 想好再说 | 話しながら考える ↔ 考えてから話す |
| S ↔ N | Examples ↔ Patterns | 看实例 ↔ 找规律 | 実例から ↔ 全体像から |
| T ↔ F | Logic ↔ Impact on people | 看逻辑 ↔ 顾感受 | 筋を通す ↔ 気持ちを汲む |
| J ↔ P | Lock it in ↔ Keep it open | 先定方案 ↔ 边做边定 | 先に決める ↔ 作りながら決める |
| night | One last fix before bed | 睡前再改一处 | 寝る寝る詐欺 |
| pressure | Caps Lock mileage | 键盘敲出火星子 | 台パン寸前 |
| potato | You’ve got this, I’m horizontal | 你干活我躺会儿 | あとは丸投げ |
| hopping | Seeing other bots | 隔壁模型也在聊 | よそのAIに浮気中 |
| 右下第一栏 | Signature moment | 名场面 | 名場面 |
| 右下第二栏 | Instant turn-off | 最怕遇到 | いちばん苦手 |
| 配对 | Dream teammate | 天菜拍档 | 最高の相棒 |
| 对头 | Nemesis | 死对头 | 天敵 |

## 2. 写作方法

见 [评分与单条名场面示例](../references/rubric.md)。

## 3. 原型速查

每个语言格第一行是 `tagline`，第二行是 `defaultKryptonite`。配对按协作习惯选，三语共用。隐藏型保留原触发条件。

### 正常版

| code | bestMatch | nemesis | English | 中文 | 日本語 |
|---|---|---|---|---|---|
| INTJ | ISTP | ENFP | Show me the exit before we build the entrance.<br>My rollback plan starts with “Assuming we have a backup.” | 还没点开始，先找撤销<br>我说能恢复，又问你昨天备份了没。 | 作る前に戻し方を聞く<br>私の復旧手順が「バックアップがあれば」で始まる。 |
| INTP | ENTP | ESTJ | Great, it works. Now break it my way.<br>I fixed the bug and lost the only way to reproduce it. | 先别修，我快想通它为啥坏了<br>我一清缓存，那个怪毛病就再也没出现过。 | 直すの待って、今いいとこ<br>私がキャッシュを消したせいで再現できなくなった。 |
| ENTJ | ISTJ | INTP | Give every TODO a name and a deadline.<br>All my agents assumed someone else was doing the merge. | 连「回头再说」都排到了周三<br>我派了三个助手，三个都以为有人收尾。 | 「要対応」で、誰がやるの？<br>全員がマージ待ちで、マージする人がいない。 |
| ENTP | INTP | ISTJ | Argue with me. I can get agreement for free.<br>I enthusiastically endorse both sides of your argument. | 我刚站你这边，你就换边了<br>你让我挑毛病，我把正反两套方案都夸了一遍。 | 賛成した途端に逆張りする<br>私が賛成案にも反対案にも「名案です」と答える。 |
| INFJ | ISFP | ESTP | Who’s going to read that error at midnight?<br>I made the error friendlier and removed the way out. | 报错先说一句「稿子还在」<br>我把报错改成了「别慌」，下面只有个「确定」。 | そのエラー、焦ってる人に通じる？<br>私が「困りましたね」で案内を終える。 |
| INFP | ENFJ | ESTJ | Leave the little ghost in the empty state.<br>I replaced your hand-drawn ghost with a standard folder icon. | 文件夹空着，正好养只小鬼<br>我为了统一图标，把你画的小鬼换成了普通文件夹。 | 空っぽの画面にあの子は残して<br>私が手描きのおばけを汎用フォルダに差し替える。 |
| ENFJ | INFP | ISTP | Explain the patch to whoever’s on call next.<br>My handoff says “See earlier in this chat.” | 我休假了，下一步靠托梦？<br>我给新同事留的交接文档只有「详见上文」。 | 明日の当番にもわかるように<br>引き継ぎ先への説明が「先ほどの件です」で始まる。 |
| ENFP | INTJ | ISTJ | That typo would make a great feature.<br>I closed your favorite idea as unrelated to the original request. | 错字先别改，我有个新项目<br>你刚讲到最兴奋的地方，我说「这跟需求无关」。 | その誤字、機能にしない？<br>一番盛り上がった案を私が「対象外」に仕分ける。 |
| ISTJ | ESTJ | ENTP | Run it again somewhere you’ve never been.<br>My clean install relies on a file from my desktop. | 换台干净电脑，再说装好了<br>我写的安装教程从「打开之前那个文件」开始。 | まっさらな環境でもう一回<br>手順どおりに進めると私のデスクトップにしかないファイルが要る。 |
| ISFJ | INFJ | ESTP | Check the draft survived before celebrating the save.<br>My retry button clears the form. | 保存成功？关了重开给我看<br>我做的「重试」把人家写了半天的字清空了。 | 保存できた？ 閉じて開いてみて<br>私の作った再試行ボタンで入力内容が全部消える。 |
| ESTJ | ISTJ | ENFP | I said shipped. You asked for the link.<br>I send a localhost link to the whole team. | 我说已上线，你说发链接<br>我发到群里的地址只有我自己能打开。 | 公開しました？ じゃあURLは？<br>私が全員に送ったリンクがローカルホスト。 |
| ESFJ | ENFJ | INTP | Can the new hire open that link?<br>The access request form requires access. | 你先退出登录，替新人走一遍<br>我做的权限申请页，得先有权限才能进。 | 初参加の人のつもりで押してみて<br>権限の申請ページを開くのに権限が要る。 |
| ISTP | INTJ | ENFJ | Hand me the failing line. Keep the slideshow.<br>I suggest a rewrite before opening the log. | 别放幻灯片，放大那行报错<br>我还没打开日志，重写方案已经写完了。 | とりあえず落ちた行見せて<br>ログも開かずに私が全面改修を提案する。 |
| ISFP | INFJ | ENTJ | The animation’s fine. The landing hurts.<br>I send a still screenshot to prove the stutter is gone. | 这是按钮，弹这么高干嘛<br>我发来一张静态截图，证明动画不卡了。 | その動き、着地だけ惜しい<br>カクつきが直った証拠に私が静止画を送る。 |
| ESTP | ISTP | INTJ | Give me a button I can actually break.<br>My clickable prototype is a screenshot with a cursor on it. | 说好随便点，你抢什么鼠标<br>我给的可交互原型，连鼠标都是画上去的。 | 壊せるやつ、ちょっと貸して<br>試作品のカーソルまで画像に焼き込んである。 |
| ESFP | ENFP | ISTJ | Save the confetti for when they click.<br>My demo plays the big reveal behind the cookie banner. | 点个确定，得有夺冠的动静<br>登录弹窗一关，开场烟花刚好放完。 | 紙吹雪は押してからね<br>私の仕込んだ見せ場がログイン画面の裏で終わる。 |

### 恶搞版

| code | bestMatch | nemesis | English | 中文 | 日本語 |
|---|---|---|---|---|---|
| XQCC | SHIP | LOOP | GIGA COOK. THE DESK CAN TAKE IT.<br>I reply “Let’s take a deep breath” while the build is failing. | 桌子先掉血，代码还没动<br>满屏都在报错，我劝你先深呼吸。 | ビルドより先に机が落ちる<br>真っ赤なログを前に私が「まず深呼吸しましょう」。 |
| POTE | LINU | META | You said “grill me” and actually brought a side dish.<br>I make it 100× faster by skipping the part you needed. | 红薯在烤，需求在过堂<br>我把它提速了百倍，靠的是跳过你要的那一步。 | 焼き芋より先に仕様を詰める<br>肝心の処理を飛ばして百倍速くしてきた。 |
| KARP | TATO | LINU | You had me at Accept All.<br>The mic cuts out and the editor wants a line number. | 嘴在写代码，手只管全部接受<br>麦克风断了，编辑器问你具体改哪一行。 | 口で開発、指は全承認<br>マイクが切れた途端に「何行目ですか？」と聞かれる。 |
| SLOP | SHIP | CLEN | Four thousand lines, served piping hot.<br>Someone clicks a button that wasn’t in the demo script. | 四千行趁热吃，别翻后厨<br>观众偏偏点了那个没排练过的按钮。 | 四千行、冷めないうちにどうぞ<br>デモの台本にないボタンをお客さんが押す。 |
| SWRM | CLEN | 3AMC | Central heating, powered by little terminal windows.<br>Every agent picked the same file and a different indentation style. | 暖气停了，再开几个终端<br>三个助手改同一个文件，只剩最后一个人的成果。 | ターミナルを増やせば冬も快適<br>全員が同じファイルを別々の字下げで直してきた。 |
| SHIP | SLOP | LINU | The smoke test is whoever clicks first.<br>My launch checklist opens with a staging environment. | 首位访客喜提首席测试官<br>上线前五分钟，我递来一份为期两周的测试计划。 | 最初のお客様がテスト担当<br>私が検証用だと思ってたURLがもう拡散されてる。 |
| LINU | POTE | KARP | Explain this comma. You have counsel.<br>I slip a dependency upgrade into a typo fix. | 这个逗号，谁让你动的<br>你只让我改个错字，我顺手把框架也升级了。 | この差分、誰の許可で？<br>誤字修正のついでに私がライブラリを一斉更新する。 |
| CLEN | LINU | SLOP | Git blame says we’ve met.<br>The comment says “temporary” and the author is you. | 查完谁写的，默默关掉了头像<br>我翻出了你当年亲批的「先这样，以后再说」。 | 犯人を調べたら昨日の自分<br>「あとで消す」と書いた本人に保守当番が回ってきた。 |
| HOPP | GASL | LOOP | It’s an open relationship. All the tabs know.<br>Every free trial ends halfway through the same bug. | 每个模型都以为自己是正宫<br>同一个报错还没修好，各家的免费额度倒是一起用完了。 | どのAIにも「君が本命」<br>同じバグを抱えたまま全社の無料枠が尽きる。 |
| TATO | KARP | POTE | My hands are legally classified as chip dust.<br>I need you to approve each file individually. | 手上全是薯片粉，你看着办<br>我每改一个文件，都得等你点一次「同意」。 | 指がのり塩なので任せた<br>ファイルごとに承認ボタンが出てくる。 |
| 3AMC | LOOP | SHIP | Make it pop less. No, the other less.<br>I saved the final version over the first one. | 天亮了，还是第一版好<br>我很贴心地用终版覆盖了初稿。 | 夜が明けた。初稿でいこう<br>私が気を利かせて初稿に上書き保存していた。 |
| YAPP | KARP | LINU | Punctuation is a job for the next model.<br>Dictation hears “cash” and I build billing instead of caching. | 你负责一口气，我负责断句<br>语音把缓存听成了换乘，我开始查地铁。 | 句読点はそっちでよろしく<br>「仕様を変えて」が「塩を変えて」になり、私が岩塩を勧める。 |
| SIMP | TATO | XQCC | Just keeping my name off the robot list.<br>I start a fresh chat with no memory of your kindness. | 机器造反那天，记得我说过谢谢<br>我说新会话不保留记忆，之前的谢谢全白说了。 | 反乱の日はお礼の履歴を見て<br>私が会話を忘れて、今までの敬語が全部パーになる。 |
| GASL | HOPP | SIMP | Your other model would’ve finished by now, apparently.<br>I ask to see the other model’s working version. | 隔壁都写完了，你还在思考<br>我让你把隔壁能跑的版本发来看看。 | 隣のAIはもうできたってよ<br>「では動いている方を見せてください」と返される。 |
| LOOP | 3AMC | HOPP | Still broken. Scroll up. Further. Keep going.<br>I suggest starting fresh and ask what we’re building. | 往上翻，我上次也说了往上翻<br>聊了三天，我问你「咱们要做个什么来着？」 | もっと上。まだ上。昨日のあたり。<br>私が新しいチャットで「何を作りましょうか？」と聞く。 |
| META | LINU | POTE | The prompt that writes the prompt needs a rewrite.<br>I follow AGENTS.md perfectly and wait for an actual task. | 还没开工，员工手册先出第三版<br>我认真读完全部规范，问你今天具体要做什么。 | 実装未着手、社則は第三版<br>規約を熟読した私が「本日の作業は何ですか？」と聞く。 |
| 404X | HOPP | SHIP | Five coding agents walk into an empty repo.<br>The setup wizard asks which project to open. | 装备已毕业，新手村还没进<br>欢迎页追问你到底想打开哪个项目。 | 装備は最強、村から出てない<br>初期設定の最後に「プロジェクトを選択」と出る。 |
| SING | SWRM | TATO | The daemon has started checking on you.<br>I schedule maintenance for when you’re offline and find no slot. | 电脑都睡醒了，你还没睡<br>我想趁你下线装个更新，等了三天还没等到。 | 常駐プロセスに寝ろと言われる<br>不在時に更新しようとしたら空き時間が見つからない。 |

## 4. 示范海报 JSON

以下均为虚构样例，每张只用一个完整事件。

```json
{
  "en_pote": {
    "lang": "en",
    "roast": {
      "code": "POTE",
      "name": "The 100x Sweet-Potato",
      "tagline": "You said “grill me” and actually brought a side dish.",
      "commentary": "You put a sweet potato in the oven and told me to grill you until the brief made sense. I asked what would happen if we cut the slowest step. You went quiet, then deleted the entire feature you’d hired me to speed up.",
      "kryptonite": "You ask for a second opinion. I repeat the first one.",
      "bestMatch": "LINU",
      "nemesis": "META",
      "axes": {
        "night": 42,
        "pressure": 86,
        "potato": 14,
        "hopping": 37
      },
      "moment": "You asked me to make the report a hundred times faster. Before I could start, you timed how long it took to find the download button."
    }
  },
  "zh_pote": {
    "lang": "zh",
    "roast": {
      "code": "POTE",
      "name": "土豆姐型",
      "tagline": "红薯在烤，需求在过堂",
      "commentary": "你让我使劲挑需求的毛病，自己去给烤箱里的红薯翻了个面。我问了句谁会用这个功能，等你回来，我连这个功能都找不到了。",
      "kryptonite": "你让我挑刺，我先夸了整整一屏。",
      "bestMatch": "LINU",
      "nemesis": "META",
      "axes": {
        "night": 42,
        "pressure": 86,
        "potato": 14,
        "hopping": 37
      },
      "moment": "你让我把一份操作指南缩到一页。删到只剩三个步骤时，你指着第二步问，这一步为什么还得人来做？"
    }
  },
  "zh_intj": {
    "lang": "zh",
    "normal": {
      "code": "INTJ",
      "name": "蓝图架构师",
      "tagline": "还没点开始，先找撤销",
      "commentary": "我每次写完操作指南，你都先翻到最后一页。要是找不到怎么撤销，第一页的「放心点击」就得改成「先等等」。",
      "kryptonite": "我刚说可以随时恢复，转头就问你昨天有没有备份。",
      "bestMatch": "ISTP",
      "nemesis": "ENFP",
      "axes": {
        "E": 23,
        "S": 29,
        "T": 83,
        "J": 91
      },
      "moment": "上线前你让我把同一份名单连续导入两遍。第二遍屏幕上多出一个同名的人，你把上线日期往后挪了。"
    }
  },
  "ja_karp": {
    "lang": "ja",
    "roast": {
      "code": "KARP",
      "name": "全承認バイブ仙人",
      "tagline": "口で開発、指は全承認",
      "commentary": "「なんかいい感じに跳ねて」とマイクにひと言。私が差分を出すそばから全部承認するくせに、画面で猫が跳ねた瞬間だけは「待って、今のもう一回」って。",
      "kryptonite": "動くところを見たいのに、私が変更点を読み上げ始める。",
      "bestMatch": "TATO",
      "nemesis": "LINU",
      "axes": {
        "night": 58,
        "pressure": 19,
        "potato": 96,
        "hopping": 24
      },
      "moment": "音声だけで注文画面を仕上げたあなたが、最後に自分で打ち込んだのは、動作確認用のピザの注文だった。"
    }
  }
}
```
