---
name: jinshu
description: 用「锦书 JinShu」的 `:::素材id{参数}` 语法写出带排版的微信公众号文章。当用户要写公众号推文、把文章排成公众号样式、给 Markdown 加标题/卡片/问答/分割线/关注引导/GIF 动图/SVG 点击互动，或提到锦书、秀米式排版时使用。
---

# 锦书 JinShu · 公众号排版

「锦书 JinShu」是一个公众号 Markdown 排版编辑器。文章就是普通 Markdown，再用 `:::素材id{参数}` 插入 220 个排版素材（标题、卡片、问答、图文、分割线、引导、结尾、节日与电商、GIF 动图、SVG 动画与点击互动）。你写出的 Markdown 粘贴进锦书编辑器，就能看到排好版的效果，再一键复制到公众号后台。

**完整素材清单**：仓库里的 [`docs/MATERIALS.md`](../../docs/MATERIALS.md)（由 `pnpm catalog` 自动生成，含每个素材的参数和示例）。不在仓库里时，从 `https://raw.githubusercontent.com/reclyoirl-dot/jinshu/main/docs/MATERIALS.md` 获取。下文的「按位置挑素材」和「双十一 / 电商素材」覆盖了大多数场景；需要更特别的样式（节日、拼图等）时再查完整手册，**只使用手册里存在的 id**。

## 工作流程

1. **先读懂文章**。找出读者需要看清的章节、结论和转折。已有原稿时，保留正文措辞和顺序，根据内容补小标题或标签。用户只给了主题时，先写正文，再排版。
2. **定一个风格基调**，整篇统一：同一篇文章的章节标题只用**一种**素材（编号递增），卡片类素材最多 2–3 种，颜色跟随主色，不要每段换一个花样。
3. **按位置挑素材**（见下一节），把正文里真正值得强调的内容放进素材；普通段落保持普通 Markdown。经验比例：素材包裹的内容不超过全文的一半。
4. **检查语法**：每个 `:::id` 都有对应的单独一行 `:::` 结尾；参数值有空格就加引号；图片用公网地址。
5. **交付**。能写文件时，保存为 UTF-8 编码的 `.md` 文件，用锦书的「导入 Markdown」打开。也可直接提供完整 Markdown，让用户复制到锦书编辑区。文件和粘贴内容都应从文章正文或素材标记开始，文章内部的代码块保留围栏。确认预览后点「复制到公众号」。

## 按位置挑素材

| 位置 | 推荐素材 | 说明 |
| --- | --- | --- |
| 开头引导关注 | `gif-follow{color=blue}`、`follow-top{name="公众号名"}`、`g-follow-capsule` | 放在文章最前面，一篇只用一个 |
| 开篇导语 | `b-magazine-dropcap{label="..."}`、`b-centered-quote`、`card-gradient{title="写在前面"}` | 第一段用首字下沉或金句，奠定气质 |
| 章节标题 | 干货/教程：`t-art-number`、`title-numbered`、`t-step-track`、`title-part`；商务：`title-leftbar`、`t-card-header`、`title-badge`；文艺：`t-kicker`、`t-editorial`、`title-chapter`；可爱：`title-pill`、`t-washi-note` | 整篇统一用一种，`no` 依次 01、02、03 |
| 重点 / 提示 | `note-tip{label="小贴士" icon="💡"}`、`card-border`、`card-dashed`、`b-sidebar-label`、`b-marker-paragraph` | 一节最多一个 |
| 数据 | `b-stat-ledger`（每行「数字：说明」）、`sv-number-counter{value="1286" unit="位读者"}`、`sv-rising-bars`、`svg-progress` | 有具体数字时才用 |
| 步骤 / 清单 | `b-step-cards{title="..."}`（每行一步）、`b-checklist`、`timeline` | 3–5 条最好看 |
| 对比 | `b-pros-cons{pros="优点" cons="缺点"}` | 优点和缺点之间**空一行**分隔 |
| 引用 / 金句 | `quote-big{author="..."}`、`b-centered-quote{author="..."}`、`t-quotation` | 全文 1–2 处 |
| 问答 | `qa-classic`、`qa-chat`（口语）、`qa-card`（商务）、`qa-interview`（访谈）、`qx-faq-list`（多组 FAQ） | 第一行问题，其余是回答 |
| 测验 / 互动 | `qx-choice-quiz{answer="B" explain="..."}`、`qx-true-false{answer="对"}`、`svg-tap-reveal`、`svg-flip-card` | 适合知识类、教程类 |
| 图片 | `img-card`、`img-polaroid`、`img-double`（两张图）、`img-side{title="..."}`、`it-trio-collage`（三张图） | 图片必须是公网 https 地址 |
| 分割 | `divider-dots`、`divider-text{text="..."}`、`d-wave-path`、`gif-wave`、`svg-wave` | 只在大段落之间用，别每节都放 |
| 结尾互动 | `g-comment-invitation{label="留言区见"}`、`g-topic-ballot{topic="..."}`、`read-more{title="往期推荐"}` | 引导留言、投票、看往期 |
| 结尾收束 | `gif-actions{color=red}`（分享点赞在看）、`end-thanks`、`e-handwritten-signature{author="..." date="..."}`、`end-lines` | 一个引导 + 一个收尾即可 |

