# 家庭菜谱

一个以手机端为主、同时适配电脑的私密家庭菜谱网站。菜谱正文和图片均以 AES-256-GCM 加密后发布，浏览器只有在输入家庭密码后才会解密内容。

## 使用

```powershell
npm install
npm run dev
```

本地预览发布版本：

```powershell
npm run build
npm run preview
```

## 隐私边界

- GitHub 仓库和 GitHub Pages 是公开可访问的，但其中只包含网站程序及加密后的菜谱数据。
- 家庭密码不会提交到仓库，也不会发送到服务器。
- 家庭密码丢失后无法从加密文件恢复，请在家庭成员之间使用可信渠道保存和分享。
- 这是一种静态站点端到端内容加密方案，不等同于服务器账号登录或访问控制。

## 发布

推送到 `main` 后，GitHub Actions 会依次执行测试、构建、明文扫描并发布到 GitHub Pages。
