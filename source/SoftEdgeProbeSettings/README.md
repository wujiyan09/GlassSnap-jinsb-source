# Soft Edge Probe (Settings) 0.1.0

这是一个绑定到 `com.apple.Preferences` 的 Jinsb app tweak，用于验证 iOS 26+ UIKit 的滚动边缘效果能否在目标 app 中被改成 `.soft`。

## 做什么

- 检查 `UIScrollEdgeEffectStyle.softStyle`、`UIScrollEdgeEffect.setStyle:` 和 `UIScrollView.didMoveToWindow` 是否可用，并把结果写进 Jinsb 日志。
- 将 Settings 进程里现存 `UIScrollView` 的 top / bottom / left / right edge effects 设为 `.soft`。
- hook `setStyle:`，拦截该 app 后续写入的其他样式；新滚动视图进入 window 时再扫描一次。
- 关闭 tweak 时，恢复探针捕获到的原始样式。退出 Settings 后 app 内 hook 自然消失。

## 验证步骤

1. 将该包放进已有 Jinsb source 并刷新源。
2. 在 Jinsb 的 **Apps** 页选择 **Settings**，点 **Inject**；等待完成日志后再离开 Jinsb。
3. 打开 Settings 的可滚动页面，滑动内容观察顶栏边缘；在 Jinsb 的 **Log** 页检查 `[SoftEdgeProbe]` 行。成功时应看到 `.softStyle` 已解析、`setStyle:` hook 已安装，并有扫描到的 scroll views / edge effects 数量。
4. 关闭 Settings 后重新打开，即可确认 app 注入是临时的；在 Jinsb 关闭 tweak 可尝试恢复已捕获的原始样式。

## 边界

Jinsb 的 app tweak 由用户在 Apps 页对一个 app 单独 Inject，直到该 app 被关闭；它不会因此自动注入其他 apps。要扩大覆盖，需要为目标 bundle ID 分别建立/注入 app tweak，或有另一个能自动注入所有进程的 loader。这个包只验证系统 UIKit `UIScrollView` 的 scroll-edge effect，不会改应用自绘的标题栏。

Jinsb README 声明覆盖 iOS 27.0–27.2.1；其最新发布说明主要在 iPhone Duo 上测试。本包尚未在目标 iPad 上运行，日志/视觉结果需设备侧验证。iOS 27.3.1 不在 Jinsb 声明的版本范围内。
