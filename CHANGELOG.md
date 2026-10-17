# 更新日志

## v0.3.0 · 双十一特别版（未发布）

- 电商素材包：12 个以 `ec-` 开头的素材，素材总数 205 → 220
  - 标题：翻牌倒计时 `ec-countdown-title`、价签分会场标题 `ec-tag-title`
  - 正文：到手价对比 `ec-price-compare`（自动算立省与折扣）、满减叠加规则 `ec-rules`、购物小票式好物清单 `ec-goods-list`（自动合计）、商品卖点三栏 `ec-selling-points`
  - 问答与引导：购买须知 `ec-faq`、下单引导按钮 `ec-order-btn`、店铺 / 小程序引导卡 `ec-shop-card`
  - SVG 动效与点击互动：秒杀横幅 `ec-flash-sale`、点击领券 `ec-coupon`、点击拆红包 `ec-red-packet`
  - 默认使用双十一红 / 橙 / 金配色，不跟随文章主题；传入 `color` 参数时跟随主色
- 3 款电商 GIF 动图：狂欢灯牌 `gif-ec-carnival`、红包雨 `gif-ec-hongbao-rain`、限时抢购闪光标签 `gif-ec-flash-tag`
- 新整篇模板「双十一好物推荐」，整篇模板增至 7 套
- 素材手册与 AI 技能包同步收录电商素材

## v0.2.0 · 发布日版本（未发布）

- 图片上传：粘贴或拖入图片，自动上传到 GitHub（jsDelivr 加速）/ 七牛 / 阿里云 OSS，密钥只保存在本地浏览器
- 素材参数面板：光标进入素材或点击预览中的素材，即可修改文字、颜色等参数，实时写回 Markdown
- 公众号兼容检测：渐变背景、行高、本地图片等问题在复制前提示
- 素材手册 `docs/MATERIALS.md` 与 AI 技能包 `skills/jinshu/`
- README 演示动图、社交预览图，以及演示录制脚本 `scripts/demo/record.mjs`

## v0.1.0 · 首个公开版本

- Markdown 编辑器：CodeMirror 6、iPhone 外框 / 宽屏预览、编辑区与预览区同步滚动、多文档、导入导出
- 8 套全局主题，主色与字号可自定义
- 205 个素材：标题、正文、问答、图文、分割、引导、结尾、节日素材
- 37 款 GIF 动图（大多提供 5 种配色）及动图生成管线
- 30 款 SVG 动效与点击互动（揭晓答案、拆礼物、翻面、前后对比、点赞等）
- 6 套整篇模板
- 素材总览页 `gallery.html`
- 公众号兼容：样式内联、去除 class、代码块保留缩进、外链转文末参考链接
