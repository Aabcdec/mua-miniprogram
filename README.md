# 妆备打包小程序

化妆师「今日打包清单」微信原生小程序。

**V2.0**：团队看板 / 钱包提现 / 评价与客片审核。登录码见后端 `docs/V2.0-e2e-playbook.md`（默认 `boss001`）。

## 使用

1. 先启动后端 `mua-server`（默认 `http://127.0.0.1:8104`）
2. 用微信开发者工具打开本目录 `mua-miniprogram`
3. 详情里勾选「不校验合法域名」
4. 编译预览：Tab 为今日 / 团队 / 我的

开发默认 `loginCode = boss001`，可在 `config.js` 修改。

## 页面

- `pages/workbench/index` — 今日工作台 + 服务完成
- `pages/team/overview` — 团队饱和度与调班
- `pages/wallet/index` — 钱包 / 提现
- `pages/evaluation/*` — 投诉与待审客片
- `pages/packing/prep` — 打包准备间
- `components/verify-modal` — 扫码 / NFC / 数字码 / 长按跳过

## 核验测试

化妆箱数字码：`9527`  
扫码内容：`mua-box:BOX_001`  
跳过密码：`2468`
