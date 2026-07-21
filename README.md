# 妆备打包小程序

化妆师「今日打包清单」微信原生小程序。

## 使用

1. 先启动后端 `mua-server`（默认 `http://127.0.0.1:8088`）
2. 用微信开发者工具打开本目录 `mua-miniprogram`
3. 详情里勾选「不校验合法域名」
4. 编译预览：首页为今日工作台

开发默认 `mua_id = MUA_001`，可在 `config.js` 修改。

## 页面

- `pages/workbench/index` — 今日工作台 + 打包入口胶囊
- `pages/packing/prep` — 打包准备间（大箱/随身包、勾选、缺货、出发）
- `components/verify-modal` — 扫码 / NFC / 数字码 / 长按跳过

## 核验测试

化妆箱数字码：`9527`  
扫码内容：`mua-box:BOX_001`  
跳过密码：`2468`