### 什么时候用 SVG 互动和 GIF

- **SVG 点击互动**（带「互动」标签，如 `svg-tap-reveal` 点击揭晓答案、`svg-flip-card` 点击翻面、`svg-gift-open` 点击拆礼物、`sv-fold-letter` 点击展开长信、`sv-before-after` 前后对比、`sv-heart-like` 点赞 +1）：用在**有悬念、有答案、值得读者动手**的地方，比如「猜一猜」「冷知识」「改造前后」「福利领取」。一篇 1–3 个，太多会显得花哨。
- **SVG 自动动画**（`sv-number-counter`、`sv-rising-bars`、`sv-timeline-stops`、`svg-typing-title` 等）：给数据、时间线、标题加一点动感，公众号原生支持。
- **GIF 动图**（`gif-*`）：关注引导、分享点赞、分割线、节日氛围（`gif-lantern`、`gif-moon`、`gif-fireworks`、`gif-snow`）。很多动图支持 `color=blue|green|red|orange|purple` 配色，挑一个与主色接近的。GIF 一篇 2–4 个就够。
- GIF 需要编辑器部署在公网才能被公众号抓取；如果用户在本地 `localhost` 使用，提醒他们在「主题 → 动图素材地址」里填写公网地址，或少用 GIF。

### 双十一 / 电商素材

写双十一、618、店铺上新、好物推荐这类带货推文时，优先用下面这组以 ec- 开头的素材和 3 个电商动图。整篇模板「双十一好物推荐」就是用它们排的，可以照着搭。

- **配色**：默认是独立的双十一红 / 橙 / 金，**不跟随文章主色**；想统一成主色时，给素材加 `color=#e85d75` 这样的十六进制色值。3 个电商动图没有配色变体，不要传 `color`。
- **价格与规则用真实信息**：原价、到手价、满减门槛、发货与售后承诺都要来自用户提供的资料，没有就留空或请用户补充，不要编造；到手价旁建议加一句「以下单页实际显示为准」。
- **公众号正文不能放外链**：下单入口写成文字（「阅读原文」、菜单栏、小程序码），放在 `ec-order-btn` 的 `sub` 或 `ec-shop-card` 的正文里。

| 素材 | 用法 | 示例开头行 |
| --- | --- | --- |
| `ec-countdown-title` | 开篇翻牌倒计时大标题；内容一行写主标题，`days` 填距开抢的天数，`date` 写开抢时间 | `:::ec-countdown-title{days="03" sub="DOUBLE 11 · 好价季" date="11月11日 00:00 准时开抢"}` |
| `ec-tag-title` | 价签样式的分会场 / 章节标题，整篇统一用它，`no` 依次 01、02、03；内容一行写标题 | `:::ec-tag-title{no="01" sub="数码家电分会场"}` |
| `ec-price-compare` | 单品到手价对比卡：内容可先放一张商品图，再一行商品名、其余写卖点；自动算出「立省」和折扣 | `:::ec-price-compare{original="1299" price="899" label="双十一到手价" note="以下单页实际显示为准"}` |
| `ec-rules` | 满减 / 店铺券 / 红包叠加规则，每行一条「名称：说明」，自动编号；`result` 写一笔算账示例 | `:::ec-rules{title="今年的优惠这样叠" result="599 − 50 − 30 − 20 = 到手 499 元"}` |
| `ec-goods-list` | 购物小票式好物清单，每行「名称｜卖点｜价格」，价格都是数字时自动合计 | `:::ec-goods-list{title="双十一囤货小票" no="NO.1111"}` |
| `ec-selling-points` | 商品卖点三栏，每行「图标｜卖点｜说明」，3 条一排；只写两段时用序号代替图标 | `:::ec-selling-points{title="为什么值得入手"}` |
| `ec-faq` | 购买须知 / 售后问答，`Q：` 开头是问题、`A：` 开头是回答，可写多组 | `:::ec-faq{title="购买须知" note="还有其他问题？欢迎在评论区留言"}` |
| `ec-order-btn` | 下单引导按钮（只是视觉引导，不能点击）；内容一行写按钮上方的提示，`sub` 写清下单入口 | `:::ec-order-btn{button="立即抢购" badge="好价" sub="点击文末「阅读原文」，直达活动页"}` |
| `ec-shop-card` | 店铺 / 小程序引导卡：内容可放店铺头像图，再一行写进店方式；`perks` 用逗号分隔服务标签 | `:::ec-shop-card{name="店铺名" sub="小程序商城 · 双十一会场已开启" button="进店逛逛" perks="全场包邮,7 天无理由,运费险"}` |
| `ec-flash-sale` | SVG 秒杀横幅，进度条自动增长；内容一行写商品与秒杀价，`sold` 是已抢百分比（0–100） | `:::ec-flash-sale{time="20:00 场" sold="76"}` |
| `ec-coupon` | SVG 点击领券（互动），点击后变成「已领取 ✓」；内容第一行写券名、第二行写有效期 | `:::ec-coupon{amount="50" cond="满 299 可用"}` |
| `ec-red-packet` | SVG 点击拆红包（互动），点击后弹出红包金额；内容 1–3 行写红包说明 | `:::ec-red-packet{amount="11.11" label="无门槛红包" from="店铺名"}` |
| `gif-ec-carnival` | 双十一狂欢灯牌动图，放在文章最前面代替关注引导 GIF | `:::gif-ec-carnival`（无参数，下一行写 `:::`） |
| `gif-ec-hongbao-rain` | 红包雨动图，放在领券、红包等福利段落前后 | `:::gif-ec-hongbao-rain`（无参数） |
| `gif-ec-flash-tag` | 限时抢购闪光标签动图，放在秒杀、限时价段落前 | `:::gif-ec-flash-tag`（无参数） |

