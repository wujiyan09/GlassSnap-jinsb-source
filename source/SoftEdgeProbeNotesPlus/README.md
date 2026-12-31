# Soft Edge Probe (Notes+)

针对 **Notes+ : Notes for Pencil**（Bundle ID: `notes.singingfish`，Apple App Store ID: `1609361989`）的 Jinsb app 级 `.soft` 滚动边缘探针。

## 行为

1. 默认开启：将现有与新建 `UIScrollView`（含子类如 `UITableView`、`UICollectionView`）四边（`topEdgeEffect`、`bottomEdgeEffect`、`leftEdgeEffect`、`rightEdgeEffect`）设为 `UIScrollEdgeEffectStyle.softStyle`。
2. Hook `UIScrollEdgeEffect.setStyle:` 与 `UIScrollView.didMoveToWindow` 防止后续覆盖；关闭插件开关时，尝试将已捕获的边缘效果恢复为原始样式。
3. **默认关闭的实验开关**（`experimentalBlurFallback`）：开启后按 SoftEdgeKit 调研顺序尝试调用私有类方法 `UIScrollEdgeEffectStyle._photosStyle`，不可用时尝试 `_messagesStyle`，均不可用则回退公开 `.soft`，并输出 `[SoftEdgeProbe]` 日志。关闭该开关会切回公开 `.soft`；关闭插件主开关会恢复原始样式。
4. 不修改 `UIVisualEffectView`、工具栏底色或文字颜色，避免深色模式下白色标题落在浅色内容上的可读性退化。

## 使用与限制

- 在 Jinsb 的 Sources 页添加本 Source 并安装 `Soft Edge Probe (Notes+)`，再在 Apps 页选择 **Notes+** 点击 Inject。
- 私有模糊样式属于实验性私有 API，未在 iPadOS 27.0.1 真机上验证是否对 Notes+ 生效，也可能随系统更新失效。
- 仅在 `notes.singingfish` 进程内生效，持续到目标 app 关闭；需保持 Jinsb 在后台。
