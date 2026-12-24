# 这是猫叔叔的个人博客

线上地址为 [baobaomi900901.github.io](https://baobaomi900901.github.io/)。

推送到 `main` 后，[发布请求](https://github.com/baobaomi900901/vue3-blog/actions/workflows/publish.yml) 会用专用部署密钥更新个人站点仓库的 `.github/blog-revision`。随后[站点工作流](https://github.com/baobaomi900901/baobaomi900901.github.io/actions/workflows/build.yml) 自动构建并上线，也可在该页面点击 **Run workflow** 重新发布。

本地使用 pnpm 8.15.7，执行 `pnpm install --frozen-lockfile` 安装依赖，`pnpm dev` 预览，`pnpm build` 构建到 `dist/`。