一篇带货推文的经验搭配：1 个电商动图 + `ec-countdown-title` 开篇 + 每个分会场一个 `ec-tag-title`，正文素材挑 3–5 个，`ec-coupon` / `ec-red-packet` 这类互动 1–2 个，结尾用 `ec-faq` 加 `ec-order-btn` 或 `ec-shop-card` 收尾。

## 语法规则

```markdown
:::素材id{参数1="值" 参数2=值}
内容（普通 Markdown）
:::
```

- 开头一行只能有 `:::id{参数}`；结尾**单独一行** `:::`。
- 参数值有空格、标点时用双引号：`sub="用脚步，重新认识一座城"`。参数都可以省略。
- 内容约定：标题类第一行是标题；卡片类直接写正文；问答类第一行是问题、其余是回答；步骤 / 数据 / 清单类**每行一条**；`b-pros-cons` 等分栏素材用**空行**分隔两栏。
- 没有内容的素材（GIF、多数分割线）也要写结尾：

  ```markdown
  :::gif-follow{color=green}
  :::
  ```

- **嵌套**：素材里可以放素材，各自用 `:::` 结尾，按顺序配对。
- **颜色**：素材自动跟随主色（电商素材除外，默认双十一红，见上一节）；单个素材可以用 `color=#e85d75` 覆盖（十六进制）。GIF 的 `color` 是配色名（`blue` 等），不是色值。
- 普通 Markdown 照常用：`##` 标题、`**加粗**`、列表、引用、表格、代码块都会按主题排版。不想用素材的章节，直接用 `##` 也完全可以。

## 公众号限制（写作时就要避开）

- **外链不能点击**：普通链接会被自动转成文末「参考链接」，只有 `mp.weixin.qq.com` 文章链接保留。需要读者访问的网址，直接写成文字。
- **图片要公网地址**：本地路径、`localhost`、内网地址公众号抓取不到。没有真实图片时，宁可不放，也不要编造图片链接；需要占位时明确告诉用户替换。
- **二维码**：`follow-card{qr="..."}`、`g-qr-station{qr="..."}`、`e-qr-business-card{qr="..."}` 的 `qr` 填用户提供的二维码图片地址，没有就留空 `qr=""`。
- 不要自己写 HTML / `<style>` / class，排版只靠素材和 Markdown。

## 常见组合范例

**干货教程**：`gif-follow` → `b-magazine-dropcap` 导语 → 每节 `t-art-number{no="01"}` 标题 + 正文 + 偶尔 `note-tip` / `b-step-cards` → `svg-tap-reveal` 小测验 → `g-comment-invitation` → `gif-actions` → `end-thanks`

**品牌 / 企业新闻**：`follow-top` → `t-card-header{no="01" en="NEWS"}` 标题 → `sv-number-counter` 或 `b-stat-ledger` 数据 → `timeline` 里程碑 → `img-card` 现场图 → `contact-card` → `end-copyright`

**文艺随笔 / 读书笔记**：`t-kicker` 或 `t-editorial` 标题 → `b-magazine-dropcap` → 正文 + `quote-big` / `b-centered-quote` 金句 → `d-wave-path` 分割 → `b-personal-letter` 或 `card-paper` → `e-handwritten-signature`

**节日推文**：节日 GIF（`gif-lantern` / `gif-moon` / `gif-fireworks` / `gif-snow`）→ 对应 `fest-*` 卡片（在手册里搜节日名，如 `fest-mid-autumn-moon`、`fest-spring-fu`）→ `svg-gift-open` 拆礼物 → `gif-actions`

**双十一 / 电商好物**：`gif-ec-carnival` → `ec-countdown-title` 倒计时 → `ec-coupon` 领券 → 每个分会场 `ec-tag-title{no="01"}` + `ec-price-compare` / `ec-selling-points` → `ec-rules` 优惠规则 → `ec-goods-list` 清单 → `ec-faq` → `ec-order-btn` → `ec-shop-card`

**通用活动 / 促销**：`gif-new` 或 `gif-countdown-three` → `b-price-offer{price="..." original="..."}` → `b-info-summary{label="活动速览"}` → `sv-glow-claim` 点击领取 → `svg-marquee` 公告

## 完整示例

[`example.md`](example.md) 是一篇按上述规则排版的完整文章（干货类），可以直接粘贴到锦书里查看效果，也可以作为输出格式的参考。
