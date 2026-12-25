# 吉伊卡哇健身部

[打开健身部](https://kimi-air.github.io/fitness-club/) · [逐项复核](https://kimi-air.github.io/fitness-club/review.html) · [动作清单](public/exercises.json) · [教学参考](SOURCES.md) · [交互设计](DESIGN.md)

面向手机的中文健身网页。包含 46 个有氧动作和 210 个无氧动作，可按训练部位、器械、难度和别名筛选。每个动作都有插画、发力重点、三步分解、易错提醒和一支带普通话男声的 10 秒竖屏视频。

## 开始练习

- 在「今天」直接开始，也可以在「动作库」点加号安排练习。
- 点动作直接查看图文教学。小窗自动静音循环，点画面暂停或继续，点「听讲解」从头播报。放大后可以在原页看完整字幕和辅助视角，或下载视频。训练中点「看示范」会暂停计时。
- 收藏和当天的完成记录保存在当前浏览器。切换设备或网址后，记录不会自动同步。

只加载当前动作的视频。如果浏览器阻止自动播放，点小窗即可播放。网页版保留 1080 × 1920 分辨率、每秒 30 帧以及原始中文音轨。三维模型和器械接触经过简化，颜色用于提示发力位置，单侧动作有时只展示一侧。倒计时表示视频播放进度。请结合动作详情和教学参考练习。

## 对照动作示范

[逐项复核页](https://kimi-air.github.io/fitness-club/review.html#db-squat)可以搜索动作、筛选部位和器械。对照同一时间的画面后，点「播放中文示范」查看完整过程。页面也列出了身体支撑、手部接触、主要发力区域和四段口令。

哑铃飞鸟、徒手深蹲和单臂地雷管推举使用已确认的 Blender 样片。其余 253 个动作沿用这版成年男性人体网格，按动作分别计算关节运动、器械位置和支撑点，用 WebGL 渲染。两个渲染器的光照、衣料和阴影会有差异。复核结合逐帧轨迹数据与关键画面，未由持证教练逐项鉴定。

## 本地开发

使用 Node.js 22 和 npm。在项目根目录运行以下命令。

```sh
npm ci
npm run dev
```

运行 `npm run build` 生成静态站点和离线文件。运行 `npm run phone` 可在局域网预览。从本仓库构建的离线版需将「健身部.html」与 `web-videos` 文件夹放在一起。若制作环境中存在「视频教学」原片和索引，普通构建会优先使用本机原片。

### 内容与测试

- `src` 包含页面、筛选、训练流程和本地存储逻辑。
- `public` 包含动作清单、插图、教学图和字体。修改 `data` 的动作资料后运行 `node scripts/merge.mjs` 更新清单与参考表。
- `web-videos` 包含按动作编号命名的视频。制作环境可使用 Python 3、FFmpeg 和本地原片运行 `python3 scripts/pages-media.py` 重新生成网页副本。脚本会核对原片及音轨校验值。
- 安装 Chrome 后，先运行 `npm run build`，再运行 `npm test` 和 `node scripts/check-video.mjs` 检查交互、播放、拖动、下载与离线访问。

### 发布到 GitHub Pages

`main` 保存应用源码和网页资源。GitHub Pages 从 `gh-pages` 分支的根目录提供静态站点。项目使用相对路径，可在项目子目录下访问。

1. 运行 `npm run build:pages` 生成 `dist-pages`，始终使用网页视频副本。视频链接包含按文件内容生成的版本号，更新后可避开旧缓存。
2. 运行 `node scripts/deploy-pages.mjs --check` 核对插图、教学图、视频和总体积。
3. 把修改提交并推送到 `main` 后，运行 `npm run deploy` 构建并更新 `origin` 的 `gh-pages` 分支。发布脚本使用独立的 Git 暂存区，不会切换本地分支。

## 素材与说明

本项目为个人学习作品，与角色权利方无隶属或合作关系。角色插图仅作示意。三维人体和基础运动素材来自采用 MakeHuman 的 [Forge Motion](https://github.com/Dante3750/forge-motion)。字体授权见 [OFL](public/fonts/OFL.txt)。运动资料按动作列在[教学参考](SOURCES.md)中。
